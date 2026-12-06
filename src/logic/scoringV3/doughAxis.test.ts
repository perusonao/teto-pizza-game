/**
 * Dough axis (O-2 = D-1, O-3 provisional). The calibration rows drive the production Dough Shaping 2.0 model (../dough2/doughModel.ts)
 * with the same press / stroke helpers its own tests use, and read only the 8-point `DoughShape` handed downstream -- design §3.1.2.
 */
import { describe, expect, it } from "vitest";
import { createIdealDoughShape, createInitialDoughShape, DOUGH_SHAPE_POINTS, type DoughShape } from "../doughShape";
import { DOUGH_CENTER } from "../pizzaCoordinates";
import {
  applyHold,
  applyStroke,
  applyTap,
  buildThicknessGrid,
  computeMetrics,
  createBall,
  deriveDoughShape,
  type Dough2,
} from "../dough2/doughModel";
import { doughBalanceCredit, doughRoundness, doughSizeCredit, scoreDoughAxisV3 } from "./doughAxis";

type Point = { x: number; y: number };
const C: Point = { x: DOUGH_CENTER, y: DOUGH_CENTER };
const at = (a: number, r: number): Point => ({ x: DOUGH_CENTER + Math.cos(a) * r, y: DOUGH_CENTER + Math.sin(a) * r });
function stroke(d: Dough2, angle: number, r0 = 8, r1 = 46): void {
  const origin = at(angle, r0);
  let last = origin;
  for (let r = r0 + 2; r <= r1 + 1e-9; r += 2) {
    const next = at(angle, r);
    applyStroke(d, "spread", last, next, origin);
    last = next;
  }
}
function pressed(): Dough2 {
  const d = createBall();
  for (let i = 0; i < 3; i++) applyTap(d, C);
  applyHold(d, C, 0, 1000);
  return d;
}
function spreadUntil(d: Dough2, size: number): Dough2 {
  for (let round = 0; round < 10; round++) {
    for (let k = 0; k < 8; k++) {
      if (computeMetrics(d).size >= size) return d;
      stroke(d, (k / 8) * Math.PI * 2 + round * 0.39);
    }
  }
  return d;
}
const shapeOf = (d: Dough2): DoughShape => deriveDoughShape(computeMetrics(d, buildThicknessGrid(d)).outline);
const unitOf = (shape: DoughShape): number => {
  const r = scoreDoughAxisV3(shape);
  if (!r.available) throw new Error(r.reason);
  return r.unit;
};

describe("Scoring 3.0 dough axis: size credit and balance credit", () => {
  it("size: full from 0.97 to 1.10, 0.5 at the completion line 0.85, linear between; 0.5 floor beyond", () => {
    expect(doughSizeCredit(0.97)).toBe(1);
    expect(doughSizeCredit(1.03)).toBe(1);
    expect(doughSizeCredit(1.1)).toBe(1);
    expect(doughSizeCredit(0.85)).toBeCloseTo(0.5, 9);
    expect(doughSizeCredit(0.91)).toBeCloseTo(0.75, 9);
    expect(doughSizeCredit(0.5)).toBe(0.5);
    expect(doughSizeCredit(1.21)).toBeCloseTo(0.5, 9);
    expect(doughSizeCredit(Number.NaN)).toBe(0);
  });

  it("balance: 1 from まんまる (0.90), 0.6 at 少しいびつ (0.55), 0.3 floor at roundness 0", () => {
    expect(doughBalanceCredit(0.9)).toBe(1);
    expect(doughBalanceCredit(0.55)).toBeCloseTo(0.6, 9);
    expect(doughBalanceCredit(0)).toBeCloseTo(0.3, 9);
    expect(doughBalanceCredit(0.725)).toBeCloseTo(0.8, 9);
  });

  it("roundness of a circle is 1; it shares dough2's CV constant", () => {
    expect(doughRoundness(createIdealDoughShape().radii)).toBe(1);
    const lopsided = [58, 48, 40, 36, 34, 36, 40, 48];
    expect(doughRoundness(lopsided)).toBeLessThan(0.3);
  });

  it("the ideal circle scores 1; the untouched ball is perfectly round but small", () => {
    expect(unitOf(createIdealDoughShape())).toBe(1);
    expect(unitOf(createInitialDoughShape())).toBeCloseTo(0.4 * 0.5 + 0.6 * 1, 9);
  });

  it("malformed shapes fail closed", () => {
    expect(scoreDoughAxisV3(null).available).toBe(false);
    expect(scoreDoughAxisV3({ radii: [48, 48] }).available).toBe(false);
    expect(scoreDoughAxisV3({ radii: new Array(DOUGH_SHAPE_POINTS).fill(Number.NaN) }).available).toBe(false);
  });
});

describe("Scoring 3.0 dough axis on the production dough model (design §3.1.2 / §3.1.3)", () => {
  it("「次へ」as soon as the completion line is reached: about 0.45", () => {
    const u = unitOf(shapeOf(spreadUntil(pressed(), 0.85)));
    expect(u).toBeGreaterThan(0.4);
    expect(u).toBeLessThan(0.5);
  });

  it("a few more strokes to 0.92: about 0.74", () => {
    const u = unitOf(shapeOf(spreadUntil(pressed(), 0.92)));
    expect(u).toBeGreaterThan(0.68);
    expect(u).toBeLessThan(0.8);
  });

  it("spread round to the ring (0.97): full credit", () => {
    expect(unitOf(shapeOf(spreadUntil(pressed(), 0.97)))).toBeGreaterThan(0.99);
  });

  it("hold only, 12 seconds: full credit too (thickness evenness is not read, O-2)", () => {
    const d = createBall();
    for (let t = 0; t < 12; t++) applyHold(d, C, t * 1000, t * 1000 + 1000);
    expect(unitOf(shapeOf(d))).toBeGreaterThan(0.99);
  });

  it("the 8 saved points read the same roundness as the on-screen 72-ray one, within 0.05", () => {
    for (const size of [0.85, 0.92, 0.97]) {
      const d = spreadUntil(pressed(), size);
      const metrics = computeMetrics(d, buildThicknessGrid(d));
      expect(Math.abs(doughRoundness(deriveDoughShape(metrics.outline).radii) - metrics.roundness)).toBeLessThan(0.05);
    }
  });
});
