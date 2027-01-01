import { getIngredient } from "../data/ingredients";
import type { Recipe } from "../data/recipes";
import { recipeMaterials } from "../data/recipeMaterials";
import { countUsedIngredient } from "../logic/scoring";
import type { PizzaState } from "../state/pizzaState";
import { IngredientGlyph } from "./IngredientGlyph";

export interface OrderIngredientCountItem {
  ingredientId: string;
  nameJa: string;
  placed: number;
  needed: number;
  status: "under" | "met" | "over";
}

/**
 * Issue #1444 (2): live placed/needed counts for every non-sauce ingredient required in the
 * active cooking phase (`PRE_BAKE` during PREPARE, `POST_BAKE` during FINISH).
 */
export function buildOrderIngredientCounts(
  recipe: Recipe,
  pizza: PizzaState,
  phase: "PRE_BAKE" | "POST_BAKE",
): OrderIngredientCountItem[] {
  const items: OrderIngredientCountItem[] = [];
  for (const m of recipeMaterials(recipe)) {
    if (m.phase !== phase) continue;
    const ingredient = getIngredient(m.ingredientId);
    if (!ingredient || ingredient.category === "sauce") continue;
    const placed =
      phase === "POST_BAKE"
        ? pizza.toppings.filter((t) => t.stage === "post" && t.ingredientId === m.ingredientId).length
        : countUsedIngredient(pizza, m.ingredientId);
    const status = placed === m.minCount ? "met" : placed > m.minCount ? "over" : "under";
    items.push({
      ingredientId: m.ingredientId,
      nameJa: ingredient.nameJa,
      placed,
      needed: m.minCount,
      status,
    });
  }
  return items;
}

export function OrderIngredientCounts({
  recipe,
  pizza,
  phase,
}: {
  recipe: Recipe;
  pizza: PizzaState;
  phase: "PRE_BAKE" | "POST_BAKE";
}) {
  const items = buildOrderIngredientCounts(recipe, pizza, phase);
  if (items.length === 0) return null;

  return (
    <ul
      className="order-card__counts"
      data-testid="order-card-counts"
      aria-label="必要な個数と配置済み個数"
    >
      {items.map((item) => {
        const ingredient = getIngredient(item.ingredientId);
        return (
          <li
            key={item.ingredientId}
            className={`order-card__count order-card__count--${item.status}`}
            data-testid="order-card-count-item"
            data-ingredient-id={item.ingredientId}
            data-count-status={item.status}
            aria-label={`${item.nameJa} ${item.placed}/${item.needed}個`}
          >
            {ingredient && (
              <span className="order-card__count-glyph" aria-hidden="true">
                <IngredientGlyph ingredient={ingredient} />
              </span>
            )}
            <span className="order-card__count-num">
              {item.placed}/{item.needed}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
