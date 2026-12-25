import { describe, expect, it } from "vitest";
import { getRecipe } from "../../data/recipes";
import { researchResultRows } from "./researchResultRows";

/**
 * Issue #898: the ○× rows never depend on how many ingredient KINDS the trial used. A trial with fewer kinds than the
 * target recipe still gets a row (POSITIVE / NEGATIVE) for every judged ingredient it used.
 */
const TARGET = "pesto-pollo";
const place = (sauce: string | null, ...tops: string[]) => ({
  sauceIds: sauce ? [sauce] : [],
  toppings: tops.map((ingredientId, i) => ({ id: `t${i}`, ingredientId, x: 30 + i * 5, y: 40 })),
});

describe("Issue #898: fewer kinds than the recipe still get ○×", () => {
  it("the target has more kinds than any of the trials below", () => {
    expect(getRecipe(TARGET)!.requiredIngredients.length).toBe(4);
  });
  it.each([
    ["3 kinds (1 known)", place("pesto", "fresh-tomato", "chicken"), ["pesto:POSITIVE", "fresh-tomato:POSITIVE"]],
    ["2 kinds", place("pesto", "mozzarella"), ["pesto:POSITIVE", "mozzarella:POSITIVE"]],
    ["1 kind", place("pesto"), ["pesto:POSITIVE"]],
    ["fewer kinds, one wrong", place("pesto", "egg"), ["pesto:POSITIVE", "egg:NEGATIVE"]],
  ])("%s", (_name, pizza, expected) => {
    const out = researchResultRows({ targetRecipeId: TARGET, pizza, knownIngredientIds: ["chicken"] });
    expect(out.rows.map((r) => `${r.ingredientId}:${r.verdict}`)).toEqual(expected);
    expect(out.toppingOverCap).toBe(false);
  });
});
