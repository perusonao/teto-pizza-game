import { describe, expect, it } from "vitest";
import {
  BALL_RADIUS,
  COVER_MIN,
  HOLD_BRUSH_RADIUS_MAX,
  IDEAL_THICKNESS,
  LAB_CENTER,
  PRESS_FLOOR,
  PRESS_FULL_AT,
  TAP_BRUSH_RADIUS,
  TARGET_RADIUS,
} from "./doughLabParams";
import {
  applyHold,
  applyPress,
  applyStroke,
  applyTap,
  buildThicknessGrid,
  cloneDough,
  computeMetrics,
  createBall,
  gridVolume,
  holdBrushRadius,
  isOnDough,
  measureOutline,
  outwardFactor,
  pressResistance,
  roundnessOf,
  sampleThickness,
  type LabDough,
  type LabPoint,
} from "./doughLabModel";

/**
 * Dough Lab thickness model (design §3): conservation, what press / stroke do to thickness and outline, and the read-outs.
 * The lab is a prototype; these pin the model's behaviour so later tuning of the constants does not silently change what the
 * operators mean.
 */

const C: LabPoint = { x: LAB_CENTER, y: LAB_CENTER };
const at = (angle: number, r: number): LabPoint => ({ x: LAB_CENTER + Math.cos(angle) * r, y: LAB_CENTER + Math.sin(angle) * r });

/** A stroke the way a finger reports it: many short move events from `r0` to `r1` along `angle`. */
function radialStroke(d: LabDough, angle: number, r0: number, r1: number, step = 1.5): number {
  const origin = at(angle, r0);
  let last = origin;
  let applied = 0;
  for (let r = r0 + step; r <= r1 + 1e-9; r += step) {
    const p = at(angle, r);
    applied += applyStroke(d, last, p, origin);
    last = p;
  }
  return applied;
}

function pressedDisc(): LabDough {
  const d = createBall();
  applyHold(d, C, 0, 1200);
  return d;
}

describe("creation and read-out", () => {
  it("a fresh ball is round, thick (1.0 in the middle) and holds exactly one ball of dough", () => {
    const d = createBall();
    const grid = buildThicknessGrid(d);
    expect(gridVolume(grid)).toBeCloseTo(1, 2);
    expect(sampleThickness(grid, LAB_CENTER, LAB_CENTER)).toBeGreaterThan(0.9);
    expect(sampleThickness(grid, LAB_CENTER, LAB_CENTER)).toBeLessThan(1.1);
    const m = computeMetrics(grid);
    expect(m.roundness).toBeGreaterThan(0.95);
    // the read-out grid blurs the edge a little: the outline sits slightly outside the ball, never inside it
    expect(m.size * TARGET_RADIUS).toBeGreaterThan(BALL_RADIUS);
    expect(m.size * TARGET_RADIUS).toBeLessThan(BALL_RADIUS + 5);
  });

  it("is deterministic: the same gestures give the same particles", () => {
    const a = pressedDisc();
    const b = pressedDisc();
    radialStroke(a, 0.3, 6, 36);
    radialStroke(b, 0.3, 6, 36);
    expect(Array.from(a.xs)).toEqual(Array.from(b.xs));
    expect(Array.from(a.ys)).toEqual(Array.from(b.ys));
  });

  it("isOnDough: on the ball yes, just past its edge yes (margin), far off it no", () => {
    const grid = buildThicknessGrid(createBall());
    expect(isOnDough(grid, C)).toBe(true);
    const m = computeMetrics(grid);
    expect(isOnDough(grid, at(0, m.outline[0] + 2), 3)).toBe(true);
    expect(isOnDough(grid, at(0, 45), 3)).toBe(false);
  });

  it("roundness: a circle reads 1, a lumpy outline reads lower, nothing reads 0", () => {
    expect(roundnessOf(new Array(72).fill(30))).toBe(1);
    const lumpy = Array.from({ length: 72 }, (_, i) => 30 + 6 * Math.sin((i / 72) * Math.PI * 2 * 3));
    expect(roundnessOf(lumpy)).toBeLessThan(0.85);
    expect(roundnessOf(new Array(72).fill(0))).toBe(0);
  });
});

describe("conservation (dough is never created or destroyed)", () => {
  it("taps, holds and strokes keep the particle count and the total volume", () => {
    const d = createBall();
    const n = d.xs.length;
    applyTap(d, buildThicknessGrid(d), C);
    applyHold(d, C, 0, 900);
    for (let k = 0; k < 8; k++) radialStroke(d, (k / 8) * Math.PI * 2, 6, 40);
    expect(d.xs.length).toBe(n);
    expect(gridVolume(buildThicknessGrid(d))).toBeCloseTo(1, 2);
  });
});

describe("押す (press)", () => {
  it("a tap at the centre thins the middle and widens the ball evenly (stays round)", () => {
    const d = createBall();
    const before = computeMetrics(buildThicknessGrid(d));
    const t0 = sampleThickness(buildThicknessGrid(d), LAB_CENTER, LAB_CENTER);
    applyTap(d, buildThicknessGrid(d), C);
    const grid = buildThicknessGrid(d);
    expect(sampleThickness(grid, LAB_CENTER, LAB_CENTER)).toBeLessThan(t0);
    const after = computeMetrics(grid);
    expect(after.size).toBeGreaterThan(before.size);
    expect(after.roundness).toBeGreaterThan(0.9);
  });

  it("a hold spreads more than a tap, and longer holds spread more", () => {
    const tap = createBall();
    applyTap(tap, buildThicknessGrid(tap), C);
    const short = createBall();
    applyHold(short, C, 0, 400);
    const long = createBall();
    applyHold(long, C, 0, 1500);
    const size = (d: LabDough) => computeMetrics(buildThicknessGrid(d)).size;
    expect(size(short)).toBeGreaterThan(size(tap));
    expect(size(long)).toBeGreaterThan(size(short));
  });

  it("a hold does not depend on how it is sliced into frames", () => {
    const one = createBall();
    applyHold(one, C, 0, 600);
    const many = createBall();
    for (let t = 0; t < 600; t += 16) applyHold(many, C, t, Math.min(600, t + 16));
    const a = computeMetrics(buildThicknessGrid(one));
    const b = computeMetrics(buildThicknessGrid(many));
    expect(Math.abs(a.size - b.size)).toBeLessThan(0.01);
  });

  it("pressing alone stops short of the ring: flat dough resists (the last part is the stroke's job)", () => {
    const d = createBall();
    applyHold(d, C, 0, 8000);
    const m = computeMetrics(buildThicknessGrid(d));
    expect(m.size).toBeLessThan(0.9);
    expect(pressResistance(IDEAL_THICKNESS * PRESS_FULL_AT)).toBe(1);
    expect(pressResistance(IDEAL_THICKNESS * PRESS_FLOOR)).toBe(0);
  });

  it("an off-centre press pushes the dough away from the finger (that side grows)", () => {
    const d = pressedDisc();
    const before = measureOutline(buildThicknessGrid(d));
    applyPress(d, at(0, 10), TAP_BRUSH_RADIUS, 0.2);
    const after = measureOutline(buildThicknessGrid(d));
    // ray 0 points east (toward the press side), ray 36 west
    expect(after[0] - before[0]).toBeGreaterThan(after[36] - before[36]);
  });

  it("the hold brush grows from the tap size to the max size and stays there", () => {
    expect(holdBrushRadius(0)).toBe(TAP_BRUSH_RADIUS);
    expect(holdBrushRadius(10_000)).toBe(HOLD_BRUSH_RADIUS_MAX);
    expect(holdBrushRadius(300)).toBeGreaterThan(TAP_BRUSH_RADIUS);
  });

  it("a zero / negative / non-finite press is a no-op", () => {
    const d = createBall();
    const copy = cloneDough(d);
    applyPress(d, C, 10, 0);
    applyPress(d, C, 10, -1);
    applyPress(d, { x: Number.NaN, y: 50 }, 10, 0.2);
    expect(Array.from(d.xs)).toEqual(Array.from(copy.xs));
  });
});

describe("広げる (stroke)", () => {
  it("an outward stroke extends the dough in its own direction, much more than on the opposite side", () => {
    const d = pressedDisc();
    const before = measureOutline(buildThicknessGrid(d));
    radialStroke(d, 0, 6, 34);
    const after = measureOutline(buildThicknessGrid(d));
    const east = after[0] - before[0];
    const west = after[36] - before[36];
    expect(east).toBeGreaterThan(3);
    expect(Math.abs(west)).toBeLessThan(1);
  });

  it("the stretched band gets thinner (spread = thinner)", () => {
    const d = pressedDisc();
    const p = at(0, 18);
    const t0 = sampleThickness(buildThicknessGrid(d), p.x, p.y);
    radialStroke(d, 0, 6, 34);
    radialStroke(d, 0, 6, 34);
    expect(sampleThickness(buildThicknessGrid(d), p.x, p.y)).toBeLessThan(t0);
  });

  it("an inward stroke does nothing (only outward motion spreads)", () => {
    const d = pressedDisc();
    const copy = cloneDough(d);
    let last = at(0, 25);
    for (let r = 23; r >= 6; r -= 2) {
      const p = at(0, r);
      expect(applyStroke(d, last, p, at(0, 25))).toBe(0);
      last = p;
    }
    expect(Array.from(d.xs)).toEqual(Array.from(copy.xs));
    expect(outwardFactor(at(0, 20), -1, 0)).toBe(0);
    expect(outwardFactor(at(0, 20), 1, 0)).toBe(1);
  });

  it("a stroke off the dough does nothing", () => {
    const d = createBall();
    const copy = cloneDough(d);
    expect(applyStroke(d, at(1, 40), at(1, 46))).toBe(0);
    expect(Array.from(d.xs)).toEqual(Array.from(copy.xs));
  });

  it("does not depend on how the finger's motion is split into pointer events", () => {
    const coarse = pressedDisc();
    radialStroke(coarse, 0.5, 6, 30, 6);
    const fine = pressedDisc();
    radialStroke(fine, 0.5, 6, 30, 0.5);
    const a = measureOutline(buildThicknessGrid(coarse));
    const b = measureOutline(buildThicknessGrid(fine));
    const worst = Math.max(...a.map((v, i) => Math.abs(v - b[i])));
    expect(worst).toBeLessThan(1.5);
  });

  it("the dough behind where the stroke began stays where it was", () => {
    const d = pressedDisc();
    const p = at(Math.PI, 6); // behind the start point of an eastward stroke from r = 6
    const t0 = sampleThickness(buildThicknessGrid(d), p.x, p.y);
    radialStroke(d, 0, 6, 34);
    expect(sampleThickness(buildThicknessGrid(d), p.x, p.y)).toBeCloseTo(t0, 6);
  });
});

describe("the intended flow reaches the ring", () => {
  it("press, then outward strokes all round: big enough (>= 90 % of the ring), still round, ring covered", () => {
    const d = createBall();
    applyHold(d, C, 0, 1200);
    for (let round = 0; round < 2; round++) {
      for (let k = 0; k < 8; k++) radialStroke(d, (k / 8) * Math.PI * 2 + round * 0.39, 8, 40);
    }
    const m = computeMetrics(buildThicknessGrid(d));
    expect(m.size).toBeGreaterThanOrEqual(0.9);
    expect(m.roundness).toBeGreaterThan(0.75);
    expect(m.targetCoverage).toBeGreaterThan(0.85);
    expect(m.thinnestRatio).toBeGreaterThan(COVER_MIN / IDEAL_THICKNESS);
  });
});
