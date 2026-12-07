/**
 * Phase 5 (Q11 wave 2, Issue #901): the shop model's research scenes as plain data -- which reputation opens a recipe's research,
 * which recipes are developed beside it, which materials are owned, and the research cohorts. Pure: no reducer, no save code,
 * no Vite env, so the Vitest seeds (`src/state/testSupport/shopResearch.ts`) and the e2e saves (`e2e/support/shopResearchSave.ts`)
 * build the same scene from one derivation.
 */
import { getIngredient, STARTER_INGREDIENT_IDS } from "../../data/ingredients";
import { getRecipe, type RecipeId } from "../../data/recipes";
import { researchCohortLetters } from "../discovery/researchEntry";
import { activeShopCatalog, catalogRecipes } from "../progression/shopProgression";
import { openStageRecipeIds, productionReputationTable, reachedFiniteMaterialIds, researchOpenReputationOf } from "./shopReach";

export interface ShopResearchSceneOptions {
  /** Recipes left undeveloped besides the target (default none). */
  alsoUndiscovered?: readonly string[];
  /** Reputation to use instead of the derived one (must open the target's stage and reach its materials). */
  reputation?: number;
}

/** A shop-model research scene: the reputation, the finite materials reached there (all owned), and the developed recipes. */
export interface ShopResearchScene {
  reputation: number;
  finite: string[];
  owned: string[];
  discovered: string[];
}

export function shopResearchReputation(targetId: string): number {
  const reputation = researchOpenReputationOf(targetId);
  if (reputation === null) throw new Error(`${targetId} is not developable under the shop model`);
  return reputation;
}

/** The recipes developed in `shopResearchState(targetId)`: every recipe of an open stage except the target. */
export function shopResearchDiscovered(targetId: string, options: ShopResearchSceneOptions = {}): string[] {
  const reputation = options.reputation ?? shopResearchReputation(targetId);
  const skip = new Set([targetId, ...(options.alsoUndiscovered ?? [])]);
  return openStageRecipeIds(reputation).filter((id) => !skip.has(id));
}

/** The scene of `shopResearchState(targetId)`: `targetId` is the only research entry (besides `alsoUndiscovered`). */
export function shopResearchScene(targetId: string, options: ShopResearchSceneOptions = {}): ShopResearchScene {
  const reputation = options.reputation ?? shopResearchReputation(targetId);
  const finite = reachedFiniteMaterialIds(reputation);
  return { reputation, finite, owned: [...STARTER_INGREDIENT_IDS, ...finite], discovered: shopResearchDiscovered(targetId, { ...options, reputation }) };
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

/** The scene of `shopCohortState(cohort)`: exactly `cohort`'s members (minus `alsoDiscovered`) are the research entries. */
export function shopCohortScene(cohort: ShopResearchCohort, alsoDiscovered: readonly string[] = []): ShopResearchScene {
  const finite = reachedFiniteMaterialIds(cohort.reputation);
  const members = new Set(cohort.members);
  return {
    reputation: cohort.reputation,
    finite,
    owned: [...STARTER_INGREDIENT_IDS, ...finite],
    discovered: [...openStageRecipeIds(cohort.reputation).filter((id) => !members.has(id)), ...alsoDiscovered],
  };
}

export function openStageReputations(): number[] {
  return [...productionReputationTable().chapterFloors];
}

/** Whether the shop catalog adopts `recipeId`. */
export function isAdoptedRecipe(recipeId: string): boolean {
  return catalogRecipes(activeShopCatalog()).some((r) => r.id === recipeId);
}
