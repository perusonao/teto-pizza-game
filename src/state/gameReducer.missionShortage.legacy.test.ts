import "../test/legacyProgression";
// Phase 5 Q11 (Issue #901): moved verbatim from ./gameReducer.missionShortage.test.ts. These cases need a state with nothing cookable on the
// menu, which the shop model cannot produce (its first menu is always on the menu and cookable from the unlimited starters), so they
// stay legacy-pinned until the Owner decides whether they have a shop counterpart; they are not deleted.
import { afterEach, describe, expect, it, vi } from "vitest";
import { createInitialGameState, gameReducer, type GameState } from "./gameReducer";
import { getDexEntry, type DexState } from "./dex";
import { getRecipe, type RecipeId } from "../data/recipes";
import { findOrderForRecipe } from "../data/orders";
import { getIngredient, STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { getCookingProfile } from "../data/cookingProfiles";
import { buildIdealSauceFixture, getReferencePizza } from "../data/referencePizza";
import { createCutState } from "../logic/cut/state";
import { createEmptyPizza, type PizzaState } from "./pizzaState";
import { canStartLunchRush } from "../mission/lunchRush";
import type { InventoryState } from "./inventory";
import { discoveredDex } from "./testSupport/guidedRound";
import { walkPostBakeToResult } from "./testSupport/postBakeFlow";

const finiteOf = (id: RecipeId) =>
  getRecipe(id)!
    .requiredIngredients.map((q) => q.ingredientId)
    .filter((i) => !!getIngredient(i)?.unlockCondition);

/** A save with `recipeIds` discovered, every finite material they need OWNED, and `inventory`. */
function saveState(recipeIds: readonly RecipeId[], inventory: InventoryState, dex?: DexState): GameState {
  const owned = [...new Set([...STARTER_INGREDIENT_IDS, ...recipeIds.flatMap((id) => finiteOf(id))])];
  return createInitialGameState(dex ?? discoveredDex(recipeIds), owned, 120, inventory);
}

function missionOrder(state: GameState, recipeId: RecipeId, soldOut: readonly string[] = []): GameState {
  const cookingProfile = getCookingProfile(recipeId);
  return {
    ...state,
    phase: "ORDER",
    recipe: getRecipe(recipeId)!,
    order: findOrderForRecipe(recipeId)!,
    cookingProfile,
    cutState: createCutState(cookingProfile.cutConfig),
    pizza: createEmptyPizza(),
    score: null,
    completion: null,
    freeCook: false,
    isMissionRound: true,
    missionSoldOutRecipeIds: soldOut,
  };
}

function idealPizzaFor(recipeId: RecipeId): PizzaState {
  const reference = getReferencePizza(recipeId)!;
  const recipe = getRecipe(recipeId)!;
  return {
    ...createEmptyPizza(),
    sauceIds: [reference.sauce!.ingredientId],
    sauceDeposits: buildIdealSauceFixture(),
    toppings: reference.pieceGroups.flatMap((g, gi) =>
      g.positions.map((p, i) => ({ id: `${recipeId}-${gi}-${i}`, ingredientId: g.ingredientId, ...p })),
    ),
    bakeResult: Math.round((recipe.bakeTarget.start + recipe.bakeTarget.end) / 2),
  };
}

function serveCurrentOrder(state: GameState): GameState {
  const prepared = gameReducer(state, { type: "BEGIN_PREPARE" });
  expect(prepared.phase).toBe("PREPARE");
  const pizza = idealPizzaFor(prepared.recipe.id as RecipeId);
  let s = gameReducer({ ...prepared, pizza }, { type: "START_BAKE" });
  s = gameReducer(s, { type: "CONFIRM_BAKE", value: pizza.bakeResult! });
  return walkPostBakeToResult(s);
}

function expectSameProgression(before: GameState, after: GameState) {
  expect(after.dex).toBe(before.dex);
  expect(after.inventory).toBe(before.inventory);
  expect(after.pitzBalance).toBe(before.pitzBalance);
  expect(after.ownedIngredientIds).toBe(before.ownedIngredientIds);
  expect(after.unlockedForShopIngredientIds).toBe(before.unlockedForShopIngredientIds);
  expect(after.discoveryHintPurchases).toBe(before.discoveryHintPurchases);
  expect(after.lastClaimedMissionRunId).toBe(before.lastClaimedMissionRunId);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Lunch Rush pool helpers", () => {
  it("H: nothing cookable -> Lunch Rush cannot start", () => {
    expect(canStartLunchRush(saveState(["bismarck"], { egg: 0 }))).toBe(false);
    expect(canStartLunchRush(createInitialGameState())).toBe(false); // Dex 0
  });
});

describe("MISSION_SKIP_ORDER", () => {
  it("H: with nothing cookable left, only the SOLD OUT set changes -- no Free Cooking, no PREPARE", () => {
    // Defensive: a cookable pool that empties between the draw and the skip (not reachable in
    // play -- stock never changes at ORDER -- but the reducer must still stay closed).
    const order = missionOrder(saveState(["bismarck", "genovese"], { egg: 0, pesto: 0 }), "bismarck");
    const after = gameReducer(order, { type: "MISSION_SKIP_ORDER", recipeId: "bismarck" });
    expect(after.phase).toBe("ORDER");
    expect(after.recipe.id).toBe("bismarck");
    expect(after.freeCook).toBe(false);
    expect(after.isMissionRound).toBe(true);
    expect(after.missionSoldOutRecipeIds).toEqual(["bismarck"]);
    expectSameProgression(order, after);
    expect(gameReducer(after, { type: "BEGIN_PREPARE" })).toBe(after);
  });
});

describe("D/H: stock used up during a run", () => {
  it("H: serving the last cookable pizza keeps the round at RESULT (registered) -- no Free Cooking, no PREPARE", () => {
    const order = missionOrder(saveState(["bismarck", "genovese"], { egg: 1, pesto: 0 }), "bismarck");
    const served = serveCurrentOrder(order);
    const next = gameReducer(served, { type: "MISSION_NEXT_ORDER" });
    expect(next.phase).toBe("RESULT");
    expect(next.recipe.id).toBe("bismarck");
    expect(next.freeCook).toBe(false);
    expect(next.isMissionRound).toBe(true);
    expect(getDexEntry(next.dex, "bismarck")?.timesMade).toBe(1); // the served pizza registered once
    expect(canStartLunchRush(next)).toBe(false);
    expect(gameReducer(next, { type: "BEGIN_PREPARE" })).toBe(next);
  });

  it("H: a new run with nothing cookable is refused (state unchanged, never a Free Cooking round)", () => {
    const none = saveState(["bismarck"], { egg: 0 });
    expect(gameReducer(none, { type: "MISSION_RESET_ORDER" })).toBe(none);
  });
});
