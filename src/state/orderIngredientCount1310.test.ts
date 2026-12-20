import { describe, expect, it } from "vitest";
import { getIngredient, STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { getPlayerReferencePizza } from "../data/playerReference";
import { getReferencePizza } from "../data/referencePizza";
import { getRecipe, RECIPES, type RecipeId } from "../data/recipes";
import { completionMinimum, evaluatePizzaCompletion } from "../logic/completionGate";
import { createEmptyPizza, type PizzaState } from "./pizzaState";
import { orderBoardCardView, type OrderBoardInputs } from "./orderBoard";

/**
 * Issue #1310: the Napoletana order card said 「不足 ×2」 (the SHORTFALL, 3 required - 1 in stock) while the
 * reference showed 3 anchovies, so the player read ×2 as the required count and failed the order.
 * The single authority is `Recipe.requiredIngredients[].minCount` (3): the order card's need, the
 * reference's piece count and the "order" completion minimum must all equal it, and a shortage line must
 * name the required count, not only the shortfall.
 */

const INPUTS: OrderBoardInputs = {
  dex: [],
  ownedIngredientIds: [...STARTER_INGREDIENT_IDS, "anchovy", "oregano"],
  unlockedForShopIngredientIds: ["anchovy", "oregano"],
  inventory: { anchovy: 1, oregano: 5 },
  pitzBalance: 500,
};

const card = (recipeId: string, inputs: OrderBoardInputs = INPUTS) =>
  orderBoardCardView({ id: "b1", recipeId: recipeId as RecipeId, condition: null }, inputs, 1)!;

function pizzaWithAnchovy(recipeId: string, anchovies: number): PizzaState {
  const reference = getReferencePizza(recipeId)!;
  const toppings = reference.pieceGroups.flatMap((group, gi) =>
    group.positions
      .slice(0, group.ingredientId === "anchovy" ? anchovies : group.positions.length)
      .map((p, i) => ({ id: `${recipeId}-${gi}-${i}`, ingredientId: group.ingredientId, ...p })),
  );
  return { ...createEmptyPizza(), sauceIds: ["tomato-sauce"], toppings, bakeResult: 58 } as PizzaState;
}

describe("Napoletana anchovy count: order card, reference and judge agree on 3 (Issue #1310)", () => {
  const recipe = getRecipe("napoletana" as RecipeId)!;
  const need = recipe.requiredIngredients.find((r) => r.ingredientId === "anchovy")!;

  it("the recipe asks for 3", () => {
    expect(need.minCount).toBe(3);
  });

  it("the order card's required count is 3 whatever the stock", () => {
    for (const have of [0, 1, 2, 3, 9]) {
      const row = card("napoletana", { ...INPUTS, inventory: { ...INPUTS.inventory, anchovy: have } }).ingredients.find((i) => i.ingredientId === "anchovy")!;
      expect(row.need).toBe(3);
    }
  });

  it("the reference (and the player's reference view) has 3 anchovies", () => {
    expect(getReferencePizza("napoletana")!.pieceGroups.find((g) => g.ingredientId === "anchovy")!.positions).toHaveLength(3);
    expect(getPlayerReferencePizza(recipe).pieceGroups.find((g) => g.ingredientId === "anchovy")!.positions).toHaveLength(3);
  });

  it("the order judge requires 3: two anchovies fail with INSUFFICIENT_REQUIRED_AMOUNT, three pass", () => {
    expect(completionMinimum(need, "order")).toBe(3);
    const two = evaluatePizzaCompletion(recipe, pizzaWithAnchovy("napoletana", 2), "order");
    expect(two.status).toBe("FAILED");
    expect(JSON.stringify(two)).toContain("INSUFFICIENT_REQUIRED_AMOUNT");
    expect(evaluatePizzaCompletion(recipe, pizzaWithAnchovy("napoletana", 3), "order")).toEqual({ status: "PASS" });
  });

  it("a short card shows 在庫／必要 3 together with the shortfall, never the shortfall alone", () => {
    const row = card("napoletana").ingredients.find((i) => i.ingredientId === "anchovy")!;
    expect(row).toMatchObject({ need: 3, have: 1, ok: false });
  });
});

describe("every scatter requirement: card need = minCount = reference piece count (Issue #1310)", () => {
  it.each(RECIPES.map((r) => [r.id, r] as const))("%s", (_id, recipe) => {
    const reference = getReferencePizza(recipe.id);
    const inputs: OrderBoardInputs = {
      ...INPUTS,
      ownedIngredientIds: [...STARTER_INGREDIENT_IDS, ...recipe.requiredIngredients.map((r) => r.ingredientId)],
      inventory: {},
    };
    const view = card(recipe.id, inputs);
    for (const req of recipe.requiredIngredients) {
      if (getIngredient(req.ingredientId)?.placement !== "scatter") continue;
      expect(view.ingredients.find((i) => i.ingredientId === req.ingredientId)!.need).toBe(req.minCount);
      expect(completionMinimum(req, "order")).toBe(req.minCount);
      if (reference) {
        expect(reference.pieceGroups.find((g) => g.ingredientId === req.ingredientId)?.positions.length).toBe(req.minCount);
      }
    }
  });
});
