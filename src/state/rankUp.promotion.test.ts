import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { MENU_CATALOG } from "../data/menuCatalog";
import { activeProgressionModel, completeReputationTable } from "../logic/progression/progressionModel";
import { EMPTY_SHOP_PROGRESS, type ShopProgressState } from "../logic/progression/shopProgress";
import { activeShopCatalog, addReputation, cappedReputationGain, settleAwaitingMenu } from "../logic/progression/shopProgression";
import type { DexEntry } from "./dex";
import { createInitialGameState, gameReducer, type GameState } from "./gameReducer";
import { SAVE_STORAGE_KEY } from "./persistence";
import { rankUpReadyAfter, rankUpStatusOf } from "./rankUpState";
import { resetSaveDiagnosticsForTests } from "./saveDiagnostics";
import { resetSaveSessionsForTests } from "./saveSession";
import { setShopPromotionOverride } from "./save/shopGrowthRecords";
import { DEFAULT_SHOP_GROWTH_SAVE, type ShopGrowthSaveState } from "./save/shopGrowthSave";
import { runShopExpansion } from "./shopExpansionCommit";
import { stageCapOf, stageShopOf } from "./shopStage";
import { buildStartup } from "./startup";
import { memoryStorage } from "./testSupport/memoryStorage";

/**
 * #1002 PR-B (docs/design/TETO_RANK-UP-CONDITIONS_1.0_DESIGN_2026-12-09.md §3.3 / §5.1 / §5.4 / §8.1): with the promotion ACTIVE
 * the stages follow the saved rank, the expansion opens them, the conditions gate the commit, and the "ready" notice is set once.
 * PR-D (Owner 2026-12-10) turned it on in production; OFF is now the rollback build's case (pinned with the test seam), where
 * nothing of the promotion applies (N-5).
 */

const STAGE_3 = MENU_CATALOG.find((e) => e.chapter === 3)!.recipeId as string;
const growth = (rank: number, over: Partial<ShopGrowthSaveState> = {}): ShopGrowthSaveState => ({
  ...DEFAULT_SHOP_GROWTH_SAVE,
  rank,
  promotionCutover: 1,
  ...over,
});
const dex: DexEntry[] = [{ recipeId: "margherita", discovered: true, bestScore: 10, bestStars: 1, timesMade: 1 }];

function stateAt(shop: Partial<ShopProgressState>, g: ShopGrowthSaveState | undefined, pitz = 0): GameState {
  return createInitialGameState(dex, STARTER_INGREDIENT_IDS, pitz, {}, [], [], {}, {}, undefined, [], {}, { ...EMPTY_SHOP_PROGRESS, ...shop }, null, g);
}

afterEach(() => setShopPromotionOverride(null));

describe("OFF (a rollback build; production until PR-D): N-5", () => {
  beforeEach(() => setShopPromotionOverride(false));

  it("the stage view is the shop itself and the reducer adds no rank-up notice", () => {
    const s = stateAt({ reputation: 150 }, growth(3));
    expect(stageShopOf(s)).toBe(s.shop);
    expect(stageCapOf(s)).toBe(Number.POSITIVE_INFINITY);
    const next = gameReducer(s, { type: "APPLY_HOME_MENU_SETTLEMENT", progress: { shop: { ...s.shop, reputation: 400 } } } as never);
    expect(next).not.toHaveProperty("lastRankUpReady");
  });

  it("an expansion is ignored (nothing written)", () => {
    const s = stateAt({ reputation: 45, grantedMenuRecipeIds: ["bismarck", "funghi", "pepperoni"] }, growth(2), 1000);
    expect(runShopExpansion(s, memoryStorage())).toEqual({ status: "ignored" });
  });
});

describe("ON: the stages follow the saved rank (R-6)", () => {
  beforeEach(() => setShopPromotionOverride(true));

  it("a granted stage-3 recipe is off the menu at 一人前 even with 職人's reputation; on at 職人", () => {
    const shop = { reputation: 150, grantedMenuRecipeIds: [STAGE_3] };
    const model = activeProgressionModel();
    expect(model.isOnMenu(STAGE_3, stateAt(shop, growth(3)))).toBe(false);
    expect(model.isRecipeStageOpen(STAGE_3, stateAt(shop, growth(3)))).toBe(false);
    expect(model.isOnMenu(STAGE_3, stateAt(shop, growth(4)))).toBe(true);
    // Without a saved rank (a newer build's shopGrowth) the reputation decides, as before.
    expect(model.isOnMenu(STAGE_3, stateAt(shop, undefined))).toBe(true);
  });

  it("the material entitlement follows the saved rank (a union ledger: never opened by the reputation alone)", () => {
    const model = activeProgressionModel();
    const at3 = model.resolveEntitlement(stateAt({ reputation: 150 }, growth(3)));
    const at4 = model.resolveEntitlement(stateAt({ reputation: 150 }, growth(4)));
    expect(at4.unlockedForShopIngredientIds.length).toBeGreaterThan(at3.unlockedForShopIngredientIds.length);
  });

  it("the awaiting-menu settlement and the RESULT gain read the stage cap", () => {
    const table = completeReputationTable();
    const shop: ShopProgressState = { ...EMPTY_SHOP_PROGRESS, reputation: 150, awaitingMenuRecipeIds: [STAGE_3] };
    expect(settleAwaitingMenu(shop, table, activeShopCatalog(), 109).enteredRecipeIds).toEqual([]);
    expect(settleAwaitingMenu(shop, table, activeShopCatalog()).enteredRecipeIds).toEqual([STAGE_3]);
    const gain = addReputation({ ...EMPTY_SHOP_PROGRESS, reputation: 100 }, 20, table).gain;
    expect(gain.chapterAfter).toBe(3);
    expect(cappedReputationGain(gain, 109, table).chapterAfter).toBe(2);
    expect(cappedReputationGain(gain, Number.POSITIVE_INFINITY, table)).toBe(gain);
  });
});

describe("ON: EXPAND_SHOP opens the stages in the same transition (§8.1)", () => {
  beforeEach(() => setShopPromotionOverride(true));

  it("the waiting recipe joins the menu with its bonus, materials arrive, and a repeat is a no-op", () => {
    // An identified recipe (in the Dex) waiting for its stage.
    const identified = { ...stateAt({ reputation: 150, awaitingMenuRecipeIds: [STAGE_3] }, growth(3), 1000) };
    const s: GameState = { ...identified, dex: [...identified.dex, { recipeId: STAGE_3, discovered: true, bestScore: 80, bestStars: 3, timesMade: 1 }] };
    const next = gameReducer(s, { type: "EXPAND_SHOP", targetRank: 4 });
    expect(next.shopGrowth).toMatchObject({ rank: 4, expansionsPaid: { "4": 800 } });
    expect(next.pitzBalance).toBe(1000 - 800 + 50);
    expect(next.shop.reputation).toBe(153);
    expect(next.shop.menuEntryPaidRecipeIds).toEqual([STAGE_3]);
    expect(next.lastShopExpansion).toMatchObject({
      targetRank: 4,
      fee: 800,
      enteredRecipeIds: [STAGE_3],
      bonusPitz: 50,
      reputationGained: 3,
      stageGain: { chapterBefore: 2, chapterAfter: 3 },
    });
    expect(next.lastShopExpansion!.newMaterialIds.length).toBeGreaterThan(0);
    expect(next.unlockedForShopIngredientIds.length).toBeGreaterThan(s.unlockedForShopIngredientIds.length);
    expect(activeProgressionModel().isOnMenu(STAGE_3, next)).toBe(true);
    expect(gameReducer(next, { type: "EXPAND_SHOP", targetRank: 4 })).toBe(next);
    const dismissed = gameReducer(next, { type: "DISMISS_SHOP_EXPANSION" });
    expect(dismissed.lastShopExpansion).toBeNull();
    expect(gameReducer(dismissed, { type: "DISMISS_SHOP_EXPANSION" })).toBe(dismissed);
  });
});

describe("ON: the commit checks #1002's conditions (the same function as the screen)", () => {
  beforeEach(() => {
    setShopPromotionOverride(true);
    resetSaveSessionsForTests();
    resetSaveDiagnosticsForTests();
  });

  function startWith(shopProgress: Record<string, unknown>) {
    const storage = memoryStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({
        schemaVersion: 2,
        dex: [{ recipeId: "margherita", discovered: true, bestScore: 90, bestStars: 4, timesMade: 3 }],
        pitzBalance: 1000,
        shopProgress,
        shopGrowth: { v: 1, rank: 2, seededRank: 2, expansionsPaid: {}, servedOrderRecipeIds: [], lunchRushBestServed: 0, promotionCutover: 1 },
      }),
    });
    return { storage, state: buildStartup(storage).state };
  }

  it("一人前 without the key pizzas on the menu: not eligible (conditions), nothing written", () => {
    const { storage, state } = startWith({ reputation: 45, grantedMenuRecipeIds: ["margherita"] });
    const before = storage.getItem(SAVE_STORAGE_KEY);
    const step = runShopExpansion(state, storage);
    expect(step).toMatchObject({ status: "not-eligible", check: { reason: "conditions", targetRank: 3 } });
    expect(storage.getItem(SAVE_STORAGE_KEY)).toBe(before);
  });

  it("with the key pizzas on the menu: committed, fee and rank written together", () => {
    const { storage, state } = startWith({ reputation: 45, grantedMenuRecipeIds: ["margherita", "bismarck", "funghi", "pepperoni"] });
    expect(rankUpStatusOf(state)?.conditionsMet).toBe(true);
    const step = runShopExpansion(state, storage);
    expect(step).toMatchObject({ status: "committed", targetRank: 3, fee: 300 });
    const saved = JSON.parse(storage.getItem(SAVE_STORAGE_KEY)!);
    expect(saved.pitzBalance).toBe(700);
    expect(saved.shopGrowth).toMatchObject({ rank: 3, expansionsPaid: { "3": 300 }, promotionCutover: 1 });
  });
});

describe("ON: lastRankUpReady (§5.1)", () => {
  beforeEach(() => setShopPromotionOverride(true));
  const keyPizzas = ["bismarck", "funghi", "pepperoni"];

  it("is set by the transition that meets the last condition, kept while it holds, cleared by the expansion", () => {
    const before = stateAt({ reputation: 39, grantedMenuRecipeIds: keyPizzas }, growth(2), 1000);
    const ready = gameReducer(before, { type: "APPLY_HOME_MENU_SETTLEMENT", progress: { shop: { ...before.shop, reputation: 40 } } } as never);
    expect(ready.lastRankUpReady).toEqual({ targetRank: 3, fee: 300 });
    // Already ready before: a later transition does not announce it again (but keeps the notice it has).
    expect(rankUpReadyAfter(ready, { ...ready, lastRankUpReady: null })).toBeNull();
    const promoted = gameReducer(ready, { type: "EXPAND_SHOP", targetRank: 3 });
    expect(promoted.lastRankUpReady).toBeNull();
  });

  it("is not set when the reputation is reached but a condition is still missing", () => {
    const before = stateAt({ reputation: 39, grantedMenuRecipeIds: ["bismarck"] }, growth(2), 1000);
    const next = gameReducer(before, { type: "APPLY_HOME_MENU_SETTLEMENT", progress: { shop: { ...before.shop, reputation: 40 } } } as never);
    expect(next.lastRankUpReady ?? null).toBeNull();
  });
});

describe("ON: startup cutover (§5.4) and the materials read after it", () => {
  beforeEach(() => {
    setShopPromotionOverride(true);
    resetSaveSessionsForTests();
    resetSaveDiagnosticsForTests();
  });

  it("an unmarked save at rank 3 with reputation 120 opens as 職人 (marked), never lower", () => {
    const storage = memoryStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify({
        schemaVersion: 2,
        dex: [{ recipeId: "margherita", discovered: true, bestScore: 90, bestStars: 4, timesMade: 3 }],
        pitzBalance: 0,
        shopProgress: { reputation: 120 },
        shopGrowth: { v: 1, rank: 3, seededRank: 3, expansionsPaid: {}, servedOrderRecipeIds: [], lunchRushBestServed: 0 },
      }),
    });
    const { state } = buildStartup(storage);
    expect(state.shopGrowth).toMatchObject({ rank: 4, seededRank: 4, promotionCutover: 1 });
    expect(stageCapOf(state)).toBe(209);
  });
});
