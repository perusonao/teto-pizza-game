import { describe, expect, it } from "vitest";
import {
  buildHintLine,
  CHEESE_DONE_HINT,
  DEFAULT_READY_HINT,
  RECIPE_HINTS,
  SAUCE_DONE_HINT,
  SAUCE_FALLBACK_HINT,
  SAUCE_FALLBACK_HINT_EXPLICIT,
  STEP_NEXT_FALLBACK_HINT,
} from "./hints";
import { getIngredient } from "./ingredients";
import { RECIPES, type Recipe } from "./recipes";
import { countUsedIngredient } from "../logic/scoring";
import { isSqueezeIngredientId } from "../logic/squeeze";
import { createEmptyPizza, type PizzaState } from "../state/pizzaState";
import type { MakingStep } from "../state/gameReducer";
import { MULTI_SAUCE_RECIPE_IDS } from "../logic/testSupport/requiredSauces";

/**
 * Issue #521 S2 + Issue #954:
 * - Every required sauce is checked in requirement order during SAUCE (a two-sauce recipe is not done with only the first painted).
 * - Each PREPARE step (SAUCE / CHEESE / TOPPING) inspects only its own category's pre-bake requirements, so neither skipped earlier
 *   steps nor satisfied current steps ever bleed another step's copy onto the order card.
 */

function expectedStepHintText(recipe: Recipe, pizza: PizzaState, step: MakingStep, isExplicitHint: boolean): string {
  const hints = RECIPE_HINTS[recipe.id];
  const readyText = hints?.ready ?? DEFAULT_READY_HINT;
  const preBake = recipe.requiredIngredients.filter((req) => req.applicationPhase !== "POST_BAKE");
  const sauces = preBake.filter((req) => getIngredient(req.ingredientId)?.category === "sauce");
  const cheeses = preBake.filter((req) => getIngredient(req.ingredientId)?.category === "cheese");
  const toppings = preBake.filter((req) => getIngredient(req.ingredientId)?.category === "topping");

  if (step === "SAUCE") {
    const missingSauce = sauces.find((req) => !pizza.sauceIds.includes(req.ingredientId));
    if (missingSauce) {
      if (missingSauce === sauces[0]) {
        return isExplicitHint ? (hints?.emptyHint ?? SAUCE_FALLBACK_HINT_EXPLICIT) : (hints?.empty ?? SAUCE_FALLBACK_HINT);
      }
      const base = hints?.missing[missingSauce.ingredientId] ?? `${getIngredient(missingSauce.ingredientId)?.nameJa}も塗ってみよう！`;
      return isExplicitHint ? (hints?.missingHint?.[missingSauce.ingredientId] ?? base) : base;
    }
    if (cheeses.length > 0 || toppings.length > 0) return sauces.length > 0 ? SAUCE_DONE_HINT : STEP_NEXT_FALLBACK_HINT;
    return readyText;
  }
  if (step === "CHEESE") {
    const missingCheese = cheeses.find((req) => countUsedIngredient(pizza, req.ingredientId) < req.minCount);
    if (missingCheese) {
      const name = getIngredient(missingCheese.ingredientId)?.nameJa ?? "チーズ";
      return isExplicitHint
        ? (hints?.missingHint?.[missingCheese.ingredientId] ?? `${name}を選んでピザをタップするとのせられるよ。まんべんなく広げてみて！`)
        : (hints?.missing[missingCheese.ingredientId] ?? `${name}をのせてみよう！`);
    }
    if (toppings.length > 0) return cheeses.length > 0 ? CHEESE_DONE_HINT : STEP_NEXT_FALLBACK_HINT;
    return readyText;
  }
  if (step === "TOPPING") {
    const missingTopping = toppings.find((req) => countUsedIngredient(pizza, req.ingredientId) < req.minCount);
    if (missingTopping) {
      const name = getIngredient(missingTopping.ingredientId)?.nameJa ?? "具材";
      const fallbackExplicit = isSqueezeIngredientId(missingTopping.ingredientId)
        ? `${name}を選んで、ピザをタップかなぞるとのせられるよ！`
        : `${name}を選んでピザをタップするとのせられるよ。バランスよく並べてみて！`;
      return isExplicitHint
        ? (hints?.missingHint?.[missingTopping.ingredientId] ?? fallbackExplicit)
        : (hints?.missing[missingTopping.ingredientId] ?? `${name}をのせてみよう！`);
    }
    return readyText;
  }
  return readyText;
}

function pizzaWith(sauceIds: string[], pieces: Record<string, number> = {}): PizzaState {
  const pizza = createEmptyPizza();
  pizza.sauceIds = sauceIds;
  let n = 0;
  for (const [ingredientId, count] of Object.entries(pieces)) {
    for (let i = 0; i < count; i += 1) pizza.toppings.push({ id: `t${n}`, ingredientId, x: 15 + n * 9, y: 50 });
    n += 1;
  }
  return pizza;
}

const STEPS: MakingStep[] = ["SAUCE", "CHEESE", "TOPPING"];
const SAUCE_STATES = [[], ["tomato-sauce"], ["olive-oil"], ["pesto"], ["tomato-sauce", "olive-oil"], ["pesto", "tomato-sauce"]];

describe("every production recipe: step-scoped hint contract holds across all steps and states", () => {
  it("all one-sauce / no-sauce recipes x 3 steps x sauce states x piece states x explicit/not", () => {
    let checked = 0;
    for (const recipe of RECIPES.filter((r) => !MULTI_SAUCE_RECIPE_IDS.includes(r.id)) as readonly Recipe[]) {
      const nonSauce = recipe.requiredIngredients.filter(
        (r) => r.applicationPhase !== "POST_BAKE" && getIngredient(r.ingredientId)?.category !== "sauce",
      );
      const pieceStates: Array<Record<string, number>> = [
        {},
        Object.fromEntries(nonSauce.slice(0, 1).map((r) => [r.ingredientId, r.minCount])),
        Object.fromEntries(nonSauce.map((r) => [r.ingredientId, r.minCount])),
        Object.fromEntries(nonSauce.map((r) => [r.ingredientId, 1])),
      ];
      for (const step of STEPS) {
        for (const sauces of SAUCE_STATES) {
          for (const pieces of pieceStates) {
            for (const explicit of [false, true]) {
              const pizza = pizzaWith(sauces, pieces);
              const line = buildHintLine(recipe, pizza, step, explicit);
              expect(
                line.textJa,
                `${recipe.id} ${step} ${sauces.join("+")} ${JSON.stringify(pieces)} explicit=${explicit}`,
              ).toBe(expectedStepHintText(recipe, pizza, step, explicit));
              expect(line.id).toBe(`hint.${recipe.id}`);
              checked += 1;
            }
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(RECIPES.length * 100);
  });

  it("only the allowlisted recipes have two sauce requirements", () => {
    for (const recipe of RECIPES) {
      const sauces = recipe.requiredIngredients.filter((r) => getIngredient(r.ingredientId)?.category === "sauce");
      if (MULTI_SAUCE_RECIPE_IDS.includes(recipe.id)) expect(sauces.length, recipe.id).toBe(2);
      else expect(sauces.length, recipe.id).toBeLessThanOrEqual(1);
    }
  });

  it("grandma-pizza (production): SAUCE checks both sauces in order; CHEESE and TOPPING stay scoped to their own step", () => {
    const grandma = RECIPES.find((r) => r.id === "grandma-pizza")!;
    const pieces = { mozzarella: 3, garlic: 2 };
    // SAUCE step: tomato-sauce -> olive-oil -> SAUCE_DONE_HINT (never leaks mozzarella/ready into SAUCE)
    expect(buildHintLine(grandma, pizzaWith([]), "SAUCE", false).textJa).toBe("指でくるくるなぞってトマトソースを塗ろう！");
    expect(buildHintLine(grandma, pizzaWith(["olive-oil"], pieces), "SAUCE", false).textJa).toBe("指でくるくるなぞってトマトソースを塗ろう！");
    expect(buildHintLine(grandma, pizzaWith(["tomato-sauce"], pieces), "SAUCE", false).textJa).toBe("オリーブオイルも塗ってみよう！");
    expect(buildHintLine(grandma, pizzaWith(["tomato-sauce", "olive-oil"]), "SAUCE", false).textJa).toBe(SAUCE_DONE_HINT);
    // CHEESE step: asks for mozzarella regardless of sauce state, then CHEESE_DONE_HINT
    expect(buildHintLine(grandma, pizzaWith([]), "CHEESE", false).textJa).toBe("モッツァレラをのせてみよう！");
    expect(buildHintLine(grandma, pizzaWith(["tomato-sauce", "olive-oil"]), "CHEESE", false).textJa).toBe("モッツァレラをのせてみよう！");
    expect(buildHintLine(grandma, pizzaWith(["tomato-sauce", "olive-oil"], { mozzarella: 3 }), "CHEESE", false).textJa).toBe(CHEESE_DONE_HINT);
    // TOPPING step: asks for garlic regardless of earlier steps, then ready
    expect(buildHintLine(grandma, pizzaWith([]), "TOPPING", false).textJa).toBe("にんにくをのせてみよう！");
    expect(buildHintLine(grandma, pizzaWith(["olive-oil", "tomato-sauce"], pieces), "TOPPING", false).textJa).toBe(DEFAULT_READY_HINT);
  });
});

describe("a recipe with two required sauces (synthetic: tomato-sauce + olive-oil + mozzarella 3 + garlic 2)", () => {
  const twoSauce = {
    id: "synthetic-two-sauce",
    nameJa: "テスト",
    description: "",
    requiredIngredients: [
      { ingredientId: "tomato-sauce", minCount: 1 },
      { ingredientId: "olive-oil", minCount: 1 },
      { ingredientId: "mozzarella", minCount: 3 },
      { ingredientId: "garlic", minCount: 2 },
    ],
    bakeTarget: { start: 56, end: 76 },
    baseRewardPitz: 100,
  } as unknown as Recipe;
  const allPieces = { mozzarella: 3, garlic: 2 };
  const text = (sauces: string[], pieces: Record<string, number> = {}, step: MakingStep = "SAUCE", explicit = false) =>
    buildHintLine(twoSauce, pizzaWith(sauces, pieces), step, explicit).textJa;

  it("nothing painted in SAUCE: the first sauce's line", () => {
    expect(text([], {}, "SAUCE")).toBe(SAUCE_FALLBACK_HINT);
  });

  it("only the first sauce painted in SAUCE, everything else placed: NOT done -- it asks for the second sauce", () => {
    const line = text(["tomato-sauce"], allPieces, "SAUCE");
    expect(line).toBe("オリーブオイルも塗ってみよう！");
    expect(line).not.toContain("焼く");
    expect(line).not.toContain("次へ");
  });

  it("only the second sauce painted in SAUCE: the FIRST sauce is still asked for first", () => {
    expect(text(["olive-oil"], allPieces, "SAUCE")).toBe(SAUCE_FALLBACK_HINT);
  });

  it("both sauces in either order: SAUCE finishes with next-step copy, CHEESE asks for cheese, TOPPING asks for topping / ready", () => {
    for (const order of [["tomato-sauce", "olive-oil"], ["olive-oil", "tomato-sauce"]]) {
      expect(text(order, {}, "SAUCE")).toBe(SAUCE_DONE_HINT);
      expect(text(order, {}, "CHEESE")).toBe("モッツァレラをのせてみよう！");
      expect(text(order, { mozzarella: 3 }, "CHEESE")).toBe(CHEESE_DONE_HINT);
      expect(text(order, { mozzarella: 3 }, "TOPPING")).toBe("にんにくをのせてみよう！");
      expect(text(order, allPieces, "TOPPING")).toBe(DEFAULT_READY_HINT);
    }
  });

  it("step isolation: SAUCE asks for the missing second sauce, while CHEESE and TOPPING stay on their own step", () => {
    expect(text(["tomato-sauce"], allPieces, "SAUCE")).toBe("オリーブオイルも塗ってみよう！");
    expect(text(["tomato-sauce"], allPieces, "CHEESE")).toBe(CHEESE_DONE_HINT);
    expect(text(["tomato-sauce"], allPieces, "TOPPING")).toBe(DEFAULT_READY_HINT);
  });

  it("an authored `missing[<second sauce>]` line wins over the default, and the explicit hint still uses it", () => {
    RECIPE_HINTS["synthetic-two-sauce"] = {
      empty: "トマトを塗ろう",
      emptyHint: "くわしく：トマト",
      missing: { "olive-oil": "仕上げにオイルも！" },
      ready: "できた！",
    };
    try {
      expect(text(["tomato-sauce"], allPieces, "SAUCE")).toBe("仕上げにオイルも！");
      expect(text(["tomato-sauce"], allPieces, "SAUCE", true)).toBe("仕上げにオイルも！");
      expect(text([], {}, "SAUCE")).toBe("トマトを塗ろう");
      expect(text([], {}, "SAUCE", true)).toBe("くわしく：トマト");
      expect(text(["tomato-sauce", "olive-oil"], allPieces, "SAUCE")).toBe(SAUCE_DONE_HINT);
      expect(text(["tomato-sauce", "olive-oil"], allPieces, "TOPPING")).toBe("できた！");
    } finally {
      delete RECIPE_HINTS["synthetic-two-sauce"];
    }
  });

  it("the line names no recipe, count or sauce the player has not been told about (only the missing required sauce's own name)", () => {
    const line = text(["tomato-sauce"], allPieces, "SAUCE");
    expect(line).not.toMatch(/2|二|ふたつ|２種|両方/);
  });
});
