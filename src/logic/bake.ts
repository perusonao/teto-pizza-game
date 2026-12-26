import type { BakeTarget } from "../data/recipes";
import { t } from "../i18n";

export type BakeState = "raw" | "perfect" | "burnt";

export function classifyBake(value: number, target: BakeTarget): BakeState {
  if (!Number.isFinite(value)) return "raw";
  if (value < target.start) return "raw";
  if (value > target.end) return "burnt";
  return "perfect";
}

export const BAKE_STATE_LABEL: Record<BakeState, string> = {
  raw: t("bake.underbaked"),
  perfect: t("bake.good"),
  burnt: t("bake.burnt"),
};

/**
 * Bake Result 5-Level (Issue #469): a RESULT-display-only refinement of `BakeState`. It never feeds
 * scoring, stars, the Completion Gate, dialogue or saves -- those keep reading `classifyBake`.
 * (Not `resultNearMiss`, which is the unrelated Discovery Hint 2.0 "おしい" line.)
 */
export type BakeLevel5 = "raw" | "underdone" | "just" | "overdone" | "burnt";

/** Half-width (in gauge points) of the "just" band around the window centre. Recipe-independent;
 *  the single place to retune. ±7 pt = ~0.42s of the 40pt (1.2s) window. */
export const JUST_HALF_WIDTH_PT = 7;

/**
 * Outer boundaries (`start`/`end`) are identical to `classifyBake`; the in-window "perfect" range is
 * split around the window centre `c`: underdone `start <= v < c-7`, just `|v-c| <= 7` (both ends
 * inclusive), overdone `c+7 < v <= end`. Non-finite input fails closed to "raw", like an unbaked pizza.
 */
export function classifyBake5(value: number, target: BakeTarget): BakeLevel5 {
  if (!Number.isFinite(value)) return "raw";
  if (value < target.start) return "raw";
  if (value > target.end) return "burnt";
  const center = (target.start + target.end) / 2;
  if (value < center - JUST_HALF_WIDTH_PT) return "underdone";
  if (value > center + JUST_HALF_WIDTH_PT) return "overdone";
  return "just";
}

/**
 * Issue #481: the JUST interval `classifyBake5` uses, as gauge points -- the single source for the
 * BAKE meter's JUST band, so the band can never drift from the judged range. Both ends are inclusive
 * (`|v-c| <= JUST_HALF_WIDTH_PT`) and clamped to the window.
 */
export function justBand(target: BakeTarget): { start: number; end: number } {
  const center = (target.start + target.end) / 2;
  return {
    start: Math.max(target.start, center - JUST_HALF_WIDTH_PT),
    end: Math.min(target.end, center + JUST_HALF_WIDTH_PT),
  };
}

/** Issue #481: the two "惜しい" levels (display + dialogue consistency only). */
export function isNearMiss(level: BakeLevel5 | null | undefined): boolean {
  return level === "underdone" || level === "overdone";
}

export const BAKE_LEVEL5_LABEL: Record<BakeLevel5, string> = {
  raw: t("bake.underbaked"),
  underdone: t("bake.level.nearUnder"),
  just: t("bake.level.just"),
  overdone: t("bake.level.nearOver"),
  burnt: t("bake.burnt"),
};
