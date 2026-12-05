/**
 * Scoring 3.0 composition: axis units (0-1) x the weight profile = points; base = their sum; total = clamp(base - CUT deduction, 0, 100);
 * stars = capStarsForBake(starsFromTotal(total), bakeState) with the unchanged thresholds 90 / 75 / 60 / 40 (O-16).
 */
import type { BakeState } from "../bake";
import { capStarsForBake, starsFromTotal, type QualityStars } from "../scoring";
import { safeUnit } from "../scoringV2/tolerance";
import { SCORING_V3_AXES, type ScoringV3Axis, type ScoringV3WeightProfile } from "./constants";

export type AxisUnits = Readonly<Record<ScoringV3Axis, number>>;

export function axisPointsOf(units: AxisUnits, profile: ScoringV3WeightProfile): Record<ScoringV3Axis, number> {
  const points = {} as Record<ScoringV3Axis, number>;
  for (const axis of SCORING_V3_AXES) points[axis] = safeUnit(units[axis]) * profile[axis];
  return points;
}

export function combineAxesV3(
  units: AxisUnits,
  profile: ScoringV3WeightProfile,
  cutDeductionPoints = 0,
  bakeState: BakeState | null = "perfect",
): { axisPoints: Record<ScoringV3Axis, number>; baseScore: number; totalScore: number; stars: QualityStars } {
  const axisPoints = axisPointsOf(units, profile);
  const baseScore = Math.min(100, SCORING_V3_AXES.reduce((s, axis) => s + axisPoints[axis], 0));
  const deduction = Number.isFinite(cutDeductionPoints) ? Math.max(0, cutDeductionPoints) : 0;
  const totalScore = Math.min(100, Math.max(0, baseScore - deduction));
  return { axisPoints, baseScore, totalScore, stars: capStarsForBake(starsFromTotal(totalScore), bakeState) };
}
