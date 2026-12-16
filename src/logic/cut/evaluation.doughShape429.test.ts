import { describe, expect, it } from "vitest";
import { createChordCutLine, createDiameterCutLine } from "./fixtures";
import { evaluateCut } from "./evaluation";
import { doughOutlinePolygon, regionAreaInsideDough, computeCutRegions, CIRCLE_AREA } from "./regions";
import { createIdealDoughShape, type DoughShape } from "../doughShape";

/** #429: a cut region with no dough in it is not a piece. Scenarios are the Issue's own table (3 diameters + a 4th, shifted chord). */
const uniform = (r: number): DoughShape => ({ radii: Array.from({ length: 8 }, () => r) });
const threeDiameters = [createDiameterCutLine(0), createDiameterCutLine(60), createDiameterCutLine(120)];
const withFourth = (offset: number) => [...threeDiameters, createChordCutLine(90, offset)];

describe("evaluateCut -- regions outside the dough are not pieces (#429)", () => {
  it.each([
    ["radius 12, 4th cut 30u away (all outside the dough)", uniform(12), 30, 6],
    ["radius 20, 4th cut 30u away", uniform(20), 30, 6],
    ["radius 12, 4th cut 15u away", uniform(12), 15, 6],
    ["radius 20, 4th cut 15u away (it crosses the dough)", uniform(20), 15, 8],
    ["lopsided dough [58,50,30,14,12,14,30,50], 4th cut 30u away", { radii: [58, 50, 30, 14, 12, 14, 30, 50] }, 30, 6],
  ])("%s -> %i pieces (was 8 / 10)", (_name, shape, offset, expected) => {
    expect(evaluateCut(withFourth(offset), { requestedSliceCount: 6 }, shape).actualPieceCount).toBe(expected);
  });

  it("a cut beside a shrunk dough no longer reads as a 7th/8th slice in count correctness", () => {
    const lines = withFourth(30);
    const before = evaluateCut(lines, { requestedSliceCount: 6 }); // no shape = ideal circle: the old reading
    const after = evaluateCut(lines, { requestedSliceCount: 6 }, uniform(12));
    expect(before.actualPieceCount).toBe(8);
    expect(after.actualPieceCount).toBe(6);
    expect(after.countCorrectness).toBe(1);
    expect(after.pieceAreas).toHaveLength(6);
  });

  it("leaves a full-size dough, the ideal shape and no shape exactly as before", () => {
    for (const offset of [0, 15, 30]) {
      const lines = withFourth(offset);
      const base = evaluateCut(lines, { requestedSliceCount: 6 });
      expect(evaluateCut(lines, { requestedSliceCount: 6 }, createIdealDoughShape())).toEqual(base);
      expect(evaluateCut(lines, { requestedSliceCount: 6 }, uniform(58)).actualPieceCount).toBe(base.actualPieceCount);
    }
  });

  it("measures the part of a region inside a non-convex silhouette", () => {
    const whole = computeCutRegions([])[0];
    const outline = doughOutlinePolygon(uniform(48));
    expect(regionAreaInsideDough(whole, outline) / CIRCLE_AREA).toBeGreaterThan(0.99);
    const small = doughOutlinePolygon(uniform(12));
    expect(regionAreaInsideDough(whole, small)).toBeCloseTo(Math.PI * 144, -1);
  });
});
