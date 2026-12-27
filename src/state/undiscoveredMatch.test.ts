import { describe, expect, it } from "vitest";
import { INGREDIENTS } from "../data/ingredients";
import { RECIPES, type RecipeId } from "../data/recipes";
import { openStageReputations } from "../logic/testSupport/shopResearchScene";
import { shopAt } from "../logic/testSupport/shopReach";
import { activeProgressionModel } from "../logic/progression/progressionModel";
import { EMPTY_DEX } from "./dex";
import { createInitialGameState, gameReducer, type GameState } from "./gameReducer";
import { hasPostBakeRequirement } from "./finishEngine";
import { createEmptyPizza, type PizzaState } from "./pizzaState";
import { atBake, referencePizzaFor } from "./testSupport/confirmBakeMatrix";
import { discoveredDex } from "./testSupport/guidedRound";
import { walkPostBakeToResult } from "./testSupport/postBakeFlow";
import { MID_BAKE } from "./testSupport/trialNotebookFlow";
import { matchesUndiscoveredRecipe } from "./undiscoveredMatch";

const ALL_IDS = INGREDIENTS.map((i) => i.id);
const STOCK = Object.fromEntries(INGREDIENTS.filter((i) => i.unlockCondition).map((i) => [i.id, 99]));
const TOP = Math.max(...openStageReputations());

function freeRound(pizza: PizzaState, dex = EMPTY_DEX, reputation = TOP): GameState {
  const started = gameReducer(createInitialGameState(dex, ALL_IDS, 0, STOCK), { type: "START_FREE_COOK" });
  return { ...started, shop: shopAt(reputation), pizza };
}

const margherita = referencePizzaFor("margherita");

describe("matchesUndiscoveredRecipe (oven glow)", () => {
  it("is on for a pizza that matches an undiscovered recipe", () => {
    expect(matchesUndiscoveredRecipe(freeRound(margherita))).toBe(true);
  });

  it("is off once that recipe is discovered", () => {
    expect(matchesUndiscoveredRecipe(freeRound(margherita, discoveredDex(["margherita"])))).toBe(false);
  });

  it("is off for an empty pizza, a partial one and one with an extra ingredient", () => {
    const sauceOnly = { ...margherita, toppings: [] };
    const extra = { ...margherita, toppings: [...margherita.toppings, { id: "x", ingredientId: "egg", x: 50, y: 50 }] };
    for (const pizza of [createEmptyPizza(), sauceOnly, extra]) {
      expect(matchesUndiscoveredRecipe(freeRound(pizza))).toBe(false);
    }
  });

  it("is off while the sauce is too thin to be recorded", () => {
    const thin = { ...margherita, sauceDeposits: margherita.sauceDeposits?.slice(0, 1) };
    expect(matchesUndiscoveredRecipe(freeRound(thin))).toBe(false);
  });

  it("is off outside a menu-development PREPARE", () => {
    const base = freeRound(margherita);
    for (const other of [
      { ...base, phase: "BAKE" as const },
      { ...base, phase: "RESULT" as const },
      { ...base, freeCook: false },
      { ...base, isMissionRound: true },
    ]) {
      expect(matchesUndiscoveredRecipe(other)).toBe(false);
    }
    expect(matchesUndiscoveredRecipe(atBake("guided", "margherita"))).toBe(false);
  });

  it("follows the sear the recipe needs", () => {
    const salsiccia = freeRound(referencePizzaFor("salsiccia"));
    expect(matchesUndiscoveredRecipe(salsiccia)).toBe(false);
    expect(matchesUndiscoveredRecipe({ ...salsiccia, searedLook: { sausage: 0.5 } })).toBe(true);
  });

  it("does not change the state it reads", () => {
    const state = freeRound(margherita);
    const before = JSON.stringify(state);
    matchesUndiscoveredRecipe(state);
    expect(JSON.stringify(state)).toBe(before);
  });

  it("stays off for a recipe whose stage is not open, and is on once it opens", () => {
    const progression = activeProgressionModel();
    const closed = RECIPES.filter((r) => !hasPostBakeRequirement(r) && !progression.isRecipeStageOpen(r.id, { dex: EMPTY_DEX, shop: shopAt(0) }));
    const open = closed.filter((r) => matchesUndiscoveredRecipe(freeRound(referencePizzaFor(r.id as RecipeId))));
    expect(open.length).toBeGreaterThan(0);
    for (const r of closed) {
      expect(matchesUndiscoveredRecipe(freeRound(referencePizzaFor(r.id as RecipeId), EMPTY_DEX, 0)), r.id).toBe(false);
    }
  });

  it("agrees with what the bake then does, for every recipe", () => {
    let lit = 0;
    for (const recipe of RECIPES) {
      const state = freeRound(referencePizzaFor(recipe.id as RecipeId));
      const glow = matchesUndiscoveredRecipe(state);
      const atOven = gameReducer(state, { type: "START_BAKE" });
      const baked = walkPostBakeToResult(gameReducer(atOven, { type: "CONFIRM_BAKE", value: MID_BAKE }));
      expect(baked.phase, recipe.id).toBe("RESULT");
      const registered = gameReducer(baked, { type: "REGISTER_TO_DEX" });
      expect(registered.dex.some((e) => e.discovered), recipe.id).toBe(glow);
      if (glow) lit += 1;
    }
    expect(lit).toBeGreaterThan(0);
  });
});
