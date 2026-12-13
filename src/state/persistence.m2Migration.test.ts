import { beforeEach, describe, expect, it, vi } from "vitest";
import { persistProgress, SAVE_STORAGE_KEY } from "./persistence";
import { progressionSnapshotOf } from "./roundCommit";
import { resetSaveDiagnosticsForTests } from "./saveDiagnostics";
import { resetSaveSessionsForTests } from "./saveSession";
import { buildStartup } from "./startup";
import { memoryStorage } from "./testSupport/memoryStorage";


// 2026-12-13: 常連／店の規模は本番 ON。このテストは旧（OFF）経路の回帰として、両フラグを OFF に固定する（ON 側の移行は flagsOnMigration.test.ts）。
vi.mock("./shopScaleFlag", () => import("../test/legacyShopScaleOff"));
vi.mock("./regularsFlag", () => import("../test/legacyRegularsOff"));

/**
 * M2-2 (docs/design/TETO_SAVE-FORMAT_M2_DESIGN_2026-12-07.md §6): an existing save (no `shopGrowth`) through the real startup and
 * the real save effect -- the rank its reputation holds is seeded (`rank` and `seededRank`), the first save writes it (only
 * when it differs from the default), and -- until #1002's promotion is active (Owner 2026-12-07) -- every later load raises it to
 * the reputation's rank (max, idempotent, never lowered); a newer build's value is left alone, the save key and
 * `schemaVersion` stay, and every existing item is read and written back as before.
 */

type Root = Record<string, unknown>;
const stored = (s: ReturnType<typeof memoryStorage>) => JSON.parse(s.getItem(SAVE_STORAGE_KEY) ?? "null") as Root;
/** A pre-M2 save: the shape today's builds write (no `regulars` / `shopGrowth` / `shopSetup`). */
const existingSave = (reputation: number, extra: Root = {}): Root => ({
  schemaVersion: 2,
  dex: [{ recipeId: "margherita", discovered: true, bestScore: 90, bestStars: 4, timesMade: 23 }],
  pitzBalance: 480,
  missionBest: { "lunch-rush": 1234 },
  ...(reputation > 0 ? { shopProgress: { reputation, grantedMenuRecipeIds: ["margherita"] } } : {}),
  ...extra,
});
const storageWith = (root: Root) => memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify(root) });
/** Startup, then the save effect's first write (what App does on mount). */
function startAndSave(storage: ReturnType<typeof memoryStorage>) {
  const { state } = buildStartup(storage);
  persistProgress(progressionSnapshotOf(state, undefined), storage);
  return state;
}

beforeEach(() => {
  resetSaveSessionsForTests();
  resetSaveDiagnosticsForTests();
});

describe("M2-2 migration: an existing save is seeded from its reputation", () => {
  it.each([
    [25, 2],
    [120, 4],
    [400, 6],
  ])("reputation %i -> rank %i (rank = seededRank, ledgers empty), written by the first save", (reputation, rank) => {
    // #1002 PR-D (design §5.4): with the promotion active the first load is also the cutover, so the value carries its mark.
    const storage = storageWith(existingSave(reputation));
    const state = startAndSave(storage);
    expect(state.shopGrowth).toEqual({
      rank,
      seededRank: rank,
      expansionsPaid: {},
      servedOrderRecipeIds: [],
      lunchRushBestServed: 0,
      promotionCutover: 1,
    });
    expect(stored(storage).shopGrowth).toEqual({
      v: 1,
      rank,
      seededRank: rank,
      expansionsPaid: {},
      servedOrderRecipeIds: [],
      lunchRushBestServed: 0,
      promotionCutover: 1,
    });
  });

  // #1002 PR-D (design §5.4 / §10.3 「新規セーブは印つき」): until PR-D a save at reputation 0 kept the default and nothing was
  // written. With the promotion active the value carries the cutover mark, which is not the default, so the first save writes it
  // (rank 1, nothing raised) -- a later rollback build with the guard then never raises this save.
  it("a save at reputation 0 (or a brand new one) stays at rank 1 and is written with the cutover mark only", () => {
    for (const storage of [storageWith(existingSave(0)), memoryStorage()]) {
      const state = startAndSave(storage);
      expect(state.shopGrowth).toEqual({ rank: 1, expansionsPaid: {}, servedOrderRecipeIds: [], lunchRushBestServed: 0, promotionCutover: 1 });
      expect(stored(storage).shopGrowth).toEqual({
        v: 1,
        rank: 1,
        expansionsPaid: {},
        servedOrderRecipeIds: [],
        lunchRushBestServed: 0,
        promotionCutover: 1,
      });
    }
  });

  it("never from the Dex timesMade or missionBest: the served set and the Lunch Rush best start empty / 0", () => {
    const state = startAndSave(storageWith(existingSave(120)));
    expect(state.shopGrowth?.servedOrderRecipeIds).toEqual([]);
    expect(state.shopGrowth?.lunchRushBestServed).toBe(0);
  });

  // #1002 PR-D (design §5.4, K5): until PR-D (Owner 2026-12-07) every later load raised the written rank to the reputation's
  // (here 2 -> 4). With the promotion active the first load marked the value, so a later load keeps the saved rank: the rank above
  // 駆け出し now comes only by the home's expansion, and it never goes down.
  it("with #1002's promotion active, a later load keeps the marked rank (no raise to the reputation's)", () => {
    const storage = storageWith(existingSave(25));
    startAndSave(storage);
    expect(stored(storage).shopGrowth).toMatchObject({ rank: 2, seededRank: 2 });
    // the reputation rose (in this build or an older one) after shopGrowth was written, and a normal order was recorded
    const root = stored(storage);
    storage.setItem(
      SAVE_STORAGE_KEY,
      JSON.stringify({
        ...root,
        shopProgress: { reputation: 120, grantedMenuRecipeIds: ["margherita"] },
        shopGrowth: { ...(root.shopGrowth as Root), servedOrderRecipeIds: ["margherita"], lunchRushBestServed: 7 },
      }),
    );
    resetSaveSessionsForTests();
    const state = startAndSave(storage);
    expect(state.shopGrowth).toEqual({
      rank: 2,
      seededRank: 2,
      expansionsPaid: {},
      servedOrderRecipeIds: ["margherita"],
      lunchRushBestServed: 7,
      promotionCutover: 1,
    });
    expect(stored(storage).shopGrowth).toMatchObject({ rank: 2, seededRank: 2, servedOrderRecipeIds: ["margherita"], lunchRushBestServed: 7, promotionCutover: 1 });
  });

  it("the raise is idempotent: loading the up-to-date save again changes and writes nothing", () => {
    const storage = storageWith(existingSave(120));
    startAndSave(storage);
    const before = storage.getItem(SAVE_STORAGE_KEY);
    resetSaveSessionsForTests();
    let writes = 0;
    const counting = { ...storage, setItem: (k: string, v: string) => ((writes += 1), storage.setItem(k, v)) };
    const state = startAndSave(counting);
    expect(state.shopGrowth).toMatchObject({ rank: 4, seededRank: 4 });
    expect(writes).toBe(0);
    expect(storage.getItem(SAVE_STORAGE_KEY)).toBe(before);
  });

  it("never lowers: a stored rank above the reputation's stays (the reputation went down, or a later promotion)", () => {
    const storage = storageWith(
      existingSave(25, { shopGrowth: { v: 1, rank: 5, seededRank: 3, expansionsPaid: { "4": 800, "5": 1800 }, servedOrderRecipeIds: [], lunchRushBestServed: 0 } }),
    );
    const state = startAndSave(storage);
    expect(state.shopGrowth).toMatchObject({ rank: 5, seededRank: 3, expansionsPaid: { "4": 800, "5": 1800 } });
    expect(stored(storage).shopGrowth).toMatchObject({ rank: 5, seededRank: 3 });
  });

  it("an unreadable shopGrowth is replaced by the seed; a newer build's is kept byte for byte and nothing is held", () => {
    const broken = storageWith(existingSave(120, { shopGrowth: { v: 1, rank: 99 } }));
    expect(startAndSave(broken).shopGrowth).toMatchObject({ rank: 4, seededRank: 4 });
    expect(stored(broken).shopGrowth).toMatchObject({ v: 1, rank: 4, seededRank: 4 });

    resetSaveSessionsForTests();
    const newer = { v: 2, rank: 6, future: ["x"] };
    const storage = storageWith(existingSave(120, { shopGrowth: newer }));
    const state = startAndSave(storage);
    expect(state).not.toHaveProperty("shopGrowth");
    expect(stored(storage).shopGrowth).toEqual(newer);
  });
});

describe("M2-2 migration: today's saves stay readable and keep their shape", () => {
  it("the save key and schemaVersion are unchanged; the existing items load and are written back as they were", () => {
    const before = existingSave(120);
    const storage = storageWith(before);
    const state = startAndSave(storage);
    expect(storage.keys()).toEqual([SAVE_STORAGE_KEY]);
    expect(state.pitzBalance).toBe(480);
    expect(state.shop.reputation).toBe(120);
    const after = stored(storage);
    expect(after.schemaVersion).toBe(2);
    for (const key of Object.keys(before)) expect(after[key]).toEqual(before[key]);
  });

  it("an existing item's stored bytes are the same as a write that holds no shopGrowth", () => {
    const withGrowth = storageWith(existingSave(120));
    const state = startAndSave(withGrowth);
    const without = storageWith(existingSave(120));
    persistProgress(progressionSnapshotOf({ ...state, shopGrowth: undefined }, undefined), without);
    const a = stored(withGrowth);
    delete a.shopGrowth;
    expect(JSON.stringify(a)).toBe(JSON.stringify(stored(without)));
  });
});
