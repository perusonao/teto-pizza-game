import { beforeEach, describe, expect, it } from "vitest";
import {
  persistProgress,
  reconcileIdenticalProgress,
  SAVE_STORAGE_KEY,
} from "./persistence";
import { progressionSnapshotOf } from "./roundCommit";
import { beginSaveAttempt, getSaveAttempts, recordSaveAttempt, resetSaveDiagnosticsForTests } from "./saveDiagnostics";
import {
  beginSaveSession,
  blockSaveSessionUntilReload,
  checkSaveSession,
  resetSaveSessionsForTests,
} from "./saveSession";
import { buildStartup } from "./startup";
import { memoryStorage } from "./testSupport/memoryStorage";

/**
 * Issue #1100: when two tabs load the same save that requires a deterministic startup migration
 * (e.g. M2-2 `startupShopGrowth` raising `shopGrowth.rank` to 4 職人 for reputation 156), Tab A's
 * mount-time `persistProgress` writes `R1`, and Tab B sees `R1 !== expectedRaw (R0)`.
 *
 * Byte-exact reconciliation advances Tab B's `expectedRaw` ONLY when `R1` is byte-for-byte identical
 * to what Tab B itself would serialize from `R0`. Any real difference (even 1 byte, another tab's
 * gameplay progress, `orderBoard`, unknown newer-build key, cleared/corrupt storage, `load-failed`,
 * or `REPLACED_SAVE_SENTINEL`) stays strictly refused.
 */

const MUSE_LIKE_PRE_MIGRATION_SAVE = JSON.stringify({
  schemaVersion: 2,
  dex: [{ recipeId: "margherita", discovered: true, bestScore: 92, bestStars: 5, timesMade: 12 }],
  pitzBalance: 2221,
  missionBest: {},
  shopProgress: { reputation: 156, grantedMenuRecipeIds: ["margherita"] },
});

const MUSE_LIKE_LAGGING_GROWTH_SAVE = JSON.stringify({
  schemaVersion: 2,
  dex: [{ recipeId: "margherita", discovered: true, bestScore: 92, bestStars: 5, timesMade: 12 }],
  pitzBalance: 2221,
  missionBest: {},
  shopProgress: { reputation: 156, grantedMenuRecipeIds: ["margherita"] },
  shopGrowth: {
    v: 1,
    rank: 3,
    seededRank: 3,
    expansionsPaid: {},
    servedOrderRecipeIds: ["margherita"],
    lunchRushBestServed: 0,
  },
});

beforeEach(() => {
  resetSaveSessionsForTests();
  resetSaveDiagnosticsForTests();
});

describe("Issue #1100: byte-exact reconciliation of identical startup migration writes", () => {
  it.each([
    ["pre-M2 save without shopGrowth", MUSE_LIKE_PRE_MIGRATION_SAVE],
    ["lagging shopGrowth rank 3 -> 4 (reputation 156 職人)", MUSE_LIKE_LAGGING_GROWTH_SAVE],
  ])("two tabs loading %s concurrently: Tab A migrates, Tab B reconciles without stale-save and can keep saving", (_label, initialRaw) => {
    const tabA = memoryStorage({ [SAVE_STORAGE_KEY]: initialRaw });
    const tabB = tabA.view();

    const startA = buildStartup(tabA);
    const startB = buildStartup(tabB);

    // Tab A's mount-time persistProgress writes R1 (with shopGrowth rank 4 / seededRank 4).
    expect(persistProgress(progressionSnapshotOf(startA.state, undefined), tabA).blocked).toBeUndefined();
    const migratedRaw = tabA.getItem(SAVE_STORAGE_KEY)!;
    expect(migratedRaw).not.toBe(initialRaw);

    // Before Tab B runs its mount persistProgress, Tab B's expectedRaw is still R0, so raw check sees stale-save.
    expect(checkSaveSession(tabB, migratedRaw)).toBe("stale-save");

    // Tab B's mount-time persistProgress sees storage already equals its state AND reconciles exact bytes.
    expect(persistProgress(progressionSnapshotOf(startB.state, undefined), tabB).blocked).toBeUndefined();
    expect(checkSaveSession(tabB, migratedRaw)).toBeNull();

    // Tab B's subsequent real save succeeds cleanly without false stale-save.
    const nextStateB = { ...startB.state, pitzBalance: 2300 };
    expect(persistProgress(progressionSnapshotOf(nextStateB, undefined), tabB).blocked).toBeUndefined();
    expect(JSON.parse(tabB.getItem(SAVE_STORAGE_KEY)!).pitzBalance).toBe(2300);
  });

  it("reconcileIdenticalProgress reconciles on storage event before Tab B's mount write and does not pollute diagnostics length", () => {
    const tabA = memoryStorage({ [SAVE_STORAGE_KEY]: MUSE_LIKE_LAGGING_GROWTH_SAVE });
    const tabB = tabA.view();
    const startA = buildStartup(tabA);
    const startB = buildStartup(tabB);

    persistProgress(progressionSnapshotOf(startA.state, undefined), tabA);
    const migratedRaw = tabA.getItem(SAVE_STORAGE_KEY)!;

    beginSaveAttempt();
    expect(reconcileIdenticalProgress(tabB, progressionSnapshotOf(startB.state, undefined), migratedRaw)).toBe(true);
    expect(checkSaveSession(tabB, migratedRaw)).toBeNull();

    // Speculative dry-run serialization must not have set diagnostics lastLength.
    recordSaveAttempt({ step: "bake", result: { status: "ok" }, roundId: null, phase: "HOME" });
    expect(getSaveAttempts().at(-1)?.length).toBeNull();
  });

  it("NEVER reconciles when even one field differs (different Pitz, extra future key, whitespace, cleared, or corrupt)", () => {
    const tabA = memoryStorage({ [SAVE_STORAGE_KEY]: MUSE_LIKE_LAGGING_GROWTH_SAVE });
    const tabB = tabA.view();
    const startA = buildStartup(tabA);
    const startB = buildStartup(tabB);
    const snapB = progressionSnapshotOf(startB.state, undefined);

    persistProgress(progressionSnapshotOf(startA.state, undefined), tabA);
    const migratedRaw = tabA.getItem(SAVE_STORAGE_KEY)!;
    const migratedObj = JSON.parse(migratedRaw) as Record<string, unknown>;

    const adversarial: Array<[string, string | null]> = [
      ["different pitzBalance (+1)", JSON.stringify({ ...migratedObj, pitzBalance: 2222 })],
      ["other tab drew orderBoard", JSON.stringify({ ...migratedObj, orderBoard: { v: 1, nextSeq: 2, orders: [] } })],
      ["newer build added unknown top-level key", JSON.stringify({ ...migratedObj, futureFeature: 1 })],
      ["trailing whitespace", `${migratedRaw} `],
      ["storage cleared", null],
      ["corrupt JSON", "{broken"],
    ];

    for (const [label, raw] of adversarial) {
      expect(reconcileIdenticalProgress(tabB, snapB, raw), label).toBe(false);
      expect(checkSaveSession(tabB, raw), label).toBe("stale-save");
    }
  });

  it("NEVER reconciles a load-failed session (N1) or a post-import replaced session (M2-4)", () => {
    const tabA = memoryStorage({ [SAVE_STORAGE_KEY]: MUSE_LIKE_LAGGING_GROWTH_SAVE });
    const startA = buildStartup(tabA);
    persistProgress(progressionSnapshotOf(startA.state, undefined), tabA);
    const migratedRaw = tabA.getItem(SAVE_STORAGE_KEY)!;

    // N1: load-failed stays sticky forever
    const failedTab = tabA.view();
    beginSaveSession(failedTab, { ok: false });
    expect(reconcileIdenticalProgress(failedTab, progressionSnapshotOf(startA.state, undefined), migratedRaw)).toBe(false);
    expect(checkSaveSession(failedTab, migratedRaw)).toBe("load-failed");

    // M2-4: post-import replaced session stays blocked until reload
    const importedTab = tabA.view();
    blockSaveSessionUntilReload(importedTab);
    expect(reconcileIdenticalProgress(importedTab, progressionSnapshotOf(startA.state, undefined), migratedRaw)).toBe(false);
    expect(checkSaveSession(importedTab, migratedRaw)).toBe("stale-save");
  });

  it("NEVER reconciles when THIS tab had no pending migration (base already up-to-date)", () => {
    const tabA = memoryStorage({ [SAVE_STORAGE_KEY]: MUSE_LIKE_LAGGING_GROWTH_SAVE });
    const startA = buildStartup(tabA);
    persistProgress(progressionSnapshotOf(startA.state, undefined), tabA);
    const upToDateRaw = tabA.getItem(SAVE_STORAGE_KEY)!;

    // Fresh tab loads the already up-to-date save (no pending migration).
    const tabB = memoryStorage({ [SAVE_STORAGE_KEY]: upToDateRaw });
    const startB = buildStartup(tabB);
    const foreign = `${upToDateRaw} `;
    expect(reconcileIdenticalProgress(tabB, progressionSnapshotOf(startB.state, undefined), foreign)).toBe(false);
    expect(checkSaveSession(tabB, foreign)).toBe("stale-save");
  });
});
