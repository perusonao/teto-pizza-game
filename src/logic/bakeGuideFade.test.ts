import { describe, expect, it } from "vitest";
import { computeGuideOpacity, GUIDE_FADE_END_S, GUIDE_FADE_START_S } from "./bakeGuideFade";

describe("computeGuideOpacity", () => {
  it("is fully visible for the entire pre-fade window", () => {
    expect(computeGuideOpacity(0)).toBe(1);
    expect(computeGuideOpacity(GUIDE_FADE_START_S)).toBe(1);
  });

  it("decreases monotonically and linearly across the fade window", () => {
    let previous = Infinity;
    for (let t = 0; t <= GUIDE_FADE_END_S + 2; t += 0.05) {
      const value = computeGuideOpacity(t);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(previous + 1e-9);
      previous = value;
    }
  });

  it("reaches exactly 0 at and after the fade end", () => {
    expect(computeGuideOpacity(GUIDE_FADE_END_S)).toBe(0);
    expect(computeGuideOpacity(GUIDE_FADE_END_S + 100)).toBe(0);
  });

  it("is the midpoint value halfway through the fade window", () => {
    const mid = (GUIDE_FADE_START_S + GUIDE_FADE_END_S) / 2;
    expect(computeGuideOpacity(mid)).toBeCloseTo(0.5);
  });

  it("handles non-finite or inverted fade bounds without returning NaN", () => {
    expect(computeGuideOpacity(4, Number.NaN, GUIDE_FADE_END_S)).toBe(1);
    expect(computeGuideOpacity(4, GUIDE_FADE_START_S, Number.NaN)).toBe(1);
    expect(computeGuideOpacity(4, Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY)).toBe(1);
    expect(computeGuideOpacity(4, Number.POSITIVE_INFINITY, GUIDE_FADE_END_S)).toBe(1);
    expect(computeGuideOpacity(4, GUIDE_FADE_START_S, Number.POSITIVE_INFINITY)).toBe(1);
    expect(computeGuideOpacity(4, 5, 5)).toBe(1);
    expect(computeGuideOpacity(5, 5, 5)).toBe(1);
    expect(computeGuideOpacity(5.1, 5, 5)).toBe(0);
    expect(computeGuideOpacity(4, 5, 3)).toBe(1);
    expect(computeGuideOpacity(5.1, 5, 3)).toBe(0);
  });
});

import { computeAdvancedBakeZoneOpacity } from "./bakeGuideFade";

describe("computeAdvancedBakeZoneOpacity (焼き上級 PR-4)", () => {
  it("1 until 0.6s, linear to 0 at 1.2s, 0 after; non-finite input stays visible", () => {
    expect(computeAdvancedBakeZoneOpacity(0)).toBe(1);
    expect(computeAdvancedBakeZoneOpacity(0.6)).toBe(1);
    expect(computeAdvancedBakeZoneOpacity(0.9)).toBeCloseTo(0.5, 10);
    expect(computeAdvancedBakeZoneOpacity(1.2)).toBe(0);
    expect(computeAdvancedBakeZoneOpacity(3)).toBe(0);
    expect(computeAdvancedBakeZoneOpacity(Number.NaN)).toBe(1);
  });
  it("the CUT guide curve is unchanged (3.6s -> 7.2s)", () => {
    expect(computeGuideOpacity(3.6)).toBe(1);
    expect(computeGuideOpacity(5.4)).toBeCloseTo(0.5, 10);
    expect(computeGuideOpacity(7.2)).toBe(0);
  });
});
