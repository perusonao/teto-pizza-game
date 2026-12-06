/**
 * Phase 5 (Q11 wave 2, Issue #901): a GameState in which one adopted recipe is the shop model's only research entry -- the
 * stage that holds it is open and every material it needs is reached (`researchOpenReputationOf`), every finite material
 * reached at that reputation is owned and stocked, and every other recipe of an open stage is already developed. The legacy
 * suites built the same state from the discovery ladder ("step N's key recipe, the earlier keys discovered").
 */
import { getIngredient, INGREDIENTS, STARTER_INGREDIENT_IDS } from "../../data/ingredients";
import { getRecipe, type RecipeId } from "../../data/recipes";
import { researchCohortLetters } from "../../logic/discovery/researchEntry";
import { activeShopCatalog, catalogRecipes } from "../../logic/progression/shopProgression";
import {
  openStageRecipeIds,
  productionReputationTable,
  reachedFiniteMaterialIds,
  researchOpenReputationOf,
  shopAt,
} from "../../logic/testSupport/shopReach";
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

/** The material a recipe's research card names: its finite material owned last (`owned` order), or `null` if one is not owned. */
export function lastOwnedFiniteOf(recipeId: string, owned: readonly string[]): string | null {
  const recipe = getRecipe(recipeId as RecipeId);
  if (!recipe) return null;
  let last: string | null = null;
  for (const { ingredientId } of recipe.requiredIngredients) {
    if (!getIngredient(ingredientId)?.unlockCondition) continue;
    if (!owned.includes(ingredientId)) return null;
    if (last === null || owned.indexOf(ingredientId) > owned.indexOf(last)) last = ingredientId;
  }
  return last;
}

export interface ShopResearchCohort {
  /** The material every member's card names. */
  unlockId: string;
  /** The members in letter order (A, B, ...). */
  members: string[];
  /** The reputation from which every member can be researched. */
  reputation: number;
}

/**
 * Every research cohort of the adopted catalog (2+ recipes whose cards name the same material), the members in letter order.
 * The letters are the production assignment (`researchCohortLetters`) over every material the shop model sells, bought in its order.
 */
export function shopResearchCohorts(): ShopResearchCohort[] {
  const top = Math.max(...openStageReputations());
  const owned = [...STARTER_INGREDIENT_IDS, ...reachedFiniteMaterialIds(top)];
  const letters = researchCohortLetters(owned, catalogRecipes(activeShopCatalog()));
  const byUnlock = new Map<string, string[]>();
  for (const recipeId of letters.keys()) {
    const unlock = lastOwnedFiniteOf(recipeId, owned);
    if (unlock === null) continue;
    byUnlock.set(unlock, [...(byUnlock.get(unlock) ?? []), recipeId]);
  }
  return [...byUnlock.entries()]
    .map(([unlockId, members]) => ({
      unlockId,
      members: members.sort((a, b) => (letters.get(a)! < letters.get(b)! ? -1 : 1)),
      reputation: Math.max(...members.map(shopResearchReputation)),
    }))
    .sort((a, b) => a.reputation - b.reputation || b.members.length - a.members.length);
}

/** A GameState in which exactly `cohort`'s members (minus `alsoDiscovered`) are the research entries. */
export function shopCohortState(cohort: ShopResearchCohort, alsoDiscovered: readonly string[] = []): GameState {
  const finite = reachedFiniteMaterialIds(cohort.reputation);
  const owned = [...STARTER_INGREDIENT_IDS, ...finite];
  const members = new Set(cohort.members);
  const dex = discoveredDex([...openStageRecipeIds(cohort.reputation).filter((id) => !members.has(id)), ...alsoDiscovered]);
  const base = createInitialGameState(dex, owned, 1000, {}, [], finite);
  return { ...base, shop: shopAt(cohort.reputation), inventory: Object.fromEntries(finite.map((id) => [id, 10])) };
}

function openStageReputations(): number[] {
  return [...productionReputationTable().chapterFloors];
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

/** Whether the shop catalog adopts `recipeId`. */
export function isAdoptedRecipe(recipeId: string): boolean {
  return catalogRecipes(activeShopCatalog()).some((r) => r.id === recipeId);
}
