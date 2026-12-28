import { describe, expect, it } from "vitest";
import { getRecipe, RECIPES, type RecipeRequirement } from "../../data/recipes";
import {
  defaultSearLookForRecipe,
  evaluateSearAmount,
  recipeSearTarget,
  SAUSAGE_SEAR_WINDOW,
  SEAR_STAGE_LABEL_JA,
  SEAR_STAGES,
  searStageLabelJa,
  searStageOf,
} from "./searWindow";

describe("searStageOf & SEAR_STAGES (Issue #941)", () => {
  it("classifies raw / light / golden / deep / charred in order with exact thresholds", () => {
    expect(searStageOf(undefined)).toBe("raw");
    expect(searStageOf(0)).toBe("raw");
    expect(searStageOf(-0.2)).toBe("raw");
    expect(searStageOf(NaN)).toBe("raw");
    expect(searStageOf(0.01)).toBe("light");
    expect(searStageOf(0.29)).toBe("light");
    expect(searStageOf(0.3)).toBe("golden");
    expect(searStageOf(0.61)).toBe("golden");
    expect(searStageOf(0.62)).toBe("deep");
    expect(searStageOf(0.89)).toBe("deep");
    expect(searStageOf(0.9)).toBe("charred");
    expect(searStageOf(1)).toBe("charred");
  });

  it("every stage preset maps back to its own stage and label", () => {
    expect(SEAR_STAGES.map((s) => s.stage)).toEqual(["raw", "light", "golden", "deep", "charred"]);
    for (const s of SEAR_STAGES) {
      expect(searStageOf(s.presetAmount)).toBe(s.stage);
      expect(searStageLabelJa(s.presetAmount)).toBe(SEAR_STAGE_LABEL_JA[s.stage]);
    }
  });
});

describe("evaluateSearAmount (window [min, max))", () => {
  it("below min (including undefined / raw / light) is UNDERSEARED", () => {
    for (const a of [undefined, NaN, -1, 0, 0.1, 0.299]) {
      expect(evaluateSearAmount(a, SAUSAGE_SEAR_WINDOW)).toBe("UNDERSEARED");
    }
  });

  it("inside [0.30, 0.90) (golden / deep) is IN_WINDOW", () => {
    for (const a of [0.3, 0.5, 0.62, 0.75, 0.899]) {
      expect(evaluateSearAmount(a, SAUSAGE_SEAR_WINDOW)).toBe("IN_WINDOW");
    }
  });

  it("at or above max (0.90+, charred) is OVERSEARED", () => {
    for (const a of [0.9, 0.95, 1, 1.5]) {
      expect(evaluateSearAmount(a, SAUSAGE_SEAR_WINDOW)).toBe("OVERSEARED");
    }
  });
});

describe("recipe sear target scope (#941: salsiccia sausage ONLY)", () => {
  it("only salsiccia declares a searTarget, and only on sausage", () => {
    const withSear = RECIPES.filter((r) => (r.requiredIngredients as readonly RecipeRequirement[]).some((q) => q.searTarget !== undefined));
    expect(withSear.map((r) => r.id)).toEqual(["salsiccia"]);
    const salsiccia = getRecipe("salsiccia")!;
    expect(recipeSearTarget(salsiccia, "sausage")).toEqual(SAUSAGE_SEAR_WINDOW);
    expect(recipeSearTarget(salsiccia, "mozzarella")).toBeNull();
    expect(recipeSearTarget(salsiccia, "tomato-sauce")).toBeNull();
    expect(defaultSearLookForRecipe(salsiccia)).toEqual({ sausage: 0.6 });
  });

  it("other sausage recipes (meat-lovers, salsiccia-e-friarielli, etc.) have no searTarget", () => {
    for (const id of ["meat-lovers", "brazilian-calabresa", "salsiccia-e-friarielli", "spanish-chorizo-pizza"] as const) {
      const r = getRecipe(id)!;
      expect(recipeSearTarget(r, "sausage"), id).toBeNull();
      expect(defaultSearLookForRecipe(r), id).toBeUndefined();
    }
  });

  it("never reports IN_WINDOW or emits NaN midpoints for non-finite or inverted searTarget", () => {
    expect(evaluateSearAmount(0, { min: Number.NaN, max: 0.9 })).toBe("UNDERSEARED");
    expect(evaluateSearAmount(1, { min: 0.3, max: Number.NaN })).toBe("UNDERSEARED");
    expect(evaluateSearAmount(0.5, { min: Number.NaN, max: Number.NaN })).toBe("UNDERSEARED");
    expect(evaluateSearAmount(0.5, { min: 0.8, max: 0.8 })).toBe("UNDERSEARED");
    expect(evaluateSearAmount(0.5, { min: 0.9, max: 0.3 })).toBe("UNDERSEARED");

    const brokenRecipe = {
      requiredIngredients: [
        { ingredientId: "sausage", searTarget: { min: Number.NaN, max: 0.9 } },
        { ingredientId: "bacon", searTarget: { min: 0.9, max: 0.3 } },
      ],
    };
    expect(defaultSearLookForRecipe(brokenRecipe)).toBeUndefined();
  });
});
