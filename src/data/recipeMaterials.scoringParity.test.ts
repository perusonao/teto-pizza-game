import { describe, expect, it } from "vitest";
import { INGREDIENTS } from "./ingredients";
import { getPlayerReferencePizza } from "./playerReference";
import { recipeMaterials, recipePieceCountTargets } from "./recipeMaterials";
import { getRecipe, RECIPES, type Recipe, type RecipeId } from "./recipes";
import { getReferencePizza } from "./referencePizza";
import { completionMinimum, evaluatePizzaCompletion } from "../logic/completionGate";
import { computeScoringV2 } from "../logic/scoringV2";
import { computeScoringV3 } from "../logic/scoringV3";
import { orderBoardCardView, type OrderBoardInputs } from "../state/orderBoard";
import { createEmptyPizza, type PizzaState } from "../state/pizzaState";

const ALL_INGREDIENT_IDS = INGREDIENTS.map((i) => i.id);
const STOCKED_INPUTS: OrderBoardInputs = {
  dex: [],
  ownedIngredientIds: ALL_INGREDIENT_IDS,
  unlockedForShopIngredientIds: ALL_INGREDIENT_IDS,
  inventory: Object.fromEntries(ALL_INGREDIENT_IDS.map((id) => [id, 99])),
  pitzBalance: 99_999,
};

function buildPizzaMatchingOrderCard(recipe: Recipe): PizzaState {
  const card = orderBoardCardView({ id: "board-1", recipeId: recipe.id, condition: null }, STOCKED_INPUTS, 1);
  const materials = recipeMaterials(recipe);
  const reference = getReferencePizza(recipe.id);
  const sauceIds = materials.filter((m) => m.category === "sauce").map((m) => m.ingredientId);

  const toppings: PizzaState["toppings"] = [];
  for (const m of materials) {
    if (m.category === "sauce") continue;
    const count = card?.ingredients.find((i) => i.ingredientId === m.ingredientId)?.need ?? m.need;
    const refPositions = reference?.pieceGroups.find((g) => g.ingredientId === m.ingredientId)?.positions ?? [];
    for (let i = 0; i < count; i += 1) {
      const pos = refPositions[i] ?? { x: 50, y: 50 };
      toppings.push({ id: `${recipe.id}-${m.ingredientId}-${i}`, ingredientId: m.ingredientId, x: pos.x, y: pos.y });
    }
  }

  const midBake = Math.round((recipe.bakeTarget.start + recipe.bakeTarget.end) / 2);
  return {
    ...createEmptyPizza(),
    sauceIds,
    toppings,
    bakeResult: midBake,
  };
}

describe("order card required counts match reference and scoring SSOT for all recipes", () => {
  it("matches recipeMaterials, order card, player reference, scoring reference, completionGate, Scoring 2.0, and Scoring 3.0", () => {
    for (const recipe of RECIPES) {
      const targets = recipePieceCountTargets(recipe);
      const targetMap = new Map(targets.map((t) => [t.ingredientId, t.targetCount]));
      const card = orderBoardCardView({ id: "board-1", recipeId: recipe.id, condition: null }, STOCKED_INPUTS, 1);
      const playerRef = getPlayerReferencePizza(recipe);
      const scoringRef = getReferencePizza(recipe.id);

      // Order card vs recipeMaterials
      if (card) {
        for (const [ingredientId, count] of targetMap) {
          const row = card.ingredients.find((i) => i.ingredientId === ingredientId);
          expect(row?.need, `${recipe.id}/${ingredientId} card need`).toBe(count);
        }
      }

      // Player reference vs recipeMaterials
      for (const [ingredientId, count] of targetMap) {
        const group = playerRef.pieceGroups.find((g) => g.ingredientId === ingredientId);
        expect(group?.positions.length, `${recipe.id}/${ingredientId} playerRef`).toBe(count);
      }

      // Scoring reference & scoring engines vs recipeMaterials
      if (scoringRef) {
        for (const [ingredientId, count] of targetMap) {
          const group = scoringRef.pieceGroups.find((g) => g.ingredientId === ingredientId);
          expect(group?.positions.length, `${recipe.id}/${ingredientId} scoringRef`).toBe(count);
        }

        const pizza = buildPizzaMatchingOrderCard(recipe);
        const completion = evaluatePizzaCompletion(recipe, pizza, "order");
        expect(completion.status, `${recipe.id} completion`).toBe("PASS");

        const v2 = computeScoringV2(recipe, pizza);
        expect(v2.available, `${recipe.id} v2 available`).toBe(true);
        if (v2.available) {
          expect(v2.components.quantity.factor, `${recipe.id} v2 quantity factor`).toBe(1);
          for (const g of v2.components.pieces.groups) {
            expect(g.targetCount, `${recipe.id}/${g.ingredientId} v2 targetCount`).toBe(targetMap.get(g.ingredientId));
          }
        }

        const v3 = computeScoringV3(recipe, pizza);
        if (v3.available && v3.axes.count.available) {
          expect(v3.axes.count.unit, `${recipe.id} v3 count unit`).toBe(1);
          for (const g of v3.axes.count.groups) {
            expect(g.targetCount, `${recipe.id}/${g.ingredientId} v3 targetCount`).toBe(targetMap.get(g.ingredientId));
            expect(g.similarity, `${recipe.id}/${g.ingredientId} v3 similarity`).toBe(1);
          }
        }
      }

      // Completion gate order minimum vs recipeMaterials
      for (const req of recipe.requiredIngredients) {
        const mat = recipeMaterials(recipe).find((m) => m.ingredientId === req.ingredientId)!;
        expect(completionMinimum(req, "order"), `${recipe.id}/${req.ingredientId} completionMinimum`).toBe(mat.minCount);
      }
    }
  });

  it.each([
    { recipeId: "bambino" as RecipeId, ingredientId: "corn", expectedCount: 3 },
    { recipeId: "prosciutto-funghi" as RecipeId, ingredientId: "mozzarella", expectedCount: 2 },
    { recipeId: "capricciosa" as RecipeId, ingredientId: "ham", expectedCount: 1 },
  ])(
    "playtest case $recipeId / $ingredientId: order card and scoring agree on $expectedCount with zero quantity penalty",
    ({ recipeId, ingredientId, expectedCount }) => {
      const recipe = getRecipe(recipeId)!;
      const card = orderBoardCardView({ id: "board-1", recipeId, condition: null }, STOCKED_INPUTS, 1)!;
      const cardNeed = card.ingredients.find((i) => i.ingredientId === ingredientId)!.need;
      const refCount = getReferencePizza(recipeId)!.pieceGroups.find((g) => g.ingredientId === ingredientId)!.positions.length;
      const targetCount = recipePieceCountTargets(recipe).find((t) => t.ingredientId === ingredientId)!.targetCount;

      expect(cardNeed).toBe(expectedCount);
      expect(refCount).toBe(expectedCount);
      expect(targetCount).toBe(expectedCount);

      const pizza = buildPizzaMatchingOrderCard(recipe);
      const v3 = computeScoringV3(recipe, pizza);
      expect(v3.available).toBe(true);
      if (v3.available && v3.axes.count.available) {
        const group = v3.axes.count.groups.find((g) => g.ingredientId === ingredientId)!;
        expect(group.playerCount).toBe(expectedCount);
        expect(group.targetCount).toBe(expectedCount);
        expect(group.similarity).toBe(1);
        expect(v3.axes.count.unit).toBe(1);
      }
    },
  );
});
