import type { ShopGrowthSaveState } from "./save/shopGrowthSave";
import { getIngredient, type Ingredient } from "../data/ingredients";
import { getRecipe, type Recipe, type RecipeId } from "../data/recipes";
import { activeProgressionModel } from "../logic/progression/progressionModel";
import type { ShopProgressState } from "../logic/progression/shopProgress";
import { isDiscovered, type DexState } from "./dex";
import type { InventoryState } from "./inventory";
import type { StarterStockMap } from "./starterPantry";

/**
 * Progression 2.0 W1 Discovery 2.0 (W1-a1): the per-recipe discovery state, derived only from
 * state the save already carries -- Dex, ingredient ownership, the Shop ledger and inventory
 * (docs/reports/TETO_PROGRESS2_DISCOVERY_RECIPE-DEX_2_FRESH-DESIGN.md §7). Nothing new is
 * persisted, and the EP1 chain (`unlockCondition` / `mysteryLock` / totalStars) is not an input
 * (OD-DISC-5: EP1 is out of W1 display and gating).
 *
 * - `DISCOVERED`: the Dex entry is discovered.
 * - `DISCOVERABLE`: undiscovered, every required ingredient is usable right now -- onboarding
 *   starters (unlimited) or an OWNED finite material with stock >= 1. Discovery matches "each
 *   ingredient at least once" (Issue #215 OD-5), so one unit is enough to find it.
 * - `KNOWN_BUT_MISSING_MATERIAL`: undiscovered, every required ingredient is Shop-entitled (owned
 *   or unlocked for the Shop) but at least one is not bought yet or out of stock. "KNOWN" means
 *   the Shop knows it, never that the player is told which recipe it is.
 * - `UNKNOWN`: undiscovered and at least one required material is not entitled yet.
 *
 * Priority: DISCOVERED > DISCOVERABLE > KNOWN_BUT_MISSING_MATERIAL > UNKNOWN. Any number of
 * recipes can be in each state at once (a migrated save can hold several DISCOVERABLE).
 */
export type RecipeDiscoveryState = "DISCOVERED" | "DISCOVERABLE" | "KNOWN_BUT_MISSING_MATERIAL" | "UNKNOWN";

export interface RecipeDiscoveryInputs {
  dex: DexState;
  ownedIngredientIds: readonly string[];
  unlockedForShopIngredientIds: readonly string[];
  inventory: InventoryState;
  /** B案 Phase 2a: the shop model's state (its menu reads it). */
  shop?: ShopProgressState;
  /** #1002: the saved rank the menu's stages follow once the promotion is active. */
  shopGrowth?: ShopGrowthSaveState;
}

/** Stock one finite ingredient has; `Infinity` for an onboarding starter (never consumed). */
function stockOf(ingredientId: string, inventory: InventoryState): number {
  const ingredient = getIngredient(ingredientId);
  if (!ingredient) return 0;
  if (!ingredient.unlockCondition) return Infinity;
  return inventory[ingredientId] ?? 0;
}

function isStarter(ingredientId: string): boolean {
  const ingredient = getIngredient(ingredientId);
  return !!ingredient && !ingredient.unlockCondition;
}

export function recipeDiscoveryState(recipe: Recipe, inputs: RecipeDiscoveryInputs): RecipeDiscoveryState {
  if (isDiscovered(inputs.dex, recipe.id)) return "DISCOVERED";
  const owned = new Set(inputs.ownedIngredientIds);
  const entitled = new Set([...inputs.unlockedForShopIngredientIds, ...inputs.ownedIngredientIds]);
  let allUsable = true;
  for (const { ingredientId } of recipe.requiredIngredients) {
    if (isStarter(ingredientId)) continue;
    if (!getIngredient(ingredientId) || !entitled.has(ingredientId)) return "UNKNOWN";
    if (!owned.has(ingredientId) || stockOf(ingredientId, inputs.inventory) < 1) allUsable = false;
  }
  return allUsable ? "DISCOVERABLE" : "KNOWN_BUT_MISSING_MATERIAL";
}

/** Count of recipes per state over `recipes` (never assumes at most one of anything). */
export function countRecipeDiscoveryStates(
  recipes: readonly Recipe[],
  inputs: RecipeDiscoveryInputs,
): Record<RecipeDiscoveryState, number> {
  const counts: Record<RecipeDiscoveryState, number> = {
    DISCOVERED: 0,
    DISCOVERABLE: 0,
    KNOWN_BUT_MISSING_MATERIAL: 0,
    UNKNOWN: 0,
  };
  for (const recipe of recipes) counts[recipeDiscoveryState(recipe, inputs)] += 1;
  return counts;
}

export interface GuidedRoundInputs {
  dex: DexState;
  ownedIngredientIds: readonly string[];
  inventory: InventoryState;
  /** B案 Phase 2a: the shop model's state (its menu reads it). A `GameState` carries it. */
  shop?: ShopProgressState;
  /** P1-b: when provided, starters are checked as finite against this snapshot (GUIDED orders & Dinner when `SHOP_SCALE_ENABLED`). Omitted = unlimited. */
  starterStock?: StarterStockMap;
  /** #1002: the saved rank the menu's stages follow once the promotion is active. A `GameState` carries it. */
  shopGrowth?: ShopGrowthSaveState;
}

/**
 * F-15: whether `recipe` can be cooked as a full guided round right now -- every required
 * ingredient owned (onboarding starters always are) and every finite one with enough stock for
 * the recipe's own minimum (scatter: `minCount` pieces; a sauce is one unit per pizza). Ownership
 * or a Shop unlock alone is not enough: stock 0 is not cookable. Starters stay unlimited unless
 * `inputs.starterStock` is provided (P1-b).
 */
export function isRecipeCookable(recipe: Recipe, inputs: Omit<GuidedRoundInputs, "dex">): boolean {
  return recipeStockShortage(recipe, inputs).length === 0;
}

/**
 * Units of one finite ingredient a single pizza needs for one requirement: scatter needs
 * `max(1, minCount)` pieces (the "order" completion minimum), a sauce/spread needs one unit. The one
 * need rule shared by `recipeStockShortage` and the Dinner Mission recipe-set check
 * (./recipeSetFeasibility.ts), so the two can never disagree about a single recipe.
 */
export function finiteRequirementNeed(ingredient: Pick<Ingredient, "placement">, minCount: number): number {
  return ingredient.placement === "scatter" ? Math.max(1, minCount) : 1;
}

/** One required ingredient `recipe` is short of: `need` units for one pizza, `have` usable now. */
export interface IngredientShortage {
  ingredientId: string;
  need: number;
  have: number;
}

/**
 * Issue #212: the per-ingredient breakdown behind `isRecipeCookable` -- every required ingredient
 * that keeps `recipe` from being cooked right now, in `requiredIngredients` order (empty exactly
 * when the recipe is cookable). The need is the same minimum as `isRecipeCookable` (scatter:
 * `max(1, minCount)` pieces, i.e. Lunch Rush's "order" completion minimum; a sauce/spread: one
 * unit). Starters are skipped unless `inputs.starterStock` is provided (P1-b). An unowned finite
 * material has 0 usable and an unknown id is short by one, so both keep the recipe uncookable
 * exactly as before. Mode-agnostic and pure: Lunch Rush's order screen reads it, and any other
 * mode can reuse it without a UI dependency.
 */
export function recipeStockShortage(
  recipe: Recipe,
  inputs: Omit<GuidedRoundInputs, "dex">,
): IngredientShortage[] {
  const owned = new Set(inputs.ownedIngredientIds);
  const shortages: IngredientShortage[] = [];
  for (const { ingredientId, minCount } of recipe.requiredIngredients) {
    const ingredient = getIngredient(ingredientId);
    if (!ingredient) {
      shortages.push({ ingredientId, need: 1, have: 0 });
      continue;
    }
    if (!ingredient.unlockCondition) {
      if (inputs.starterStock === undefined) continue;
      const need = finiteRequirementNeed(ingredient, minCount);
      const rawHave = inputs.starterStock[ingredientId];
      const have = typeof rawHave === "number" && Number.isFinite(rawHave) && rawHave > 0 ? Math.floor(rawHave) : 0;
      if (have < need) shortages.push({ ingredientId, need, have });
      continue;
    }
    const need = finiteRequirementNeed(ingredient, minCount);
    const have = owned.has(ingredientId) ? stockOf(ingredientId, inputs.inventory) : 0;
    if (have < need) shortages.push({ ingredientId, need, have });
  }
  return shortages;
}

/**
 * LK-8 backstop (Discovery Integration Gate §3.3): the single authority for starting a guided
 * (recipe-first, reference-shown) round. Only a DISCOVERED recipe that is cookable right now can
 * start one -- an undiscovered recipe is found only through Free Cooking's matcher, never by
 * holding its id. Used by `SELECT_RECIPE`, `BEGIN_PREPARE`, `RETRY_SAME_RECIPE`, the FREE order
 * pool and App navigation, so no screen can reopen the leak by showing or hiding a card.
 */
export function canStartGuidedRound(recipeId: string, inputs: GuidedRoundInputs): boolean {
  const recipe = getRecipe(recipeId as RecipeId);
  if (!recipe) return false;
  // B案 Phase 2a (R6): "on the menu" is the one test.
  return activeProgressionModel().isOnMenu(recipe.id, inputs) && isRecipeCookable(recipe, inputs);
}
