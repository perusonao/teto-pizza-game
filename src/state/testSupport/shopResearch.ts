/**
 * Phase 5 (Q11 wave 2, Issue #901): a GameState in which one adopted recipe is the shop model's only research entry -- the
 * stage that holds it is open and every material it needs is reached (`researchOpenReputationOf`), every finite material
 * reached at that reputation is owned and stocked, and every other recipe of an open stage is already developed. The legacy
 * suites built the same state from the discovery ladder ("step N's key recipe, the earlier keys discovered").
 */
import { getIngredient, STARTER_INGREDIENT_IDS } from "../../data/ingredients";
import { openStageRecipeIds, reachedFiniteMaterialIds, researchOpenReputationOf, shopAt } from "../../logic/testSupport/shopReach";
import { createInitialGameState, type GameState } from "../gameReducer";
import { discoveredDex } from "./guidedRound";

export interface ShopResearchOptions {
  /** Stock of each finite material (default 10). */
  stock?: (ingredientId: string) => number;
  pitzBalance?: number;
  /** Recipes left undeveloped besides the target (default none). */
  alsoUndiscovered?: readonly string[];
  /** Reputation to use instead of the derived one (must open the target's stage and reach its materials). */
  reputation?: number;
}

export function shopResearchReputation(targetId: string): number {
  const reputation = researchOpenReputationOf(targetId);
  if (reputation === null) throw new Error(`${targetId} is not developable under the shop model`);
  return reputation;
}

/** The recipes developed in `shopResearchState(targetId)`: every recipe of an open stage except the target. */
export function shopResearchDiscovered(targetId: string, options: ShopResearchOptions = {}): string[] {
  const reputation = options.reputation ?? shopResearchReputation(targetId);
  const skip = new Set([targetId, ...(options.alsoUndiscovered ?? [])]);
  return openStageRecipeIds(reputation).filter((id) => !skip.has(id));
}

export function shopResearchState(targetId: string, options: ShopResearchOptions = {}): GameState {
  const reputation = options.reputation ?? shopResearchReputation(targetId);
  const finite = reachedFiniteMaterialIds(reputation);
  const owned = [...STARTER_INGREDIENT_IDS, ...finite];
  const base = createInitialGameState(discoveredDex(shopResearchDiscovered(targetId, { ...options, reputation })), owned, options.pitzBalance ?? 1000, {}, [], finite);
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
