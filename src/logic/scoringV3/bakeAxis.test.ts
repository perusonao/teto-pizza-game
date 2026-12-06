import { describe, expect, it } from "vitest";
import { JUST_HALF_WIDTH_PT } from "../bake";
import { BAKE_EDGE_CREDIT } from "./constants";
import { bakeCredit, scoreBakeAxisV3 } from "./bakeAxis";

const T = { start: 58, end: 78 }; // centre 68, half width 10, JUST 61..75

describe("Scoring 3.0 bake axis: trapezoid (O-9)", () => {
  it("full credit across the JUST band, 0.70 at the window's edge, linear between", () => {
    expect(JUST_HALF_WIDTH_PT).toBe(7);
    expect(bakeCredit(68, T)).toBe(1);
    expect(bakeCredit(68 + JUST_HALF_WIDTH_PT, T)).toBe(1);
    expect(bakeCredit(68 - JUST_HALF_WIDTH_PT, T)).toBe(1);
    expect(bakeCredit(78, T)).toBeCloseTo(BAKE_EDGE_CREDIT, 9);
    expect(bakeCredit(58, T)).toBeCloseTo(0.7, 9);
    expect(bakeCredit(76.5, T)).toBeCloseTo(0.85, 9);
  });

  it("is symmetric and continuous at the window's edge, then keeps falling outside (draft §4)", () => {
    expect(bakeCredit(60, T)).toBeCloseTo(bakeCredit(76, T), 9);
    expect(bakeCredit(78.0001, T)).toBeCloseTo(0.7, 3);
    expect(bakeCredit(93, T)).toBeLessThan(0.7);
    expect(bakeCredit(93, T)).toBeCloseTo(0.7 * (1 - 15 / 68), 9);
  });

  it("follows #1026: a wider JUST band is read, not owned", () => {
    expect(bakeCredit(76.5, T, 9)).toBe(1);
    expect(bakeCredit(77, T, 7)).toBeLessThan(bakeCredit(77, T, 9));
  });

  it("unbaked = 0; a malformed target fails closed", () => {
    expect(scoreBakeAxisV3(null, T)).toMatchObject({ available: true, unit: 0, bakeState: null });
    expect(scoreBakeAxisV3(70, { start: 80, end: 60 })).toMatchObject({ available: false });
    expect(scoreBakeAxisV3(80, T)).toMatchObject({ available: true, bakeState: "burnt" });
  });
});
