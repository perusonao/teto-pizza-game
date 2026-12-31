/**
 * Dough Shaping 2.0 (design §6.3, Q7): what the DOUGH dock says -- words and bars only, never a number (#474's contract).
 * Pure: the gauge component and the status line read these, tests pin them.
 */
import { COMPLETE_SIZE } from "./dough2Params";
import { SQUARE_COMPLETE_COVERAGE } from "./doughModel";
import type { Dough2Readout } from "./dough2Session";
import { t } from "../../i18n";

export const DOUGH2_TEXT = {
  offDough: t("dough2.guide.touch"),
  press: t("dough2.guide.press"),
  spread: t("dough2.guide.spread"),
  gather: t("dough2.guide.gather"),
  ready: t("dough2.guide.goodSize"),
  gathering: t("dough2.guide.gathering"),
  holding: t("dough2.guide.holding"),
  gatheredRounder: t("dough2.guide.rounded"),
  squareCorners: t("dough2.guide.toCorners"),
  squareFill: t("dough2.guide.fillGaps"),
  squareReady: t("dough2.guide.filled"),
} as const;

const safeNonNegative = (value: number): number => (Number.isFinite(value) && value >= 0 ? value : 0);

/** The ring / frame turns "done" from the live read-out (the 「次へ」 gate itself is App's, from the committed shape -- the same numbers). */
export function isDough2ReadoutComplete(r: Dough2Readout): boolean {
  return r.square
    ? safeNonNegative(r.cornersReached) >= 4 && safeNonNegative(r.coverage) >= SQUARE_COMPLETE_COVERAGE
    : safeNonNegative(r.size) >= COMPLETE_SIZE;
}

/** Below this size the dough is still a ball to be pressed flat (the press is the right tool). */
export const PRESS_STAGE_SIZE = 0.6;

/** The status line (one line, under the pizza). `complete` is the step's own completion (the 「次へ」 gate). */
export function dough2StatusText(r: Dough2Readout, complete: boolean): string {
  if (r.offDoughHint) return DOUGH2_TEXT.offDough;
  // round 3: a long press says it is working, for as long as the finger stays down
  if (r.holding) return DOUGH2_TEXT.holding;
  // round 2: a gather says what it is doing, and that it worked
  if (!r.square && r.gathering) return r.roundnessUp ? DOUGH2_TEXT.gatheredRounder : DOUGH2_TEXT.gathering;
  if (!r.square && r.roundnessUp) return DOUGH2_TEXT.gatheredRounder;
  if (Number.isFinite(r.holeCells) && r.holeCells > 0) return DOUGH2_TEXT.gather;
  const size = safeNonNegative(r.size);
  if (r.square) {
    if (complete) return DOUGH2_TEXT.squareReady;
    if (size < PRESS_STAGE_SIZE) return DOUGH2_TEXT.press;
    return safeNonNegative(r.cornersReached) < 4 ? DOUGH2_TEXT.squareCorners : DOUGH2_TEXT.squareFill;
  }
  if (complete) return DOUGH2_TEXT.ready;
  return size < PRESS_STAGE_SIZE ? DOUGH2_TEXT.press : DOUGH2_TEXT.spread;
}

/** Issue #1440: one-line reason explaining why 「次へ」 is disabled during DOUGH, or `null` once ready. */
export function dough2NextDisabledReason(r: Dough2Readout, complete: boolean): string | null {
  if (complete) return null;
  const size = safeNonNegative(r.size);
  if (r.square) {
    if (size < PRESS_STAGE_SIZE) return t("dough2.nextDisabled.squarePress");
    const remainingCorners = Math.max(0, 4 - Math.floor(safeNonNegative(r.cornersReached)));
    if (remainingCorners > 0) return t("dough2.nextDisabled.squareCorners", { n: remainingCorners });
    return t("dough2.nextDisabled.squareFill");
  }
  return size < PRESS_STAGE_SIZE ? t("dough2.nextDisabled.press") : t("dough2.nextDisabled.spread");
}

/** The size bar's full scale (a little past the ring, so "大きめ" is visible) and its goal tick (Q3). */
export const SIZE_BAR_MAX = 1.15;
export const SIZE_BAR_GOAL = COMPLETE_SIZE / SIZE_BAR_MAX;

export function sizeWord(size: number): string {
  const s = safeNonNegative(size);
  if (s < PRESS_STAGE_SIZE) return t("dough2.size.small");
  if (s < COMPLETE_SIZE) return t("dough2.size.almost");
  if (s <= 1.05) return t("dough2.size.good");
  return t("dough2.size.large");
}

export function roundnessWord(roundness: number): string {
  const r = safeNonNegative(roundness);
  if (r >= 0.9) return t("dough2.round.perfect");
  if (r >= 0.75) return t("dough2.round.round");
  if (r >= 0.55) return t("dough2.round.slightly");
  return t("dough2.round.uneven");
}

export function cornersWord(cornersReached: number): string {
  return safeNonNegative(cornersReached) >= 4 ? t("dough2.corners.reached") : t("dough2.corners.not");
}

export function coverageWord(coverage: number): string {
  const c = safeNonNegative(coverage);
  if (c >= 0.95) return t("dough2.coverage.full");
  if (c >= 0.8) return t("dough2.size.almost");
  return t("dough2.coverage.gaps");
}

/** Bar fill (0..1) for each gauge. */
export function sizeBarFill(size: number): number {
  return Math.min(1, safeNonNegative(size) / SIZE_BAR_MAX);
}
export function unitBarFill(value: number): number {
  return Math.min(1, safeNonNegative(value));
}
