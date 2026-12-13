/**
 * Scoring 3.0 dough axis (O-2 = D-1): read only from the 8 saved `doughShape` radii, so it works after a resume too. Two parts:
 * size (mean radius vs the ideal ring) and balance (how even the radii are -- the same roundness the dough step shows, O-3).
 * The dough2 thickness evenness is not read (O-2 / O-5: it is not saved, and a slow hold-only dough would maximise it).
 */
import { doughSizeProgress, isValidDoughShape, type DoughShape } from "../doughShape";
import { safeUnit } from "../scoringV2/tolerance";
import {
  DOUGH_BALANCE_FLOOR,
  DOUGH_BALANCE_FULL,
  DOUGH_BALANCE_MID,
  DOUGH_BALANCE_MID_CREDIT,
  DOUGH_BALANCE_WEIGHT,
  DOUGH_ROUNDNESS_CV_AT_ZERO,
  DOUGH_SIZE_FLOOR,
  DOUGH_SIZE_FULL_MAX,
  DOUGH_SIZE_FULL_MIN,
  DOUGH_SIZE_HIGH,
  DOUGH_SIZE_LOW,
  DOUGH_SIZE_WEIGHT,
} from "./constants";
import type { AxisUnavailable, DoughAxisV3 } from "./types";
import { t } from "../../i18n";

const DOUGH_MALFORMED_REASON = t("logicLabels.scoringReason.doughV3");

/** Credit for `size` (mean radius / DOUGH_RADIUS). */
export function doughSizeCredit(size: number): number {
  if (!Number.isFinite(size)) return 0;
  if (size >= DOUGH_SIZE_FULL_MIN && size <= DOUGH_SIZE_FULL_MAX) return 1;
  if (size < DOUGH_SIZE_FULL_MIN) {
    if (size < DOUGH_SIZE_LOW) return DOUGH_SIZE_FLOOR;
    return DOUGH_SIZE_FLOOR + (1 - DOUGH_SIZE_FLOOR) * ((size - DOUGH_SIZE_LOW) / (DOUGH_SIZE_FULL_MIN - DOUGH_SIZE_LOW));
  }
  return Math.max(DOUGH_SIZE_FLOOR, 1 - (1 - DOUGH_SIZE_FLOOR) * ((size - DOUGH_SIZE_FULL_MAX) / (DOUGH_SIZE_HIGH - DOUGH_SIZE_FULL_MAX)));
}

/** 1 - CV(radii) / DOUGH_ROUNDNESS_CV_AT_ZERO, clamped to 0..1. */
export function doughRoundness(radii: readonly number[]): number {
  if (radii.length === 0) return 0;
  const mean = radii.reduce((s, r) => s + r, 0) / radii.length;
  if (!(mean > 0)) return 0;
  const variance = radii.reduce((s, r) => s + (r - mean) * (r - mean), 0) / radii.length;
  return safeUnit(1 - Math.sqrt(variance) / mean / DOUGH_ROUNDNESS_CV_AT_ZERO);
}

/** Credit for the roundness, with breakpoints at the on-screen words (まんまる 0.90 / 少しいびつ 0.55). */
export function doughBalanceCredit(roundness: number): number {
  const r = safeUnit(roundness);
  if (r >= DOUGH_BALANCE_FULL) return 1;
  if (r >= DOUGH_BALANCE_MID) {
    return DOUGH_BALANCE_MID_CREDIT + (1 - DOUGH_BALANCE_MID_CREDIT) * ((r - DOUGH_BALANCE_MID) / (DOUGH_BALANCE_FULL - DOUGH_BALANCE_MID));
  }
  return DOUGH_BALANCE_FLOOR + (DOUGH_BALANCE_MID_CREDIT - DOUGH_BALANCE_FLOOR) * (r / DOUGH_BALANCE_MID);
}

export function scoreDoughAxisV3(shape: DoughShape | null | undefined): DoughAxisV3 | AxisUnavailable {
  if (!shape || typeof shape !== "object" || !isValidDoughShape(shape)) {
    return { available: false, reason: DOUGH_MALFORMED_REASON };
  }
  const size = doughSizeProgress(shape);
  const roundness = doughRoundness(shape.radii);
  const sizeCredit = doughSizeCredit(size);
  const balanceCredit = doughBalanceCredit(roundness);
  return {
    available: true,
    size,
    roundness,
    sizeCredit,
    balanceCredit,
    unit: safeUnit(DOUGH_SIZE_WEIGHT * sizeCredit + DOUGH_BALANCE_WEIGHT * balanceCredit),
  };
}
