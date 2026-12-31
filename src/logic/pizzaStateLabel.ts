import { getIngredient } from "../data/ingredients";
import type { MakingStep } from "../state/gameReducer";
import type { PizzaState } from "../state/pizzaState";

/**
 * Issue #1437 (Item 2): derives a short, player-facing pizza state name (e.g. 「もちもち生地」)
 * purely from the current `PizzaState` and dough completion so every dough stretch, sauce paint,
 * or ingredient tap visibly updates the state label immediately alongside the pizza graphic.
 */
export function describePizzaStateJa(
  pizza: PizzaState,
  options: {
    readonly doughShapeComplete: boolean;
    readonly makingStep?: MakingStep;
  },
): string {
  if (pizza.toppings.length > 0) {
    const last = pizza.toppings[pizza.toppings.length - 1];
    const ing = getIngredient(last.ingredientId);
    const nameJa = ing?.nameJa ?? "具材";
    const sameCount = pizza.toppings.filter((item) => item.ingredientId === last.ingredientId).length;
    if (ing?.category === "cheese") {
      return sameCount >= 3 ? `とろ〜り${nameJa}たっぷり` : `とろ〜り${nameJa}のせ`;
    }
    return sameCount >= 2 ? `${nameJa}たっぷりピザ` : `${nameJa}のせピザ`;
  }

  if (pizza.sauceIds.length > 0) {
    const lastSauceId = pizza.sauceIds[pizza.sauceIds.length - 1];
    const sauce = getIngredient(lastSauceId);
    const sauceName = sauce?.nameJa ?? "ソース";
    return `${sauceName}生地`;
  }

  const isSpecialtyDough = pizza.dough !== undefined && pizza.dough !== "standard";
  const isSquare = pizza.pan === "tray";
  if (options.doughShapeComplete) {
    if (isSpecialtyDough) return "香ばし熟成生地";
    if (isSquare) return "もちもち四角生地";
    return "もちもち生地";
  }
  if (isSpecialtyDough) return "丸めた熟成生地";
  if (isSquare) return "広げる前の四角生地";
  return "まるい生生地";
}
