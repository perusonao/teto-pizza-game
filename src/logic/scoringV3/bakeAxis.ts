/**
 * Scoring 3.0 bake axis (O-9: trapezoid). Inside the JUST band (|v - centre| <= JUST_HALF_WIDTH_PT) the credit is 1; from the band's
 * edge it falls linearly to BAKE_EDGE_CREDIT (0.70) at the window's edge. Outside the window (a Completion Gate failure in
 * production, so it never reaches a total there) it keeps falling the Scoring 2.0 way (draft §4): 0.70 x (1 - distance / centre).
 * The widths themselves belong to Issue #1026; this reads them, it does not own them.
 */
import { classifyBake, JUST_HALF_WIDTH_PT } from "../bake";
import type { BakeTarget } from "../../data/recipes";
import { isValidBakeTarget } from "../scoringV2/boundary";
import { safeUnit } from "../scoringV2/tolerance";
import { BAKE_EDGE_CREDIT } from "./constants";
import type { AxisUnavailable, BakeAxisV3 } from "./types";
import { t } from "../../i18n";

const BAKE_TARGET_MALFORMED_REASON = t("logicLabels.scoringReason.bakeTargetV3");

export function bakeCredit(value: number, target: BakeTarget, justHalfWidth: number = JUST_HALF_WIDTH_PT): number {
  if (!Number.isFinite(value)) return 0;
  const center = (target.start + target.end) / 2;
  const half = (target.end - target.start) / 2;
  const d = Math.abs(value - center);
  if (d <= half) {
    if (d <= justHalfWidth || half <= justHalfWidth) return 1;
    return safeUnit(1 - (1 - BAKE_EDGE_CREDIT) * ((d - justHalfWidth) / (half - justHalfWidth)));
  }
  const outside = d - half;
  return center > 0 ? safeUnit(BAKE_EDGE_CREDIT * (1 - outside / center)) : 0;
}

export function scoreBakeAxisV3(
  bakeResult: number | null,
  bakeTarget: BakeTarget,
  justHalfWidth: number = JUST_HALF_WIDTH_PT,
): BakeAxisV3 | AxisUnavailable {
  if (!isValidBakeTarget(bakeTarget)) return { available: false, reason: BAKE_TARGET_MALFORMED_REASON };
  if (typeof bakeResult !== "number" || !Number.isFinite(bakeResult)) {
    return { available: true, bakeResult: null, bakeState: null, distanceFromCenter: 0, unit: 0 };
  }
  const center = (bakeTarget.start + bakeTarget.end) / 2;
  return {
    available: true,
    bakeResult,
    bakeState: classifyBake(bakeResult, bakeTarget),
    distanceFromCenter: Math.abs(bakeResult - center),
    unit: bakeCredit(bakeResult, bakeTarget, justHalfWidth),
  };
}
