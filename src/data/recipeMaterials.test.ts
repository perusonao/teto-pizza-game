import { describe, expect, it } from "vitest";
import { finiteRequirementNeed, recipeMaterials } from "./recipeMaterials";
import type { Recipe } from "./recipes";

describe("finiteRequirementNeed / recipeMaterials non-finite and negative guards (Refs #837)", () => {
  it("falls back to 1 when scatter minCount is non-finite or <= 0", () => {
    expect(finiteRequirementNeed({ placement: "scatter" }, NaN)).toBe(1);
    expect(finiteRequirementNeed({ placement: "scatter" }, Infinity)).toBe(1);
    expect(finiteRequirementNeed({ placement: "scatter" }, -Infinity)).toBe(1);
    expect(finiteRequirementNeed({ placement: "scatter" }, -3)).toBe(1);
    expect(finiteRequirementNeed({ placement: "scatter" }, 0)).toBe(1);
    expect(finiteRequirementNeed({ placement: "scatter" }, 4)).toBe(4);
    expect(finiteRequirementNeed({ placement: "spread" }, NaN)).toBe(1);
  });

  it("clamps non-finite or negative minCount in recipeMaterials need and pieceCount", () => {
    const syntheticRecipe: Recipe = {
      id: "synthetic-non-finite-mincount" as Recipe["id"],
      nameJa: "テストピザ",
      description: "",
      requiredIngredients: [
        { ingredientId: "mozzarella", minCount: NaN },
        { ingredientId: "basil", minCount: Infinity },
        { ingredientId: "mushroom", minCount: -2 },
        { ingredientId: "tomato-sauce", minCount: NaN },
      ],
      bakeTarget: { start: 60, end: 80 },
      baseRewardPitz: 100,
    };

    const materials = recipeMaterials(syntheticRecipe);
    expect(materials.map((m) => ({ id: m.ingredientId, need: m.need, pieceCount: m.pieceCount }))).toEqual([
      { id: "mozzarella", need: 1, pieceCount: 0 },
      { id: "basil", need: 1, pieceCount: 0 },
      { id: "mushroom", need: 1, pieceCount: 0 },
      { id: "tomato-sauce", need: 1, pieceCount: 0 },
    ]);
  });
});
