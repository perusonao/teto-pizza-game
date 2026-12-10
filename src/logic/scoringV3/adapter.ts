/**
 * Scoring 3.0 S2 (Issue #176, design §7): the two adapters the wiring needs.
 *
 * - `toScoreBreakdownV3`: a `ScoringV3Result` -> the legacy `ScoreBreakdown` every consumer (Dex, RESULT, the reward adapter
 *   `serviceQualityOf`, Lunch Rush's own panels) already reads through `.total` / `.stars`. The Scoring 2.0 counterpart is
 *   ../scoringV2/toLegacyScoreBreakdown.ts. The four detail fields carry the closest Scoring 3.0 signal (S3 replaces the RESULT rows
 *   that read them with the five axes):
 *   - `matchScore`     <- the count axis (each group's 一致度, plain mean) x 100;
 *   - `ingredientScore`<- 100: an ingredient the recipe does not use fails an order at the Completion Gate (O-13), so a scored
 *                         order never carries one;
 *   - `placementScore` <- the layout axis x 100;
 *   - `bakeScore`      <- the bake axis x 100.
 *   `total` is the CUT-deducted total and `stars` apply the same bake cap Scoring 2.0's adapter applies, against the window the
 *   round was judged by.
 * - `withCutDeductionV3`: the same result with the round's CUT evaluation applied (O-10). CUT is confirmed after CONFIRM_BAKE, so
 *   the reducer re-combines the already computed axes with the deduction then; nothing is re-measured.
 *
 * An unavailable result (malformed data, fail closed) maps to total 0 / ★1, exactly as `toLegacyScoreBreakdown` does.
 */
import type { BakeState } from "../bake";
import type { CutEvaluation } from "../cut/types";
import { capStarsForBake, starsFromTotal, type ScoreBreakdown } from "../scoring";
import { combineAxesV3 } from "./combine";
import { SCORING_V3_WEIGHT_PROFILES } from "./constants";
import { computeCutDeductionV3 } from "./cutDeduction";
import type { ScoringV3Result } from "./types";

function unitOf(axis: { available: boolean; unit?: number }): number {
  return axis.available && typeof axis.unit === "number" && Number.isFinite(axis.unit) ? axis.unit : 0;
}

/** `bakeState` is the round's own classification (`GameState.bakeState`: the window the round was judged by). */
export function toScoreBreakdownV3(result: ScoringV3Result, bakeState: BakeState | null): ScoreBreakdown {
  const { count, layout, bake } = result.axes;
  const total = result.available && result.totalScore !== null ? result.totalScore : 0;
  return {
    matchScore: unitOf(count) * 100,
    ingredientScore: result.available ? 100 : 0,
    placementScore: unitOf(layout) * 100,
    bakeScore: unitOf(bake) * 100,
    total,
    stars: capStarsForBake(starsFromTotal(total), bakeState),
  };
}

export function withCutDeductionV3(result: ScoringV3Result, evaluation: CutEvaluation | null | undefined): ScoringV3Result {
  const cut = computeCutDeductionV3(evaluation ?? null);
  if (!result.available || result.weightProfile === null) return { ...result, cut };
  const { dough, sauce, count, layout, bake } = result.axes;
  const combined = combineAxesV3(
    { dough: unitOf(dough), sauce: unitOf(sauce), count: unitOf(count), layout: unitOf(layout), bake: unitOf(bake) },
    SCORING_V3_WEIGHT_PROFILES[result.weightProfile],
    cut.points,
    bake.available ? bake.bakeState : null,
  );
  return {
    ...result,
    cut,
    axisPoints: combined.axisPoints,
    baseScore: combined.baseScore,
    totalScore: combined.totalScore,
    stars: combined.stars,
  };
}
