import { describe, expect, it } from "vitest";
import { buildResultBreakdownSections, displayAxisPoints, scoringV3Bars, V3_DISPLAY_WEIGHTS } from "./resultBreakdownSections";
import type { ScoringV3Result } from "./scoringV3/types";
import { SCORING_V3_AXES, SCORING_V3_WEIGHT_PROFILES } from "./scoringV3/constants";
import type { ScoreBreakdown } from "./scoring";

const SCORE: ScoreBreakdown = { matchScore: 80, ingredientScore: 100, placementScore: 70, bakeScore: 100, total: 81, stars: 4 };

function v3(profile: "STANDARD" | "NO_SAUCE", axisPoints: Record<string, number>): ScoringV3Result {
  return {
    rulesetVersion: "scoring-3.0",
    recipeId: "x",
    available: true,
    unavailableReason: null,
    weightProfile: profile,
    axes: {} as ScoringV3Result["axes"],
    axisPoints: axisPoints as ScoringV3Result["axisPoints"],
    baseScore: 81,
    cut: {} as ScoringV3Result["cut"],
    totalScore: 81,
    stars: 4,
  };
}

describe("Issue #1128: five-axis breakdown (Scoring 3.0)", () => {
  it("shows dough 15 / sauce 25 / count 20 / layout 20 / bake 20 with earned points", () => {
    const bars = scoringV3Bars(v3("STANDARD", { dough: 12, sauce: 20, count: 18, layout: 14, bake: 20 }));
    expect(bars?.map((b) => [b.key, b.labelJa, b.points, b.maxPoints])).toEqual([
      ["dough", "生地", 12, 15],
      ["sauce", "ソース量", 20, 25],
      ["count", "個数", 18, 20],
      ["layout", "レイアウト", 14, 20],
      ["bake", "焼き", 20, 20],
    ]);
  });

  it("omits the weight-0 sauce axis of a no-sauce pizza (15 / 32.5 / 32.5 / 20)", () => {
    const bars = scoringV3Bars(v3("NO_SAUCE", { dough: 15, sauce: 0, count: 30, layout: 32.5, bake: 20 }));
    expect(bars?.map((b) => [b.key, b.maxPoints])).toEqual([
      ["dough", 15],
      ["count", 32.5],
      ["layout", 32.5],
      ["bake", 20],
    ]);
  });

  it("the 総合 section uses the five axes when a v3 result is given, and the legacy bars otherwise", () => {
    const withV3 = buildResultBreakdownSections({
      score: SCORE,
      sauceScore: 50,
      scoringV3: v3("STANDARD", { dough: 12, sauce: 20, count: 18, layout: 14, bake: 20 }),
    }).find((s) => s.id === "total");
    expect(withV3?.bars?.map((b) => b.key)).toEqual(["dough", "sauce", "count", "layout", "bake"]);
    const legacy = buildResultBreakdownSections({ score: SCORE, sauceScore: 50 }).find((s) => s.id === "total");
    expect(legacy?.bars?.map((b) => b.key)).toEqual(["sauce", "ingredients", "placement", "bake"]);
  });

  it("an unavailable v3 result falls back to the legacy bars", () => {
    const u = { ...v3("STANDARD", {}), available: false, axisPoints: null };
    expect(scoringV3Bars(u)).toBeNull();
  });
});

describe("Issue #1113: a displayed bake value is full only when the axis is full", () => {
  it("never rounds a below-full axis up to its maximum", () => {
    expect(displayAxisPoints(19.97, 20)).toBe(19.9);
    expect(displayAxisPoints(20, 20)).toBe(20);
    expect(displayAxisPoints(12.34, 15)).toBe(12.3);
  });

  it("the legacy bake bar shows 99, not 100, for a 99.6 bake score", () => {
    const sections = buildResultBreakdownSections({ score: { ...SCORE, bakeScore: 99.6 }, sauceScore: null });
    expect(sections.find((s) => s.id === "total")?.bars?.find((b) => b.key === "bake")?.value).toBe(99);
  });
});

describe("the display weights follow Scoring 3.0", () => {
  it("V3_DISPLAY_WEIGHTS equal SCORING_V3_WEIGHT_PROFILES", () => {
    for (const id of ["STANDARD", "NO_SAUCE"] as const) {
      for (const axis of SCORING_V3_AXES) expect(V3_DISPLAY_WEIGHTS[id][axis]).toBe(SCORING_V3_WEIGHT_PROFILES[id][axis]);
    }
  });
});
