import { describe, expect, it } from "vitest";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { getRecipe } from "../data/recipes";
import { EMPTY_SHOP_PROGRESS } from "../logic/progression/shopProgress";
import { getDinnerMission } from "../mission/dinner/dinnerMission";
import { EMPTY_DEX, registerScoreToDex, type DexEntry, type DexState } from "./dex";
import { createInitialGameState, gameReducer, type GameState } from "./gameReducer";
import { EMPTY_INVENTORY } from "./inventory";
import { settlePendingRound } from "./pendingRoundSettle";
import { createDefaultSave, loadSave, persistProgress, SAVE_STORAGE_KEY } from "./persistence";
import { progressionSnapshotOf } from "./roundCommit";
import { DEFAULT_SHOP_GROWTH_SAVE, type ShopGrowthSaveState } from "./save/shopGrowthSave";
import { resetSaveDiagnosticsForTests } from "./saveDiagnostics";
import { resetSaveSessionsForTests } from "./saveSession";
import {
  applyStarterInitialGrant,
  STARTER_INITIAL_GRANT_ID,
  STARTER_REFILL_INTERVAL_MS,
  starterStockMapOf,
  starterStockOf,
} from "./starterPantry";
import { buildStartup } from "./startup";
import { memoryStorage } from "./testSupport/memoryStorage";

function jstMs(year: number, month: number, day: number, hour: number, minute = 0): number {
  return Date.UTC(year, month - 1, day, hour - 9, minute, 0);
}

const SAMPLE_SCORE = {
  matchScore: 90,
  ingredientScore: 90,
  placementScore: 90,
  bakeScore: 90,
  total: 90,
  stars: 4 as const,
};

function dexOf(ids: readonly string[]): DexState {
  return ids.map((recipeId): DexEntry => ({ recipeId, discovered: true, bestScore: 90, bestStars: 4, timesMade: 2 }));
}

function makeState(options: {
  shopScaleEnabled: boolean;
  shopGrowth?: ShopGrowthSaveState;
  dex?: DexState;
  pitzBalance?: number;
  inventory?: Record<string, number>;
  ownedIngredientIds?: readonly string[];
}): GameState {
  return createInitialGameState(
    options.dex ?? dexOf(["margherita"]),
    options.ownedIngredientIds ?? STARTER_INGREDIENT_IDS,
    options.pitzBalance ?? 100,
    options.inventory ?? EMPTY_INVENTORY,
    [],
    [],
    {},
    {},
    undefined,
    [],
    {},
    EMPTY_SHOP_PROGRESS,
    null,
    options.shopGrowth ?? DEFAULT_SHOP_GROWTH_SAVE,
    undefined,
    options.shopScaleEnabled,
  );
}

/** Walks a PREPARE round through DOUGH -> SAUCE -> CHEESE -> TOPPING -> BAKE -> CONFIRM_BAKE for Margherita. */
function cookAndBakeMargherita(start: GameState, opts: { roundId?: string; now?: number } = {}): GameState {
  let s = start;
  s = gameReducer(s, { type: "CONFIRM_MAKING_STEP", now: 1 }); // DOUGH -> SAUCE
  s = gameReducer(s, { type: "APPLY_SAUCE", ingredientId: "tomato-sauce", x: 50, y: 50 });
  s = gameReducer(s, { type: "CONFIRM_MAKING_STEP", now: 2 }); // SAUCE -> CHEESE
  s = gameReducer(s, { type: "PLACE_TOPPING", ingredientId: "mozzarella", x: 40, y: 40 });
  s = gameReducer(s, { type: "PLACE_TOPPING", ingredientId: "mozzarella", x: 60, y: 40 });
  s = gameReducer(s, { type: "PLACE_TOPPING", ingredientId: "mozzarella", x: 50, y: 60 });
  s = gameReducer(s, { type: "CONFIRM_MAKING_STEP", now: 3 }); // CHEESE -> TOPPING
  s = gameReducer(s, { type: "PLACE_TOPPING", ingredientId: "basil", x: 45, y: 50 });
  s = gameReducer(s, { type: "PLACE_TOPPING", ingredientId: "basil", x: 55, y: 50 });
  s = gameReducer(s, { type: "START_BAKE", now: 4 });
  return gameReducer(s, {
    type: "CONFIRM_BAKE",
    value: 70,
    now: opts.now ?? 5,
    ...(opts.roundId ? { roundId: opts.roundId } : {}),
  });
}

describe("P1-b reducer & startup: flag OFF keeps exact legacy behavior", () => {
  it("does not grant, refill, consume, or purchase starters while SHOP_SCALE_ENABLED is OFF", () => {
    resetSaveDiagnosticsForTests();
    resetSaveSessionsForTests();
    const s = memoryStorage();
    const boot = buildStartup(s, { shopScaleEnabled: false, regularsEnabled: false });
    expect(boot.state.shopScaleEnabled).toBe(false);
    expect(boot.starterInitialGrantNotice).toBe(false);
    expect(boot.state.shopGrowth?.grants).toBeUndefined();
    expect(boot.state.shopGrowth?.starterLedger).toBeUndefined();

    // Baking a GUIDED Margherita does not touch starterLedger.
    const started = gameReducer(makeState({ shopScaleEnabled: false }), { type: "BEGIN_PREPARE", now: 0 });
    const baked = cookAndBakeMargherita(started);
    expect(baked.shopGrowth?.starterLedger).toBeUndefined();
    expect(baked.inventory).not.toHaveProperty("tomato-sauce");

    // RESTOCK_INGREDIENT on starter is a no-op when OFF.
    const restocked = gameReducer(started, { type: "RESTOCK_INGREDIENT", ingredientId: "mozzarella" });
    expect(restocked).toBe(started);
  });
});

describe("P1-b startup: initial grant (Q-2b / Q-2c / Q-12) & auto-refill", () => {
  it("grants 1 pack once on new save (no notice) and on existing save (with once-only notice), and refills across 3h boundary", () => {
    resetSaveDiagnosticsForTests();
    resetSaveSessionsForTests();
    const t0 = jstMs(2026, 12, 9, 12, 10);

    // 1) New save (dex empty): receives 1 pack each, starterInitialGrantNotice = false.
    const freshStorage = memoryStorage();
    const newBoot = buildStartup(freshStorage, { shopScaleEnabled: true, now: t0 });
    expect(newBoot.starterInitialGrantNotice).toBe(false);
    expect(newBoot.state.shopGrowth?.grants).toEqual([STARTER_INITIAL_GRANT_ID]);
    expect(starterStockMapOf(newBoot.state.shopGrowth)).toEqual({
      "tomato-sauce": 10,
      mozzarella: 30,
      basil: 20,
    });

    // 2) Existing save (dex has margherita, no starter-initial yet): receives 1 pack + once-only notice = true.
    resetSaveSessionsForTests();
    const existingSave = { ...createDefaultSave(), dex: dexOf(["margherita"]), pitzBalance: 100 };
    const existingStorage = memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify(existingSave) });
    const existingBoot = buildStartup(existingStorage, { shopScaleEnabled: true, now: t0 });
    expect(existingBoot.starterInitialGrantNotice).toBe(true);
    expect(starterStockMapOf(existingBoot.state.shopGrowth)).toEqual({
      "tomato-sauce": 10,
      mozzarella: 30,
      basil: 20,
    });

    // Persist and reload: notice is false (once-only), and consuming + reloading after 3h tops back up to 1 pack!
    const spentGrowth: ShopGrowthSaveState = {
      ...existingBoot.state.shopGrowth!,
      starterLedger: { "tomato-sauce": { in: 10, out: 10 }, mozzarella: { in: 30, out: 25 }, basil: { in: 20, out: 20 } },
    };
    persistProgress(progressionSnapshotOf({ ...existingBoot.state, shopGrowth: spentGrowth }, undefined), existingStorage);
    expect(loadSave(existingStorage).inventory).not.toHaveProperty("tomato-sauce");

    resetSaveSessionsForTests();
    const sameSlotReload = buildStartup(existingStorage, { shopScaleEnabled: true, now: t0 + 30 * 60_000 });
    expect(sameSlotReload.starterInitialGrantNotice).toBe(false);
    expect(starterStockOf(sameSlotReload.state.shopGrowth, "tomato-sauce")).toBe(0);

    resetSaveSessionsForTests();
    const nextSlotReload = buildStartup(existingStorage, { shopScaleEnabled: true, now: t0 + STARTER_REFILL_INTERVAL_MS });
    expect(nextSlotReload.starterInitialGrantNotice).toBe(false);
    expect(starterStockMapOf(nextSlotReload.state.shopGrowth)).toEqual({
      "tomato-sauce": 10,
      mozzarella: 30,
      basil: 20,
    });
  });
});

describe("P1-b reducer: mode-scoped starter consumption (F-7a / C-3), placement gate, market buy & refill", () => {
  it("consumes starters on GUIDED order bake into starterLedger (not inventory) and never double-consumes on R8 settle", () => {
    const t0 = jstMs(2026, 12, 9, 12, 0);
    const growth = applyStarterInitialGrant(DEFAULT_SHOP_GROWTH_SAVE, t0).shopGrowth;
    const base = makeState({ shopScaleEnabled: true, shopGrowth: growth });

    const opened = gameReducer(base, { type: "OPEN_ORDER_BOARD", now: t0 });
    const orderId = opened.orderBoard!.orders[0].id;
    const taking = gameReducer(opened, { type: "TAKE_BOARD_ORDER", orderId, now: t0 });
    expect(taking.roundKind).toBe("GUIDED");
    expect(taking.phase).toBe("PREPARE");

    const baked = cookAndBakeMargherita(taking, { roundId: "r-1", now: t0 + 1000 });
    expect(starterStockMapOf(baked.shopGrowth)).toEqual({
      "tomato-sauce": 9,
      mozzarella: 27,
      basil: 18,
    });
    expect(baked.inventory).not.toHaveProperty("tomato-sauce");
    expect(baked.inventory).not.toHaveProperty("mozzarella");
    expect(baked.inventory).not.toHaveProperty("basil");

    // R8 pending round settlement must NOT consume starters a second time.
    if (baked.pendingRound) {
      const settled = settlePendingRound(baked, baked.pendingRound)!;
      expect(starterStockMapOf(settled.state.shopGrowth)).toEqual({
        "tomato-sauce": 9,
        mozzarella: 27,
        basil: 18,
      });
    }
  });

  it("keeps starters unlimited (and unconsumed) in PRACTICE, FREE_COOK, and LUNCH_RUSH even when starter stock is 0", () => {
    const emptyGrowth: ShopGrowthSaveState = {
      ...DEFAULT_SHOP_GROWTH_SAVE,
      starterLedger: { "tomato-sauce": { in: 10, out: 10 }, mozzarella: { in: 30, out: 30 }, basil: { in: 20, out: 20 } },
    };
    const base = makeState({ shopScaleEnabled: true, shopGrowth: emptyGrowth, pitzBalance: 0 });

    // 1) PRACTICE (SELECT_RECIPE) works at 0 starter stock and does not touch starterLedger.
    const practice = gameReducer(base, { type: "SELECT_RECIPE", recipeId: "margherita", now: 0 });
    expect(practice.roundKind).toBe("PRACTICE");
    expect(practice.phase).toBe("PREPARE");
    const bakedPractice = cookAndBakeMargherita(practice);
    expect(bakedPractice.pizza.sauceIds).toEqual(["tomato-sauce"]);
    expect(bakedPractice.pizza.toppings).toHaveLength(5);
    expect(bakedPractice.shopGrowth).toBe(emptyGrowth);

    // 2) FREE_COOK (START_FREE_COOK) works at 0 starter stock and does not touch starterLedger.
    const freeCook = gameReducer(base, { type: "START_FREE_COOK", now: 0 });
    expect(freeCook.roundKind).toBe("FREE_COOK");
    const bakedFree = cookAndBakeMargherita(freeCook);
    expect(bakedFree.pizza.toppings).toHaveLength(5);
    expect(bakedFree.shopGrowth).toBe(emptyGrowth);

    // 3) LUNCH_RUSH (MISSION_RESET_ORDER) works at 0 starter stock and does not touch starterLedger.
    const lunch = gameReducer(base, { type: "MISSION_RESET_ORDER" });
    expect(lunch.roundKind).toBe("LUNCH_RUSH");
    const lunchPrep = gameReducer(lunch, { type: "BEGIN_PREPARE" });
    expect(lunchPrep.phase).toBe("PREPARE");
    const bakedLunch = cookAndBakeMargherita(lunchPrep);
    expect(bakedLunch.pizza.toppings).toHaveLength(5);
    expect(bakedLunch.shopGrowth).toBe(emptyGrowth);
  });

  it("blocks GUIDED placement at starter stock limit, buys 30-Pitz starter pack, and recovers via CHECK_STARTER_REFILL", () => {
    const t0 = jstMs(2026, 12, 9, 12, 0);
    const lowGrowth: ShopGrowthSaveState = {
      ...DEFAULT_SHOP_GROWTH_SAVE,
      starterLedger: { "tomato-sauce": { in: 10, out: 9 }, mozzarella: { in: 30, out: 27 }, basil: { in: 20, out: 18 } },
      starterRefill: { lastSlot: Math.floor((t0 + 9 * 3600_000) / STARTER_REFILL_INTERVAL_MS) },
      grants: [STARTER_INITIAL_GRANT_ID],
    };
    const base = makeState({ shopScaleEnabled: true, shopGrowth: lowGrowth, pitzBalance: 30 });
    const opened = gameReducer(base, { type: "OPEN_ORDER_BOARD", now: t0 });
    const taking = gameReducer(opened, { type: "TAKE_BOARD_ORDER", orderId: opened.orderBoard!.orders[0].id, now: t0 });

    // Place 3 mozzarella (stock = 3): 4th placement is rejected by the Stock Gate!
    let s = gameReducer(taking, { type: "CONFIRM_MAKING_STEP", now: 1 });
    s = gameReducer(s, { type: "APPLY_SAUCE", ingredientId: "tomato-sauce", x: 50, y: 50 });
    s = gameReducer(s, { type: "CONFIRM_MAKING_STEP", now: 2 });
    s = gameReducer(s, { type: "PLACE_TOPPING", ingredientId: "mozzarella", x: 40, y: 40 });
    s = gameReducer(s, { type: "PLACE_TOPPING", ingredientId: "mozzarella", x: 60, y: 40 });
    s = gameReducer(s, { type: "PLACE_TOPPING", ingredientId: "mozzarella", x: 50, y: 60 });
    const rejected = gameReducer(s, { type: "PLACE_TOPPING", ingredientId: "mozzarella", x: 50, y: 50 });
    expect(rejected.pizza.toppings).toHaveLength(3);
    expect(rejected.placement?.status).toBe("rejected");

    // Buy 1 pack of mozzarella (30 Pitz -> +30 in starterLedger.in, inventory untouched).
    const bought = gameReducer(base, { type: "RESTOCK_INGREDIENT", ingredientId: "mozzarella" });
    expect(bought.pitzBalance).toBe(0);
    expect(starterStockOf(bought.shopGrowth, "mozzarella")).toBe(33);
    expect(bought.inventory).not.toHaveProperty("mozzarella");

    // Drain starters to 0, set Pitz to 0 -> TAKE_BOARD_ORDER rejected; CHECK_STARTER_REFILL at next 3h slot restores!
    const drainedGrowth: ShopGrowthSaveState = {
      ...lowGrowth,
      starterLedger: { "tomato-sauce": { in: 10, out: 10 }, mozzarella: { in: 30, out: 30 }, basil: { in: 20, out: 20 } },
    };
    // P3 (F-5): a board opened while nothing is makeable draws no new orders, so open it while stocked and drain afterwards.
    const stockedBoard = gameReducer(base, { type: "OPEN_ORDER_BOARD", now: t0 });
    const boardAt0: GameState = { ...stockedBoard, shopGrowth: drainedGrowth, pitzBalance: 0 };
    const blockedTake = gameReducer(boardAt0, { type: "TAKE_BOARD_ORDER", orderId: boardAt0.orderBoard!.orders[0].id, now: t0 });
    expect(blockedTake).toBe(boardAt0);

    const refilled = gameReducer(boardAt0, { type: "CHECK_STARTER_REFILL", now: t0 + STARTER_REFILL_INTERVAL_MS });
    expect(refilled.lastStarterRefillNotice).toEqual(["tomato-sauce", "mozzarella", "basil"]);
    expect(starterStockMapOf(refilled.shopGrowth)).toEqual({ "tomato-sauce": 10, mozzarella: 30, basil: 20 });
    const dismissed = gameReducer(refilled, { type: "DISMISS_STARTER_REFILL_NOTICE" });
    expect(dismissed.lastStarterRefillNotice).toBeNull();
    const canTakeNow = gameReducer(dismissed, { type: "TAKE_BOARD_ORDER", orderId: dismissed.orderBoard!.orders[0].id, now: t0 + STARTER_REFILL_INTERVAL_MS });
    expect(canTakeNow.phase).toBe("PREPARE");
  });

  it("gates DINNER_START on starter stock and consumes starters on Dinner CONFIRM_BAKE", () => {
    const mission = getDinnerMission("dm-a")!;
    const fullDex = mission.targetRecipeIds.reduce(
      (dex, id) => registerScoreToDex(dex, id, SAMPLE_SCORE).dex,
      EMPTY_DEX,
    );
    const bigInventory = Object.fromEntries(
      mission.targetRecipeIds.flatMap((id) => getRecipe(id)!.requiredIngredients.map((r) => [r.ingredientId, 99])),
    );
    const ownedAll = [...new Set([...STARTER_INGREDIENT_IDS, ...Object.keys(bigInventory)])];

    // 0 starter stock -> DINNER_START blocked.
    const emptyGrowth: ShopGrowthSaveState = {
      ...DEFAULT_SHOP_GROWTH_SAVE,
      starterLedger: { "tomato-sauce": { in: 10, out: 10 }, mozzarella: { in: 30, out: 30 }, basil: { in: 20, out: 20 } },
    };
    const blockedState = makeState({
      shopScaleEnabled: true,
      shopGrowth: emptyGrowth,
      dex: fullDex,
      inventory: bigInventory,
      ownedIngredientIds: ownedAll,
    });
    const blockedStart = gameReducer(blockedState, { type: "DINNER_START", missionId: "dm-a", minimumStars: 3, now: 1000 });
    expect(blockedStart.dinner).toBeNull();

    // With 1 pack of each starter -> DINNER_START succeeds and baking Margherita consumes starters into starterLedger.
    const fullGrowth = applyStarterInitialGrant(DEFAULT_SHOP_GROWTH_SAVE, jstMs(2026, 12, 9, 12, 0)).shopGrowth;
    const readyState = makeState({
      shopScaleEnabled: true,
      shopGrowth: fullGrowth,
      dex: fullDex,
      inventory: bigInventory,
      ownedIngredientIds: ownedAll,
    });
    const started = gameReducer(readyState, { type: "DINNER_START", missionId: "dm-a", minimumStars: 3, now: 1000 });
    expect(started.dinner).not.toBeNull();
    expect(started.roundKind).toBe("DINNER");

    const baked = cookAndBakeMargherita(started, { now: 2000 });
    expect(starterStockMapOf(baked.shopGrowth)).toEqual({
      "tomato-sauce": 9,
      mozzarella: 27,
      basil: 18,
    });
  });
});

describe("PURCHASE_CART (P2)", () => {
  it("is a no-op while shopScaleEnabled is OFF", () => {
    const s = makeState({ shopScaleEnabled: false, pitzBalance: 500 });
    const next = gameReducer(s, { type: "PURCHASE_CART", lines: [{ ingredientId: "mozzarella", packs: 1 }] });
    expect(next).toBe(s);
  });

  it("buys starter packs in one step: Pitz down, ledger up, inventory untouched; all-or-nothing on insufficient funds", () => {
    const grown = applyStarterInitialGrant(DEFAULT_SHOP_GROWTH_SAVE, jstMs(2026, 12, 10, 12)).shopGrowth;
    const s = makeState({ shopScaleEnabled: true, shopGrowth: grown, pitzBalance: 70 });
    const before = starterStockOf(s.shopGrowth, "mozzarella");
    const ok = gameReducer(s, {
      type: "PURCHASE_CART",
      lines: [
        { ingredientId: "mozzarella", packs: 1 },
        { ingredientId: "basil", packs: 1 },
      ],
    });
    expect(ok.pitzBalance).toBe(10);
    expect(starterStockOf(ok.shopGrowth, "mozzarella")).toBeGreaterThan(before);
    expect(ok.inventory).toBe(s.inventory);
    const tooMuch = gameReducer(s, {
      type: "PURCHASE_CART",
      lines: [
        { ingredientId: "mozzarella", packs: 2 },
        { ingredientId: "basil", packs: 1 },
      ],
    });
    expect(tooMuch).toBe(s);
  });
});
