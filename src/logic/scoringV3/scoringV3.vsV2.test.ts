/**
 * S1: Scoring 3.0 next to Scoring 2.0 on every production recipe, over the same deterministic pizza matrix the 2.0 parity snapshot
 * uses (../scoringV2/testSupport/parityPizzas.ts), each given the ideal dough so the dough axis does not hide the other differences.
 * Only invariants are pinned here (no per-recipe totals), so a content train adding a recipe never has to touch this file.
 * The measured averages are in the PR body (S1 result) and design §10.
 */
import { describe, expect, it } from "vitest";
import { getReferencePizza } from "../../data/referencePizza";
import { RECIPES, type Recipe } from "../../data/recipes";
import { createIdealDoughShape } from "../doughShape";
import { createEmptyPizza } from "../../state/pizzaState";
import { activePanShape } from "../../preview/panShapePreview";
import { computeScoringV2, toLegacyScoreBreakdown } from "../scoringV2";
import { PARITY_VARIANTS, parityPizza, type ParityVariant } from "../scoringV2/testSupport/parityPizzas";
import type { CutEvaluation } from "../cut/types";
import { computeScoringV3, SCORING_V3_RULESET_VERSION } from "./index";

const pizzaOf = (recipe: Recipe, variant: ParityVariant) => ({ ...parityPizza(recipe, variant), doughShape: createIdealDoughShape() });
const isSquare = (recipe: Recipe) => activePanShape(recipe) === "square";

describe("Scoring 3.0 vs 2.0: availability and the reused parts", () => {
  it("has its own ruleset version", () => {
    expect(SCORING_V3_RULESET_VERSION).not.toBe(computeScoringV2(RECIPES[0], pizzaOf(RECIPES[0], "ideal")).rulesetVersion);
  });

  it("is available exactly when 2.0 is, except a square-pan recipe (O-6: not in the first version)", () => {
    for (const recipe of RECIPES) {
      for (const variant of PARITY_VARIANTS) {
        const pizza = pizzaOf(recipe, variant);
        const v2 = computeScoringV2(recipe, pizza);
        const v3 = computeScoringV3(recipe, pizza);
        if (isSquare(recipe)) {
          expect(v3.available, `${recipe.id}/${variant}`).toBe(false);
          expect(v3.unavailableReason).toContain("O-6");
        } else {
          expect(v3.available, `${recipe.id}/${variant}`).toBe(v2.available);
        }
      }
    }
  });

  it("the sauce axis is 2.0's Sauce component unchanged (O-7); NO_SAUCE recipes use the NO_SAUCE profile (O-4)", () => {
    for (const recipe of RECIPES) {
      if (isSquare(recipe)) continue;
      for (const variant of PARITY_VARIANTS) {
        const pizza = pizzaOf(recipe, variant);
        const v2 = computeScoringV2(recipe, pizza);
        const v3 = computeScoringV3(recipe, pizza);
        if (!v3.available) continue;
        expect(v3.weightProfile).toBe(v2.weightProfile);
        if (v2.weightProfile === "NO_SAUCE") {
          expect(v3.axes.sauce.available).toBe(false);
          expect(v3.axisPoints?.sauce).toBe(0);
        } else if (v2.components.sauce.available && v3.axes.sauce.available) {
          if (v2.components.sauce.quantitySimilarity >= 0.7) {
            expect(v3.axes.sauce.unit * 100).toBeCloseTo(v2.components.sauce.score, 9);
          } else {
            // Issue #1452: sparse sauce is gated so it cannot coast on free evenness/edge credit.
            const expectedGate = 0.35 + 0.65 * (v2.components.sauce.quantitySimilarity / 0.7);
            expect(v3.axes.sauce.unit * 100).toBeCloseTo(v2.components.sauce.score * expectedGate, 9);
          }
        }
      }
    }
  });

  it("the count axis reads the same targets 2.0's Pieces does (the Reference group sizes = minCount)", () => {
    for (const recipe of RECIPES) {
      const v3 = computeScoringV3(recipe, pizzaOf(recipe, "ideal"));
      if (!v3.available || !v3.axes.count.available) continue;
      const reference = getReferencePizza(recipe.id)!;
      expect(v3.axes.count.groups.map((g) => g.targetCount)).toEqual(reference.pieceGroups.map((g) => g.positions.length));
      expect(v3.axes.count.unit).toBe(1);
    }
  });
});

describe("Scoring 3.0 vs 2.0: what moves, per pizza variant", () => {
  const rows = RECIPES.filter((r) => !isSquare(r)).flatMap((recipe) =>
    PARITY_VARIANTS.map((variant) => {
      const pizza = pizzaOf(recipe, variant);
      const v2 = computeScoringV2(recipe, pizza);
      return { recipe, variant, v2, v2Stars: toLegacyScoreBreakdown(v2, pizza.bakeResult, recipe.bakeTarget).stars, v3: computeScoringV3(recipe, pizza) };
    }),
  ).filter((r) => r.v3.available);

  it("every total is within 0..100 and equals base - CUT deduction (no CUT here)", () => {
    for (const { v3 } of rows) {
      expect(v3.totalScore!).toBeGreaterThanOrEqual(0);
      expect(v3.totalScore!).toBeLessThanOrEqual(100);
      expect(v3.totalScore).toBe(v3.baseScore);
      expect(v3.cut.applied).toBe(false);
    }
  });

  it("ideal (Reference positions, bake at the window centre): full count, full bake, ★4 or better", () => {
    for (const { recipe, v3 } of rows.filter((r) => r.variant === "ideal")) {
      expect(v3.axes.bake.available && v3.axes.bake.unit, recipe.id).toBe(1);
      expect(v3.axes.count.available && v3.axes.count.unit, recipe.id).toBe(1);
      expect(v3.stars!, recipe.id).toBeGreaterThanOrEqual(4);
    }
  });

  it("finding 1 (design §10.4) resolved by (a): copying the Reference scores a balanced layout -- never below 0.6, mostly 0.8+", () => {
    // Before (a) the generated Reference laid each ingredient on neighbouring ring slots, so copying it scored < 0.7 for most
    // recipes (S1). (a) interleaves them (Owner 2026-12-06); the 14 hand-authored References were kept and already spread.
    const ideal = rows.filter((r) => r.variant === "ideal");
    const layout = ideal.map((r) => (r.v3.axes.layout.available ? r.v3.axes.layout.unit : 1));
    expect(Math.min(...layout)).toBeGreaterThanOrEqual(0.6);
    expect(layout.filter((u) => u >= 0.8).length).toBeGreaterThan(ideal.length * 0.8);
    const margherita = ideal.find((r) => r.recipe.id === "margherita");
    expect(margherita && margherita.v3.axes.layout.available && margherita.v3.axes.layout.unit).toBeGreaterThan(0.85);
  });

  it("raw / burnt (15 outside the window): the bake axis keeps falling below the window-edge 0.70; unbaked = 0 and never ★5", () => {
    for (const { recipe, variant, v3 } of rows) {
      if (!v3.axes.bake.available) continue;
      if (variant === "raw" || variant === "burnt") expect(v3.axes.bake.unit, recipe.id).toBeLessThan(0.7);
      if (variant === "unbaked") {
        expect(v3.axes.bake.unit).toBe(0);
        expect(v3.stars!).toBeLessThan(5);
      }
    }
  });

  it("half the pieces costs less than 2.0's quantity tax did (Q is gone, count is symmetric -- draft §2)", () => {
    for (const recipe of RECIPES) {
      const half = rows.find((r) => r.recipe === recipe && r.variant === "halfPieces");
      const ideal = rows.find((r) => r.recipe === recipe && r.variant === "ideal");
      if (!half || !ideal) continue;
      expect(ideal.v3.totalScore! - half.v3.totalScore!).toBeLessThan(ideal.v2.totalScore! - half.v2.totalScore! + 1e-9);
    }
  });

  it("an extra unrequested piece changes nothing in 3.0 (O-13: it is the gate's job), while 2.0's Recipe component took points", () => {
    for (const recipe of RECIPES) {
      const extra = rows.find((r) => r.recipe === recipe && r.variant === "extraPiece");
      const ideal = rows.find((r) => r.recipe === recipe && r.variant === "ideal");
      if (!extra || !ideal || recipe.requiredIngredients.some((q) => q.ingredientId === "pineapple")) continue;
      expect(extra.v3.totalScore).toBeCloseTo(ideal.v3.totalScore!, 9);
    }
  });
});

describe("Scoring 3.0: the CUT deduction on a real pizza", () => {
  it("is subtracted after the axes and moves the stars with it", () => {
    const recipe = RECIPES.find((r) => r.id === "margherita")!;
    const pizza = pizzaOf(recipe, "ideal");
    const clean = computeScoringV3(recipe, pizza);
    const cut: CutEvaluation = {
      requestedSliceCount: 6,
      completedCutCount: 0,
      actualPieceCount: 1,
      pieceAreas: [1],
      countCorrectness: 1 / 6,
      completeness: 0,
      centerAccuracy: 0,
      uniformity: 0,
      cutScore: 3,
    };
    const uncut = computeScoringV3(recipe, pizza, { cut });
    expect(uncut.cut.points).toBe(10);
    expect(uncut.baseScore).toBe(clean.baseScore);
    expect(uncut.totalScore).toBeCloseTo(clean.totalScore! - 10, 9);
  });
});

describe("Scoring 3.0: fail closed like 2.0", () => {
  it("a recipe without a Reference, a wrong Reference and a malformed dough are unavailable", () => {
    const recipe = RECIPES.find((r) => r.id === "margherita")!;
    const pizza = pizzaOf(recipe, "ideal");
    expect(computeScoringV3(recipe, pizza, { reference: null }).available).toBe(false);
    const other = getReferencePizza(RECIPES.find((r) => r.id !== "margherita" && getReferencePizza(r.id))!.id)!;
    expect(computeScoringV3(recipe, pizza, { reference: other }).available).toBe(false);
    expect(computeScoringV3(recipe, { ...pizza, doughShape: { radii: [1] } }).available).toBe(false);
    // Like 2.0: a non-object pizza is scored as an empty pizza rather than throwing.
    expect(computeScoringV3(recipe, null as never)).toEqual(computeScoringV3(recipe, createEmptyPizza()));
  });
});
