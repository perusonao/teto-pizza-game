import { describe, expect, it } from "vitest";
import {
  buildHintLine,
  CHEESE_DONE_HINT,
  CHEESE_EXCESS_HINT,
  DEFAULT_READY_HINT,
  DOUGH2_HINT,
  LEGACY_DOUGH_HINT,
  RECIPE_HINTS,
  SAUCE_DONE_HINT,
  SAUCE_THIN_HINT,
  SAUCE_THIN_HINT_EXPLICIT,
} from "./hints";
import { buildIdealSauceFixture } from "./referencePizza";
import { evaluatePizzaCompletion } from "../logic/completionGate";
import { RECIPES, getRecipe } from "./recipes";
import { createEmptyPizza, type PizzaState } from "../state/pizzaState";

function pizzaWith(sauceIds: string[], pieces: Record<string, number> = {}): PizzaState {
  const pizza = createEmptyPizza();
  pizza.sauceIds = sauceIds;
  let n = 0;
  for (const [ingredientId, count] of Object.entries(pieces)) {
    for (let i = 0; i < count; i += 1) {
      pizza.toppings.push({ id: `t${n}`, ingredientId, x: 20 + (n % 5) * 12, y: 30 + Math.floor(n / 5) * 12 });
      n += 1;
    }
  }
  return pizza;
}

/**
 * Phase 4A-1B.1 Fix A (First Sauce Touch): the very first hint a player sees (no sauce
 * applied yet, hint button never pressed) must itself convey the touch gesture ("指でなぞる" /
 * "塗る"), not just name the ingredient -- a first-time player was previously told *what* to
 * apply but not *how*. This never introduces a new tutorial state/save flag/modal: it's a
 * copy-only change to the existing `empty` hint line already shown on BEGIN_PREPARE.
 */
describe("First Sauce Touch copy (Phase 4A-1B.1 Fix A)", () => {
  it("every recipe's default (non-explicit) empty-sauce hint mentions both the finger-trace gesture and painting the sauce", () => {
    for (const recipe of RECIPES) {
      const hints = RECIPE_HINTS[recipe.id];
      if (!hints) continue; // fugazza has no RECIPE_HINTS entry -- out of scope, unchanged.
      expect(hints.empty).toContain("指でくるくるなぞって");
      expect(hints.empty).toMatch(/塗/);
    }
  });

  it("buildHintLine's initial (non-explicit) call for Margherita returns the gesture-guidance copy, not just the old ingredient-only line", () => {
    const recipe = getRecipe("margherita");
    if (!recipe) throw new Error("margherita recipe fixture is missing");
    const line = buildHintLine(recipe, createEmptyPizza(), "SAUCE");
    expect(line.textJa).toBe("指でくるくるなぞってトマトソースを塗ろう！");
  });

  it("the explicit hint (ヒント button) copy is unchanged -- Fix A only touches the default first-shown line", () => {
    const recipe = getRecipe("margherita");
    if (!recipe) throw new Error("margherita recipe fixture is missing");
    const line = buildHintLine(recipe, createEmptyPizza(), "SAUCE", true);
    expect(line.textJa).toBe(
      "ピザを指でなぞると、トマトソースが塗れるよ。ふちの近くまで大胆に広げてみて！",
    );
  });
});

describe("Issue #33 D1: DOUGH hint branch", () => {
  it("never falls through to the recipe's own sauce copy while makingStep is DOUGH", () => {
    const recipe = getRecipe("margherita");
    if (!recipe) throw new Error("margherita recipe fixture is missing");
    const line = buildHintLine(recipe, createEmptyPizza(), "DOUGH");
    expect(line.textJa).not.toMatch(/ソース/);
    expect(line.textJa).toBe(DOUGH2_HINT);
  });

  it("Phase 5 (K6 = a): the recorded DOUGH hint is the Dough 2.0 line, never the pre-Dough-2.0 one", () => {
    const recipe = getRecipe("margherita")!;
    expect(buildHintLine(recipe, createEmptyPizza(), "DOUGH").textJa).not.toBe(LEGACY_DOUGH_HINT);
  });

  it("the explicit DOUGH hint differs from the default one", () => {
    const recipe = getRecipe("margherita");
    if (!recipe) throw new Error("margherita recipe fixture is missing");
    const defaultLine = buildHintLine(recipe, createEmptyPizza(), "DOUGH");
    const explicitLine = buildHintLine(recipe, createEmptyPizza(), "DOUGH", true);
    expect(explicitLine.textJa).not.toBe(defaultLine.textJa);
  });
});

describe("Issue #954 & PR #957: step-scoped order-card hints and CHEESE normal/explicit copy", () => {
  const margherita = getRecipe("margherita")!;

  it("CHEESE never shows SAUCE copy even when no sauce was painted, and has a distinct normal/explicit pair", () => {
    const normal = buildHintLine(margherita, createEmptyPizza(), "CHEESE", false);
    const explicit = buildHintLine(margherita, createEmptyPizza(), "CHEESE", true);

    expect(normal.textJa).toContain("モッツァレラ");
    expect(normal.textJa).toContain("タップ");
    expect(normal.textJa).not.toMatch(/トマトソース|ドラッグ/);

    expect(explicit.textJa).toContain("モッツァレラ");
    expect(explicit.textJa).toContain("タップ");
    expect(explicit.textJa).not.toMatch(/トマトソース|ドラッグ/);
    expect(explicit.textJa).not.toBe(normal.textJa);
  });

  it("SAUCE stays on SAUCE completion copy after painting required sauce and never leaks CHEESE/TOPPING copy", () => {
    const painted = pizzaWith(["tomato-sauce"]);
    const normal = buildHintLine(margherita, painted, "SAUCE", false);
    const explicit = buildHintLine(margherita, painted, "SAUCE", true);

    expect(normal.textJa).toBe(SAUCE_DONE_HINT);
    expect(explicit.textJa).toBe(SAUCE_DONE_HINT);
    expect(normal.textJa).not.toMatch(/モッツァレラ|バジル|ドラッグ/);
  });

  it("CHEESE stays on CHEESE completion copy after placing required cheese when TOPPING follows", () => {
    const withCheese = pizzaWith(["tomato-sauce"], { mozzarella: 3 });
    const normal = buildHintLine(margherita, withCheese, "CHEESE", false);
    const explicit = buildHintLine(margherita, withCheese, "CHEESE", true);

    expect(normal.textJa).toBe(CHEESE_DONE_HINT);
    expect(explicit.textJa).toBe(CHEESE_DONE_HINT);
    expect(normal.textJa).not.toContain("バジル");
  });

  it("#883: CHEESE warns once a required cheese is past minCount, and not at exactly minCount", () => {
    const min = margherita.requiredIngredients.find((r) => r.ingredientId === "mozzarella")!.minCount;
    const at = buildHintLine(margherita, pizzaWith(["tomato-sauce"], { mozzarella: min }), "CHEESE", false);
    const over = buildHintLine(margherita, pizzaWith(["tomato-sauce"], { mozzarella: min + 1 }), "CHEESE", false);
    expect(at.textJa).toBe(CHEESE_DONE_HINT);
    expect(over.textJa).toBe(CHEESE_EXCESS_HINT);
    expect(buildHintLine(margherita, pizzaWith(["tomato-sauce"], { mozzarella: min + 1 }), "CHEESE", true).textJa).toBe(CHEESE_EXCESS_HINT);
    expect(over.textJa).not.toMatch(/\d/); // no target count is revealed
  });

  it("CHEESE returns ready copy when CHEESE is the recipe's last pre-bake step (quattro-formaggi)", () => {
    const quattro = getRecipe("quattro-formaggi")!;
    const done = pizzaWith(["olive-oil"], { mozzarella: 2, gorgonzola: 2, parmigiano: 2, fontina: 2 });
    expect(buildHintLine(quattro, done, "CHEESE", false).textJa).toBe(RECIPE_HINTS["quattro-formaggi"].ready);
  });

  it("TOPPING never shows SAUCE/CHEESE copy when earlier steps were skipped, and has tap-accurate normal/explicit copy", () => {
    const normal = buildHintLine(margherita, createEmptyPizza(), "TOPPING", false);
    const explicit = buildHintLine(margherita, createEmptyPizza(), "TOPPING", true);

    expect(normal.textJa).toContain("バジル");
    expect(normal.textJa).toContain("タップ");
    expect(normal.textJa).not.toMatch(/トマトソース|モッツァレラ|ドラッグ/);

    expect(explicit.textJa).toContain("バジル");
    expect(explicit.textJa).toContain("タップ");
    expect(explicit.textJa).not.toBe(normal.textJa);
  });

  it("no RECIPE_HINTS entry contains inaccurate 'ドラッグ' wording", () => {
    for (const [id, hints] of Object.entries(RECIPE_HINTS)) {
      expect(JSON.stringify(hints), id).not.toContain("ドラッグ");
    }
  });

  it("squeezable topping (mayo) explicit hint matches both tap and trace gestures", () => {
    const potatoMayo = getRecipe("potato-mayo-pizza")!;
    const beforeMayo = pizzaWith([], { mozzarella: 2, potato: 2, bacon: 1, corn: 1 });
    const explicit = buildHintLine(potatoMayo, beforeMayo, "TOPPING", true);
    expect(explicit.textJa).toContain("マヨネーズ");
    expect(explicit.textJa).toContain("タップ");
    expect(explicit.textJa).toContain("なぞる");
  });

  it("FINISH recipes never ask for POST_BAKE ingredients during pre-bake TOPPING step", () => {
    const ikura = getRecipe("ikura-salmon-pizza")!;
    const preBakeDone = pizzaWith([], { "cream-cheese": 2, salmon: 3 });
    expect(buildHintLine(ikura, preBakeDone, "TOPPING", false).textJa).toBe(DEFAULT_READY_HINT);

    const bbq = getRecipe("bbq-chicken-pizza")!;
    const bbqPreBakeDone = pizzaWith(["bbq-sauce"], { mozzarella: 2, onion: 1, chicken: 3 });
    expect(buildHintLine(bbq, bbqPreBakeDone, "TOPPING", false).textJa).toBe(DEFAULT_READY_HINT);
  });
});

/**
 * Play-test fix (2026-12-11): one dab of sauce made the SAUCE hint say "ソースが塗れたよ" while the bake check then
 * refused for too little sauce. The hint now asks the bake check's own sauce rule (completionGate.ts
 * `isRequiredSauceTooThin`), so the two always agree.
 */
describe("SAUCE hint follows the bake check's sauce amount", () => {
  const margherita = getRecipe("margherita")!;

  function withDeposits(deposits: { x: number; y: number; amount: number }[]): PizzaState {
    const pizza = pizzaWith(["tomato-sauce"]);
    pizza.sauceDeposits = deposits.map((d) => ({ ...d }));
    return pizza;
  }

  it("a single dab is called thin, never painted", () => {
    const dab = withDeposits([{ x: 50, y: 50, amount: 0.02 }]);
    expect(buildHintLine(margherita, dab, "SAUCE", false).textJa).toBe(SAUCE_THIN_HINT);
    expect(buildHintLine(margherita, dab, "SAUCE", true).textJa).toBe(SAUCE_THIN_HINT_EXPLICIT);
  });

  it("sauce painted like the Reference gets the usual done hint", () => {
    const painted = withDeposits(buildIdealSauceFixture());
    expect(buildHintLine(margherita, painted, "SAUCE", false).textJa).toBe(SAUCE_DONE_HINT);
  });

  it("the thin hint shows exactly when the bake check would refuse for sauce", () => {
    const cases = [
      [{ x: 50, y: 50, amount: 0.02 }],
      buildIdealSauceFixture().slice(0, 8),
      buildIdealSauceFixture().filter((_, i) => i % 2 === 0),
      buildIdealSauceFixture(),
    ];
    for (const deposits of cases) {
      const pizza = withDeposits(deposits);
      const thin = buildHintLine(margherita, pizza, "SAUCE", false).textJa === SAUCE_THIN_HINT;
      const completion = evaluatePizzaCompletion(margherita, pizza);
      const gateSaysThin =
        completion.status === "FAILED" && completion.failures.some((f) => f.reason === "INSUFFICIENT_SAUCE");
      expect(thin).toBe(gateSaysThin);
    }
  });
});
