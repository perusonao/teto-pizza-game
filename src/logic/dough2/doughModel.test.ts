import { describe, expect, it } from "vitest";
import { DOUGH_CENTER } from "../pizzaCoordinates";
import { doughSizeProgress, isValidDoughShape } from "../doughShape";
import { isValidSquareDough } from "../pan/squareDough";
import { COMPLETE_SIZE, COVER_MIN, DISPLAY_FLOOR, GATHER_EVENNESS_PENALTY_MAX, HOLD_SLOW_FROM_MS, IDEAL_THICKNESS } from "./dough2Params";
import {
  ROUND_WALL_RADIUS,
  applyHold,
  applyPress,
  applyStroke,
  applyTap,
  buildThicknessGrid,
  cloneDough,
  computeMetrics,
  createBall,
  deriveDoughShape,
  deriveSquareDough,
  displayOutline,
  displayThickness,
  ROUND_DISPLAY_MAX_RADIUS,
  gatherPenalty,
  gridVolume,
  isOnDough,
  isSquareDough2Complete,
  measureOutline,
  outlinePath,
  outlinePolygonCss,
  renderHeatmap,
  restoreDough,
  sampleThickness,
  thicknessRgba,
  thicknessShade,
  type Dough2,
  type Point,
} from "./doughModel";

/**
 * Dough Shaping 2.0 thickness model (design §3, §3.5.2): conservation, what each operator does, the 2026-11-30 play-test findings
 * (feedback 1-3) and the downstream shapes. Each scenario is deterministic (no clock, no randomness).
 */

const C: Point = { x: DOUGH_CENTER, y: DOUGH_CENTER };
const at = (angle: number, r: number): Point => ({ x: DOUGH_CENTER + Math.cos(angle) * r, y: DOUGH_CENTER + Math.sin(angle) * r });
const size = (d: Dough2) => computeMetrics(d).size;

/** A stroke as a finger reports it: short moves from r0 to r1 along `angle`. */
function stroke(d: Dough2, angle: number, r0: number, r1: number, mode: "spread" | "gather" = "spread", step = 2): void {
  const origin = at(angle, r0);
  let last = origin;
  const dir = r1 > r0 ? 1 : -1;
  for (let r = r0 + dir * step; dir > 0 ? r <= r1 + 1e-9 : r >= r1 - 1e-9; r += dir * step) {
    const p = at(angle, r);
    applyStroke(d, mode, last, p, origin);
    last = p;
  }
}

/** The balanced play the step is tuned for: three taps, a one-second hold, then outward strokes all round until big enough. */
function balancedPlay(walls: "round" | "square" = "round", maxStrokes = 40): { dough: Dough2; strokes: number } {
  const d = createBall(walls);
  for (let i = 0; i < 3; i++) applyTap(d, C);
  applyHold(d, C, 0, 1000);
  let strokes = 0;
  for (let round = 0; round < 6 && strokes < maxStrokes; round++) {
    for (let k = 0; k < 8 && strokes < maxStrokes; k++) {
      stroke(d, (k / 8) * Math.PI * 2 + round * 0.39, 8, walls === "square" ? 62 : 46);
      strokes++;
      const done = walls === "square" ? isSquareDough2Complete(deriveSquareDough(buildThicknessGrid(d))) : size(d) >= COMPLETE_SIZE;
      if (done) return { dough: d, strokes };
    }
  }
  return { dough: d, strokes };
}

describe("creation, read-out and conservation", () => {
  it("a fresh ball is round, about 1.0 thick in the middle, one ball of dough", () => {
    const d = createBall();
    const grid = buildThicknessGrid(d);
    expect(gridVolume(grid)).toBeCloseTo(1, 2);
    expect(sampleThickness(grid, DOUGH_CENTER, DOUGH_CENTER)).toBeGreaterThan(0.9);
    expect(computeMetrics(d, grid).roundness).toBeGreaterThan(0.9);
    expect(size(d)).toBeLessThan(0.6);
  });

  it("no gesture creates or destroys dough, round or square", () => {
    for (const walls of ["round", "square"] as const) {
      const d = createBall(walls);
      applyTap(d, C);
      applyHold(d, C, 0, 900);
      for (let k = 0; k < 8; k++) stroke(d, (k / 8) * Math.PI * 2, 6, 60);
      stroke(d, 0.4, 44, 18, "gather");
      expect(gridVolume(buildThicknessGrid(d))).toBeCloseTo(1, 2);
    }
  });

  it("the walls hold: a round dough stays on the board, a square one in the pan", () => {
    const round = createBall("round");
    for (let i = 0; i < 20; i++) stroke(round, 0.3, 6, 70);
    for (let i = 0; i < round.xs.length; i++) expect(Math.hypot(round.xs[i] - DOUGH_CENTER, round.ys[i] - DOUGH_CENTER)).toBeLessThanOrEqual(ROUND_WALL_RADIUS + 1e-9);
    const square = createBall("square");
    for (let i = 0; i < 20; i++) stroke(square, Math.PI / 4, 6, 80);
    for (let i = 0; i < square.xs.length; i++) {
      expect(Math.abs(square.xs[i] - DOUGH_CENTER)).toBeLessThan(44);
      expect(Math.abs(square.ys[i] - DOUGH_CENTER)).toBeLessThan(44);
    }
  });

  it("restoreDough puts a snapshot back exactly (a cancelled gesture)", () => {
    const d = createBall();
    const snapshot = cloneDough(d);
    applyHold(d, C, 0, 800);
    stroke(d, 1, 10, 40);
    restoreDough(d, snapshot);
    expect(Array.from(d.xs)).toEqual(Array.from(snapshot.xs));
    expect(d.gathered).toBe(snapshot.gathered);
  });
});

/** Seconds of one continuous hold at the centre until the completion size (null: not within `maxS`). */
function holdSecondsToComplete(maxS = 30): number | null {
  const d = createBall();
  for (let t = 0; t < maxS * 1000; t += 250) {
    applyHold(d, C, t, t + 250);
    if (size(d) >= COMPLETE_SIZE) return (t + 250) / 1000;
  }
  return null;
}

describe("押す (feedback 2: the hold no longer dwarfs the tap)", () => {
  it("a tap spreads the ball visibly and a few taps keep helping", () => {
    const d = createBall();
    const s0 = size(d);
    applyTap(d, C);
    const s1 = size(d);
    expect(s1 - s0).toBeGreaterThan(0.03);
    for (let i = 0; i < 4; i++) applyTap(d, C);
    expect(size(d) - s1).toBeGreaterThan(0.05);
  });

  it("the first second of a hold (the press, before the slow spread takes over) is worth no more than about three taps", () => {
    const taps = createBall();
    for (let i = 0; i < 3; i++) applyTap(taps, C);
    const hold = createBall();
    applyHold(hold, C, 0, HOLD_SLOW_FROM_MS + 100);
    const ball = size(createBall());
    expect(size(hold) - ball).toBeLessThanOrEqual((size(taps) - ball) * 1.1);
    expect(size(hold) - ball).toBeGreaterThan(0.08);
  });

  it("a hold does not depend on how it is sliced into frames", () => {
    const one = createBall();
    applyHold(one, C, 0, 700);
    const many = createBall();
    for (let t = 0; t < 700; t += 16) applyHold(many, C, t, Math.min(700, t + 16));
    expect(Math.abs(size(one) - size(many))).toBeLessThan(0.005);
  });

  it("tapping alone never finishes the step (flat dough resists a tap)", () => {
    const d = createBall();
    for (let i = 0; i < 40; i++) applyTap(d, at(i * 0.7, 10));
    expect(size(d)).toBeLessThan(COMPLETE_SIZE * 0.85);
  });

  it("2026-12-01 (finding b): holding alone finishes the step -- slowly, and without holes", () => {
    const seconds = holdSecondsToComplete();
    expect(seconds).not.toBeNull();
    // slower than strokes (balanced play is a handful of strokes), but well within one patient hold
    expect(seconds!).toBeGreaterThanOrEqual(6);
    expect(seconds!).toBeLessThanOrEqual(12);
    const d = createBall();
    applyHold(d, C, 0, 30_000);
    const m = computeMetrics(d);
    expect(m.size).toBeGreaterThanOrEqual(COMPLETE_SIZE);
    expect(m.size).toBeLessThan(1.15); // it settles: the slow spread leaves dough thinner than its guard alone
    expect(m.holeCells).toBe(0);
    expect(m.roundness).toBeGreaterThan(0.75); // a hold in the middle spreads all round (「まるい」)
  });

  it("finding b: short holds one after another add up the same way (lift and press again)", () => {
    const d = createBall();
    let holds = 0;
    while (size(d) < COMPLETE_SIZE && holds < 20) {
      applyHold(d, C, 0, 2000);
      holds++;
    }
    expect(size(d)).toBeGreaterThanOrEqual(COMPLETE_SIZE);
    expect(holds).toBeLessThanOrEqual(8);
  });

  it("a zero / non-finite press is a no-op", () => {
    const d = createBall();
    const copy = cloneDough(d);
    applyPress(d, C, 10, 0);
    applyPress(d, { x: Number.NaN, y: 50 }, 10, 0.2);
    expect(Array.from(d.xs)).toEqual(Array.from(copy.xs));
  });
});

describe("広げる (feedback 1 and 3)", () => {
  it("balanced play reaches the completion size in a handful of outward strokes, with no holes (2026-12-01: 0.85, lighter)", () => {
    const { dough, strokes } = balancedPlay();
    const m = computeMetrics(dough);
    expect(COMPLETE_SIZE).toBe(0.85);
    expect(m.size).toBeGreaterThanOrEqual(COMPLETE_SIZE);
    expect(strokes).toBeGreaterThanOrEqual(4);
    expect(strokes).toBeLessThanOrEqual(8);
    expect(m.holeCells).toBe(0);
  });

  it("feedback 1: thirty-two strokes out of the very centre never hollow the middle", () => {
    const d = createBall();
    applyHold(d, C, 0, 1000);
    for (let i = 0; i < 32; i++) stroke(d, (i / 8) * Math.PI * 2 + (i % 3) * 0.2, 1, 48);
    const grid = buildThicknessGrid(d);
    expect(computeMetrics(d, grid).holeCells).toBe(0);
    expect(sampleThickness(grid, DOUGH_CENTER, DOUGH_CENTER)).toBeGreaterThan(COVER_MIN * 1.15);
  });

  it("feedback 3: thirty strokes in one direction do not finish the step (and tear no holes)", () => {
    const d = createBall();
    applyHold(d, C, 0, 1000);
    for (let i = 0; i < 30; i++) stroke(d, 0.3, 8, 48);
    const m = computeMetrics(d);
    expect(m.size).toBeLessThan(COMPLETE_SIZE);
    expect(m.holeCells).toBe(0);
  });

  it("an outward stroke extends its own side; inward motion does nothing in a spread stroke", () => {
    const d = createBall();
    applyHold(d, C, 0, 1000);
    const before = computeMetrics(d).outline;
    stroke(d, 0, 8, 40);
    const after = computeMetrics(d).outline;
    expect(after[0] - before[0]).toBeGreaterThan(3);
    expect(Math.abs(after[36] - before[36])).toBeLessThan(1);
    const copy = cloneDough(d);
    expect(applyStroke(d, "spread", at(0, 30), at(0, 20))).toBe(0);
    expect(Array.from(d.xs)).toEqual(Array.from(copy.xs));
  });

  it("does not depend on how the motion is split into pointer events", () => {
    const coarse = createBall();
    applyHold(coarse, C, 0, 1000);
    const fine = cloneDough(coarse);
    stroke(coarse, 0.5, 6, 36, "spread", 6);
    stroke(fine, 0.5, 6, 36, "spread", 0.5);
    const a = computeMetrics(coarse).outline;
    const b = computeMetrics(fine).outline;
    expect(Math.max(...a.map((v, i) => Math.abs(v - b[i])))).toBeLessThan(1.5);
  });
});

describe("寄せる (D1: fixes, but never cleanly)", () => {
  it("a gather thickens where the finger ends, records the patch and lowers the evenness", () => {
    const { dough } = balancedPlay();
    const before = computeMetrics(dough);
    const p = at(1, 22);
    const t0 = sampleThickness(buildThicknessGrid(dough), p.x, p.y);
    stroke(dough, 1, 44, 22, "gather");
    stroke(dough, 1.05, 44, 22, "gather");
    expect(sampleThickness(buildThicknessGrid(dough), p.x, p.y)).toBeGreaterThan(t0);
    const after = computeMetrics(dough);
    expect(after.gathered).toBeGreaterThan(0);
    expect(after.evenness).toBeLessThan(before.evenness);
  });

  it("closes a hole: dough is pulled back into an empty spot", () => {
    const d = createBall();
    applyHold(d, C, 0, 1000);
    // tear a window open: carve the particles out of a disc, as a stage-3 tear will
    const hole = at(0, 18);
    for (let i = 0; i < d.xs.length; i++) {
      if (Math.hypot(d.xs[i] - hole.x, d.ys[i] - hole.y) < 6) {
        d.xs[i] = hole.x + ((d.xs[i] - hole.x) / Math.max(0.01, Math.hypot(d.xs[i] - hole.x, d.ys[i] - hole.y))) * 6.5;
      }
    }
    const t0 = sampleThickness(buildThicknessGrid(d), hole.x, hole.y);
    for (let i = 0; i < 3; i++) stroke(d, 0, 30, 14, "gather");
    expect(sampleThickness(buildThicknessGrid(d), hole.x, hole.y)).toBeGreaterThan(Math.max(t0, COVER_MIN));
  });

  it("finding c: a gather over a bulge pulls it in, and the roundness rises at once", () => {
    const d = createBall();
    for (let i = 0; i < 3; i++) applyTap(d, C);
    applyHold(d, C, 0, 1000);
    for (let k = 0; k < 8; k++) stroke(d, (k / 8) * Math.PI * 2, 8, 30);
    for (let k = 0; k < 3; k++) stroke(d, 0, 8, 48); // a bulge to the right
    const before = computeMetrics(d);
    stroke(d, 0, before.outline[0], 20, "gather");
    const after = computeMetrics(d);
    expect(after.outline[0]).toBeLessThan(before.outline[0] - 2);
    expect(after.roundness - before.roundness).toBeGreaterThan(0.04);
  });

  it("2026-12-01 round 2: on a teardrop, gathers the way players make them each round the dough visibly", () => {
    const teardrop = () => {
      const d = createBall();
      for (let i = 0; i < 3; i++) applyTap(d, C);
      for (let k = 0; k < 10; k++) stroke(d, ((k % 3) - 1) * 0.12, 4, 49); // a long tip to the right
      return d;
    };
    const line = (d: Dough2, p0: Point, p1: Point) => {
      let last = p0;
      for (let i = 1; i <= 20; i++) {
        const p = { x: p0.x + ((p1.x - p0.x) * i) / 20, y: p0.y + ((p1.y - p0.y) * i) / 20 };
        applyStroke(d, "gather", last, p, p0);
        last = p;
      }
    };
    const start = computeMetrics(teardrop()).roundness;
    expect(start).toBeLessThan(0.15); // 「いびつ」
    // from the tip to the middle, from inside the tip past the middle, from just off the dough beside the tip
    for (const [p0, p1] of [[at(0, 47), C], [at(0, 38), at(Math.PI, 10)], [at(0.3, 48), C]] as const) {
      const d = teardrop();
      line(d, p0, p1);
      expect(computeMetrics(d).roundness).toBeGreaterThan(start + 0.08);
    }
    // three from the tip take it to 「まるい」-ish, with no hole
    const d = teardrop();
    for (let n = 0; n < 3; n++) line(d, at(0, 47), C);
    const m = computeMetrics(d);
    expect(m.roundness).toBeGreaterThan(0.7);
    expect(m.holeCells).toBe(0);
  });

  it("round 2: a finger coming in from off the dough pushes the edge in; crossing bare board does nothing", () => {
    const d = createBall();
    for (let i = 0; i < 3; i++) applyTap(d, C);
    const edge = computeMetrics(d).outline[0];
    const copy = cloneDough(d);
    // bare board only: nothing moves
    expect(applyStroke(d, "gather", at(0, 48), at(0, edge + 8))).toBe(0);
    expect(Array.from(d.xs)).toEqual(Array.from(copy.xs));
    // on into the dough: the edge goes in
    let last = at(0, 48);
    for (let r = 46; r >= edge - 10; r -= 2) {
      applyStroke(d, "gather", last, at(0, r), at(0, 48));
      last = at(0, r);
    }
    expect(computeMetrics(d).outline[0]).toBeLessThan(edge - 1);
  });

  it("pressing afterwards never brings a gathered dough back to the evenness of an untouched one (the mark stays)", () => {
    const d = createBall();
    stroke(d, 0.2, 16, 4, "gather");
    expect(d.gathered).toBeGreaterThan(0);
    const mark = gatherPenalty(d.gathered);
    expect(mark).toBeGreaterThan(0);
    for (let i = 0; i < 20; i++) applyTap(d, at(i, 8));
    expect(gatherPenalty(d.gathered)).toBe(mark);
    expect(computeMetrics(d).evenness).toBeLessThanOrEqual(1 - mark);
    expect(gatherPenalty(1e9)).toBe(GATHER_EVENNESS_PENALTY_MAX);
  });

  it("an outward motion does nothing in a gather stroke", () => {
    const d = createBall();
    const copy = cloneDough(d);
    expect(applyStroke(d, "gather", at(0, 4), at(0, 14))).toBe(0);
    expect(Array.from(d.xs)).toEqual(Array.from(copy.xs));
  });
});

describe("downstream shapes (Q8) and the square pan (Q1)", () => {
  it("the 8-point DoughShape is valid and its size equals the dough's size", () => {
    const { dough } = balancedPlay();
    const m = computeMetrics(dough);
    const shape = deriveDoughShape(m.outline);
    expect(isValidDoughShape(shape)).toBe(true);
    expect(doughSizeProgress(shape)).toBeCloseTo(m.size, 2);
  });

  it("the square pan completes by reaching every corner and covering the pan; its SquareDough is valid", () => {
    const fresh = deriveSquareDough(buildThicknessGrid(createBall("square")));
    expect(isValidSquareDough(fresh)).toBe(true);
    expect(isSquareDough2Complete(fresh)).toBe(false);
    const { dough, strokes } = balancedPlay("square");
    const square = deriveSquareDough(buildThicknessGrid(dough));
    expect(isValidSquareDough(square)).toBe(true);
    expect(isSquareDough2Complete(square)).toBe(true);
    expect(strokes).toBeLessThanOrEqual(32);
  });

  it("2026-12-01 (finding d): strokes from the very middle toward the corners fill the pan -- corners and the sides between them", () => {
    for (const taps of [0, 3]) {
      const d = createBall("square");
      for (let i = 0; i < taps; i++) applyTap(d, C);
      let strokes = 0;
      for (; strokes < 40; strokes++) {
        const angle = Math.PI / 4 + (strokes % 4) * (Math.PI / 2);
        stroke(d, angle, 0, 60);
        if (isSquareDough2Complete(deriveSquareDough(buildThicknessGrid(d)))) break;
      }
      expect(isSquareDough2Complete(deriveSquareDough(buildThicknessGrid(d)))).toBe(true);
      expect(strokes + 1).toBeLessThanOrEqual(16);
    }
  });

  it("finding d: a thin spot in the middle of the dough is still on the dough (a press there is not ignored)", () => {
    const d = createBall("square");
    for (let k = 0; k < 16; k++) stroke(d, Math.PI / 4 + (k % 4) * (Math.PI / 2), 0, 60);
    const grid = buildThicknessGrid(d);
    // make the middle a real gap for the check: the finger is inside the outline all the same
    const hollow = new Float64Array(grid);
    for (let y = 14; y <= 17; y++) for (let x = 14; x <= 17; x++) hollow[y * 32 + x] = 0;
    expect(sampleThickness(hollow, DOUGH_CENTER, DOUGH_CENTER)).toBeLessThan(COVER_MIN);
    expect(isOnDough(hollow, C)).toBe(true);
    expect(isOnDough(hollow, at(0.3, 4))).toBe(true);
    expect(isOnDough(buildThicknessGrid(createBall()), at(0, 40))).toBe(false);
  });

  it("isOnDough: on the ball yes, just past its edge yes, far off no", () => {
    const grid = buildThicknessGrid(createBall());
    expect(isOnDough(grid, C)).toBe(true);
    expect(isOnDough(grid, at(0, 22))).toBe(true);
    expect(isOnDough(grid, at(0, 40))).toBe(false);
  });
});

describe("look (finding e): a thinned middle is never drawn as a hole", () => {
  it("inside the outline the drawing is at least DISPLAY_FLOOR thick and opaque; the true thickness is untouched", () => {
    const d = createBall();
    applyHold(d, C, 0, 1000);
    for (let i = 0; i < 32; i++) stroke(d, (i / 8) * Math.PI * 2 + (i % 3) * 0.2, 1, 48);
    const grid = buildThicknessGrid(d);
    const outline = measureOutline(grid);
    const centre = sampleThickness(grid, DOUGH_CENTER, DOUGH_CENTER);
    expect(centre).toBeLessThan(DISPLAY_FLOOR * IDEAL_THICKNESS); // thin enough to have looked like a hole
    expect(displayThickness(grid, outline, DOUGH_CENTER, DOUGH_CENTER)).toBeCloseTo(DISPLAY_FLOOR * IDEAL_THICKNESS, 6);
    expect(thicknessRgba(displayThickness(grid, outline, DOUGH_CENTER, DOUGH_CENTER))[3]).toBe(255);
    const px = renderHeatmap(grid, 64, { outline });
    expect(px[(32 * 64 + 32) * 4 + 3]).toBe(255);
    // beyond the outline nothing is raised: off the dough stays empty
    expect(displayThickness(grid, outline, DOUGH_CENTER + outline[0] + 6, DOUGH_CENTER)).toBe(sampleThickness(grid, DOUGH_CENTER + outline[0] + 6, DOUGH_CENTER));
    expect(sampleThickness(buildThicknessGrid(d), DOUGH_CENTER, DOUGH_CENTER)).toBe(centre);
  });
});

describe("downstream look (finding a): the dough's own outline for the later steps", () => {
  it("displayOutline keeps every ray in range and follows the dough; the path and polygon have one point per ray", () => {
    const d = createBall();
    for (let i = 0; i < 3; i++) applyTap(d, C);
    for (let k = 0; k < 3; k++) stroke(d, 0, 8, 46); // lopsided on purpose
    const outline = computeMetrics(d).outline;
    const shown = displayOutline(outline);
    expect(shown).toHaveLength(outline.length);
    for (const r of shown) {
      expect(r).toBeGreaterThanOrEqual(10);
      expect(r).toBeLessThanOrEqual(58);
    }
    expect(shown[0]).toBeGreaterThan(shown[36] + 5); // the lopsided side is still there -- not a circle
    expect(outlinePath(shown, 0.01).match(/[ML] /g)).toHaveLength(outline.length);
    expect(outlinePolygonCss(shown).split(",")).toHaveLength(outline.length);
    // a square pan's outline may reach its corners (past the round shape's maximum)
    const sq = balancedPlay("square").dough;
    expect(Math.max(...displayOutline(computeMetrics(sq).outline, "square"))).toBeGreaterThan(58);
  });
});

describe("play-test fix (2026-12-11): a fully stretched round dough is drawn round, not cut flat at its box", () => {
  it("an over-stretched dough's drawn outline stays inside the board circle and reads as a circle", () => {
    const d = createBall();
    for (let i = 0; i < 3; i++) applyTap(d, C);
    for (let round = 0; round < 12; round++) {
      for (let k = 0; k < 16; k++) stroke(d, (k / 16) * Math.PI * 2, 6, 49);
    }
    const shown = displayOutline(computeMetrics(d).outline);
    expect(ROUND_DISPLAY_MAX_RADIUS).toBe(50);
    for (const r of shown) expect(r).toBeLessThanOrEqual(50);
    // straight across (0, 90, 180, 270 degrees) and the diagonals end up the same distance out: no flat sides
    const n = shown.length;
    const cardinal = [0, n / 4, n / 2, (3 * n) / 4].map((k) => shown[k]);
    const diagonal = [n / 8, (3 * n) / 8, (5 * n) / 8, (7 * n) / 8].map((k) => shown[k]);
    expect(Math.max(...diagonal) - Math.min(...cardinal)).toBeLessThan(1);
    // and every point of the drawn path lies inside the element's own box
    const coords = outlinePath(shown).match(/-?\d+\.\d+/g)!.map(Number);
    for (const c of coords) {
      expect(c).toBeGreaterThanOrEqual(0);
      expect(c).toBeLessThanOrEqual(100);
    }
  });
});

describe("look (round 3, 2026-12-01): the thickness is readable from the shading alone", () => {
  /** What the heatmap draws for a flat field of this thickness (no relief): the cream times the thickness shade. */
  const drawn = (ratio: number) => {
    const t = IDEAL_THICKNESS * ratio;
    const [r, g, b] = thicknessRgba(t);
    const k = thicknessShade(t);
    return [r * k, g * k, b * k];
  };
  const luma = ([r, g, b]: number[]) => 0.299 * r + 0.587 * g + 0.114 * b;

  it("thin, right and thick dough are clearly apart, the thinner the lighter (the pale end is where stage 3's tear warning goes)", () => {
    // the drawing floor (0.65) against well-gathered / still-thick dough: about the spread of the sauce heatmap's light and full coats
    expect(luma(drawn(DISPLAY_FLOOR)) - luma(drawn(2.5))).toBeGreaterThan(40);
    expect(luma(drawn(DISPLAY_FLOOR)) - luma(drawn(1))).toBeGreaterThan(10);
    expect(luma(drawn(1)) - luma(drawn(1.6))).toBeGreaterThan(8); // a gathered ridge stays visible after the glow is gone
    const ratios = [0.6, 0.8, 1, 1.3, 1.8, 2.5, 3.2];
    for (let i = 1; i < ratios.length; i++) expect(luma(drawn(ratios[i]))).toBeLessThan(luma(drawn(ratios[i - 1])));
  });

  it("the shade is neutral (a shadow, not a colour): the drawn cream keeps its hue, and is never a baked gold", () => {
    for (const ratio of [0.7, 1, 2, 4, 7]) {
      const [r, g, b] = drawn(ratio);
      const [r0, g0, b0] = thicknessRgba(IDEAL_THICKNESS * ratio);
      expect(r / g).toBeCloseTo(r0 / g0, 6);
      expect(g / b).toBeCloseTo(g0 / b0, 6);
      // saturation stays low: a crust gold (e.g. #e2b876, b/r ≈ 0.52) is far more saturated than any dough cream
      expect(b / r).toBeGreaterThan(0.7);
    }
  });
});

describe("#951 round 2: the DOUGH step draws into one reused buffer", () => {
  it("renderHeatmap into a reused buffer gives exactly the fresh picture (nothing of the previous frame is left)", () => {
    const a = createBall();
    for (let i = 0; i < 3; i++) applyTap(a, C);
    const b = cloneDough(a);
    for (let k = 0; k < 4; k++) stroke(b, (k / 4) * Math.PI * 2, 8, 46);
    const out = new Uint8ClampedArray(64 * 64 * 4);
    const ga = buildThicknessGrid(a);
    const gb = buildThicknessGrid(b);
    renderHeatmap(gb, 64, { outline: computeMetrics(b, gb).outline, out }); // a bigger dough first
    const reused = renderHeatmap(ga, 64, { outline: computeMetrics(a, ga).outline, out });
    expect(reused).toBe(out);
    expect(Array.from(reused)).toEqual(Array.from(renderHeatmap(ga, 64, { outline: computeMetrics(a, ga).outline })));
  });
});

describe("look (D2): raw-dough cream, never brown", () => {
  it("every thickness is a cream (R > G > B, light) and thin dough is see-through", () => {
    for (const ratio of [0.4, 0.7, 1, 2, 4, 7]) {
      const [r, g, b, a] = thicknessRgba(IDEAL_THICKNESS * ratio);
      expect(r).toBeGreaterThanOrEqual(g);
      expect(g).toBeGreaterThan(b);
      expect(r).toBeGreaterThan(225);
      expect(b).toBeGreaterThan(165);
      if (ratio >= 1) expect(a).toBe(255);
    }
    expect(thicknessRgba(IDEAL_THICKNESS * 0.4)[3]).toBeLessThan(255); // below SEE_THROUGH_BELOW the board shows through
    expect(thicknessRgba(IDEAL_THICKNESS * 0.6)[3]).toBe(255);
    expect(thicknessRgba(0)[3]).toBe(0);
  });
});

describe("non-finite input guards (applyPress / applyHold)", () => {
  it("applyPress treats non-finite radius or strength as a no-op without NaN poisoning", () => {
    const d = createBall();
    const beforeX = Array.from(d.xs);
    const beforeY = Array.from(d.ys);
    applyPress(d, C, Number.POSITIVE_INFINITY, 0.2);
    applyPress(d, C, 10, Number.POSITIVE_INFINITY);
    expect(Array.from(d.xs)).toEqual(beforeX);
    expect(Array.from(d.ys)).toEqual(beforeY);
    expect(Array.from(d.xs).every(Number.isFinite)).toBe(true);
    expect(Array.from(d.ys).every(Number.isFinite)).toBe(true);
  });

  it("applyHold treats non-finite timestamps as a no-op", () => {
    const d = createBall();
    const beforeX = Array.from(d.xs);
    const beforeY = Array.from(d.ys);
    applyHold(d, C, Number.NEGATIVE_INFINITY, 500);
    applyHold(d, C, 0, Number.POSITIVE_INFINITY);
    applyHold(d, C, Number.NaN, 500);
    expect(Array.from(d.xs)).toEqual(beforeX);
    expect(Array.from(d.ys)).toEqual(beforeY);
  });
});
