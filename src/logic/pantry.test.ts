import { describe, expect, it } from "vitest";
import { INGREDIENTS, STARTER_INGREDIENT_IDS, getIngredient } from "../data/ingredients";
import { RECIPES } from "../data/recipes";
import type { DexEntry, DexState } from "../state/dex";
import { materialOffer } from "./materialShop";
import {
  PANTRY_LOW_STOCK_PIZZAS,
  pantryItems,
  pantryStockLabelJa,
  recipesUsingIngredient,
  sortPantryItems,
  stockInPizzas,
  unitsPerPizza,
} from "./pantry";

const scatterFinite = INGREDIENTS.find((i) => i.placement === "scatter" && materialOffer(i) !== null)!;
const spreadFinite = INGREDIENTS.find((i) => i.placement !== "scatter" && materialOffer(i) !== null)!;

function dexOf(ids: readonly string[]): DexState {
  return ids.map((recipeId): DexEntry => ({ recipeId, discovered: true, bestScore: 90, bestStars: 4, timesMade: 1 }));
}

describe("pantry display units (Q-3a / Q-6b)", () => {
  it("scatter stock reads 'ピザ◯枚分（◯個）' and a sauce reads 'ピザ◯枚分'", () => {
    const k = unitsPerPizza(scatterFinite);
    expect(k).toBeGreaterThanOrEqual(1);
    expect(pantryStockLabelJa(scatterFinite, k * 10)).toBe(`ピザ10枚分（${k * 10}個）`);
    expect(pantryStockLabelJa(spreadFinite, 7)).toBe("ピザ7枚分");
    expect(stockInPizzas(scatterFinite, k * 2 + (k - 1))).toBe(2);
    expect(stockInPizzas(scatterFinite, 0)).toBe(0);
    expect(stockInPizzas(scatterFinite, Number.NaN)).toBe(0);
  });
});

describe("pantryItems / sortPantryItems", () => {
  const owned = [...STARTER_INGREDIENT_IDS, scatterFinite.id, spreadFinite.id];
  const k = unitsPerPizza(scatterFinite);

  it("lists owned ingredients only; with no starterStock the starters are unlimited, with it they are finite", () => {
    const unlimited = pantryItems({ ownedIngredientIds: owned, inventory: {} });
    expect(unlimited.filter((i) => i.isStarter).every((i) => i.stock === "UNLIMITED")).toBe(true);
    const finite = pantryItems({
      ownedIngredientIds: owned,
      inventory: { [scatterFinite.id]: 0 },
      starterStock: { "tomato-sauce": 0, mozzarella: 5, basil: 40 },
    });
    expect(finite.map((i) => i.ingredient.id)).toEqual(
      INGREDIENTS.filter((i) => owned.includes(i.id)).map((i) => i.id),
    );
    const zero = finite.find((i) => i.ingredient.id === scatterFinite.id)!;
    expect(zero.empty).toBe(true);
    expect(zero.low).toBe(false);
  });

  it("flags low stock at <= PANTRY_LOW_STOCK_PIZZAS pizzas but not empty", () => {
    const items = pantryItems({
      ownedIngredientIds: owned,
      inventory: { [scatterFinite.id]: k * PANTRY_LOW_STOCK_PIZZAS, [spreadFinite.id]: PANTRY_LOW_STOCK_PIZZAS + 1 },
    });
    expect(items.find((i) => i.ingredient.id === scatterFinite.id)!.low).toBe(true);
    expect(items.find((i) => i.ingredient.id === spreadFinite.id)!.low).toBe(false);
  });

  it("'残りが少ない順' puts empties first, then fewest pizzas, stable by shelf order; shelf mode keeps catalog order", () => {
    const items = pantryItems({
      ownedIngredientIds: owned,
      inventory: { [scatterFinite.id]: k * 5, [spreadFinite.id]: 0 },
      starterStock: { "tomato-sauce": 10, mozzarella: 10 * 3, basil: 1 },
    });
    const low = sortPantryItems(items, "LOW_STOCK");
    expect(low[0].ingredient.id).toBe(spreadFinite.id);
    const pizzas = low.map((i) => i.pizzas as number);
    expect([...pizzas].sort((a, b) => a - b)).toEqual(pizzas);
    expect(sortPantryItems(items, "SHELF").map((i) => i.ingredient.id)).toEqual(items.map((i) => i.ingredient.id));
    expect(low).toHaveLength(items.length);
  });
});

describe("recipesUsingIngredient (reverse lookup, Q-5)", () => {
  const margherita = RECIPES.find((r) => r.id === "margherita")!;

  it("only lists discovered recipes — undiscovered names never appear", () => {
    const withMozz = RECIPES.filter((r) => r.requiredIngredients.some((q) => q.ingredientId === "mozzarella"));
    expect(withMozz.length).toBeGreaterThan(3);
    const none = recipesUsingIngredient("mozzarella", { dex: [], inventory: {} });
    expect(none).toEqual([]);
    const some = recipesUsingIngredient("mozzarella", { dex: dexOf([margherita.id]), inventory: {} });
    expect(some.map((u) => u.recipe.id)).toEqual(["margherita"]);
  });

  it("'あと◯枚' is the minimum over every required ingredient's stock (starters included when finite)", () => {
    const full = Object.fromEntries(STARTER_INGREDIENT_IDS.map((id) => [id, 10 * unitsPerPizza(getIngredient(id)!)]));
    const a = recipesUsingIngredient("mozzarella", { dex: dexOf(["margherita"]), inventory: {}, starterStock: full });
    expect(a[0].pizzasLeft).toBe(10);
    const b = recipesUsingIngredient("mozzarella", {
      dex: dexOf(["margherita"]),
      inventory: {},
      starterStock: { ...full, "tomato-sauce": 2 },
    });
    expect(b[0].pizzasLeft).toBe(2);
    const c = recipesUsingIngredient("mozzarella", {
      dex: dexOf(["margherita"]),
      inventory: {},
      starterStock: { ...full, basil: 0 },
    });
    expect(c[0].pizzasLeft).toBe(0);
  });

  it("clamps negative or non-finite inventory stock to 0 and ignores non-finite minCount in reverse lookup", () => {
    const customRecipe = {
      ...margherita,
      id: "custom-pantry-test",
      requiredIngredients: [
        { ingredientId: scatterFinite.id, minCount: 2 },
        { ingredientId: spreadFinite.id, minCount: 1 },
      ],
    };
    const neg = recipesUsingIngredient(scatterFinite.id, {
      dex: dexOf([customRecipe.id]),
      inventory: { [scatterFinite.id]: -5, [spreadFinite.id]: 10 },
      recipes: [customRecipe],
    });
    expect(neg[0].pizzasLeft).toBe(0);

    const nanStock = recipesUsingIngredient(scatterFinite.id, {
      dex: dexOf([customRecipe.id]),
      inventory: { [scatterFinite.id]: Number.NaN, [spreadFinite.id]: 10 },
      recipes: [customRecipe],
    });
    expect(nanStock[0].pizzasLeft).toBe(0);

    const badMinCountRecipe = {
      ...customRecipe,
      requiredIngredients: [
        { ingredientId: scatterFinite.id, minCount: Number.NaN },
        { ingredientId: spreadFinite.id, minCount: 1 },
      ],
    };
    const withBadMinCount = recipesUsingIngredient(scatterFinite.id, {
      dex: dexOf([badMinCountRecipe.id]),
      inventory: { [scatterFinite.id]: 4, [spreadFinite.id]: 10 },
      recipes: [badMinCountRecipe],
    });
    expect(withBadMinCount[0].pizzasLeft).toBe(4);
  });
});

describe("pantry defensive handling of negative and non-finite stock", () => {
  it("sanitizes negative and non-finite stock in pantryStockLabelJa", () => {
    for (const bad of [-3, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(pantryStockLabelJa(scatterFinite, bad)).toBe("ピザ0枚分（0個）");
      expect(pantryStockLabelJa(spreadFinite, bad)).toBe("ピザ0枚分");
    }
  });

  it("normalizes negative and non-finite inventory values in pantryItems and keeps sortPantryItems deterministic", () => {
    const items = pantryItems({
      ownedIngredientIds: [scatterFinite.id, spreadFinite.id],
      inventory: { [scatterFinite.id]: Number.NaN, [spreadFinite.id]: Number.POSITIVE_INFINITY },
    });
    for (const item of items) {
      expect(item.stock).toBe(0);
      expect(item.pizzas).toBe(0);
      expect(item.empty).toBe(true);
      expect(item.low).toBe(false);
    }

    const negItems = pantryItems({
      ownedIngredientIds: [scatterFinite.id],
      inventory: { [scatterFinite.id]: -4 },
    });
    expect(negItems[0].stock).toBe(0);
    expect(negItems[0].pizzas).toBe(0);
    expect(negItems[0].empty).toBe(true);
    expect(negItems[0].low).toBe(false);

    // Direct call to sortPantryItems with corrupted NaN entries still places them at 0 (before positive stock).
    const sorted = sortPantryItems(
      [
        { ingredient: spreadFinite, stock: 5, pizzas: 5, isStarter: false, empty: false, low: false },
        { ingredient: scatterFinite, stock: Number.NaN, pizzas: Number.NaN, isStarter: false, empty: true, low: false },
      ],
      "LOW_STOCK",
    );
    expect(sorted.map((i) => i.ingredient.id)).toEqual([scatterFinite.id, spreadFinite.id]);
  });
});

