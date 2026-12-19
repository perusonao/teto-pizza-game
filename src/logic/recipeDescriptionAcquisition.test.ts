import { describe, expect, it } from "vitest";
import { RECIPES } from "../data/recipes";
import {
  descriptionRewardPool,
  pickDescriptionReward,
  recipeKinship,
} from "./recipeDescriptionAcquisition";

const req = (...ids: string[]) => ids.map((ingredientId) => ({ ingredientId, minCount: 1 }));
const R = [
  { id: "a", requiredIngredients: req("tomato-sauce", "mozzarella", "basil") },
  { id: "b", requiredIngredients: req("tomato-sauce", "mozzarella", "garlic") },
  { id: "c", requiredIngredients: req("pesto", "gorgonzola") },
  { id: "d", requiredIngredients: req("tomato-sauce", "mozzarella", "basil"), mysteryLock: true },
] as const;
const base = {
  recipes: R,
  discoveredIds: new Set<string>(),
  acquiredIds: new Set<string>(),
  isOpen: () => true,
};

describe("recipeDescriptionAcquisition (#945 slice 0)", () => {
  it("kinship is Jaccard of required ingredients", () => {
    expect(recipeKinship(R[0], R[0])).toBe(1);
    expect(recipeKinship(R[0], R[1])).toBeCloseTo(2 / 4);
    expect(recipeKinship(R[0], R[2])).toBe(0);
  });

  it("pool excludes discovered, acquired, closed-stage and mysteryLock recipes", () => {
    expect(
      descriptionRewardPool({
        ...base,
        discoveredIds: new Set(["a"]),
        acquiredIds: new Set(["b"]),
      }),
    ).toEqual(["c"]);
    expect(descriptionRewardPool({ ...base, isOpen: (id) => id !== "c" })).toEqual(["a", "b"]);
  });

  it("prefers the kin of the dish just made, else catalog order", () => {
    expect(pickDescriptionReward({ ...base, sourceRecipeId: "a", discoveredIds: new Set(["a"]) })).toEqual({
      kind: "description",
      recipeId: "b",
    });
    expect(pickDescriptionReward({ ...base })).toEqual({ kind: "description", recipeId: "a" });
  });

  it("is deterministic and never returns an already-acquired recipe", () => {
    const acquired = new Set<string>();
    const got: string[] = [];
    for (let i = 0; i < 3; i += 1) {
      const p = pickDescriptionReward({ ...base, acquiredIds: acquired, sourceRecipeId: "a" });
      if (p.kind !== "description") break;
      got.push(p.recipeId);
      acquired.add(p.recipeId);
    }
    expect(got).toEqual(["a", "b", "c"]);
    expect(pickDescriptionReward({ ...base, acquiredIds: acquired })).toEqual({ kind: "fallback" });
  });

  it("empty pool falls back instead of doing nothing", () => {
    expect(pickDescriptionReward({ ...base, isOpen: () => false })).toEqual({ kind: "fallback" });
  });

  it("runs against the real catalog without ever picking a mysteryLock recipe", () => {
    const p = pickDescriptionReward({ ...base, recipes: RECIPES, sourceRecipeId: "margherita" });
    expect(p.kind).toBe("description");
    if (p.kind === "description") {
      expect((RECIPES.find((r) => r.id === p.recipeId) as { mysteryLock?: boolean } | undefined)?.mysteryLock).toBeFalsy();
    }
  });
});
