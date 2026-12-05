import { describe, expect, it } from "vitest";
import type { CutEvaluation } from "../cut/types";
import { CUT_DEDUCTION_CAP, CUT_DEDUCTION_RULES } from "./constants";
import { computeCutDeductionV3, signalDeduction } from "./cutDeduction";

function evaluation(signals: Pick<CutEvaluation, "uniformity" | "completeness" | "countCorrectness" | "centerAccuracy">): CutEvaluation {
  return { requestedSliceCount: 6, completedCutCount: 3, actualPieceCount: 6, pieceAreas: [], cutScore: 0, ...signals };
}

describe("Scoring 3.0 CUT deduction (O-10)", () => {
  it("caps are 5 / 2 / 2 / 1 = 10, the same ratio as CUT 1.0's weights 0.5 / 0.2 / 0.2 / 0.1", () => {
    expect(CUT_DEDUCTION_RULES.uniformity.cap).toBe(5);
    expect(CUT_DEDUCTION_RULES.completeness.cap).toBe(2);
    expect(CUT_DEDUCTION_RULES.countCorrectness.cap).toBe(2);
    expect(CUT_DEDUCTION_RULES.centerAccuracy.cap).toBe(1);
    expect(CUT_DEDUCTION_CAP).toBe(10);
  });

  it("no CUT (null / undefined) deducts nothing", () => {
    expect(computeCutDeductionV3(null)).toMatchObject({ applied: false, points: 0 });
    expect(computeCutDeductionV3(undefined).points).toBe(0);
  });

  // Design §4.3, row by row.
  it.each([
    { name: "丁寧", s: { uniformity: 0.9, completeness: 1, countCorrectness: 1, centerAccuracy: 0.9 }, points: 0 },
    { name: "少し不ぞろい", s: { uniformity: 0.7, completeness: 1, countCorrectness: 1, centerAccuracy: 0.7 }, points: 2 },
    { name: "1 本切り忘れ", s: { uniformity: 0.5, completeness: 2 / 3, countCorrectness: 2 / 3, centerAccuracy: 0.9 }, points: 6 },
    { name: "雑", s: { uniformity: 0.3, completeness: 1, countCorrectness: 5 / 6, centerAccuracy: 0.4 }, points: 6 },
    { name: "切らずに確定", s: { uniformity: 0, completeness: 0, countCorrectness: 1 / 6, centerAccuracy: 0 }, points: 10 },
  ])("§4.3 $name -> -$points", ({ s, points }) => {
    expect(computeCutDeductionV3(evaluation(s))).toMatchObject({ applied: true, points });
  });

  it("the free tolerance: nothing is deducted at or above each signal's free line", () => {
    for (const [signal, rule] of Object.entries(CUT_DEDUCTION_RULES)) {
      expect(signalDeduction(signal as keyof typeof CUT_DEDUCTION_RULES, rule.free)).toBe(0);
      expect(signalDeduction(signal as keyof typeof CUT_DEDUCTION_RULES, rule.zero)).toBe(rule.cap);
    }
  });

  it("a non-finite signal reads as the worst, and the total never passes the cap", () => {
    const bad = computeCutDeductionV3(evaluation({ uniformity: Number.NaN, completeness: -1, countCorrectness: Number.NaN, centerAccuracy: -5 }));
    expect(bad.points).toBe(10);
  });
});
