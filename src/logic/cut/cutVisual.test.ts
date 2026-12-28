import { describe, expect, it } from "vitest";
import { recordDough2Outline } from "../dough2/dough2Session";
import { createIdealDoughShape } from "../doughShape";
import { DOUGH_CENTER, DOUGH_RADIUS } from "../pizzaCoordinates";
import { buildCutVisual, CUT_CRUST_WIDTH, isThroughCut, rayToRadius, visibleEdgeRadiusAtAngle } from "./cutVisual";
import type { CutLine } from "./types";

const C = DOUGH_CENTER;
const R = DOUGH_RADIUS;
const radius = (p: { x: number; y: number }) => Math.hypot(p.x - C, p.y - C);

const throughLine: CutLine = {
  start: { x: C - R, y: C },
  end: { x: C + R, y: C },
  path: [{ x: C - R, y: C }, { x: C + R, y: C }],
};
const partialLine: CutLine = {
  start: { x: C - R, y: C },
  end: { x: C + R, y: C },
  path: [{ x: C, y: C }, { x: C + 20, y: C }],
};

describe("isThroughCut (visual only)", () => {
  it("is true for a trace running rim to rim, false for a partial stroke or one end only", () => {
    expect(isThroughCut(throughLine)).toBe(true);
    expect(isThroughCut(partialLine)).toBe(false);
    expect(isThroughCut({ ...partialLine, path: [{ x: C - R, y: C }, { x: C, y: C }] })).toBe(false);
  });
  it("treats a chord-only legacy line as through", () => {
    expect(isThroughCut({ start: throughLine.start, end: throughLine.end })).toBe(true);
  });
  it("counts an end within the crust width of the edge as reached -- and only that", () => {
    const at = (r: number): CutLine => ({
      start: { x: C - r, y: C },
      end: { x: C + r, y: C },
      path: [{ x: C - r, y: C }, { x: C + r, y: C }],
    });
    // #1040 (Owner Decision 2026-12-06): widened from 6 to 8 to match visible crust width
    // (DOUGH_RADIUS 48 - SAUCE_TARGET_RADIUS 40 = 8).
    expect(CUT_CRUST_WIDTH).toBe(8);
    expect(isThroughCut(at(R - CUT_CRUST_WIDTH))).toBe(true); // exact inner crust boundary (r = 40)
    expect(isThroughCut(at(R - CUT_CRUST_WIDTH + 0.1))).toBe(true);
    expect(isThroughCut(at(R - CUT_CRUST_WIDTH - 0.1))).toBe(false);
    expect(isThroughCut(at(R - 7))).toBe(true); // #1040: inner-crust band (6..8 u from rim) now counts as through
    expect(isThroughCut(at(R - 3))).toBe(true); // a finger lifted a little short of the rim
    expect(isThroughCut(at(R - 12))).toBe(false); // clearly partial
  });
  it("measures reach against a smaller hand-shaped pizza's own edge, not the ideal circle", () => {
    const small = { radii: new Array(8).fill(40) };
    const path = [{ x: C - 36, y: C }, { x: C + 36, y: C }];
    expect(isThroughCut({ start: path[0], end: path[1], path }, small)).toBe(true);
    expect(isThroughCut({ start: path[0], end: path[1], path })).toBe(false);
  });
  it("#1036: uses Dough 2.0's visible 72-ray outline when recorded, so a cut reaching an indented visible edge counts as through", () => {
    // 8-point sector average says radius 46 everywhere (would require r >= 38), while the visible 72-ray outline has a 36u
    // indentation along 0deg / 180deg (rays 0 and 36). A stroke ending at r = 35 reached that visible edge.
    const shapeWithoutOutline = { radii: new Array(8).fill(46) };
    const shapeWithOutline = { radii: new Array(8).fill(46) };
    const outline = Array.from({ length: 72 }, (_, k) => (k === 0 || k === 36 ? 36 : 46));
    recordDough2Outline(shapeWithOutline, outline);
    const path = [{ x: C - 35, y: C }, { x: C + 35, y: C }];
    const line: CutLine = { start: { x: C - R, y: C }, end: { x: C + R, y: C }, path };
    expect(isThroughCut(line, shapeWithoutOutline)).toBe(false);
    expect(isThroughCut(line, shapeWithOutline)).toBe(true);
    const visual = buildCutVisual(line, shapeWithOutline);
    expect(visual.through).toBe(true);
    for (const end of visual.ends) expect(radius(end.tip)).toBeCloseTo(36, 4);
  });
});

describe("buildCutVisual", () => {
  it("runs a through cut on past the traced rim end so it can reach the visible edge", () => {
    const v = buildCutVisual(throughLine, createIdealDoughShape());
    expect(v.through).toBe(true);
    expect(v.points[0].x).toBeLessThan(C - R);
    expect(v.points[v.points.length - 1].x).toBeGreaterThan(C + R);
    expect(v.ends).toHaveLength(2);
    for (const e of v.ends) expect(radius(e.tip)).toBeGreaterThanOrEqual(R - 1e-6);
  });
  it("never extends a partial stroke: drawn exactly as traced, no crust ends", () => {
    const v = buildCutVisual(partialLine);
    expect(v.through).toBe(false);
    expect(v.points).toEqual(partialLine.path);
    expect(v.ends).toEqual([]);
  });
  it("keeps a curved through cut's whole traced path (only the two ends are run on)", () => {
    const path = [{ x: C - R, y: C }, { x: C, y: C + 10 }, { x: C + R, y: C }];
    const v = buildCutVisual({ start: path[0], end: path[2], path });
    expect(v.points.slice(1, -1)).toEqual(path);
  });
  it("puts the tip on the shaped pizza's own edge", () => {
    const shape = { radii: new Array(8).fill(49) };
    const v = buildCutVisual(throughLine, shape);
    for (const e of v.ends) expect(radius(e.tip)).toBeCloseTo(49, 6);
  });
  it("puts the tip on the visible edge even when the shrunk dough is smaller than the traced endpoints", () => {
    const shape = { radii: new Array(8).fill(36) };
    const v = buildCutVisual(throughLine, shape);
    expect(v.through).toBe(true);
    for (const e of v.ends) expect(radius(e.tip)).toBeCloseTo(36, 6);
  });
});

describe("rayToRadius", () => {
  it("walks a ray to a target radius", () => {
    const p = rayToRadius({ x: C, y: C }, { x: 0, y: 1 }, 30);
    expect(p.x).toBeCloseTo(C, 9);
    expect(p.y).toBeCloseTo(C + 30, 9);
  });

  it("returns `from` without NaN when inputs are non-finite or radius is non-positive", () => {
    const origin = { x: C, y: C };
    expect(rayToRadius(origin, { x: 1, y: 0 }, Number.NaN)).toEqual(origin);
    expect(rayToRadius(origin, { x: 1, y: 0 }, 0)).toEqual(origin);
    expect(rayToRadius(origin, { x: Number.NaN, y: 1 }, 30)).toEqual(origin);
    expect(rayToRadius(origin, { x: Number.POSITIVE_INFINITY, y: 0 }, 30)).toEqual(origin);
  });
});

describe("non-finite input resilience", () => {
  it("visibleEdgeRadiusAtAngle stays finite for non-finite angle or corrupted outline", () => {
    const shapeWithOutline = { radii: new Array(8).fill(46) };
    const outline = Array.from({ length: 72 }, (_, k) => (k === 0 ? Number.NaN : 44));
    recordDough2Outline(shapeWithOutline, outline);

    expect(Number.isFinite(visibleEdgeRadiusAtAngle(Number.NaN, shapeWithOutline))).toBe(true);
    expect(Number.isFinite(visibleEdgeRadiusAtAngle(Number.POSITIVE_INFINITY, shapeWithOutline))).toBe(true);
    expect(Number.isFinite(visibleEdgeRadiusAtAngle(0, shapeWithOutline))).toBe(true);
  });

  it("isThroughCut returns false for non-finite path endpoints or non-finite legacy chord endpoints", () => {
    expect(
      isThroughCut({
        start: { x: C - R, y: C },
        end: { x: C + R, y: C },
        path: [
          { x: Number.POSITIVE_INFINITY, y: C },
          { x: C + R, y: C },
        ],
      }),
    ).toBe(false);

    expect(
      isThroughCut({
        start: { x: Number.NaN, y: C },
        end: { x: C + R, y: C },
      }),
    ).toBe(false);

    const visual = buildCutVisual({
      start: { x: Number.POSITIVE_INFINITY, y: C },
      end: { x: C + R, y: C },
    });
    expect(visual.through).toBe(false);
    expect(visual.ends).toEqual([]);
  });
});

