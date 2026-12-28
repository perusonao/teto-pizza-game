import { beforeEach, describe, expect, it } from "vitest";
import { loadSave, persistProgress, SAVE_STORAGE_KEY, type StorageLike } from "./persistence";
import { progressionSnapshotOf } from "./roundCommit";
import {
  buildSaveExport,
  exportFileName,
  importSave,
  MAX_SAVE_IMPORT_TEXT_LENGTH,
  parseSaveImport,
  SAVE_EXPORT_FORMAT,
  SAVE_EXPORT_FORMAT_VERSION,
} from "./saveExport";
import { inspectSaveHealth } from "./saveHealth";
import { MAX_QUARANTINE_RAW_LENGTH, readQuarantine } from "./saveQuarantine";
import { getSaveSession, resetSaveSessionsForTests } from "./saveSession";
import { buildStartup } from "./startup";
import { shopRankOfLevel } from "./rankUpView";
import { memoryStorage } from "./testSupport/memoryStorage";

/**
 * M2-4 (docs/design/TETO_SAVE-FORMAT_M2_DESIGN_2026-12-07.md §7.1 / §7.2, M-11): the export file holds the stored save verbatim; an
 * import is checked with the startup's own readers, refuses a newer save, and REPLACES the save only after the current one is held in
 * the quarantine -- any failure leaves the current save exactly as it was.
 */

type Root = Record<string, unknown>;
const NOW = new Date("2026-12-07T01:05:00Z");

/** A save with everything an export must carry untouched: an unknown key, a journal, the three M2 items. */
const SAVE: Root = {
  schemaVersion: 2,
  dex: [
    { recipeId: "margherita", discovered: true, bestScore: 90, bestStars: 4, timesMade: 23 },
    { recipeId: "funghi", discovered: false, bestScore: 0, bestStars: 0, timesMade: 0 },
  ],
  pitzBalance: 480,
  missionBest: { "lunch-rush": 1234 },
  shopProgress: { reputation: 120, grantedMenuRecipeIds: ["margherita"] },
  shopGrowth: { v: 1, rank: 4, seededRank: 4, expansionsPaid: {}, servedOrderRecipeIds: ["margherita"], lunchRushBestServed: 8 },
  regulars: { v: 1, byCustomer: {} },
  futureFeature: { kept: [1, 2, 3] },
};

const storageWith = (root: Root | string) => memoryStorage({ [SAVE_STORAGE_KEY]: typeof root === "string" ? root : JSON.stringify(root) });
const fileOf = (save: unknown, over: Root = {}) =>
  JSON.stringify({ format: SAVE_EXPORT_FORMAT, formatVersion: SAVE_EXPORT_FORMAT_VERSION, exportedAt: NOW.toISOString(), appBuild: "web", save, ...over });

beforeEach(() => {
  resetSaveSessionsForTests();
});

describe("export (§7.1)", () => {
  it("is the stored JSON verbatim -- unknown keys, the M2 items and the journal included -- in the export envelope", () => {
    const withJournal = { ...SAVE, pendingRound: { v: 1, id: "r-1", whatever: true } };
    const result = buildSaveExport(storageWith(withJournal), NOW, "web");
    if (!result.ok) throw new Error(result.reason);
    expect(JSON.parse(result.text)).toEqual({ format: "teto-pizza-export", formatVersion: 1, exportedAt: "2026-12-07T01:05:00.000Z", appBuild: "web", save: withJournal });
    expect(result.fileName).toBe(exportFileName(NOW));
    expect(result.fileName).toMatch(/^teto-pizza-save-\d{8}-\d{4}\.json$/);
  });

  it("a newer build's save is exported as it is; no save, a damaged one or no storage is refused", () => {
    const newer = { schemaVersion: 3, anything: "x" };
    const exported = buildSaveExport(storageWith(newer), NOW);
    expect(exported.ok && JSON.parse(exported.text).save).toEqual(newer);
    expect(buildSaveExport(memoryStorage(), NOW)).toEqual({ ok: false, reason: "empty" });
    expect(buildSaveExport(storageWith("{not json"), NOW)).toEqual({ ok: false, reason: "unreadable" });
    expect(buildSaveExport(storageWith("[1,2]"), NOW)).toEqual({ ok: false, reason: "unreadable" });
    expect(buildSaveExport(null, NOW)).toEqual({ ok: false, reason: "storage-error" });
    const throwing: StorageLike = { getItem: () => { throw new Error("x"); }, setItem: () => undefined, removeItem: () => undefined };
    expect(buildSaveExport(throwing, NOW)).toEqual({ ok: false, reason: "storage-error" });
  });
});

describe("import check (§7.2): the startup's readers, nothing touched", () => {
  it("describes the file: export time, Pitz, reputation and title, discovered recipes", () => {
    const parsed = parseSaveImport(fileOf(SAVE));
    if (!parsed.ok) throw new Error(parsed.reason);
    expect(parsed.raw).toBe(JSON.stringify(SAVE));
    expect(parsed.summary).toMatchObject({
      exportedAt: NOW.toISOString(),
      appBuild: "web",
      pitzBalance: 480,
      reputation: 120,
      rankTitle: "職人",
      discoveredRecipes: 1,
      unreadItems: [],
      droppedEntries: 0,
    });
  });

  it("lists what this build will not read before anything is replaced: a newer build's M2 item, broken entries", () => {
    const parsed = parseSaveImport(
      fileOf({ ...SAVE, shopSetup: { v: 9, future: true }, shopGrowth: { v: 1, rank: 2, expansionsPaid: { "9": 1, "3": -5 } } }),
    );
    if (!parsed.ok) throw new Error(parsed.reason);
    expect(parsed.summary.unreadItems).toEqual(["メニュー・仕入れの選択"]);
    expect(parsed.summary.droppedEntries).toBe(2);
    expect(parsed.summary.m2Reports.shopSetup.status).toBe("newer-version");
  });

  it.each([
    ["", "not-json"],
    ["{oops", "not-json"],
    [JSON.stringify({ hello: 1 }), "not-export"],
    [JSON.stringify([1]), "not-export"],
    [fileOf(SAVE, { format: "other-game" }), "not-export"],
    [fileOf(SAVE, { formatVersion: undefined }), "not-export"],
    [fileOf(SAVE, { formatVersion: 2 }), "newer-format"],
    [fileOf({ ...SAVE, schemaVersion: 3 }), "newer-save"],
    [fileOf({ ...SAVE, schemaVersion: "2" }), "unreadable-save"],
    [fileOf({ ...SAVE, dex: {} }), "unreadable-save"],
    [fileOf("a string"), "unreadable-save"],
    [fileOf(null), "unreadable-save"],
  ])("refuses %s -> %s", (text, reason) => {
    expect(parseSaveImport(text)).toEqual({ ok: false, reason });
  });

  it("refuses a file above the read bound, and a save above what this build may write", () => {
    expect(parseSaveImport(" ".repeat(MAX_SAVE_IMPORT_TEXT_LENGTH + 1))).toEqual({ ok: false, reason: "not-json" });
    expect(parseSaveImport(fileOf({ ...SAVE, padding: "x".repeat(MAX_QUARANTINE_RAW_LENGTH) }))).toEqual({ ok: false, reason: "too-large" });
  });

  it("a v1 save is accepted (the startup migrates it, as it does for one in storage)", () => {
    expect(parseSaveImport(fileOf({ schemaVersion: 1, dex: [] })).ok).toBe(true);
  });
});

describe("import summary: the shop rank (#1002)", () => {
  const summaryRank = (save: Root) => {
    const parsed = parseSaveImport(fileOf(save));
    if (!parsed.ok) throw new Error(parsed.reason);
    return parsed.summary.rankTitle;
  };
  /** The rank the home shows after this file is imported. */
  const homeRank = (save: Root) => {
    resetSaveSessionsForTests();
    const { state } = buildStartup(storageWith(save));
    return shopRankOfLevel(state.shopGrowth!.rank).title;
  };
  const save = (reputation: number, shopGrowth?: Root) => ({
    schemaVersion: 2,
    dex: [],
    pitzBalance: 0,
    shopProgress: { reputation, grantedMenuRecipeIds: [] },
    ...(shopGrowth ? { shopGrowth } : {}),
  });

  it.each([
    ["a promoted save whose reputation is already past the next floors", save(350, { v: 1, rank: 2, promotionCutover: 1, expansionsPaid: {} })],
    ["a save from before the promotion (raised once to the reputation's rank)", save(350, { v: 1, rank: 2, expansionsPaid: {} })],
    ["a save without shopGrowth", save(350)],
    ["a stored rank above the reputation's", SAVE],
  ])("is the one the home shows: %s", (_label, root) => {
    expect(summaryRank(root)).toBe(homeRank(root));
  });
});

describe("import (§7.2 / M-11): replace, with the current save kept in the quarantine", () => {
  const OTHER: Root = { schemaVersion: 2, dex: [], pitzBalance: 9999, shopProgress: { reputation: 5, grantedMenuRecipeIds: [] } };

  function importInto(storage: StorageLike, save: Root = SAVE) {
    const parsed = parseSaveImport(fileOf(save));
    if (!parsed.ok) throw new Error(parsed.reason);
    return importSave(storage, parsed.raw, NOW);
  }

  it("round trip: export -> import into another device -> the startup reads the same save", () => {
    const exported = buildSaveExport(storageWith(SAVE), NOW);
    if (!exported.ok) throw new Error(exported.reason);
    const device = storageWith(OTHER);
    const parsed = parseSaveImport(exported.text);
    if (!parsed.ok) throw new Error(parsed.reason);
    expect(importSave(device, parsed.raw, NOW)).toEqual({ ok: true });
    expect(JSON.parse(device.getItem(SAVE_STORAGE_KEY)!)).toEqual(SAVE);
    resetSaveSessionsForTests();
    const { state } = buildStartup(device);
    expect(state.pitzBalance).toBe(480);
    expect(state.shop.reputation).toBe(120);
    expect(state.shopGrowth).toMatchObject({ rank: 4, lunchRushBestServed: 8 });
  });

  it("the replaced save is kept byte for byte in the quarantine (kind replaced-by-import), and the next start says so", () => {
    const current = JSON.stringify(OTHER);
    const device = storageWith(current);
    importInto(device);
    const held = readQuarantine(device, "first", SAVE_STORAGE_KEY);
    expect(held.kind === "ok" && held.entry).toMatchObject({ kind: "replaced-by-import", raw: current, sourceKey: SAVE_STORAGE_KEY, acknowledged: false });
    expect(inspectSaveHealth(device, null)).toEqual({ notice: { kind: "backup-kept", entryKind: "replaced-by-import" }, quarantineCount: 1 });
  });

  it("a second import keeps the first backup and puts the newer one in the other slot (never more than two)", () => {
    const device = storageWith(OTHER);
    importInto(device);
    importInto(device, { ...OTHER, pitzBalance: 1 });
    const first = readQuarantine(device, "first", SAVE_STORAGE_KEY);
    const latest = readQuarantine(device, "latest", SAVE_STORAGE_KEY);
    expect(first.kind === "ok" && JSON.parse(first.entry.raw).pitzBalance).toBe(9999);
    expect(latest.kind === "ok" && JSON.parse(latest.entry.raw).pitzBalance).toBe(480);
  });

  it("no current save: nothing to keep, the import is written", () => {
    const device = memoryStorage();
    expect(importInto(device)).toEqual({ ok: true });
    expect(readQuarantine(device, "first", SAVE_STORAGE_KEY).kind).toBe("none");
    expect(JSON.parse(device.getItem(SAVE_STORAGE_KEY)!)).toEqual(SAVE);
  });

  it("a damaged current save is kept too (it may be the only copy of the player's progress)", () => {
    const device = storageWith("{damaged");
    expect(importInto(device)).toEqual({ ok: true });
    const held = readQuarantine(device, "first", SAVE_STORAGE_KEY);
    expect(held.kind === "ok" && held.entry.raw).toBe("{damaged");
  });

  it("the backup cannot be made: nothing is replaced", () => {
    const huge = JSON.stringify({ ...OTHER, padding: "x".repeat(MAX_QUARANTINE_RAW_LENGTH) });
    const device = storageWith(huge);
    expect(importInto(device)).toEqual({ ok: false, reason: "backup-too-large" });
    expect(device.getItem(SAVE_STORAGE_KEY)).toBe(huge);

    const base = storageWith(OTHER);
    const noQuarantine: StorageLike = {
      getItem: (k) => base.getItem(k),
      removeItem: (k) => base.removeItem(k),
      setItem: (k, v) => {
        if (k.includes(".quarantine")) throw new Error("full");
        base.setItem(k, v);
      },
    };
    expect(importInto(noQuarantine)).toEqual({ ok: false, reason: "backup-failed" });
    expect(JSON.parse(base.getItem(SAVE_STORAGE_KEY)!)).toEqual(OTHER);
  });

  it("the imported save cannot be written (storage full, or read back differently): the current save is put back", () => {
    const base = storageWith(OTHER);
    const full: StorageLike = {
      getItem: (k) => base.getItem(k),
      removeItem: (k) => base.removeItem(k),
      setItem: (k, v) => {
        if (k === SAVE_STORAGE_KEY && v !== JSON.stringify(OTHER)) throw Object.assign(new Error("full"), { name: "QuotaExceededError" });
        base.setItem(k, v);
      },
    };
    expect(importInto(full)).toEqual({ ok: false, reason: "write-failed" });
    expect(JSON.parse(base.getItem(SAVE_STORAGE_KEY)!)).toEqual(OTHER);

    const base2 = storageWith(OTHER);
    const dropping: StorageLike = {
      getItem: (k) => base2.getItem(k),
      removeItem: (k) => base2.removeItem(k),
      setItem: (k, v) => {
        if (k !== SAVE_STORAGE_KEY) base2.setItem(k, v);
      },
    };
    expect(importInto(dropping)).toEqual({ ok: false, reason: "write-failed" });
    expect(JSON.parse(base2.getItem(SAVE_STORAGE_KEY)!)).toEqual(OTHER);
    expect(importInto(null as unknown as StorageLike)).toEqual({ ok: false, reason: "storage-error" });
  });

  it("after the import, this page writes nothing over it until the reload (its state is not the imported save)", () => {
    const device = storageWith(OTHER);
    const { state } = buildStartup(device);
    importInto(device);
    expect(inspectSaveHealth(device, null).notice).toMatchObject({ kind: "backup-kept" });
    const result = persistProgress(progressionSnapshotOf({ ...state, pitzBalance: 1 }, undefined), device);
    expect(result.blocked).toBe("stale-save");
    expect(getSaveSession(device)).toMatchObject({ kind: "loaded" });
    expect(JSON.parse(device.getItem(SAVE_STORAGE_KEY)!)).toEqual(SAVE);
    expect(loadSave(device).pitzBalance).toBe(480);
  });
});
