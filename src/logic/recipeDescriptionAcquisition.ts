/**
 * Issue #945 (slice 0, pure core): which undiscovered recipe's full description does an achievement hand out?
 *
 * Pure and read-only. It NEVER changes discovery (exact match stays the only way to discover), scoring or the save.
 * Nothing calls it yet: persisting "this description is acquired" needs a new save field (a save-format change),
 * which is an Owner decision recorded in the PR body — so this module is dormant until that is decided.
 *
 * Issue rules implemented here:
 * - Pool = recipes that are NOT acquired, NOT discovered, and whose stage is open (`isOpen`, injected: the meaning of
 *   「開いている段階」 is an open question). So "nothing happens because of a duplicate" cannot occur.
 * - Prefer kin of the dish just made (shared required ingredients, Jaccard); ties break by catalog order, so the
 *   result is deterministic (no RNG, nothing to reroll).
 * - `mysteryLock` recipes are never in the pool (their description stays hidden by the P7 mask rules).
 * - Empty pool -> `{ kind: "fallback" }`; the small substitute reward (amount / currency) is an Owner decision.
 */
import type { Recipe } from "../data/recipes";

/** Structural subset of `Recipe` (string id so tests and callers need no `RecipeId` cast). */
export interface RecipeLike {
  id: string;
  requiredIngredients: Recipe["requiredIngredients"];
  mysteryLock?: boolean;
}

export type DescriptionRewardPick =
  | { kind: "description"; recipeId: string }
  | { kind: "fallback" };

export interface DescriptionRewardInput {
  /** Catalog in its canonical order (used for the tie-break). */
  recipes: readonly RecipeLike[];
  discoveredIds: ReadonlySet<string>;
  acquiredIds: ReadonlySet<string>;
  /** Is this recipe's stage open? Injected until the Owner defines 「開いている段階」. */
  isOpen: (recipeId: string) => boolean;
  /** The recipe the player just made / the order's recipe; absent = no kin preference (catalog order). */
  sourceRecipeId?: string;
}

function ingredientSet(recipe: Pick<RecipeLike, "requiredIngredients">): Set<string> {
  return new Set(recipe.requiredIngredients.map((r) => r.ingredientId));
}

/** Jaccard similarity of two recipes' required-ingredient sets (0 when both are empty). */
export function recipeKinship(
  a: Pick<RecipeLike, "requiredIngredients">,
  b: Pick<RecipeLike, "requiredIngredients">,
): number {
  const sa = ingredientSet(a);
  const sb = ingredientSet(b);
  let shared = 0;
  for (const id of sa) if (sb.has(id)) shared += 1;
  const union = sa.size + sb.size - shared;
  return union === 0 ? 0 : shared / union;
}

/** Candidate recipe ids for a description reward, in catalog order. */
export function descriptionRewardPool(input: DescriptionRewardInput): string[] {
  return input.recipes
    .filter(
      (r) =>
        !r.mysteryLock &&
        !input.discoveredIds.has(r.id) &&
        !input.acquiredIds.has(r.id) &&
        input.isOpen(r.id),
    )
    .map((r) => r.id);
}

export function pickDescriptionReward(input: DescriptionRewardInput): DescriptionRewardPick {
  const pool = new Set(descriptionRewardPool(input));
  if (pool.size === 0) return { kind: "fallback" };
  const source = input.sourceRecipeId
    ? input.recipes.find((r) => r.id === input.sourceRecipeId)
    : undefined;
  let best: { id: string; score: number } | null = null;
  for (const r of input.recipes) {
    if (!pool.has(r.id)) continue;
    const score = source ? recipeKinship(source, r) : 0;
    if (best === null || score > best.score) best = { id: r.id, score };
  }
  return { kind: "description", recipeId: best!.id };
}
