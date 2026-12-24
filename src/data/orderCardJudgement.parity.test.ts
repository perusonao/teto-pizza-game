/**
 * 注文カードの必要個数 = 調理中の案内（お手本） = 採点・完成判定の個数、を全レシピで固定する。
 *
 * 正本は `Recipe.requiredIngredients[].minCount`（`recipeMaterials` 経由で `need` / `pieceCount` になる）。
 * 手書きの採点お手本（`referencePizza.ts`）はその 2 つ目の写しなので、ここで全レシピ・全材料について一致を固定する
 * （実行時は scoringV2 が不一致を fail-closed にするが、データ段階で捕まえる）。
 */
import { describe, expect, it } from "vitest";
import { RECIPES, getRecipe } from "./recipes";
import { recipeMaterials } from "./recipeMaterials";
import { getReferencePizza } from "./referencePizza";
import { getPlayerReferencePizza } from "./playerReference";
import { ALL_INGREDIENT_IDS_FOR_TEST, STOCKED } from "./orderCardJudgement.fixture";
import { orderBoardCardView } from "../state/orderBoard";
import { completionMinimum } from "../logic/completionGate";

const count = (groups: readonly { ingredientId: string; positions: readonly unknown[] }[], id: string) =>
  groups.filter((g) => g.ingredientId === id).reduce((sum, g) => sum + g.positions.length, 0);

describe("order card = cooking guide (見本) = judgement count, for every recipe", () => {
  it("covers every recipe", () => {
    expect(RECIPES.length).toBeGreaterThan(100);
    expect(ALL_INGREDIENT_IDS_FOR_TEST.length).toBeGreaterThan(0);
  });

  it("per material: card need, hand-authored scoring Reference, player 見本 and the order-policy minimum are the same number", () => {
    for (const recipe of RECIPES) {
      const reference = getReferencePizza(recipe.id);
      expect(reference, `${recipe.id}: scoring Reference exists`).not.toBeNull();
      const card = orderBoardCardView({ id: "board-1", recipeId: recipe.id, condition: null }, STOCKED, 1);
      const player = getPlayerReferencePizza(recipe);
      for (const req of recipe.requiredIngredients) {
        const material = recipeMaterials(recipe).find((m) => m.ingredientId === req.ingredientId)!;
        if (material.category === "sauce") continue;
        const label = `${recipe.id}/${req.ingredientId}`;
        const cardNeed = card?.ingredients.find((i) => i.ingredientId === req.ingredientId)?.need;
        if (card) expect(cardNeed, `${label}: card`).toBe(req.minCount);
        expect(count(reference!.pieceGroups, req.ingredientId), `${label}: scoring Reference`).toBe(req.minCount);
        expect(count(player.pieceGroups, req.ingredientId), `${label}: player 見本`).toBe(req.minCount);
        expect(completionMinimum(req, "order"), `${label}: order-policy minimum`).toBe(req.minCount);
      }
    }
  });

  it("the cases reported from play: バンビーノ corn, プロシュットフンギ mozzarella, カプリチョーザ ham", () => {
    for (const [recipeId, ingredientId, expected] of [
      ["bambino", "corn", 3],
      ["prosciutto-funghi", "mozzarella", 2],
      ["capricciosa", "ham", 1],
    ] as const) {
      const recipe = getRecipe(recipeId)!;
      const card = orderBoardCardView({ id: "board-1", recipeId, condition: null }, STOCKED, 1)!;
      expect(card.ingredients.find((i) => i.ingredientId === ingredientId)?.need, `${recipeId} card`).toBe(expected);
      expect(count(getReferencePizza(recipeId)!.pieceGroups, ingredientId), `${recipeId} Reference`).toBe(expected);
      expect(count(getPlayerReferencePizza(recipe).pieceGroups, ingredientId), `${recipeId} 見本`).toBe(expected);
    }
  });
});
