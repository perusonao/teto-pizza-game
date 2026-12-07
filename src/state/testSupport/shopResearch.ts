/**
 * Phase 5 (Q11 wave 2, Issue #901): a GameState in which one adopted recipe is the shop model's only research entry -- the
 * stage that holds it is open and every material it needs is reached (`researchOpenReputationOf`), every finite material
 * reached at that reputation is owned and stocked, and every other recipe of an open stage is already developed. The legacy
 * suites built the same state from the discovery ladder ("step N's key recipe, the earlier keys discovered").
 */
import { getIngredient, INGREDIENTS, STARTER_INGREDIENT_IDS } from "../../data/ingredients";
import { openStageRecipeIds, reachedFiniteMaterialIds, shopAt } from "../../logic/testSupport/shopReach";
import {
  openStageReputations,
  shopCohortScene,
  shopResearchScene,
  type ShopResearchCohort,
  type ShopResearchSceneOptions,
} from "../../logic/testSupport/shopResearchScene";
import { createInitialGameState, type GameState } from "../gameReducer";
import { discoveredDex } from "./guidedRound";

// The scene derivation itself is pure data (../../logic/testSupport/shopResearchScene.ts, shared with the e2e saves).
export {
  isAdoptedRecipe,
  lastOwnedFiniteOf,
  shopResearchCohorts,
  shopResearchDiscovered,
  shopResearchReputation,
  type ShopResearchCohort,
} from "../../logic/testSupport/shopResearchScene";

export interface ShopResearchOptions extends ShopResearchSceneOptions {
  /** Stock of each finite material (default 10). */
  stock?: (ingredientId: string) => number;
  pitzBalance?: number;
}

export function shopResearchState(targetId: string, options: ShopResearchOptions = {}): GameState {
  const { reputation, finite, owned, discovered } = shopResearchScene(targetId, options);
  const base = createInitialGameState(discoveredDex(discovered), owned, options.pitzBalance ?? 1000, {}, [], finite);
  const stock = options.stock ?? (() => 10);
  return {
    ...base,
    shop: shopAt(reputation),
    inventory: Object.fromEntries(owned.filter((id) => !!getIngredient(id)?.unlockCondition).map((id) => [id, stock(id)])),
  };
}

/**
 * A GameState at `reputation` (default: the first launch's stage) whose research pool is exactly `size` adopted recipes of the
 * open stages: every reached material owned and stocked, every other open-stage recipe developed. Throws when the open stages
 * hold fewer than `size` undeveloped recipes besides margherita.
 */
export function shopPoolState(size: number, reputation = 0): GameState {
  const others = openStageRecipeIds(reputation).filter((id) => id !== "margherita");
  if (others.length < size) throw new Error(`only ${others.length} recipes open at ${reputation}`);
  const finite = reachedFiniteMaterialIds(reputation);
  const owned = [...STARTER_INGREDIENT_IDS, ...finite];
  const dex = discoveredDex(["margherita", ...others.slice(size)]);
  const base = createInitialGameState(dex, owned, 1000, {}, [], finite);
  return { ...base, shop: shopAt(reputation), inventory: Object.fromEntries(finite.map((id) => [id, 10])) };
}

/** A GameState in which exactly `cohort`'s members (minus `alsoDiscovered`) are the research entries. */
export function shopCohortState(cohort: ShopResearchCohort, alsoDiscovered: readonly string[] = []): GameState {
  const { reputation, finite, owned, discovered } = shopCohortScene(cohort, alsoDiscovered);
  const base = createInitialGameState(discoveredDex(discovered), owned, 1000, {}, [], finite);
  return { ...base, shop: shopAt(reputation), inventory: Object.fromEntries(finite.map((id) => [id, 10])) };
}

/**
 * K14 (Owner 2026-12-06, (a)): a recipe outside the adopted catalog stays undevelopable under the shop model. The strongest
 * scene for that check: every stage open, EVERY finite material owned and stocked (even the ones the shop never sells), and
 * nothing developed but margherita.
 */
export function shopEverythingOwnedState(): GameState {
  const top = Math.max(...openStageReputations());
  const finite = INGREDIENTS.filter((i) => !!i.unlockCondition).map((i) => i.id);
  const owned = [...STARTER_INGREDIENT_IDS, ...finite];
  const base = createInitialGameState(discoveredDex(["margherita"]), owned, 1000, {}, [], finite);
  return { ...base, shop: shopAt(top), inventory: Object.fromEntries(finite.map((id) => [id, 10])) };
}

