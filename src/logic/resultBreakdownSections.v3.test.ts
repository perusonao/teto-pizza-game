import { describe, expect, it } from "vitest";
import {
  buildResultBreakdownSections, CUT_DEDUCTION_DISPLAY_CAP, CUT_SEPARATE_NOTE_JA, cutDeductionNoteJa, displayAxisPoints, scoringV3Bars, V3_DISPLAY_WEIGHTS,
} from "./resultBreakdownSections";
import { toScoreBreakdownV3, withCutDeductionV3 } from "./scoringV3";
import { CUT_DEDUCTION_CAP } from "./scoringV3/constants";
import type { CutEvaluation } from "./cut/types";
import type { ScoringV3Result } from "./scoringV3/types";
import { SCORING_V3_AXES, SCORING_V3_WEIGHT_PROFILES } from "./scoringV3/constants";
import { classifyBake5, JUST_HALF_WIDTH_PT } from "./bake";
import { bakeCredit } from "./scoringV3/bakeAxis";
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
  it.each([-1, 1])("matches the comment at and just outside the JUST boundary (direction %i)", (direction) => {
    const target = { start: 58, end: 78 };
    const boundary = 68 + direction * JUST_HALF_WIDTH_PT;
    for (const value of [boundary, boundary + direction * 0.01]) {
      const credit = bakeCredit(value, target);
      const bars = scoringV3Bars(v3("STANDARD", { dough: 15, sauce: 25, count: 20, layout: 20, bake: credit * 20 }));
      const bar = bars?.find((b) => b.key === "bake");
      const just = classifyBake5(value, target) === "just";
      expect(just).toBe(value === boundary);
      expect(bar?.points).toBe(just ? 20 : 19.9);
      expect(bar?.value).toBe(just ? 100 : 99);
    }
  });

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

// Test-play regression: after CUT the 総合 rows listed only the five axes (summing to the pre-CUT base) while the headline was the
// CUT-deducted total, and the CUT section said 「総合スコアとは別の評価」. Reproduced with real `withCutDeductionV3` output.
describe("CUT deduction is shown in the 総合 breakdown and the rows add up to the total", () => {
  const AXIS_POINTS = { dough: 13.5, sauce: 22.5, count: 18, layout: 18, bake: 20 }; // sums to 92
  const CUT_EVAL = (o: Partial<CutEvaluation> = {}): CutEvaluation => ({
    requestedSliceCount: 8, completedCutCount: 4, actualPieceCount: 8, pieceAreas: [], countCorrectness: 1, completeness: 1,
    centerAccuracy: 0.8, uniformity: 0.85, cutScore: 100, ...o,
  });
  const round = (): ScoringV3Result => ({
    ...v3("STANDARD", AXIS_POINTS),
    baseScore: 92,
    totalScore: 92,
    axes: {
      dough: { available: true, unit: 0.9 }, sauce: { available: true, unit: 0.9 }, count: { available: true, unit: 0.9 },
      layout: { available: true, unit: 0.9 }, bake: { available: true, unit: 1, bakeState: null },
    } as unknown as ScoringV3Result["axes"],
    cut: { applied: false, breakdown: {} as never, points: 0 },
  });
  const sections = (cut: CutEvaluation | null) => {
    const result = withCutDeductionV3(round(), cut);
    const score = toScoreBreakdownV3(result, null);
    return { result, score, built: buildResultBreakdownSections({ score, sauceScore: 90, scoringV3: result, cutEvaluation: cut }) };
  };
  const sum = (bars: readonly { points?: number; deduction?: boolean }[]) =>
    bars.reduce((acc, b) => acc + (b.deduction ? -(b.points ?? 0) : (b.points ?? 0)), 0);

  it("pins the display cap to the scoring cap", () => {
    expect(CUT_DEDUCTION_DISPLAY_CAP).toBe(CUT_DEDUCTION_CAP);
  });

  it("a deducted cut adds a 「カット減点」 row and the rows sum to the headline total", () => {
    const { result, score, built } = sections(CUT_EVAL({ countCorrectness: 0.7, completeness: 0.8, centerAccuracy: 0.5, uniformity: 0.5 }));
    expect(result.cut.points).toBeGreaterThan(0);
    const total = built.find((s) => s.id === "total")!;
    const row = total.bars!.find((b) => b.key === "cutDeduction")!;
    expect(row).toMatchObject({ labelJa: "カット減点", points: result.cut.points, maxPoints: 10, deduction: true });
    expect(total.bars!.map((b) => b.key)).toEqual(["dough", "sauce", "count", "layout", "bake", "cutDeduction"]);
    expect(total.headlineJa).toBe(`${Math.round(score.total)}点`);
    expect(Math.round(sum(total.bars!))).toBe(Math.round(score.total));
  });

  it("the CUT section states the deduction instead of 「別の評価」", () => {
    const { result, built } = sections(CUT_EVAL({ uniformity: 0.5 }));
    const notes = built.find((s) => s.id === "cut")!.notesJa!;
    expect(notes[0]).toBe(cutDeductionNoteJa(result.cut.points));
    expect(notes).not.toContain(CUT_SEPARATE_NOTE_JA);
    expect(notes[0]).toContain(`${result.cut.points}点`);
  });

  it("a clean cut (0 points) still lists the row, as 0, and says nothing was deducted", () => {
    const { score, built } = sections(CUT_EVAL());
    const total = built.find((s) => s.id === "total")!;
    expect(total.bars!.find((b) => b.key === "cutDeduction")).toMatchObject({ points: 0, deduction: true });
    expect(Math.round(sum(total.bars!))).toBe(Math.round(score.total));
    expect(built.find((s) => s.id === "cut")!.notesJa![0]).toBe(cutDeductionNoteJa(0));
  });

  it("no CUT deduction row and the old note when CUT is not in the total (not cut, Scoring 2.0 rounds)", () => {
    const notCut = sections(null);
    expect(notCut.built.find((s) => s.id === "total")!.bars!.some((b) => b.key === "cutDeduction")).toBe(false);
    const noV3 = buildResultBreakdownSections({ score: SCORE, sauceScore: 50, cutEvaluation: CUT_EVAL() });
    expect(noV3.find((s) => s.id === "cut")!.notesJa![0]).toBe(CUT_SEPARATE_NOTE_JA);
    expect(noV3.find((s) => s.id === "total")!.bars!.some((b) => b.key === "cutDeduction")).toBe(false);
  });
});
