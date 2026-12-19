import { describe, expect, it } from "vitest";
import { getCookingProfile, postBakeSteps, preBakeSteps } from "../data/cookingProfiles";
import {
  INGREDIENTS,
  MAX_INGREDIENT_PALETTE_SLOTS,
  STARTER_INGREDIENT_IDS,
  getIngredient,
  type IngredientCategory,
} from "../data/ingredients";
import { RECIPES, getRecipe, type RecipeId } from "../data/recipes";
import { DINNER_MISSIONS } from "../mission/dinner/dinnerMission";
import type { DexState } from "../state/dex";
import { createInitialGameState, gameReducer } from "../state/gameReducer";
import { orderBoardCardView, type BoardOrder, type OrderBoardInputs } from "../state/orderBoard";
import { isRecipeSetCookable } from "../state/recipeSetFeasibility";
import { finishTrayIngredients, trayIngredientsFor } from "./prepareDock";
import { activeShopCatalog } from "./progression/shopProgression";

const ALL_INGREDIENT_IDS = INGREDIENTS.map((i) => i.id);
const FULL_INVENTORY: Record<string, number> = Object.fromEntries(
  INGREDIENTS.filter((i) => i.unlockCondition).map((i) => [i.id, 30]),
);
const FULL_STARTER_STOCK: Record<string, number> = Object.fromEntries(
  STARTER_INGREDIENT_IDS.map((id) => [id, 30]),
);
const STEP_TO_CATEGORY: Partial<Record<string, IngredientCategory>> = {
  SAUCE: "sauce",
  CHEESE: "cheese",
  TOPPING: "topping",
};

function fullInputs(over: Partial<OrderBoardInputs> = {}): OrderBoardInputs {
  const dex: DexState = RECIPES.map((r) => ({
    recipeId: r.id,
    discovered: true,
    bestScore: 80,
    bestStars: 3 as const,
    timesMade: 1,
  }));
  return {
    dex,
    ownedIngredientIds: ALL_INGREDIENT_IDS,
    unlockedForShopIngredientIds: ALL_INGREDIENT_IDS,
    inventory: FULL_INVENTORY,
    pitzBalance: 1000,
    starterStock: FULL_STARTER_STOCK,
    ...over,
  };
}

describe("Issue #1306: order displayed ingredients vs cooking screen tray buttons", () => {
  it("every recipe in the 60-recipe shop catalog and all 116 RECIPES exposes all Order Board ingredients in cooking trays", () => {
    const shopIds = new Set(activeShopCatalog().entries.map((e) => e.recipeId));
    expect(shopIds.size).toBe(60);

    const inputs = fullInputs();

    for (const recipe of RECIPES) {
      const order: BoardOrder = { id: `board-${recipe.id}`, recipeId: recipe.id, condition: null };
      const card = orderBoardCardView(order, inputs, 1);
      expect(card, `${recipe.id} should have an OrderCardView`).not.toBeNull();
      expect(card!.feasibility.readiness, `${recipe.id} should be READY with full stock`).toBe("READY");

      const profile = getCookingProfile(recipe.id);
      const pre = preBakeSteps(profile);
      const post = postBakeSteps(profile);

      const preOffered = new Set<string>();
      for (const step of pre) {
        const category = STEP_TO_CATEGORY[step];
        if (!category) continue;
        const items = trayIngredientsFor(category, {
          ownedIngredientIds: ALL_INGREDIENT_IDS,
          freeCook: false,
          recipe,
        });
        expect(items.length, `${recipe.id} ${step} must fit one tray page (<= 6)`).toBeLessThanOrEqual(
          MAX_INGREDIENT_PALETTE_SLOTS,
        );
        for (const item of items) preOffered.add(item.id);
      }

      const postOffered = new Set<string>(
        post.includes("FINISH") ? finishTrayIngredients(recipe, ALL_INGREDIENT_IDS).map((i) => i.id) : [],
      );

      for (const displayed of card!.ingredients) {
        const req = recipe.requiredIngredients.find((q) => q.ingredientId === displayed.ingredientId);
        expect(req, `${recipe.id}: displayed ${displayed.ingredientId} must exist in requiredIngredients`).toBeDefined();
        const isPostBake = "applicationPhase" in req! && req!.applicationPhase === "POST_BAKE";
        if (isPostBake) {
          expect(
            postOffered.has(displayed.ingredientId),
            `${recipe.id}: POST_BAKE ${displayed.ingredientId} must appear in FINISH tray`,
          ).toBe(true);
        } else {
          expect(
            preOffered.has(displayed.ingredientId),
            `${recipe.id}: pre-bake ${displayed.ingredientId} must appear in its PREPARE step tray`,
          ).toBe(true);
        }
      }
    }
  });

  it("blocks taking a board order when any finite ingredient is unowned or out of stock, marking it short on the card", () => {
    const recipe = getRecipe("grandma-pizza" as RecipeId)!;
    const order: BoardOrder = { id: "board-1", recipeId: recipe.id, condition: null };

    // Case 1: unowned finite ingredient ("olive-oil")
    const withoutOliveOil = fullInputs({
      ownedIngredientIds: ALL_INGREDIENT_IDS.filter((id) => id !== "olive-oil"),
      inventory: { ...FULL_INVENTORY, "olive-oil": 0 },
    });
    const unownedCard = orderBoardCardView(order, withoutOliveOil, 2)!;
    expect(unownedCard.feasibility.readiness).not.toBe("READY");
    expect(unownedCard.ingredients.find((i) => i.ingredientId === "olive-oil")?.ok).toBe(false);

    // Case 2: owned but stock 0 ("garlic")
    const outOfStock = fullInputs({
      inventory: { ...FULL_INVENTORY, garlic: 0 },
    });
    const shortCard = orderBoardCardView(order, outOfStock, 2)!;
    expect(shortCard.feasibility.readiness).not.toBe("READY");
    expect(shortCard.ingredients.find((i) => i.ingredientId === "garlic")?.ok).toBe(false);

    // Reducer refuses TAKE_BOARD_ORDER in both cases
    const baseState = createInitialGameState(
      withoutOliveOil.dex,
      withoutOliveOil.ownedIngredientIds,
      1000,
      withoutOliveOil.inventory,
    );
    const withBoard = {
      ...baseState,
      orderBoard: { orders: [order], nextSeq: 2 },
    };
    const afterTake = gameReducer(withBoard, { type: "TAKE_BOARD_ORDER", orderId: order.id, now: 1000 });
    expect(afterTake).toBe(withBoard);
  });

  it("every Dinner mission target recipe uses only pre-bake ingredients covered by the owned Dinner tray", () => {
    const inputs = fullInputs();
    for (const mission of DINNER_MISSIONS) {
      const recipes = mission.targetRecipeIds.map((id) => getRecipe(id)!);
      expect(isRecipeSetCookable(recipes, inputs)).toBe(true);
      for (const recipe of recipes) {
        for (const req of recipe.requiredIngredients) {
          const phase = "applicationPhase" in req ? req.applicationPhase : undefined;
          expect(phase, `${mission.missionId}/${recipe.id}/${req.ingredientId}`).toBeUndefined();
          const ing = getIngredient(req.ingredientId)!;
          const offered = trayIngredientsFor(ing.category, {
            ownedIngredientIds: ALL_INGREDIENT_IDS,
            freeCook: true,
            recipe,
          });
          expect(offered.some((i) => i.id === req.ingredientId)).toBe(true);
        }
      }
    }
  });
});
