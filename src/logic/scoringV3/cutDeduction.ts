/**
 * Scoring 3.0 CUT deduction (O-10): the CUT step's four existing signals (../cut/evaluation.ts) each cost up to their cap, with a
 * free tolerance so a careful cut loses nothing. No CUT (no `cutConfig`, menu development, or a failed bake that skipped it) = 0.
 */
import type { CutEvaluation } from "../cut/types";
import { CUT_DEDUCTION_CAP, CUT_DEDUCTION_RULES, type CutDeductionSignal } from "./constants";
import type { CutDeductionV3 } from "./types";

const SIGNALS: readonly CutDeductionSignal[] = ["uniformity", "completeness", "countCorrectness", "centerAccuracy"];

/** cap x clamp((free - signal) / (free - zero), 0, 1). A non-finite signal reads as the worst. */
export function signalDeduction(signal: CutDeductionSignal, value: number): number {
  const rule = CUT_DEDUCTION_RULES[signal];
  if (!Number.isFinite(value)) return rule.cap;
  const miss = (rule.free - value) / (rule.free - rule.zero);
  return rule.cap * Math.min(1, Math.max(0, miss));
}

const NONE: CutDeductionV3 = Object.freeze({
  applied: false,
  breakdown: Object.freeze({ uniformity: 0, completeness: 0, countCorrectness: 0, centerAccuracy: 0 }),
  points: 0,
});

export function computeCutDeductionV3(evaluation: CutEvaluation | null | undefined): CutDeductionV3 {
  if (!evaluation || typeof evaluation !== "object") return NONE;
  const breakdown = {} as Record<CutDeductionSignal, number>;
  let sum = 0;
  for (const signal of SIGNALS) {
    const d = signalDeduction(signal, (evaluation as unknown as Record<string, number>)[signal]);
    breakdown[signal] = d;
    sum += d;
  }
  return { applied: true, breakdown, points: Math.min(CUT_DEDUCTION_CAP, Math.round(sum)) };
}
