/**
 * B案再構成 Phase 2a (Issue #901): the one adapter between the evaluation and the rewards. Design §3.2.5 / §6 Q9.
 *
 * The Pitz reward and the reputation read a pizza's evaluation only through this module, never `ScoreBreakdown` directly.
 *
 * Scoring 3.0 S2 (Issue #176, design §4.5 / §5.3) settles Q9:
 * - CUT is a deduction inside `total` (O-10): `ScoreBreakdown.total` / `stars` already carry it -- the reducer applies it the moment
 *   CUT is confirmed (`withCutDeductionV3`) -- so `serviceQualityOf` reads them as they are and every reward (Pitz band, 手際 band,
 *   reputation, board order) follows the deducted total. `cutScore` stays for display / analysis only; no reward reads it.
 * - Menu development has no score (2026-12-06): its rewards read `menuDevelopmentServiceQuality()` instead (O-11 = M-1), a fixed
 *   quality in the 75-89 band -- Pitz multiplier 1.0 and that band's 手際 rate -- so the economy numbers do not move and no
 *   hidden score decides the payout.
 */
import type { CutEvaluation } from "../cut/types";
import type { QualityStars, ScoreBreakdown } from "../scoring";
import type { CompleteReputationTable } from "./reputationTable";

export interface ServiceQuality {
  /** 0-100, what the Pitz quality multiplier reads. */
  total: number;
  stars: QualityStars;
  /** The CUT step's standalone score when the round was cut, else `null`. Not read by any reward yet (Q9). */
  cutScore: number | null;
}

export function serviceQualityOf(score: ScoreBreakdown, cut: CutEvaluation | null): ServiceQuality {
  return { total: score.total, stars: score.stars, cutScore: cut ? cut.cutScore : null };
}

/** O-11 (M-1): the fixed quality total a menu-development round is paid by -- the bottom of the 75-89 band (multiplier 1.0). */
export const MENU_DEVELOPMENT_QUALITY_TOTAL = 75;

/**
 * O-11 (M-1): what a menu-development round's rewards read. Not a score of the pizza (there is none): the same value for every
 * menu-development round, however it was made. `stars` is that band's own ★ (4) for type completeness; menu development earns no
 * order reputation, so nothing reads it.
 */
export function menuDevelopmentServiceQuality(): ServiceQuality {
  return { total: MENU_DEVELOPMENT_QUALITY_TOTAL, stars: 4, cutScore: null };
}

/** What a served order adds to the reputation: the table's gain for its stars (★1..★5). */
export function orderReputationGain(quality: ServiceQuality, table: CompleteReputationTable): number {
  const index = Math.min(table.perOrderGain.length, Math.max(1, Math.round(quality.stars))) - 1;
  return table.perOrderGain[index];
}
