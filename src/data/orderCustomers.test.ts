import { describe, expect, it } from "vitest";
import { MENU_CATALOG } from "./menuCatalog";
import { getRecipe, type RecipeId } from "./recipes";
import { ORDER_CUSTOMERS, RECIPE_CUSTOMER, orderCustomerByKey, orderCustomerForRecipe } from "./orderCustomers";

/** Issue #980（客の顔 v1）：レシピ固定の注文客の対応表。 */
describe("orderCustomers", () => {
  it("キャストは 10 人で、登場段階は 屋台3・小さな店3・人気店2・有名店1・伝説の店1", () => {
    expect(ORDER_CUSTOMERS.map((c) => [c.key, c.nameJa, c.debutStage])).toEqual([
      ["fumi", "フミさん", 1],
      ["sota", "ソウタ", 1],
      ["kenji", "ケンジ", 1],
      ["takuya", "タクヤ", 2],
      ["yui", "ユイ", 2],
      ["ren", "レン", 2],
      ["mika", "ミカ", 3],
      ["akari", "アカリ", 3],
      ["marco", "マルコ", 4],
      ["gen", "ゲンさん", 5],
    ]);
  });

  it("採用 60 レシピすべてに客が 1 人ずつ決まっていて、表に採用外のレシピは無い", () => {
    const catalogIds = MENU_CATALOG.map((e) => e.recipeId as string).sort();
    expect(Object.keys(RECIPE_CUSTOMER).sort()).toEqual(catalogIds);
    for (const id of Object.keys(RECIPE_CUSTOMER)) expect(getRecipe(id as RecipeId)).toBeDefined();
  });

  it("各レシピの客は、そのレシピの段階までに登場している", () => {
    for (const { recipeId, chapter } of MENU_CATALOG) {
      const key = RECIPE_CUSTOMER[recipeId]!;
      expect(orderCustomerByKey(key).debutStage, `${recipeId} -> ${key}`).toBeLessThanOrEqual(chapter);
    }
  });

  it("10 人全員が少なくとも 1 レシピを受け持ち、各段階に新しく登場した客はその段階のレシピを持つ", () => {
    const used = new Set(Object.values(RECIPE_CUSTOMER));
    expect(used.size).toBe(10);
    for (const c of ORDER_CUSTOMERS) {
      const own = MENU_CATALOG.filter((e) => e.chapter === c.debutStage && RECIPE_CUSTOMER[e.recipeId] === c.key);
      expect(own.length, c.key).toBeGreaterThan(0);
    }
  });

  it("orderCustomerForRecipe はレシピだけで決まり、表に無いレシピでも第1段階の客を決定的に返す", () => {
    expect(orderCustomerForRecipe("pescatore").key).toBe("marco");
    expect(orderCustomerForRecipe("pescatore")).toBe(orderCustomerForRecipe("pescatore"));
    const fallback = orderCustomerForRecipe("not-a-catalog-recipe");
    expect(fallback.debutStage).toBe(1);
    expect(orderCustomerForRecipe("not-a-catalog-recipe")).toBe(fallback);
  });
});
