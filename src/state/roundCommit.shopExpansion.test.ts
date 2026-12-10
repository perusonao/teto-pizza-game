import { beforeEach, describe, expect, it } from "vitest";
import { gameReducer, type GameState } from "./gameReducer";
import { loadSave, SAVE_STORAGE_KEY, type StorageLike } from "./persistence";
import { resetSaveDiagnosticsForTests, getSaveAttempts } from "./saveDiagnostics";
import { resetSaveSessionsForTests } from "./saveSession";
import { unpaidExpansionRanks } from "./save/shopExpansion";
import { confirmSaveDurable, runShopExpansion, type ShopExpansionOptions } from "./shopExpansionCommit";
import { buildStartup } from "./startup";
import { memoryStorage, type MemoryStorage } from "./testSupport/memoryStorage";

/**
 * M2-3 (docs/design/TETO_SAVE-FORMAT_M2_DESIGN_2026-12-07.md §5, I-6): the expansion fee and the promotion are written together
 * or not at all, in every scene of §5.2 -- repeated taps, a reload before / after the write, a failed write, another tab first, a
 * save already ahead -- and the promotion is idempotent on the target rank.
 */

type Root = Record<string, unknown>;
const ACTIVE: ShopExpansionOptions = { promotionActive: true, conditionsMet: () => true };

/** A save at 駆け出し (reputation 20, so the load keeps rank 2) with 1,000 Pitz. */
function savedAt(over: Root = {}): Root {
  return {
    schemaVersion: 2,
    dex: [{ recipeId: "margherita", discovered: true, bestScore: 90, bestStars: 4, timesMade: 3 }],
    pitzBalance: 1000,
    shopProgress: { reputation: 20, grantedMenuRecipeIds: ["margherita"] },
    shopGrowth: { v: 1, rank: 2, seededRank: 2, expansionsPaid: {}, servedOrderRecipeIds: ["margherita"], lunchRushBestServed: 0 },
    ...over,
  };
}
const stored = (s: StorageLike) => JSON.parse(s.getItem(SAVE_STORAGE_KEY) ?? "null") as Root;

/** A storage that counts the writes of the save key, and can be made to throw like a full storage. */
function counted(base: MemoryStorage) {
  const counter = { writes: 0, full: false };
  const storage: StorageLike = {
    getItem: (key) => base.getItem(key),
    removeItem: (key) => base.removeItem(key),
    setItem: (key, value) => {
      if (counter.full) throw Object.assign(new Error("full"), { name: "QuotaExceededError" });
      if (key === SAVE_STORAGE_KEY) counter.writes += 1;
      base.setItem(key, value);
    },
  };
  return { storage, counter };
}

function start(root: Root = savedAt()) {
  const base = memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify(root) });
  const { storage, counter } = counted(base);
  const { state } = buildStartup(storage);
  return { base, storage, counter, state };
}

const dispatchAll = (state: GameState, actions: readonly Parameters<typeof gameReducer>[1][]) => actions.reduce(gameReducer, state);

beforeEach(() => {
  resetSaveSessionsForTests();
  resetSaveDiagnosticsForTests();
});

describe("runShopExpansion: the fee and the promotion in one verified write", () => {
  it("one setItem holds both; the dispatched state is what the save holds; a reload has both", () => {
    const { storage, counter, state } = start();
    expect(state.shopGrowth?.rank).toBe(2);
    const step = runShopExpansion(state, storage, ACTIVE);
    expect(step).toMatchObject({ status: "committed", targetRank: 3, fee: 300, actions: [{ type: "EXPAND_SHOP", targetRank: 3 }] });
    if (step.status !== "committed") throw new Error("unreachable");
    expect(counter.writes).toBe(1);
    expect(stored(storage)).toMatchObject({ pitzBalance: 700, shopGrowth: { rank: 3, seededRank: 2, expansionsPaid: { "3": 300 } } });
    const dispatched = dispatchAll(state, step.actions);
    expect(dispatched).toEqual(step.next);
    expect(getSaveAttempts().at(-1)).toMatchObject({ step: "shop-expansion", outcome: "ok" });

    resetSaveSessionsForTests();
    const reloaded = buildStartup(storage).state;
    expect(reloaded.pitzBalance).toBe(700);
    expect(reloaded.shopGrowth).toMatchObject({ rank: 3, expansionsPaid: { "3": 300 } });
    expect(unpaidExpansionRanks(reloaded.shopGrowth!)).toEqual([]);
  });

  it("a reload before the write: neither the fee nor the promotion", () => {
    const { storage } = start();
    resetSaveSessionsForTests();
    const reloaded = buildStartup(storage).state;
    expect(reloaded.pitzBalance).toBe(1000);
    expect(reloaded.shopGrowth?.rank).toBe(2);
  });

  it("a failed write (storage full): refused, nothing to dispatch, the save unchanged", () => {
    const { storage, counter, state } = start();
    const before = storage.getItem(SAVE_STORAGE_KEY);
    counter.full = true;
    expect(runShopExpansion(state, storage, ACTIVE)).toEqual({ status: "refused", commit: { status: "failed", failure: "quota" } });
    expect(storage.getItem(SAVE_STORAGE_KEY)).toBe(before);
    expect(getSaveAttempts().at(-1)).toMatchObject({ step: "shop-expansion", outcome: "failed", reason: "quota" });
  });

  it("repeated taps: the same (not yet re-rendered) state again finds the save expanded and writes nothing", () => {
    const { storage, counter, state } = start();
    expect(runShopExpansion(state, storage, ACTIVE).status).toBe("committed");
    expect(runShopExpansion(state, storage, ACTIVE)).toEqual({ status: "already-expanded", targetRank: 3 });
    expect(counter.writes).toBe(1);
    expect(stored(storage)).toMatchObject({ pitzBalance: 700, shopGrowth: { expansionsPaid: { "3": 300 } } });
  });

  it("after the dispatch the next tap aims at the next rank (here short of its 800 Pitz): nothing written", () => {
    const { storage, counter, state } = start();
    const step = runShopExpansion(state, storage, ACTIVE);
    if (step.status !== "committed") throw new Error("unreachable");
    const after = dispatchAll(state, step.actions);
    expect(runShopExpansion(after, storage, ACTIVE)).toMatchObject({ status: "not-eligible", check: { reason: "pitz", targetRank: 4, fee: 800 } });
    expect(counter.writes).toBe(1);
  });

  it("another tab expanded first: this tab sees the saved rank and charges nothing", () => {
    const { base, storage, counter, state } = start();
    const other = base.view();
    const otherState = buildStartup(other).state;
    expect(runShopExpansion(otherState, other, ACTIVE).status).toBe("committed");
    expect(runShopExpansion(state, storage, ACTIVE)).toEqual({ status: "already-expanded", targetRank: 3 });
    expect(counter.writes).toBe(0);
    expect(stored(base)).toMatchObject({ pitzBalance: 700, shopGrowth: { rank: 3, expansionsPaid: { "3": 300 } } });
  });

  it("another tab wrote something else first: the write is blocked (stale save), nothing charged", () => {
    const { base, storage, state } = start();
    base.setItem(SAVE_STORAGE_KEY, JSON.stringify(savedAt({ pitzBalance: 1500 })));
    expect(runShopExpansion(state, storage, ACTIVE)).toMatchObject({ status: "refused", commit: { status: "blocked" } });
    expect(stored(base)).toMatchObject({ pitzBalance: 1500, shopGrowth: { rank: 2, expansionsPaid: {} } });
  });

  it("a save already ahead (a paid row for the target): already-expanded, never charged twice", () => {
    const { storage, counter, state } = start(
      savedAt({ shopGrowth: { v: 1, rank: 2, seededRank: 2, expansionsPaid: {}, servedOrderRecipeIds: [], lunchRushBestServed: 0 } }),
    );
    // The stored ledger gets the row behind this session's back but through its own handle (as a newer write of this session).
    const root = stored(storage);
    storage.setItem(SAVE_STORAGE_KEY, JSON.stringify({ ...root, shopGrowth: { ...(root.shopGrowth as Root), expansionsPaid: { "3": 300 } } }));
    counter.writes = 0;
    expect(runShopExpansion(state, storage, ACTIVE)).toEqual({ status: "already-expanded", targetRank: 3 });
    expect(counter.writes).toBe(0);
  });
});

describe("runShopExpansion: what it does not do", () => {
  // #1002 PR-D: the promotion is on in production, so this is the rollback build's case (the flag off), pinned with the option.
  it("with the promotion off (a rollback build), it is ignored: nothing is checked, written or charged", () => {
    const { storage, counter, state } = start();
    expect(runShopExpansion(state, storage, { promotionActive: false })).toEqual({ status: "ignored" });
    expect(runShopExpansion(state, storage, { promotionActive: false, conditionsMet: () => true })).toEqual({ status: "ignored" });
    expect(counter.writes).toBe(0);
  });

  it("by default only the reputation floor is the condition (#1002's other conditions are injected later)", () => {
    const { storage, state } = start();
    expect(runShopExpansion(state, storage, { promotionActive: true })).toMatchObject({ status: "not-eligible", check: { reason: "conditions", targetRank: 3 } });
    const rich = start(savedAt({ shopProgress: { reputation: 39, grantedMenuRecipeIds: ["margherita"] } }));
    expect(runShopExpansion(rich.state, rich.storage, { promotionActive: true }).status).toBe("not-eligible");
  });

  it("without shopGrowth (a newer build's value), during Lunch Rush: ignored", () => {
    const newer = start(savedAt({ shopGrowth: { v: 2, rank: 6 } }));
    expect(newer.state).not.toHaveProperty("shopGrowth");
    expect(runShopExpansion(newer.state, newer.storage, ACTIVE)).toEqual({ status: "ignored" });
    expect(stored(newer.storage).shopGrowth).toEqual({ v: 2, rank: 6 });
    const { storage, state } = start();
    expect(runShopExpansion({ ...state, isMissionRound: true } as GameState, storage, ACTIVE)).toEqual({ status: "ignored" });
  });

  it("the rest of the save is written as the save effect would write it (only Pitz and shopGrowth change)", () => {
    const { storage, state } = start();
    const before = stored(storage);
    runShopExpansion(state, storage, ACTIVE);
    const after = stored(storage);
    for (const key of Object.keys(before)) if (key !== "pitzBalance" && key !== "shopGrowth") expect(after[key]).toEqual(before[key]);
    expect(loadSave(storage).shopProgress?.reputation).toBe(20);
  });
});

describe("confirmSaveDurable (§5.1-8 / M-13)", () => {
  it("the browser's storage is already confirmed; the app's waits for flush() and reports its failure", async () => {
    expect(await confirmSaveDurable(memoryStorage())).toBe("ok");
    expect(await confirmSaveDurable(null)).toBe("ok");
    let flushed = false;
    const native = { ...memoryStorage(), flush: async () => void (flushed = true) };
    expect(await confirmSaveDurable(native)).toBe("ok");
    expect(flushed).toBe(true);
    const failing = { ...memoryStorage(), flush: () => Promise.reject(new Error("native store")) };
    expect(await confirmSaveDurable(failing)).toBe("failed");
  });
});
