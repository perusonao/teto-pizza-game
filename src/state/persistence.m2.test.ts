import { beforeEach, describe, expect, it } from "vitest";
import {
  commitProgress,
  createDefaultSave,
  loadSave,
  loadSaveForSession,
  persistDex,
  persistMissionBest,
  persistProgress,
  resetSave,
  SAVE_STORAGE_KEY,
  type ProgressionSnapshot,
} from "./persistence";
import { createInitialGameState } from "./gameReducer";
import { progressionSnapshotOf } from "./roundCommit";
import { getM2ReadReports, getShopGrowthSubKeyReports, resetSaveDiagnosticsForTests } from "./saveDiagnostics";
import { describeM2ReadReports } from "./saveDiagnosticsCopy";
import { resetSaveSessionsForTests } from "./saveSession";
import { EMPTY_REGULARS_SAVE, serializeRegularsSave, type RegularsSaveState } from "./save/regularsSave";
import { DEFAULT_SHOP_GROWTH_SAVE, serializeShopGrowthSave, type ShopGrowthSaveState } from "./save/shopGrowthSave";
import { serializeShopSetupSave, type ShopSetupSaveState } from "./save/shopSetupSave";
import { memoryStorage } from "./testSupport/memoryStorage";

/**
 * M2-1 (docs/design/TETO_SAVE-FORMAT_M2_DESIGN_2026-12-07.md §4 / §7 / §10): the three new top-level items through the real
 * persistence layer -- read fail-soft, written only from a snapshot that carries them (merged into what is stored), the
 * stored values (whatever their shape) put back by every other write, the existing items unchanged byte for byte, the
 * schema number and the save key unchanged, a full reset removing them, and the startup read reported to the diagnostics.
 */

const stored = (s: ReturnType<typeof memoryStorage>) => JSON.parse(s.getItem(SAVE_STORAGE_KEY) ?? "null") as Record<string, unknown>;
const snapshot = (extra: Partial<ProgressionSnapshot> = {}): ProgressionSnapshot => {
  const d = createDefaultSave();
  return {
    dex: d.dex,
    pitzBalance: d.pitzBalance,
    ownedIngredientIds: d.ownedIngredientIds,
    inventory: d.inventory,
    starterGrantClaimedRecipeIds: d.starterGrantClaimedRecipeIds,
    ...extra,
  };
};
const base = (extra: Record<string, unknown> = {}) => ({ schemaVersion: 2, dex: [], pitzBalance: 100, ...extra });

const REGULARS: RegularsSaveState = {
  ...EMPTY_REGULARS_SAVE,
  byCustomer: { fumi: { sat: 47, served: 14, ms: [1, 2], req: 1, reqAt: 19 } },
  boardServed: 14,
  nextRequestSeq: 2,
};
const GROWTH: ShopGrowthSaveState = { rank: 3, expansionsPaid: { "3": 300 }, servedOrderRecipeIds: ["margherita"], lunchRushBestServed: 5 };
const SETUP: ShopSetupSaveState = { menu: { rev: 1, ids: ["margherita", "funghi"] } };

beforeEach(() => {
  resetSaveSessionsForTests();
  resetSaveDiagnosticsForTests();
});

describe("M2-1: nothing changes for today's saves", () => {
  it("the default save has none of the three keys and schemaVersion stays 2", () => {
    const d = createDefaultSave();
    expect(d.schemaVersion).toBe(2);
    for (const key of ["regulars", "shopGrowth", "shopSetup"]) expect(d).not.toHaveProperty(key);
  });

  it("a write without the items creates none of the keys", () => {
    const s = memoryStorage();
    persistProgress(snapshot({ pitzBalance: 30 }), s);
    for (const key of ["regulars", "shopGrowth", "shopSetup"]) expect(stored(s)).not.toHaveProperty(key);
  });

  it("default states in a snapshot create no key either (no default is ever written)", () => {
    const s = memoryStorage();
    persistProgress(snapshot({ pitzBalance: 30, regulars: EMPTY_REGULARS_SAVE, shopGrowth: DEFAULT_SHOP_GROWTH_SAVE, shopSetup: {} }), s);
    for (const key of ["regulars", "shopGrowth", "shopSetup"]) expect(stored(s)).not.toHaveProperty(key);
  });

  it("the game state does not hold the items yet, so the round snapshot carries none of them", () => {
    const snap = progressionSnapshotOf(createInitialGameState(), undefined);
    for (const key of ["regulars", "shopGrowth", "shopSetup"]) expect(snap).not.toHaveProperty(key);
  });

  it("writing the items leaves every existing item byte-for-byte as without them (shared records unchanged)", () => {
    const a = memoryStorage();
    const b = memoryStorage();
    const common = { pitzBalance: 77, ownedIngredientIds: createDefaultSave().ownedIngredientIds };
    persistProgress(snapshot(common), a);
    persistProgress(snapshot({ ...common, regulars: REGULARS, shopGrowth: GROWTH, shopSetup: SETUP }), b);
    const withItems = stored(b);
    for (const key of ["regulars", "shopGrowth", "shopSetup"]) delete withItems[key];
    expect(JSON.stringify(withItems)).toBe(JSON.stringify(stored(a)));
  });
});

describe("M2-1: read and write through persistence", () => {
  it("a snapshot's items are written and read back", () => {
    const s = memoryStorage();
    persistProgress(snapshot({ regulars: REGULARS, shopGrowth: GROWTH, shopSetup: SETUP }), s);
    expect(stored(s).regulars).toEqual(serializeRegularsSave(REGULARS));
    expect(stored(s).shopGrowth).toEqual(serializeShopGrowthSave(GROWTH));
    expect(stored(s).shopSetup).toEqual(serializeShopSetupSave(SETUP));
    const save = loadSave(s);
    expect(save.regulars).toEqual(REGULARS);
    expect(save.shopGrowth).toEqual(GROWTH);
    expect(save.shopSetup).toEqual(SETUP);
  });

  it("an older snapshot never lowers the stored values (served-version, max, rev rules)", () => {
    const s = memoryStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify(
        base({
          regulars: serializeRegularsSave({ ...REGULARS, byCustomer: { fumi: { sat: 20, served: 20, ms: [1, 2, 3], req: 2, reqAt: 25 } }, boardServed: 20 }),
          shopGrowth: serializeShopGrowthSave({ ...GROWTH, rank: 4, expansionsPaid: { "3": 300, "4": 800 } }),
          shopSetup: serializeShopSetupSave({ menu: { rev: 4, ids: ["bismarck"] } }),
        }),
      ),
    });
    persistProgress(snapshot({ regulars: REGULARS, shopGrowth: GROWTH, shopSetup: SETUP }), s);
    const save = loadSave(s);
    expect(save.regulars?.byCustomer.fumi).toEqual({ sat: 20, served: 20, ms: [1, 2, 3], req: 2, reqAt: 25 });
    expect(save.shopGrowth).toMatchObject({ rank: 4, expansionsPaid: { "3": 300, "4": 800 } });
    expect(save.shopSetup?.menu).toEqual({ rev: 4, ids: ["bismarck"] });
  });

  it("a verified commit writes them in the same setItem as the Pitz", () => {
    const s = memoryStorage();
    expect(commitProgress(snapshot({ pitzBalance: 500, shopGrowth: GROWTH }), s).status).toBe("ok");
    expect(stored(s)).toMatchObject({ pitzBalance: 500, shopGrowth: serializeShopGrowthSave(GROWTH) });
  });

  it("unchanged items cause no write", () => {
    const s = memoryStorage();
    persistProgress(snapshot({ regulars: REGULARS }), s);
    const before = s.getItem(SAVE_STORAGE_KEY);
    let writes = 0;
    const counting = { ...s, setItem: (k: string, v: string) => ((writes += 1), s.setItem(k, v)) };
    persistProgress(snapshot({ regulars: REGULARS }), counting);
    expect(writes).toBe(0);
    expect(s.getItem(SAVE_STORAGE_KEY)).toBe(before);
  });
});

describe("M2-1: stored values are kept by every write that does not carry them", () => {
  const odd = {
    regulars: { v: 1, byCustomer: { fumi: { sat: "broken" } }, extra: [1, 2] },
    shopGrowth: { v: 7, future: true },
    shopSetup: "a newer shape",
  };

  it("persistProgress / persistDex / persistMissionBest put back any stored shape verbatim", () => {
    const s = memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify(base(odd)) });
    persistProgress(snapshot({ pitzBalance: 1 }), s);
    persistDex([{ recipeId: "margherita", discovered: true, bestScore: 50, bestStars: 3, timesMade: 1 }], s);
    persistMissionBest("lunch-rush", 10, s);
    const out = stored(s);
    expect(out.regulars).toEqual(odd.regulars);
    expect(out.shopGrowth).toEqual(odd.shopGrowth);
    expect(out.shopSetup).toEqual(odd.shopSetup);
  });

  it("a newer build's version is never replaced, even by a snapshot that carries the item", () => {
    const s = memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify(base(odd)) });
    persistProgress(snapshot({ shopGrowth: GROWTH }), s);
    expect(stored(s).shopGrowth).toEqual(odd.shopGrowth);
  });

  it("an unreadable value of this build's item is replaced by a snapshot that carries one", () => {
    const s = memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify(base(odd)) });
    persistProgress(snapshot({ shopSetup: SETUP }), s);
    expect(stored(s).shopSetup).toEqual(serializeShopSetupSave(SETUP));
  });

  it("a broken item never costs the rest of the save", () => {
    const save = loadSave(memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify(base(odd)) }));
    expect(save.pitzBalance).toBe(100);
    expect(save).not.toHaveProperty("shopGrowth");
    expect(save).not.toHaveProperty("shopSetup");
    expect(save.regulars).toEqual({ ...EMPTY_REGULARS_SAVE, byCustomer: {} });
  });
});

describe("M2-1: diagnostics and reset", () => {
  it("the startup read reports each item; an absent item gives no line", () => {
    loadSaveForSession(memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify(base()) }));
    expect(getM2ReadReports()).toEqual({
      regulars: { status: "absent", droppedEntries: 0 },
      shopGrowth: { status: "absent", droppedEntries: 0 },
      shopSetup: { status: "absent", droppedEntries: 0 },
      // 上級注文 1.0 §10.3: the new item reads absent on every save without the key (no diagnostics line).
      advancedOrders: { status: "absent", droppedEntries: 0 },
    });
    expect(describeM2ReadReports(getM2ReadReports())).toEqual([]);
  });

  it("reports read / dropped / newer / unreadable items without any save text", () => {
    loadSaveForSession(
      memoryStorage({
        [SAVE_STORAGE_KEY]: JSON.stringify(
          base({ regulars: { v: 1, byCustomer: { fumi: { sat: 1, served: 1 }, ghost: {} } }, shopGrowth: { v: 2 }, shopSetup: [] }),
        ),
      }),
    );
    expect(describeM2ReadReports(getM2ReadReports())).toEqual([
      "常連：読み込み済み（壊れた 1 件を除外）",
      "店の成長：新しい版のデータ（読まずに保持）",
      "メニュー・仕入れの選択：読めない形式（無いものとして扱う）",
    ]);
  });

  it("#1002 §8.6: a shopGrowth with the cutover mark adds the promotion line; an unmarked one does not", () => {
    loadSaveForSession(
      memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify(base({ shopGrowth: { ...serializeShopGrowthSave({ ...DEFAULT_SHOP_GROWTH_SAVE, rank: 3 }), promotionCutover: 1 } })) }),
    );
    expect(describeM2ReadReports(getM2ReadReports())).toEqual(["店の成長：読み込み済み", "昇格の仕組み：新（拡張で昇格）"]);
    loadSaveForSession(
      memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify(base({ shopGrowth: serializeShopGrowthSave({ ...DEFAULT_SHOP_GROWTH_SAVE, rank: 3 }) })) }),
    );
    expect(describeM2ReadReports(getM2ReadReports())).toEqual(["店の成長：読み込み済み"]);
  });

  it("a full reset removes the three items with the save", () => {
    const s = memoryStorage();
    persistProgress(snapshot({ regulars: REGULARS, shopGrowth: GROWTH, shopSetup: SETUP }), s);
    expect(resetSave(s)).toBe(true);
    expect(s.getItem(SAVE_STORAGE_KEY)).toBeNull();
    const save = loadSave(s);
    for (const key of ["regulars", "shopGrowth", "shopSetup"]) expect(save).not.toHaveProperty(key);
  });

  it("P1-a: reports shopGrowth sub-keys (starterLedger / starterRefill / grants) in diagnostics and preserves them on merge", () => {
    const s = memoryStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify(
        base({
          shopGrowth: {
            v: 1,
            rank: 1,
            expansionsPaid: {},
            servedOrderRecipeIds: [],
            lunchRushBestServed: 0,
            starterLedger: {
              "tomato-sauce": { in: 10, out: 2 },
              broken: { in: 1, out: 5 },
            },
            starterRefill: { lastSlot: 166368 },
            grants: ["starter-initial"],
          },
        }),
      ),
    });
    const loaded = loadSaveForSession(s);
    expect(loaded.shopGrowth?.starterLedger).toEqual({ "tomato-sauce": { in: 10, out: 2 } });
    expect(loaded.shopGrowth?.starterRefill).toEqual({ lastSlot: 166368 });
    expect(loaded.shopGrowth?.grants).toEqual(["starter-initial"]);
    expect(describeM2ReadReports(getM2ReadReports(), getShopGrowthSubKeyReports())).toEqual([
      "店の成長：読み込み済み（壊れた 1 件を除外）",
      "スターター在庫台帳：読み込み済み（壊れた 1 件を除外）",
      "スターター自動補充：読み込み済み",
      "支給台帳：読み込み済み",
    ]);

    // A write that updates starterLedger/starterRefill/grants merges monotonically and never writes starter keys to `inventory`.
    persistProgress(
      snapshot({
        shopGrowth: {
          ...DEFAULT_SHOP_GROWTH_SAVE,
          starterLedger: { "tomato-sauce": { in: 20, out: 1 }, mozzarella: { in: 30, out: 0 } },
          starterRefill: { lastSlot: 166369 },
          grants: ["rank-3"],
        },
      }),
      s,
    );
    const saved = loadSave(s);
    expect(saved.inventory).not.toHaveProperty("tomato-sauce");
    expect(saved.inventory).not.toHaveProperty("mozzarella");
    expect(saved.shopGrowth?.starterLedger).toEqual({
      mozzarella: { in: 30, out: 0 },
      "tomato-sauce": { in: 20, out: 2 },
    });
    expect(saved.shopGrowth?.starterRefill).toEqual({ lastSlot: 166369 });
    expect(saved.shopGrowth?.grants).toEqual(["starter-initial", "rank-3"]);
  });
});
