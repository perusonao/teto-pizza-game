/**
 * Phase 5 (Q11, Issue #901): test support for "is it reached yet?" under the shop model. A material is reached at the reputation the
 * source itself gives it (`materialOpenReputationOf`: its stage's floor, or a later mid-stage arrival), so a technique target is
 * reached at the highest of its items' -- the boundary the technique tests take instead of the legacy ladder step.
 */
import { EMPTY_SHOP_PROGRESS, type ShopProgressState } from "../progression/shopProgress";
import { isReputationTableComplete, REPUTATION_TABLE, type CompleteReputationTable } from "../progression/reputationTable";
import {
  activeShopCatalog,
  catalogChapterOf,
  catalogRecipes,
  isRecipeStageOpenAt,
  materialOpenReputationOf,
  resolveShopModelEntitlement,
} from "../progression/shopProgression";
import { getRecipe, type RecipeId } from "../../data/recipes";

export function productionReputationTable(): CompleteReputationTable {
  if (!isReputationTableComplete(REPUTATION_TABLE)) throw new Error("REPUTATION_TABLE is incomplete");
  return REPUTATION_TABLE;
}

/** A shop progress at `reputation` (nothing else granted). */
export function shopAt(reputation: number): ShopProgressState {
  return { ...EMPTY_SHOP_PROGRESS, reputation };
}

/** The reputation from which every one of `items` is reached under the shop model; `null` if one of them never is. */
export function openReputationOfItems(items: readonly string[]): number | null {
  let open = 0;
  for (const id of items) {
    const at = materialOpenReputationOf(id, productionReputationTable(), activeShopCatalog());
    if (at === null) return null;
    open = Math.max(open, at);
  }
  return open;
}

/**
 * Phase 5 (Q11 wave 2, Issue #901): the reputation from which an adopted recipe can be researched under the shop model -- its
 * stage is open AND every material it needs is reached. `null` for a recipe the catalog does not adopt (K14: never developable).
 */
export function researchOpenReputationOf(recipeId: string): number | null {
  const catalog = activeShopCatalog();
  const chapter = catalogChapterOf(recipeId, catalog);
  const recipe = getRecipe(recipeId as RecipeId);
  if (chapter === null || !recipe) return null;
  const items = openReputationOfItems(recipe.requiredIngredients.map((r) => r.ingredientId));
  if (items === null) return null;
  return Math.max(productionReputationTable().chapterFloors[chapter - 1], items);
}

/** Every adopted recipe whose stage is open at `reputation`, in `RECIPES` order. */
export function openStageRecipeIds(reputation: number): string[] {
  const catalog = activeShopCatalog();
  const floors = productionReputationTable().chapterFloors;
  return catalogRecipes(catalog)
    .filter((r) => isRecipeStageOpenAt(r.id, reputation, floors, catalog))
    .map((r) => r.id);
}

/**
 * Every finite material reached at `reputation`, in the order the shop model unlocks them (its ladder order) -- the order a
 * player who buys each one as it arrives owns them in (the research unlock fact is the last-owned material).
 */
export function reachedFiniteMaterialIds(reputation: number): string[] {
  const shop = shopAt(reputation);
  return [
    ...resolveShopModelEntitlement(
      { ownedIngredientIds: [], unlockedForShopIngredientIds: [], shop },
      productionReputationTable(),
      activeShopCatalog(),
    ).unlockedForShopIngredientIds,
  ];
}
