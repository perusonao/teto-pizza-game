import { describe, expect, it } from "vitest";
import { getRecipe } from "../data/recipes";
import { buildIdealSauceFixture, getReferencePizza } from "../data/referencePizza";
import { createEmptyPizza } from "../state/pizzaState";
import { createIdealDoughShape } from "./doughShape";
import { DOUGH_CENTER } from "./pizzaCoordinates";
import {
  applyStroke,
  computeMetrics,
  createBall,
  displayOutline,
  suppressOutlineWedgeNotches,
  type Point,
} from "./dough2/doughModel";
import { computeScoringV3 } from "./scoringV3";
import { scoreLayoutAxisV3 } from "./scoringV3/layoutAxis";

const polar = (ingredientId: string, deg: number, r: number) => ({
  ingredientId,
  x: DOUGH_CENTER + Math.cos((deg * Math.PI) / 180) * r,
  y: DOUGH_CENTER + Math.sin((deg * Math.PI) / 180) * r,
});

describe("Issue #1452 (1): dough upper-right wedge-notch suppression", () => {
  it("heals a sharp upper-right wedge cutout in raw 72-ray outline while preserving broad lopsidedness", () => {
    // 72 rays: upper-right is around 315° -> ray index 63
    const raw = Array.from({ length: 72 }, () => 46);
    raw[62] = 28;
    raw[63] = 14;
    raw[64] = 26;

    const healed = suppressOutlineWedgeNotches(raw);
    expect(healed[63]).toBeGreaterThan(42);

    const shown = displayOutline(raw, "round");
    expect(shown[63]).toBeGreaterThan(42);
    expect(Math.min(...shown)).toBeGreaterThan(42);

    // Broad oval/lopsided dough stays lopsided (not forced to a circle)
    const oval = Array.from({ length: 72 }, (_, k) => {
      const a = (k / 72) * Math.PI * 2;
      return 38 + 8 * Math.cos(a);
    });
    const shownOval = displayOutline(oval, "round");
    expect(shownOval[0] - shownOval[36]).toBeGreaterThan(14);
  });

  it("produces no sharp upper-right wedge cutout after outward spreading + an inward gather near upper-right", () => {
    const d = createBall("round");
    for (let i = 0; i < 8; i += 1) {
      const angle = (i * Math.PI) / 4;
      const from: Point = { x: DOUGH_CENTER, y: DOUGH_CENTER };
      const to: Point = { x: DOUGH_CENTER + Math.cos(angle) * 44, y: DOUGH_CENTER + Math.sin(angle) * 44 };
      applyStroke(d, "spread", from, to, from);
    }
    // Simulate an inward gather swipe from upper-right edge
    const urAngle = -Math.PI / 4;
    const outer: Point = { x: DOUGH_CENTER + Math.cos(urAngle) * 48, y: DOUGH_CENTER + Math.sin(urAngle) * 48 };
    const inner: Point = { x: DOUGH_CENTER + Math.cos(urAngle) * 26, y: DOUGH_CENTER + Math.sin(urAngle) * 26 };
    applyStroke(d, "gather", outer, inner, outer);

    const shown = displayOutline(computeMetrics(d).outline, "round");
    // Check max adjacent drop around the entire rim stays smooth (no sharp wedge cutout)
    for (let k = 0; k < shown.length; k += 1) {
      const next = shown[(k + 1) % shown.length];
      expect(Math.abs(shown[k] - next)).toBeLessThan(3.5);
    }
  });
});

describe("Issue #1452 (3): stricter sparse-sauce and skewed-layout scoring in Scoring 3.0", () => {
  it("penalizes sparse sauce sharply in Scoring 3.0 while preserving full score for ideal sauce", () => {
    const recipe = getRecipe("margherita")!;
    const ref = getReferencePizza("margherita")!;
    const toppings = ref.pieceGroups.flatMap((g, gi) =>
      g.positions.map((p, i) => ({ id: `t-${gi}-${i}`, ingredientId: g.ingredientId, x: p.x, y: p.y })),
    );
    const mid = (recipe.bakeTarget.start + recipe.bakeTarget.end) / 2;

    const idealPizza = {
      ...createEmptyPizza(),
      doughShape: createIdealDoughShape(),
      sauceIds: ["tomato-sauce"],
      sauceDeposits: buildIdealSauceFixture(),
      toppings,
      bakeResult: mid,
    };
    const sparsePizza = {
      ...idealPizza,
      sauceDeposits: Array.from({ length: 10 }, () => ({ x: 50, y: 50, amount: 0.02 })),
    };

    const idealV3 = computeScoringV3(recipe, idealPizza);
    const sparseV3 = computeScoringV3(recipe, sparsePizza);

    expect(idealV3.available && idealV3.axes.sauce.available).toBe(true);
    expect(sparseV3.available && sparseV3.axes.sauce.available).toBe(true);
    if (idealV3.axes.sauce.available && sparseV3.axes.sauce.available) {
      expect(idealV3.axes.sauce.unit).toBeGreaterThan(0.95);
      // Sparse sauce (0.20 quantity vs 0.92 target) must score well under 0.25 (was ~0.43)
      expect(sparseV3.axes.sauce.unit).toBeLessThan(0.25);
    }
  });

  it("drops skewed/one-sided layouts steeply while keeping balanced layouts near 1.0", () => {
    const shape = createIdealDoughShape();
    const even = [0, 60, 120, 180, 240, 300].map((d, i) => polar("salami", d + 30, i % 2 === 0 ? 20 : 38));
    const oneQuadrant = [10, 40, 80].map((d, i) => polar("basil", d, i === 1 ? 38 : 22));
    const oneSidePair = [polar("ham", 0, 36), polar("ham", 70, 36)];

    expect(scoreLayoutAxisV3(even, ["salami"], shape).unit).toBeGreaterThan(0.95);
    expect(scoreLayoutAxisV3(oneQuadrant, ["basil"], shape).unit).toBeLessThan(0.35);
    expect(scoreLayoutAxisV3(oneSidePair, ["ham"], shape).unit).toBeLessThan(0.4);
  });
});
