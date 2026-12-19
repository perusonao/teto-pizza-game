/**
 * Phase 4 UI P7 (shop model Dex): mask unrevealed ingredient names in an undiscovered recipe's description.
 *
 * Rules (Owner 2026-11-30):
 * - Masked per recipe from existing reveal state (shop hints + carried-over Pitz/legacy hints + Research Entry unlock fact).
 *   Never alters discovery, reveal or save logic.
 * - Longest-match priority across all catalog ingredient names and `descriptionAliases`, so a shorter ingredient name
 *   (e.g. 「トマト」) never partially replaces a longer ingredient name (e.g. 「トマトソース」) when the longer one is
 *   revealed or is not one of the recipe's required ingredients.
 * - Fixed 3-character placeholder 「？？？」 so ingredient name length never leaks.
 * - Primary proposals (Owner confirmation items in the Result Report):
 *   (a) Negative statements about absent ingredients (e.g. 「チーズを使わない」, 「トマトソースを使わない」) stay visible
 *       because only this recipe's own unrevealed `requiredIngredients` are masked.
 *   (b) `mysteryLock` recipes (`fugazza`) hide the description completely (`null`).
 *   (c) Reused by the Dex cards, Research cards and HintSheet under the shop model.
 *   (d) Sauces follow the same rule as other ingredients (masked until `SAUCE` is revealed); dough shape and cooking
 *       method words are never masked.
 */
import { INGREDIENTS, type Ingredient } from "../data/ingredients";
import { descriptionAliasesFor } from "../data/ingredientDescriptionAliases";
import { getRecipe, type Recipe, type RecipeId } from "../data/recipes";
import type { ShopHintBoardView } from "./progression/shopHints";

/** Always 3 full-width question marks so the length of the hidden ingredient name never leaks. */
export const MASKED_INGREDIENT_PLACEHOLDER = "？？？";

interface TermEntry {
  term: string;
  ingredientIds: readonly string[];
}

type TermBuckets = ReadonlyMap<string, readonly TermEntry[]>;

function buildTermBuckets(ingredients: readonly Ingredient[]): TermBuckets {
  const byTerm = new Map<string, Set<string>>();
  for (const ingredient of ingredients) {
    const terms = [ingredient.nameJa, ...descriptionAliasesFor(ingredient.id)];
    for (const raw of terms) {
      const term = raw.trim();
      if (!term) continue;
      let owners = byTerm.get(term);
      if (!owners) {
        owners = new Set<string>();
        byTerm.set(term, owners);
      }
      owners.add(ingredient.id);
    }
  }
  const buckets = new Map<string, TermEntry[]>();
  for (const [term, owners] of byTerm) {
    const head = term[0];
    let list = buckets.get(head);
    if (!list) {
      list = [];
      buckets.set(head, list);
    }
    list.push({ term, ingredientIds: [...owners] });
  }
  for (const list of buckets.values()) {
    list.sort((a, b) => b.term.length - a.term.length || a.term.localeCompare(b.term));
  }
  return buckets;
}

let defaultBucketsCache: { source: readonly Ingredient[]; buckets: TermBuckets } | null = null;

function termBucketsFor(ingredients: readonly Ingredient[]): TermBuckets {
  if (ingredients === INGREDIENTS) {
    if (!defaultBucketsCache || defaultBucketsCache.source !== ingredients) {
      defaultBucketsCache = { source: ingredients, buckets: buildTermBuckets(ingredients) };
    }
    return defaultBucketsCache.buckets;
  }
  return buildTermBuckets(ingredients);
}

/**
 * Collect the ingredient ids currently revealed for a recipe from its existing `ShopHintBoardView` (and any optional
 * extra ids such as a Research Entry's `knownExactIngredientIds`). Pure read-only projection.
 */
export function revealedIngredientIdsFromBoard(
  board: ShopHintBoardView | null,
  extraIds?: Iterable<string>,
): ReadonlySet<string> {
  const revealed = new Set<string>();
  if (board) {
    if (board.sauceIds !== null) {
      for (const id of board.sauceIds) revealed.add(id);
    }
    for (const slot of board.slots) {
      if (slot.ingredientId !== null) revealed.add(slot.ingredientId);
    }
  }
  if (extraIds) {
    for (const id of extraIds) revealed.add(id);
  }
  return revealed;
}

/**
 * Mask unrevealed required ingredients in an undiscovered recipe's description.
 * Returns `null` when `recipe.mysteryLock` is true (primary proposal (b): description is hidden).
 */
export function maskRecipeDescription(
  recipe: Pick<Recipe, "description" | "requiredIngredients" | "mysteryLock"> & { nameJa?: string },
  revealedIngredientIds: ReadonlySet<string>,
  catalogIngredients: readonly Ingredient[] = INGREDIENTS,
): string | null {
  if (recipe.mysteryLock) return null;
  // The recipe's own name is never part of an undiscovered recipe's public text (a description such as 「…日本風のカレーピザ。」 would name it).
  const hideOwnName = (text: string) => (recipe.nameJa ? text.split(recipe.nameJa).join("？？？") : text);
  const unrevealedRequired = new Set<string>();
  for (const req of recipe.requiredIngredients) {
    if (!revealedIngredientIds.has(req.ingredientId)) {
      unrevealedRequired.add(req.ingredientId);
    }
  }
  if (unrevealedRequired.size === 0) return hideOwnName(recipe.description);

  const buckets = termBucketsFor(catalogIngredients);
  const text = hideOwnName(recipe.description);
  let out = "";
  let pos = 0;
  while (pos < text.length) {
    const candidates = buckets.get(text[pos]);
    let matched: TermEntry | undefined;
    if (candidates) {
      for (const entry of candidates) {
        if (text.startsWith(entry.term, pos)) {
          matched = entry;
          break;
        }
      }
    }
    if (matched) {
      const shouldMask = matched.ingredientIds.some((id) => unrevealedRequired.has(id));
      out += shouldMask ? MASKED_INGREDIENT_PLACEHOLDER : matched.term;
      pos += matched.term.length;
    } else {
      out += text[pos];
      pos += 1;
    }
  }
  return out;
}

/** Convenience projection from a shop hint board (returns `null` for `mysteryLock` or unknown recipes). */
export function maskRecipeDescriptionForBoard(
  board: ShopHintBoardView,
  extraRevealedIds?: Iterable<string>,
): string | null {
  const recipe = getRecipe(board.recipeId as RecipeId);
  if (!recipe) return null;
  return maskRecipeDescription(recipe, revealedIngredientIdsFromBoard(board, extraRevealedIds));
}

/**
 * Issue #945: the description an undiscovered recipe's Dex / Research card shows. A recipe whose full description was acquired
 * (`shop.acquiredDescriptionIds`) reads in full (own name still hidden); otherwise it is the usual P7 mask. `mysteryLock` stays hidden.
 */
export function describeUndiscoveredRecipe(
  recipe: Pick<Recipe, "description" | "requiredIngredients" | "mysteryLock"> & { id?: string; nameJa?: string },
  revealedIngredientIds: ReadonlySet<string>,
  acquiredDescriptionIds: readonly string[] = [],
): string | null {
  const acquired = recipe.id !== undefined && acquiredDescriptionIds.includes(recipe.id);
  const revealed = acquired
    ? new Set<string>(recipe.requiredIngredients.map((r) => r.ingredientId))
    : revealedIngredientIds;
  return maskRecipeDescription(recipe, revealed);
}
