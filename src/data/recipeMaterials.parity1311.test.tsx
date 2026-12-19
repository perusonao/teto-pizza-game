/**
 * Issue #1311 (recurrence of #1305 / #1306 / #1310): 注文表示・お手本・調理画面の材料ボタン・判定の材料リストが、全レシピ・全状態で
 * 一致することを固定する。どの経路も `recipeMaterials`（./recipeMaterials.ts）から導出されるので、名前・ボタン・個数は 1 か所で決まる。
 */
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { INGREDIENTS, getIngredient } from "./ingredients";
import { RECIPES, getRecipe } from "./recipes";
import { finiteRequirementNeed, recipeMaterials } from "./recipeMaterials";
import { getPlayerReferencePizza } from "./playerReference";
import { deriveCoreSteps } from "./cookingProfiles";
import { buildHintLine } from "./hints";
import { orderBoardCardView, type OrderBoardInputs } from "../state/orderBoard";
import { recipeStockShortage } from "../state/recipeDiscoveryState";
import { finishTrayIngredients, trayIngredientsFor } from "../logic/prepareDock";
import { OrderBoardScreen } from "../screens/OrderBoardScreen";
import { createEmptyPizza } from "../state/pizzaState";

const ALL_IDS = INGREDIENTS.map((i) => i.id);
const STOCKED: OrderBoardInputs = {
  dex: {} as OrderBoardInputs["dex"],
  ownedIngredientIds: ALL_IDS,
  unlockedForShopIngredientIds: ALL_IDS,
  inventory: Object.fromEntries(ALL_IDS.map((id) => [id, 99])),
  pitzBalance: 99999,
};
afterEach(cleanup);

describe("Issue #1311: one material list for card / tray / 見本 / steps / hints / stock", () => {
  it("covers every recipe", () => {
    expect(RECIPES.length).toBeGreaterThan(100);
  });

  it("the material list is the recipe's requiredIngredients, name and count included", () => {
    for (const recipe of RECIPES) {
      const materials = recipeMaterials(recipe);
      expect(materials.map((m) => m.ingredientId), recipe.id).toEqual(recipe.requiredIngredients.map((r) => r.ingredientId));
      for (const m of materials) {
        expect(m.ingredient, `${recipe.id}/${m.ingredientId}`).toBeDefined();
        expect(m.nameJa).toBe(getIngredient(m.ingredientId)!.nameJa);
        expect(m.need).toBe(finiteRequirementNeed(m.ingredient!, m.minCount));
      }
    }
  });

  it("order card: same ids, names and counts as the list, and the 見本 draws the same pieces (stocked)", () => {
    for (const recipe of RECIPES) {
      const card = orderBoardCardView({ id: "board-1", recipeId: recipe.id, condition: null }, STOCKED, 1);
      if (!card) continue;
      const materials = recipeMaterials(recipe);
      expect(card.ingredients.map((i) => [i.ingredientId, i.nameJa, i.need]), recipe.id).toEqual(materials.map((m) => [m.ingredientId, m.nameJa, m.need]));
      const reference = getPlayerReferencePizza(recipe);
      const drawn = new Map(reference.pieceGroups.map((g) => [g.ingredientId, g.positions.length]));
      expect([...drawn.keys()], recipe.id).toEqual(materials.filter((m) => m.category !== "sauce").map((m) => m.ingredientId));
      for (const m of materials.filter((x) => x.category !== "sauce")) expect(drawn.get(m.ingredientId), `${recipe.id}/${m.ingredientId}`).toBe(m.need);
      expect(reference.sauceIngredientId, recipe.id).toBe(materials.find((m) => m.category === "sauce")?.ingredientId ?? null);
    }
  });

  it("tray: every material has a button on the step that owns it, and no other button appears (guided round, owned)", () => {
    for (const recipe of RECIPES) {
      const materials = recipeMaterials(recipe);
      const steps = deriveCoreSteps(recipe);
      const shown = new Set<string>();
      for (const [category, step] of [["sauce", "SAUCE"], ["cheese", "CHEESE"], ["topping", "TOPPING"]] as const) {
        const tray = trayIngredientsFor(category, { ownedIngredientIds: ALL_IDS, freeCook: false, recipe }).map((i) => i.id);
        const expected = materials.filter((m) => m.category === category).map((m) => m.ingredientId);
        expect(new Set(tray), `${recipe.id}/${step}`).toEqual(new Set(expected));
        // a step exists exactly when a pre-bake material needs it; a tray for a step the round never visits would be unreachable
        for (const m of materials.filter((x) => x.category === category && x.phase === "PRE_BAKE")) expect(steps, `${recipe.id}/${m.ingredientId}`).toContain(step);
        tray.forEach((id) => shown.add(id));
      }
      const finish = finishTrayIngredients(recipe, ALL_IDS).map((i) => i.id);
      for (const m of materials.filter((x) => x.phase === "POST_BAKE")) {
        expect(steps).toContain("FINISH");
        expect(finish, `${recipe.id}/${m.ingredientId}`).toContain(m.ingredientId);
      }
      finish.forEach((id) => shown.add(id));
      expect(shown, recipe.id).toEqual(new Set(materials.map((m) => m.ingredientId)));
    }
  });

  it("stock authority: the shortage's need equals the card's need for every material, in every stock state", () => {
    for (const recipe of RECIPES) {
      for (const state of ["all-zero", "one-short", "enough"] as const) {
        const materials = recipeMaterials(recipe);
        const inventory: Record<string, number> = {};
        const starterStock: Record<string, number> = {};
        for (const m of materials) {
          const have = state === "all-zero" ? 0 : state === "one-short" ? Math.max(0, m.need - 1) : m.need;
          inventory[m.ingredientId] = have;
          starterStock[m.ingredientId] = have;
        }
        const inputs: OrderBoardInputs = { ...STOCKED, inventory, starterStock };
        const shortages = new Map(recipeStockShortage(recipe, inputs).map((s) => [s.ingredientId, s]));
        const card = orderBoardCardView({ id: "board-1", recipeId: recipe.id, condition: null }, inputs, 1);
        if (!card) continue;
        for (const ing of card.ingredients) {
          expect(ing.need, `${recipe.id}/${ing.ingredientId}/${state}`).toBe(materials.find((m) => m.ingredientId === ing.ingredientId)!.need);
          expect(ing.ok, `${recipe.id}/${ing.ingredientId}/${state}`).toBe(!shortages.has(ing.ingredientId));
          if (shortages.has(ing.ingredientId)) expect(shortages.get(ing.ingredientId)!.need).toBe(ing.need);
        }
      }
    }
  });

  it("every step hint that names a material names one of the list's (pre-bake) materials", () => {
    for (const recipe of RECIPES) {
      for (const step of ["SAUCE", "CHEESE", "TOPPING"] as const) {
        const text = buildHintLine(recipe, createEmptyPizza(), step, true).textJa;
        const named = INGREDIENTS.filter((i) => text.includes(i.nameJa) && i.nameJa.length >= 3).map((i) => i.id);
        const listed = new Set(recipeMaterials(recipe).map((m) => m.ingredientId));
        // the hint may only name a material of THIS recipe (a generic line names none)
        for (const id of named) expect(listed.has(id) || recipeMaterials(recipe).some((m) => getIngredient(id)!.nameJa.includes(m.nameJa) || m.nameJa.includes(getIngredient(id)!.nameJa)), `${recipe.id}/${step}: ${text}`).toBe(true);
      }
    }
  });

  it("the short chip keeps the stock and the shortfall in its title", () => {
    const board = { orders: [{ id: "board-1", recipeId: "napoletana" as never, condition: null }], nextSeq: 2 };
    const { container } = render(
      <OrderBoardScreen board={board} inputs={{ ...STOCKED, inventory: { ...STOCKED.inventory, anchovy: 1 } }} onTakeOrder={vi.fn()} onOpenShop={vi.fn()} onBack={vi.fn()} />,
    );
    expect(container.querySelector('li[data-ingredient-id="anchovy"] .board-order-card__stock')).toHaveAttribute("title", "在庫1／必要3（あと2足りません）");
  });

  it("the rendered card prints the required count in every state: short, enough and unlimited (the #1310 napoletana anchovy case)", () => {
    const recipe = getRecipe("napoletana")!;
    expect(recipeMaterials(recipe).find((m) => m.ingredientId === "anchovy")!.need).toBe(3);
    const board = { orders: [{ id: "board-1", recipeId: recipe.id, condition: null }], nextSeq: 2 };
    const textOf = (inputs: OrderBoardInputs, ingredientId: string) => {
      const { container, unmount } = render(<OrderBoardScreen board={board} inputs={inputs} onTakeOrder={vi.fn()} onOpenShop={vi.fn()} onBack={vi.fn()} />);
      const text = container.querySelector(`li[data-ingredient-id="${ingredientId}"]`)!.textContent;
      unmount();
      return text;
    };
    // 在庫 1: 差分（「不足 ×2」）ではなく必要 3 を出す（お手本の 3 と同じ数）。在庫・不足数は title
    const short = textOf({ ...STOCKED, inventory: { ...STOCKED.inventory, anchovy: 1 } }, "anchovy");
    expect(short).toMatch(/アンチョビ 必要3$/);
    expect(short).not.toMatch(/×2/);
    // 在庫が足りる: 在庫と必要数
    expect(textOf({ ...STOCKED, inventory: { ...STOCKED.inventory, anchovy: 5 } }, "anchovy")).toMatch(/在庫5／必要3/);
    // 常備材料（モッツァレラ 必要 2）: 在庫を数えなくても必要数は出す
    expect(textOf(STOCKED, "mozzarella")).toMatch(/必要2/);
  });
});
