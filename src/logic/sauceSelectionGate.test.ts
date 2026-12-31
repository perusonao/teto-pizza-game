import { describe, expect, it } from "vitest";
import { FREE_COOK_RECIPE } from "../data/freeCook";
import { getRecipe, RECIPES } from "../data/recipes";
import { recipeMaterials } from "../data/recipeMaterials";
import { findInitialIngredientIdForStep, findInitialSauceIdForRound, missingSauceWarning } from "./sauceSelectionGate";

const NO_SAUCE = { sauceIds: [] as string[], sauceDeposits: [] };
const withSauce = RECIPES.find((r) => recipeMaterials(r).some((m) => m.category === "sauce" && m.phase === "PRE_BAKE"))!;
const withOtherSauce = RECIPES.find((r) => {
  const sauces = recipeMaterials(r).filter((m) => m.category === "sauce" && m.phase === "PRE_BAKE").map((m) => m.ingredientId);
  const firstWithSauce = recipeMaterials(withSauce).find((m) => m.category === "sauce" && m.phase === "PRE_BAKE")?.ingredientId;
  return sauces.length > 0 && sauces[0] !== firstWithSauce;
})!;
const withoutSauce = RECIPES.find((r) => !recipeMaterials(r).some((m) => m.category === "sauce" && m.phase === "PRE_BAKE"));

describe("missingSauceWarning (Issue #1432)", () => {
  it("normal order / lunch rush / practice: warns when recipe needs a pre-bake sauce and none is applied", () => {
    for (const roundKind of ["GUIDED", "LUNCH_RUSH", "PRACTICE"] as const) {
      const ids = missingSauceWarning({ roundKind, recipe: withSauce, makingStep: "SAUCE", pizza: NO_SAUCE });
      expect(ids, roundKind).not.toBeNull();
      expect(ids!.length, roundKind).toBeGreaterThan(0);
    }
  });

  it("normal order / lunch rush / practice: never warns for a sauce-less recipe", () => {
    if (!withoutSauce) return;
    for (const roundKind of ["GUIDED", "LUNCH_RUSH", "PRACTICE"] as const) {
      expect(missingSauceWarning({ roundKind, recipe: withoutSauce, makingStep: "SAUCE", pizza: NO_SAUCE }), roundKind).toBeNull();
    }
  });

  it("special order with concrete recipe: warns while leaving SAUCE with none applied", () => {
    const ids = missingSauceWarning({ roundKind: "DINNER", recipe: withSauce, makingStep: "SAUCE", pizza: NO_SAUCE });
    expect(ids).not.toBeNull();
    expect(ids!.length).toBeGreaterThan(0);
  });

  it("special order with generic free-cook recipe: warns when all remaining target recipes require pre-bake sauce", () => {
    const ids = missingSauceWarning({
      roundKind: "DINNER",
      recipe: FREE_COOK_RECIPE,
      makingStep: "SAUCE",
      pizza: NO_SAUCE,
      dinnerTargetRecipes: [withSauce, withOtherSauce],
    });
    expect(ids).not.toBeNull();
    expect(ids!.length).toBeGreaterThanOrEqual(2);
  });

  it("special order with generic free-cook recipe: never warns if any remaining target recipe is sauce-less or targets are empty", () => {
    expect(missingSauceWarning({ roundKind: "DINNER", recipe: FREE_COOK_RECIPE, makingStep: "SAUCE", pizza: NO_SAUCE })).toBeNull();
    expect(
      missingSauceWarning({
        roundKind: "DINNER",
        recipe: FREE_COOK_RECIPE,
        makingStep: "SAUCE",
        pizza: NO_SAUCE,
        dinnerTargetRecipes: [],
      }),
    ).toBeNull();
    if (withoutSauce) {
      expect(
        missingSauceWarning({
          roundKind: "DINNER",
          recipe: FREE_COOK_RECIPE,
          makingStep: "SAUCE",
          pizza: NO_SAUCE,
          dinnerTargetRecipes: [withSauce, withoutSauce],
        }),
      ).toBeNull();
    }
  });

  it("does not warn once a sauce is applied (sauceIds or sauceDeposits), or on any other step", () => {
    expect(missingSauceWarning({ roundKind: "GUIDED", recipe: withSauce, makingStep: "SAUCE", pizza: { sauceIds: ["tomato-sauce"], sauceDeposits: [] } })).toBeNull();
    expect(missingSauceWarning({ roundKind: "DINNER", recipe: withSauce, makingStep: "SAUCE", pizza: { sauceIds: ["tomato-sauce"], sauceDeposits: [] } })).toBeNull();
    expect(missingSauceWarning({ roundKind: "GUIDED", recipe: withSauce, makingStep: "CHEESE", pizza: NO_SAUCE })).toBeNull();
    expect(missingSauceWarning({ roundKind: "DINNER", recipe: withSauce, makingStep: "CHEESE", pizza: NO_SAUCE })).toBeNull();
  });

  it("every recipe: warns exactly when its pre-bake materials contain a sauce", () => {
    for (const recipe of RECIPES) {
      const needs = recipeMaterials(recipe).some((m) => m.category === "sauce" && m.phase === "PRE_BAKE");
      for (const roundKind of ["GUIDED", "DINNER", "LUNCH_RUSH", "PRACTICE"] as const) {
        const w = missingSauceWarning({ roundKind, recipe, makingStep: "SAUCE", pizza: NO_SAUCE });
        expect(w !== null, `${roundKind}:${recipe.id}`).toBe(needs);
      }
    }
  });

  it("menu development: the hidden target's sauce requirement is not leaked -- only a disclosed sauce triggers it", () => {
    expect(missingSauceWarning({ roundKind: "FREE_COOK", recipe: FREE_COOK_RECIPE, makingStep: "SAUCE", pizza: NO_SAUCE })).toBeNull();
    expect(missingSauceWarning({ roundKind: "FREE_COOK", recipe: FREE_COOK_RECIPE, makingStep: "SAUCE", pizza: NO_SAUCE, disclosedSauceIds: [] })).toBeNull();
    expect(missingSauceWarning({ roundKind: "FREE_COOK", recipe: FREE_COOK_RECIPE, makingStep: "SAUCE", pizza: NO_SAUCE, disclosedSauceIds: ["tomato-sauce"] })).toEqual(["tomato-sauce"]);
    expect(missingSauceWarning({ roundKind: "FREE_COOK", recipe: FREE_COOK_RECIPE, makingStep: "SAUCE", pizza: NO_SAUCE, disclosedSauceIds: ["tomato-sauce", "tomato-sauce"] })).toEqual(["tomato-sauce"]);
  });
});

describe("findInitialSauceIdForRound (Issue #1432)", () => {
  it("auto-selects the primary pre-bake sauce for concrete recipes", () => {
    const primary = recipeMaterials(withSauce).find((m) => m.category === "sauce" && m.phase === "PRE_BAKE")!.ingredientId;
    expect(findInitialSauceIdForRound({ roundKind: "GUIDED", recipe: withSauce })).toBe(primary);
    expect(findInitialSauceIdForRound({ roundKind: "LUNCH_RUSH", recipe: withSauce })).toBe(primary);
    if (withoutSauce) {
      expect(findInitialSauceIdForRound({ roundKind: "GUIDED", recipe: withoutSauce })).toBeNull();
    }
  });

  it("special order: auto-selects when all remaining targets share the same primary pre-bake sauce", () => {
    const primary = recipeMaterials(withSauce).find((m) => m.category === "sauce" && m.phase === "PRE_BAKE")!.ingredientId;
    expect(
      findInitialSauceIdForRound({
        roundKind: "DINNER",
        recipe: FREE_COOK_RECIPE,
        dinnerTargetRecipes: [withSauce, withSauce],
      }),
    ).toBe(primary);
  });

  it("special order: leaves unselected when remaining targets use different sauces or include a sauce-less recipe", () => {
    expect(
      findInitialSauceIdForRound({
        roundKind: "DINNER",
        recipe: FREE_COOK_RECIPE,
        dinnerTargetRecipes: [withSauce, withOtherSauce],
      }),
    ).toBeNull();
    if (withoutSauce) {
      expect(
        findInitialSauceIdForRound({
          roundKind: "DINNER",
          recipe: FREE_COOK_RECIPE,
          dinnerTargetRecipes: [withSauce, withoutSauce],
        }),
      ).toBeNull();
    }
  });

  it("menu development: never auto-selects a sauce", () => {
    expect(findInitialSauceIdForRound({ roundKind: "FREE_COOK", recipe: FREE_COOK_RECIPE })).toBeNull();
    expect(findInitialSauceIdForRound({ roundKind: "FREE_COOK", recipe: withSauce })).toBeNull();
  });
});

describe("findInitialIngredientIdForStep (Issue #1446)", () => {
  it("chilean-napolitana (no-sauce): auto-selects mozzarella on CHEESE and fresh-tomato on TOPPING for guided rounds", () => {
    const chilean = getRecipe("chilean-napolitana")!;
    expect(findInitialIngredientIdForStep({ makingStep: "CHEESE", roundKind: "GUIDED", recipe: chilean })).toBe("mozzarella");
    expect(findInitialIngredientIdForStep({ makingStep: "TOPPING", roundKind: "GUIDED", recipe: chilean })).toBe("fresh-tomato");
    expect(findInitialIngredientIdForStep({ makingStep: "DOUGH", roundKind: "GUIDED", recipe: chilean })).toBeNull();
  });

  it("respects ownedIngredientIds when provided", () => {
    const chilean = getRecipe("chilean-napolitana")!;
    expect(
      findInitialIngredientIdForStep({
        makingStep: "TOPPING",
        roundKind: "GUIDED",
        recipe: chilean,
        ownedIngredientIds: ["oregano"],
      }),
    ).toBe("oregano");
    expect(
      findInitialIngredientIdForStep({
        makingStep: "CHEESE",
        roundKind: "GUIDED",
        recipe: chilean,
        ownedIngredientIds: [],
      }),
    ).toBeNull();
  });

  it("never auto-selects cheese or topping in FREE_COOK or generic DINNER rounds", () => {
    const chilean = getRecipe("chilean-napolitana")!;
    expect(findInitialIngredientIdForStep({ makingStep: "CHEESE", roundKind: "FREE_COOK", recipe: FREE_COOK_RECIPE })).toBeNull();
    expect(findInitialIngredientIdForStep({ makingStep: "CHEESE", roundKind: "FREE_COOK", recipe: chilean })).toBeNull();
    expect(findInitialIngredientIdForStep({ makingStep: "TOPPING", roundKind: "FREE_COOK", recipe: chilean })).toBeNull();
    expect(findInitialIngredientIdForStep({ makingStep: "CHEESE", roundKind: "DINNER", recipe: FREE_COOK_RECIPE })).toBeNull();
    expect(findInitialIngredientIdForStep({ makingStep: "TOPPING", roundKind: "DINNER", recipe: FREE_COOK_RECIPE })).toBeNull();
  });
});
