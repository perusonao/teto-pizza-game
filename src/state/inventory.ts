import { getIngredient, type Ingredient } from "../data/ingredients";
import { sanitizeStringArray, sanitizeToppings } from "../logic/scoringV2/boundary";
import { isPostBakePiece, type PizzaState } from "./pizzaState";
import type { StarterStockMap } from "./starterPantry";

/**
 * Save v2 / Inventory E1: consumable stock, keyed by ingredient id. Deliberately separate
 * from `ownedIngredientIds` (../data/ingredients.ts's Starter/unlock gate, "can this ever be
 * placed at all") -- this field only ever answers "how many uses remain," and only matters
 * for an ingredient that has `unlockCondition` set (today only `onion`). A Starter ingredient
 * is exempt from this check entirely (see `hasStock` below), so `owned === true` and
 * `inventory[id] === 0` (or the key absent) is a legal, intentional combination: unlocked but
 * out of stock. E1 wires this type through `GameState`/persistence only -- no reducer case
 * reads it yet (that's E2's job, see docs/reports/TETO_INVENTORY-E1_Implementation-Preflight.md).
 */
export type InventoryState = Readonly<Record<string, number>>;

export const EMPTY_INVENTORY: InventoryState = {};

/**
 * Whether at least one more unit of `ingredient` can still be used this round. A Starter
 * ingredient (no `unlockCondition`) is unlimited unless `starterStock` is provided (P1-b: finite
 * starter stock in GUIDED / DINNER rounds when `SHOP_SCALE_ENABLED` is ON; omitted when OFF or in
 * PRACTICE / FREE_COOK / LUNCH_RUSH). A finite ingredient's remaining stock is its persisted count
 * minus whatever has already been used so far this round.
 */
export function hasStock(
  ingredient: Ingredient,
  inventory: InventoryState,
  alreadyUsedThisRound: number,
  starterStock?: StarterStockMap,
): boolean {
  const stock = remainingStock(ingredient, inventory, starterStock);
  if (stock === "UNLIMITED") return true;
  return stock - alreadyUsedThisRound > 0;
}

/**
 * The persisted stock for `ingredient`, or `"UNLIMITED"` for a Starter ingredient when `starterStock`
 * is not provided. Absent keys read as `0`, mirroring `ownedIngredientIds`'s own "absent = not owned"
 * convention.
 */
export function remainingStock(
  ingredient: Ingredient,
  inventory: InventoryState,
  starterStock?: StarterStockMap,
): number | "UNLIMITED" {
  if (!ingredient.unlockCondition) {
    if (starterStock === undefined) return "UNLIMITED";
    const value = starterStock[ingredient.id];
    return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  }
  return inventory[ingredient.id] ?? 0;
}

/**
 * Economy & Progression 1.0 EP3: the placement-time Stock Gate (§8 of the EP3 task) --
 * "reservation/limit check" only, never a consumption. Answers "would placing one more of
 * `ingredient` right now, given what this exact `pizza` already carries, exceed its remaining
 * stock?" `CONFIRM_BAKE`'s `consumePizzaInventory` (below) remains the *only* place inventory
 * is actually decremented; this function never mutates or reads anything but the inputs it
 * is given, and reads the same `hasStock` unlimited/finite distinction that function already
 * established in E1/E2.
 */
export function canPlaceIngredient(
  ingredient: Ingredient,
  inventory: InventoryState,
  pizza: PizzaState,
  starterStock?: StarterStockMap,
): boolean {
  if (ingredient.placement === "scatter") {
    const alreadyPlaced = pizza.toppings.filter((t) => t.ingredientId === ingredient.id).length;
    return hasStock(ingredient, inventory, alreadyPlaced, starterStock);
  }
  if (pizza.sauceIds.includes(ingredient.id)) return true;
  return hasStock(ingredient, inventory, 0, starterStock);
}

/**
 * Economy & Progression 1.0 EP2: the sole inventory-consumption transaction. Pure function of
 * the exact `pizza` that was just baked plus the current `inventory` -- called once, from
 * `gameReducer.ts`'s `CONFIRM_BAKE` case (the atomic transaction boundary the EP2 SSOT
 * specifies; PREPARE-time placement never touches inventory). Computing the full next
 * `InventoryState` here as a single pure value (rather than applying each ingredient's
 * consumption as a separate side effect) is what makes a multi-ingredient bake atomic: the
 * reducer applies this result in the same state transition that also advances `phase`, so
 * there is no intermediate state where only some of a pizza's finite ingredients have been
 * deducted.
 *
 * Consumption semantics (EP2 SSOT, ratifying the Economy & Progression 1.0 Fresh Design's
 * unit model, sec. 6.1):
 * - **scatter** (every `PlacedTopping`): consumes exactly the number of pieces of that
 *   ingredient actually placed on this pizza -- never `Recipe.minCount`. A recipe's own
 *   minimum is a *scoring* concern (../logic/scoringV2/), orthogonal to how much stock a
 *   placement used; placing more than the minimum (extra, off-recipe pieces, where the
 *   current placement UI allows it) consumes that larger real amount.
 * - **spread/sauce** (`pizza.sauceIds`): 1 pizza = 1 unit per distinct sauce id that appears,
 *   matching the existing single-sauce-per-pizza state shape (`APPLY_SAUCE`/
 *   `COMMIT_SAUCE_DISPENSE` both always replace `sauceIds` with a single-element array) without
 *   hard-coding that array length -- a future multi-sauce pizza would still charge 1 unit per
 *   sauce actually used, not 1 total.
 * - **unlimited** (`!ingredient.unlockCondition`, today every Starter ingredient): never
 *   consumes, structurally -- mirrors `hasStock`'s own unconditional-`true` exemption above, so
 *   Margherita's own ingredients (the design's one deliberate softlock guard) can never be
 *   depleted by this function no matter how many pieces are placed. An unknown ingredient id
 *   (should never occur from real gameplay, but `sanitizeToppings`/`sanitizeStringArray` don't
 *   themselves know the ingredient catalog) is likewise never consumed -- `getIngredient`
 *   returns `undefined` and the id is skipped.
 * - **clamp-to-zero**: `remaining = Math.max(0, current - consumed)` -- inventory can never go
 *   negative. This is the EP2-decided, deliberately provisional shortage policy: a bake is
 *   never blocked by insufficient stock (that gate is EP3's job, not built here), so a bake
 *   that uses more of an ingredient than is left simply drives that ingredient to exactly 0,
 *   never below.
 *
 * Fails closed like every other public Scoring 2.0-boundary consumer of `PizzaState`
 * (`sanitizeToppings`/`sanitizeStringArray`, ../logic/scoringV2/boundary.ts): a malformed
 * `toppings`/`sauceIds` (non-array, or an element missing/wrong-typed `ingredientId`) drops the
 * offending entries rather than throwing, so a corrupted pizza can never crash `CONFIRM_BAKE`.
 * Returns the exact same `inventory` reference (no-op) when nothing on this pizza consumes any
 * finite stock, so callers that compare inventory by reference (e.g. `persistence.ts`'s
 * `sameInventory` still compares by value, but this keeps `CONFIRM_BAKE` from manufacturing a
 * spurious new object on every all-Starter round).
 */
export function consumePizzaInventory(
  pizza: PizzaState,
  inventory: InventoryState,
): InventoryState {
  const usage: Record<string, number> = {};
  const recordUse = (id: string) => {
    usage[id] = (usage[id] ?? 0) + 1;
  };
  for (const topping of sanitizeToppings(pizza.toppings)) {
    recordUse(topping.ingredientId);
  }
  for (const sauceId of sanitizeStringArray(pizza.sauceIds)) {
    recordUse(sauceId);
  }

  const updates: Record<string, number> = {};
  for (const [id, used] of Object.entries(usage)) {
    const ingredient = getIngredient(id);
    if (!ingredient?.unlockCondition) continue; // unlimited or unknown -- never consumed
    updates[id] = Math.max(0, (inventory[id] ?? 0) - used);
  }
  if (Object.keys(updates).length === 0) return inventory;
  return { ...inventory, ...updates };
}

/**
 * Cooking Steps 2.0 FINISH engine (D1a): the Stock Gate for a piece placed in FINISH. The pre-bake pieces were already
 * consumed at CONFIRM_BAKE (`inventory` is the post-bake stock), so only the pieces placed in FINISH so far
 * (`stage === "post"`) count against it -- counting the whole pizza would charge an ingredient used both before and
 * after the bake twice. FINISH places scatter pieces only.
 */
export function canPlacePostBakeIngredient(
  ingredient: Ingredient,
  inventory: InventoryState,
  pizza: Pick<PizzaState, "toppings">,
  starterStock?: StarterStockMap,
): boolean {
  if (ingredient.placement !== "scatter") return false;
  const alreadyPlaced = pizza.toppings.filter((t) => isPostBakePiece(t) && t.ingredientId === ingredient.id).length;
  return hasStock(ingredient, inventory, alreadyPlaced, starterStock);
}

/**
 * The FINISH half of the inventory transaction: consumes only the pieces placed in FINISH (never the pre-bake pieces
 * or the sauce, which CONFIRM_BAKE already consumed). Pure -- applying it twice to the same pizza consumes twice, so
 * the caller (D1b) must apply it exactly once, on the transition that leaves FINISH. With no post piece it returns
 * `inventory` itself.
 */
export function consumePostBakeInventory(
  pizza: Pick<PizzaState, "toppings">,
  inventory: InventoryState,
): InventoryState {
  const postOnly = pizza.toppings.filter(isPostBakePiece);
  if (postOnly.length === 0) return inventory;
  // `consumePizzaInventory` sanitizes the pieces down to their ingredient ids; the filter above must come first.
  return consumePizzaInventory({ ...(pizza as PizzaState), toppings: postOnly, sauceIds: [] }, inventory);
}

/**
 * R8 (#617, Lunch Rush L-1): what a bake took out of the stock, `before` -> `after`, as positive counts per ingredient
 * (only ids whose stock went down). The inverse of `addInventory`.
 */
export function consumedInventory(before: InventoryState, after: InventoryState): InventoryState {
  const out: Record<string, number> = {};
  for (const id of Object.keys(before)) {
    const taken = (before[id] ?? 0) - (after[id] ?? 0);
    if (taken > 0) out[id] = taken;
  }
  return out;
}

/** R8: `a` plus `b`, per ingredient (put back what `consumedInventory` took). Neither input is mutated. */
export function addInventory(a: InventoryState, b: InventoryState): InventoryState {
  const out: Record<string, number> = { ...a };
  for (const [id, count] of Object.entries(b)) out[id] = (out[id] ?? 0) + count;
  return out;
}
