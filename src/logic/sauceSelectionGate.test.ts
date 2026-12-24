import { describe, expect, it } from "vitest";
import { FREE_COOK_RECIPE } from "../data/freeCook";
import { RECIPES } from "../data/recipes";
import { recipeMaterials } from "../data/recipeMaterials";
import { missingSauceWarning } from "./sauceSelectionGate";

const NO_SAUCE = { sauceIds: [] as string[], sauceDeposits: [] };
const withSauce = RECIPES.find((r) => recipeMaterials(r).some((m) => m.category === "sauce" && m.phase === "PRE_BAKE"))!;
const withoutSauce = RECIPES.find((r) => !recipeMaterials(r).some((m) => m.category === "sauce"));

describe("missingSauceWarning (menu development / special order)", () => {
  it("special order whose recipe needs a sauce: warns while leaving SAUCE with none chosen", () => {
    const ids = missingSauceWarning({ roundKind: "DINNER", recipe: withSauce, makingStep: "SAUCE", pizza: NO_SAUCE });
    expect(ids).not.toBeNull();
    expect(ids!.length).toBeGreaterThan(0);
  });

  it("does not warn once a sauce is chosen, or on any other step", () => {
    expect(missingSauceWarning({ roundKind: "DINNER", recipe: withSauce, makingStep: "SAUCE", pizza: { sauceIds: ["tomato-sauce"], sauceDeposits: [] } })).toBeNull();
    expect(missingSauceWarning({ roundKind: "DINNER", recipe: withSauce, makingStep: "CHEESE", pizza: NO_SAUCE })).toBeNull();
  });

  it("never stops a recipe that needs no sauce, nor the special-order target-selection round (generic free-cook recipe)", () => {
    if (withoutSauce) expect(missingSauceWarning({ roundKind: "DINNER", recipe: withoutSauce, makingStep: "SAUCE", pizza: NO_SAUCE })).toBeNull();
    expect(missingSauceWarning({ roundKind: "DINNER", recipe: FREE_COOK_RECIPE, makingStep: "SAUCE", pizza: NO_SAUCE })).toBeNull();
  });

  it("every recipe: warns exactly when its pre-bake materials contain a sauce", () => {
    for (const recipe of RECIPES) {
      const needs = recipeMaterials(recipe).some((m) => m.category === "sauce" && m.phase === "PRE_BAKE");
      const w = missingSauceWarning({ roundKind: "DINNER", recipe, makingStep: "SAUCE", pizza: NO_SAUCE });
      expect(w !== null, recipe.id).toBe(needs);
    }
  });

  it("menu development: the hidden target's sauce requirement is not leaked -- only a hint-disclosed sauce triggers it", () => {
    expect(missingSauceWarning({ roundKind: "FREE_COOK", recipe: FREE_COOK_RECIPE, makingStep: "SAUCE", pizza: NO_SAUCE })).toBeNull();
    expect(missingSauceWarning({ roundKind: "FREE_COOK", recipe: FREE_COOK_RECIPE, makingStep: "SAUCE", pizza: NO_SAUCE, disclosedSauceIds: [] })).toBeNull();
    expect(missingSauceWarning({ roundKind: "FREE_COOK", recipe: FREE_COOK_RECIPE, makingStep: "SAUCE", pizza: NO_SAUCE, disclosedSauceIds: ["tomato-sauce"] })).toEqual(["tomato-sauce"]);
  });

  it("other rounds are out of scope", () => {
    for (const roundKind of ["GUIDED", "LUNCH_RUSH", "PRACTICE"] as const) {
      expect(missingSauceWarning({ roundKind, recipe: withSauce, makingStep: "SAUCE", pizza: NO_SAUCE }), roundKind).toBeNull();
    }
  });
});
