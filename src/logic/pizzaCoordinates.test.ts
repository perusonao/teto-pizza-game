import { describe, expect, it } from "vitest";
import {
  CLAMP_INSET_EPSILON,
  DOUGH_CENTER,
  DOUGH_RADIUS,
  clampToDough,
  isInsideDough,
} from "./pizzaCoordinates";

describe("clampToDough", () => {
  it("keeps finite points inside the dough unchanged and clamps outside points onto the rim", () => {
    expect(clampToDough(DOUGH_CENTER, DOUGH_CENTER)).toEqual({ x: DOUGH_CENTER, y: DOUGH_CENTER });
    expect(clampToDough(70, 50)).toEqual({ x: 70, y: 50 });
    const clamped = clampToDough(120, 50);
    expect(clamped.x).toBeCloseTo(DOUGH_CENTER + DOUGH_RADIUS - CLAMP_INSET_EPSILON, 9);
    expect(clamped.y).toBe(DOUGH_CENTER);
    expect(isInsideDough(clamped.x, clamped.y)).toBe(true);
  });

  it("falls back to dough center for non-finite coordinates instead of returning NaN (Issue #476)", () => {
    const cases: ReadonlyArray<readonly [number, number]> = [
      [Number.NaN, DOUGH_CENTER],
      [DOUGH_CENTER, Number.NaN],
      [Number.POSITIVE_INFINITY, DOUGH_CENTER],
      [DOUGH_CENTER, Number.NEGATIVE_INFINITY],
      [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY],
    ];
    for (const [x, y] of cases) {
      const clamped = clampToDough(x, y);
      expect(clamped).toEqual({ x: DOUGH_CENTER, y: DOUGH_CENTER });
      expect(isInsideDough(clamped.x, clamped.y)).toBe(true);
    }
  });
});
