import type { BakeState } from "../bake";
import type { QualityStars } from "../scoring";
import type { CutDeductionSignal, ScoringV3Axis, ScoringV3WeightProfileId } from "./constants";

export interface AxisUnavailable {
  available: false;
  reason: string;
}

export interface DoughAxisV3 {
  available: true;
  /** mean radius / DOUGH_RADIUS (`doughSizeProgress`). */
  size: number;
  /** 1 - CV(radii) / DOUGH_ROUNDNESS_CV_AT_ZERO, clamped to 0..1 (the on-screen roundness, read from the 8 saved points). */
  roundness: number;
  sizeCredit: number;
  balanceCredit: number;
  /** 0-1. */
  unit: number;
}

export interface CountGroupV3 {
  ingredientId: string;
  targetCount: number;
  playerCount: number;
  /** 0-1: 1 - |player - target| / (target + 1), 0 when none was placed (the same "一致度" as Scoring 2.0's `quantitySimilarity`). */
  similarity: number;
}

export interface CountAxisV3 {
  available: true;
  groups: readonly CountGroupV3[];
  /** 0-1: the plain mean over groups (draft §2). */
  unit: number;
}

export type LayoutGroupMethod = "SECTORS" | "PAIR" | "SINGLE" | "NONE";

export interface LayoutGroupV3 {
  ingredientId: string;
  isCheese: boolean;
  pieceCount: number;
  method: LayoutGroupMethod;
  /** 0-1 before penalties: evenness+centering (3+), distance (2), the default (1). */
  base: number;
  /** Pieces that overlap another of the same group (or, for a cheese, of any cheese group -- O-8). */
  overlappingPieces: number;
  /** Pieces whose centre is off the player's dough. */
  overflowingPieces: number;
  /** 0-1 after penalties. */
  unit: number;
}

export interface LayoutAxisV3 {
  available: true;
  groups: readonly LayoutGroupV3[];
  /** 0-1: groups averaged by piece count (11-26 approval 1). */
  unit: number;
}

export interface BakeAxisV3 {
  available: true;
  bakeResult: number | null;
  bakeState: BakeState | null;
  /** |bakeResult - window centre|. */
  distanceFromCenter: number;
  unit: number;
}

export interface SauceAxisV3 {
  available: true;
  /** Scoring 2.0's Sauce component score as-is (O-7), 0-100. */
  sourceScore: number;
  unit: number;
}

export type CutDeductionBreakdown = Readonly<Record<CutDeductionSignal, number>>;

export interface CutDeductionV3 {
  /** False when the round was not cut (no CUT step, or a failed bake skipped it): no deduction. */
  applied: boolean;
  /** Unrounded per-signal deductions (each 0..its cap). */
  breakdown: CutDeductionBreakdown;
  /** round(sum of the breakdown), 0..CUT_DEDUCTION_CAP. What the total loses. */
  points: number;
}

export type ScoringV3AxisResult<T> = T | AxisUnavailable;

export interface ScoringV3Axes {
  dough: ScoringV3AxisResult<DoughAxisV3>;
  /** Unavailable with the "no sauce" reason for a NO_SAUCE pizza (its weight is 0). */
  sauce: ScoringV3AxisResult<SauceAxisV3>;
  count: ScoringV3AxisResult<CountAxisV3>;
  layout: ScoringV3AxisResult<LayoutAxisV3>;
  bake: ScoringV3AxisResult<BakeAxisV3>;
}

export interface ScoringV3Result {
  rulesetVersion: string;
  recipeId: string;
  available: boolean;
  unavailableReason: string | null;
  weightProfile: ScoringV3WeightProfileId | null;
  axes: ScoringV3Axes;
  /** Each axis's points (unit x weight), null when no total was built. */
  axisPoints: Readonly<Record<ScoringV3Axis, number>> | null;
  /** Sum of the axis points, 0-100, before the CUT deduction. */
  baseScore: number | null;
  cut: CutDeductionV3;
  /** clamp(baseScore - cut.points, 0, 100). */
  totalScore: number | null;
  /** `capStarsForBake(starsFromTotal(totalScore), bakeState)` -- the thresholds 90/75/60/40 are unchanged (O-16). */
  stars: QualityStars | null;
}
