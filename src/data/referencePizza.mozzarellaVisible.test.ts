import { describe, expect, it } from "vitest";
import { getIngredient } from "./ingredients";
import { RECIPES } from "./recipes";
import { getReferencePizza } from "./referencePizza";

/**
 * テストプレイ88回目「モッツァレラが見えない」: toppings are drawn over the cheese, so a topping placed (almost) on a mozzarella
 * piece hides it in the 見本 and the player cannot see or count it. Distances are dough percent.
 */
const MIN_CLEARANCE = 8;

describe("見本: no topping covers a mozzarella piece", () => {
  it("every mozzarella piece keeps its distance from every topping piece", () => {
    const covered: string[] = [];
    for (const recipe of RECIPES) {
      const groups = getReferencePizza(recipe.id)?.pieceGroups ?? [];
      const toppings = groups.filter((g) => getIngredient(g.ingredientId)?.category === "topping");
      for (const piece of groups.find((g) => g.ingredientId === "mozzarella")?.positions ?? []) {
        for (const group of toppings) {
          if (group.positions.some((p) => Math.hypot(p.x - piece.x, p.y - piece.y) < MIN_CLEARANCE)) {
            covered.push(`${recipe.id}: mozzarella (${piece.x}, ${piece.y}) under ${group.ingredientId}`);
          }
        }
      }
    }
    expect(covered).toEqual([]);
  });
});
