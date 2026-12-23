import { getIngredient, type Ingredient, type IngredientCategory } from "./ingredients";
import type { Recipe } from "./recipes";

/**
 * Issue #1311 (recurrence of #1305 / #1306 / #1310): the ONE place that turns `Recipe.requiredIngredients` into the list of
 * materials a round talks about. The order card (`orderBoardCardView`), the tray (`trayIngredientsFor` / `finishTrayIngredients`),
 * the cooking steps (`deriveCoreSteps`), the player-facing 見本 (`getPlayerReferencePizza`), the step hint lines (`buildHintLine`)
 * and the stock authority (`recipeStockShortage` through `finiteRequirementNeed`) all read it, so the name, the button and the
 * count of a material can no longer be derived twice and drift apart.
 *
 * Pure data: no state, no UI, imports only the ingredient / recipe catalogs.
 */

/** The PREPARE / FINISH step a material is handled in. `null` for an id the catalog does not know (fails closed elsewhere). */
export type MaterialStep = "SAUCE" | "CHEESE" | "TOPPING" | "FINISH";

export interface RecipeMaterial {
  ingredientId: string;
  /** `undefined` for an unknown id. */
  ingredient: Ingredient | undefined;
  /** The catalog name; the id itself for an unknown id (never an empty label). */
  nameJa: string;
  category: IngredientCategory | null;
  phase: "PRE_BAKE" | "POST_BAKE";
  /** The step whose tray offers it: a POST_BAKE material is a FINISH one, otherwise its category's step. */
  step: MaterialStep | null;
  /** The recipe's own `minCount` (the pieces the 見本 draws). */
  minCount: number;
  /** Units one pizza consumes (`finiteRequirementNeed`): the stock authority's number and the number the order card prints. */
  need: number;
  /** Pieces of this material the 見本 draws (0 for a sauce, which is painted, not counted). */
  pieceCount: number;
}

/**
 * The finite units one pizza of a recipe consumes of `ingredient`: a scatter topping `max(1, minCount)` pieces, a sauce / spread
 * one unit. Moved here from `state/recipeDiscoveryState.ts` (which re-exports it) so every reader shares one definition.
 */
export function finiteRequirementNeed(ingredient: Pick<Ingredient, "placement">, minCount: number): number {
  return ingredient.placement === "scatter" ? Math.max(1, minCount) : 1;
}

const cache = new WeakMap<Recipe, readonly RecipeMaterial[]>();

/** Every material `recipe` requires, in `requiredIngredients` order (the order the 見本, the card and the hints all follow). */
export function recipeMaterials(recipe: Recipe): readonly RecipeMaterial[] {
  const cached = cache.get(recipe);
  if (cached) return cached;
  const list = recipe.requiredIngredients.map(({ ingredientId, minCount, applicationPhase }): RecipeMaterial => {
    const ingredient = getIngredient(ingredientId);
    const phase = applicationPhase === "POST_BAKE" ? "POST_BAKE" : "PRE_BAKE";
    const category = ingredient?.category ?? null;
    return {
      ingredientId,
      ingredient,
      nameJa: ingredient?.nameJa ?? ingredientId,
      category,
      phase,
      step: phase === "POST_BAKE" ? "FINISH" : !category ? null : category === "sauce" ? "SAUCE" : category === "cheese" ? "CHEESE" : "TOPPING",
      minCount,
      need: ingredient ? finiteRequirementNeed(ingredient, minCount) : 1,
      pieceCount: !ingredient || ingredient.category === "sauce" ? 0 : minCount,
    };
  });
  cache.set(recipe, list);
  return list;
}

/** The materials of one category, optionally only the ones handled before the bake. */
export function recipeMaterialsOfCategory(
  recipe: Recipe,
  category: IngredientCategory,
  options: { preBakeOnly?: boolean } = {},
): readonly RecipeMaterial[] {
  return recipeMaterials(recipe).filter((m) => m.category === category && (!options.preBakeOnly || m.phase === "PRE_BAKE"));
}

/** Whether `recipe` names `ingredientId` at all (any phase). */
export function recipeRequiresIngredient(recipe: Recipe, ingredientId: string): boolean {
  return recipeMaterials(recipe).some((m) => m.ingredientId === ingredientId);
}

/**
 * Authoritative required piece counts for every non-sauce material of `recipe`,
 * derived from `recipeMaterials` so order cards, player references, and scoring
 * all read the same single source of truth.
 */
export function recipePieceCountTargets(recipe: Recipe): readonly { ingredientId: string; targetCount: number }[] {
  return recipeMaterials(recipe)
    .filter((m) => m.ingredient !== undefined && m.category !== "sauce")
    .map((m) => ({ ingredientId: m.ingredientId, targetCount: m.pieceCount }));
}

