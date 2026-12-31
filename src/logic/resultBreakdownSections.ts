import type { ScoreBreakdown } from "./scoring";
import type { CutEvaluation } from "./cut/types";
import type { PitzCredit } from "./pitzReward";
import { EFFICIENCY_TIER_LABEL_JA, formatCookingTime, type CookingEfficiencyCredit } from "./efficiency";
import { orderConditionLabelJa, type OrderCredit } from "../state/orderBoard";
import type { AdvancedOrderCredit } from "../state/advancedOrders";
import { advancedResultView } from "../state/advancedOrdersView";
import type { ReputationGain } from "./progression/shopProgression";
import type { StepTimingRow } from "./cookingTimingDisplay";
import { STEP_LABEL } from "../data/makingStepLabels";
import { t } from "../i18n";

/**
 * P10 (UI review §5.4, Owner-approved direction 2026-11-29): the 「点数の内訳」 modal's content as plain data. The modal
 * (../components/ScoreBreakdownModal.tsx) renders whatever sections this returns, in order, and knows nothing about
 * scoring. Scoring 3.0 replaces this builder (or its inputs) and the modal stays as it is.
 *
 * Display only: every number here is read from an already-computed snapshot (`score`, `cutEvaluation`, `pitzCredit`,
 * `efficiencyCredit`, `orderCredit`, `reputationGain`). Nothing is recomputed, and CUT is never folded into the total,
 * the stars or the reward.
 */

// #1002 PR-D: the 「お店」 section (a promotion's stage opening, Issue #956 §3.5) moved to the home's promotion modal (design §6.4).
export type BreakdownSectionId = "total" | "cut" | "reward";

export interface BreakdownBar {
  readonly key: string;
  readonly labelJa: string;
  /** 0-100 (the bar's fill, and the shown number when `maxPoints` is absent). */
  readonly value: number;
  /** Scoring 3.0 (#1128): the axis's earned points, shown as 「points / maxPoints」 instead of `value`. */
  readonly points?: number;
  readonly maxPoints?: number;
  /**
   * Scoring 3.0 CUT deduction row (O-10): `points` is the amount the total lost (shown 「−N」, 0 = a clean cut) and `maxPoints` the
   * cap, so the fill reads as "how much of the allowance was used". Present only after CUT was confirmed.
   */
  readonly deduction?: boolean;
  /** Issue #1440: one-line reason shown when a deduction row lost points (e.g. why CUT was deducted). */
  readonly reasonJa?: string;
}

export interface BreakdownRow {
  readonly key: string;
  readonly labelJa: string;
  readonly valueJa: string;
  /** A total line (drawn a little stronger). */
  readonly emphasis?: boolean;
  /** A detail line under the row above it (drawn indented). */
  readonly sub?: boolean;
  /** A note shown directly under this row, always visible. */
  readonly noteJa?: string;
  readonly testId?: string;
}

export interface BreakdownSection {
  readonly id: BreakdownSectionId;
  readonly titleJa: string;
  /** The section's own headline value (e.g. 「60点」), shown beside the title. */
  readonly headlineJa?: string;
  readonly bars?: readonly BreakdownBar[];
  readonly rows?: readonly BreakdownRow[];
  /** Always-visible notes (never collapsed). */
  readonly notesJa?: readonly string[];
}

/** The two CUT notes (Owner copy, always shown in the CUT section). */
export const CUT_SEPARATE_NOTE_JA = t("result.cut.separateNote");
export const CUT_REFERENCE_NOTE_JA = t("result.breakdown.cutHelp");
/** The 手際ボーナス note (Owner copy, always shown under that row). */
export const EFFICIENCY_BONUS_NOTE_JA = t("result.breakdown.efficiencyHelp");
/** Default research-point usage note (same copy as ResearchPointsNote). */
const DEFAULT_RESEARCH_POINTS_NOTE_JA = t("result.breakdown.researchHelp");

/**
 * Owner 2026-11-30 (P10 follow-up): the order board's stage bonus reads by the shop owner's title, never 「第N段階」.
 * Stage 1-5 -> 見習い / 一人前 / 職人 / 達人 / 匠 (an out-of-range stage clamps to the nearest end).
 */
export const ORDER_STAGE_TITLE_JA: readonly string[] = [t("result.breakdown.stage.apprentice"), t("result.breakdown.stage.competent"), t("result.breakdown.stage.artisan"), t("result.breakdown.stage.master"), t("result.breakdown.stage.takumi")];

export function orderStageTitleJa(recipeStage: number): string {
  const i = Math.min(ORDER_STAGE_TITLE_JA.length, Math.max(1, Math.round(Number.isFinite(recipeStage) ? recipeStage : 1))) - 1;
  return ORDER_STAGE_TITLE_JA[i];
}

/** 「一人前のメニュー ×1.10」 */
export function orderStageBonusLabelJa(recipeStage: number, stageMultiplier: number): string {
  return t("result.breakdown.stageBonus", { title: orderStageTitleJa(recipeStage), multiplier: stageMultiplier.toFixed(2) });
}

/** Scoring 3.0 (O-10): the deduction is part of 総合, so the CUT section says so instead of 「別の評価」. */
export const CUT_DEDUCTED_LABEL_JA = t("result.breakdown.cutDeducted");
export function cutDeductionNoteJa(points: number): string {
  return points > 0 ? t("result.breakdown.cutDeductionNote", { points }) : t("result.breakdown.cutNoDeduction");
}

/** Shown when a CUT step row is listed: the 調理時間 total excludes it. */
export const CUT_TIME_EXCLUDED_NOTE_JA = t("result.efficiency.cutExcluded");

/** 「具材の数」: recipe-required ingredient presence and purity blended for display (unchanged from the old 具材 row). */
export function ingredientFeedbackScore(score: ScoreBreakdown): number {
  return score.matchScore * 0.7 + score.ingredientScore * 0.3;
}

export interface ResultBreakdownInput {
  score: ScoreBreakdown | null;
  /** Scoring 2.0 Sauce component (0-100) or `null` when unavailable (the bar is omitted, never fabricated). */
  sauceScore: number | null;
  /** Scoring 3.0 result of the round (#1128). When available the 総合 bars are the five axes with their points; otherwise the legacy bars. */
  scoringV3?: ResultScoringV3 | null;
  quantityNoteJa?: string | null;
  cutEvaluation?: CutEvaluation | null;
  pitzCredit?: PitzCredit | null;
  efficiencyCredit?: CookingEfficiencyCredit | null;
  orderCredit?: OrderCredit | null;
  /** 上級注文 1.0 PR-3（設計書 §9.4）: 上級の注文の精算（`state.lastAdvancedCredit`）。省略・`null` なら従来どおり（行も合計も増えない）。 */
  advancedCredit?: AdvancedOrderCredit | null;
  /** 上級ボーナスの行に書く、精算した★（`score.stars`）。 */
  advancedStars?: number;
  reputationGain?: ReputationGain | null;
  /** Issue #956 PR-2: research points earned and balance after, moved from inline card into the modal's 報酬 section. */
  researchPointGain?: { readonly earned: number; readonly balanceAfter: number } | null;
  researchPointNoteJa?: string;
  stepTimingRows?: readonly StepTimingRow[];
  /** 「メニュー入りボーナス」 (shop promotions that add identified recipes to the menu). */
  menuEntryBonusPitz?: number;
  /** Wording of the discovery bonus row. Issue #1109 (K12): the default is the shop's 「メニュー開発ボーナス」 (every caller passes it). */
  discoveryBonusLabelJa?: string;
}

const pct = (v: number) => Math.round(v * 100);

/**
 * What the breakdown reads of a Scoring 3.0 result (structural, so `ScoringV3Result` is assignable): this display module deliberately
 * does not import `logic/scoringV3` (that import is pinned to the scoring entry points, scoringV3/wiring.test.ts). The axis order and
 * weights below are pinned equal to `SCORING_V3_WEIGHT_PROFILES` by resultBreakdownSections.v3.test.ts.
 */
type V3Axis = "dough" | "sauce" | "count" | "layout" | "bake";
type CutReasonSignal = "uniformity" | "completeness" | "countCorrectness" | "centerAccuracy";
export interface ResultScoringV3 {
  readonly available: boolean;
  readonly weightProfile: "STANDARD" | "NO_SAUCE" | null;
  readonly axisPoints: Readonly<Record<V3Axis, number>> | null;
  /** The CUT deduction already applied to the total (`ScoringV3Result.cut`); absent / `applied: false` = CUT is not in the total. */
  readonly cut?: {
    readonly applied: boolean;
    readonly points: number;
    readonly breakdown?: Readonly<Record<CutReasonSignal, number>> | null;
  } | null;
}

/** The applied CUT deduction in points (0..CUT_DEDUCTION_CAP), or `null` when the round's total does not include CUT. */
export function appliedCutDeductionPoints(result: ResultScoringV3 | null | undefined): number | null {
  if (!result || !result.available || !result.cut || !result.cut.applied) return null;
  const points = result.cut.points;
  return Number.isFinite(points) && points >= 0 ? points : null;
}

const CUT_REASON_ORDER: readonly CutReasonSignal[] = ["countCorrectness", "completeness", "uniformity", "centerAccuracy"];
const CUT_REASON_LABEL_JA: Readonly<Record<CutReasonSignal, string>> = {
  uniformity: t("result.breakdown.cutReason.uniformity"),
  completeness: t("result.breakdown.cutReason.completeness"),
  countCorrectness: t("result.breakdown.cutReason.countCorrectness"),
  centerAccuracy: t("result.breakdown.cutReason.centerAccuracy"),
};
const CUT_SIGNAL_FALLBACK_FREE: Readonly<Record<CutReasonSignal, number>> = {
  uniformity: 0.85,
  completeness: 0.9,
  countCorrectness: 0.95,
  centerAccuracy: 0.85,
};

/**
 * Issue #1440: one-line Japanese reason explaining why points were deducted in CUT (top 1–2 contributing signals).
 * Returns `null` when no cut deduction was applied (`points <= 0` or not cut). Display-only: never alters scoring.
 */
export function cutDeductionReasonJa(
  cut: CutEvaluation | null | undefined,
  scoringV3?: ResultScoringV3 | null,
): string | null {
  const deducted = appliedCutDeductionPoints(scoringV3);
  if (deducted === null || deducted <= 0) return null;

  const breakdown = scoringV3?.cut?.breakdown;
  const ranked: { signal: CutReasonSignal; weight: number }[] = [];

  if (breakdown) {
    for (const signal of CUT_REASON_ORDER) {
      const value = breakdown[signal];
      if (Number.isFinite(value) && value > 0.05) {
        ranked.push({ signal, weight: value });
      }
    }
  }

  if (ranked.length === 0 && cut) {
    for (const signal of CUT_REASON_ORDER) {
      const value = cut[signal];
      const free = CUT_SIGNAL_FALLBACK_FREE[signal];
      if (Number.isFinite(value) && value < free) {
        ranked.push({ signal, weight: free - value });
      }
    }
  }

  if (ranked.length === 0) return null;

  ranked.sort((a, b) => b.weight - a.weight || CUT_REASON_ORDER.indexOf(a.signal) - CUT_REASON_ORDER.indexOf(b.signal));
  const top = ranked[0];
  const picked: CutReasonSignal[] = [top.signal];
  if (ranked.length > 1 && (ranked[1].weight >= 0.5 || ranked[1].weight >= top.weight * 0.4)) {
    picked.push(ranked[1].signal);
  }
  return t("result.breakdown.cutDeductionReason", {
    reasons: picked.map((s) => CUT_REASON_LABEL_JA[s]).join(t("result.list.separator")),
  });
}

/** Equal to `CUT_DEDUCTION_CAP` (scoringV3/constants.ts; pinned by resultBreakdownSections.v3.test.ts). */
export const CUT_DEDUCTION_DISPLAY_CAP = 10;
const V3_AXES: readonly V3Axis[] = ["dough", "sauce", "count", "layout", "bake"];
export const V3_DISPLAY_WEIGHTS: Readonly<Record<"STANDARD" | "NO_SAUCE", Readonly<Record<V3Axis, number>>>> = {
  STANDARD: { dough: 15, sauce: 25, count: 20, layout: 20, bake: 20 },
  NO_SAUCE: { dough: 15, sauce: 0, count: 32.5, layout: 32.5, bake: 20 },
};

const V3_AXIS_LABEL_JA: Readonly<Record<V3Axis, string>> = {
  dough: t("result.breakdown.axis.dough"),
  sauce: t("result.breakdown.axis.sauceAmount"),
  count: t("result.breakdown.axis.count"),
  layout: t("result.breakdown.axis.layout"),
  bake: t("result.feedback.bake"),
};

/**
 * #1113: a displayed number must never read as full marks while the axis is below full (a value just outside the JUST band is
 * 99.5+ of 100 and used to round up to 「100」 beside a 「惜しい」 badge). Below `max` it is capped one step under it.
 */
export function displayAxisPoints(points: number, max: number): number {
  if (!Number.isFinite(points) || points <= 0) return 0;
  if (points >= max) return max;
  return Math.min(Math.round(points * 10) / 10, Math.round((max - 0.1) * 10) / 10);
}

/** The five Scoring 3.0 axes with their points (the weight-0 axis of a no-sauce pizza is omitted), or null when there is no v3 total. */
export function scoringV3Bars(result: ResultScoringV3 | null | undefined, cutEvaluation?: CutEvaluation | null): BreakdownBar[] | null {
  if (!result || !result.available || !result.axisPoints || !result.weightProfile) return null;
  const weights = V3_DISPLAY_WEIGHTS[result.weightProfile];
  const bars: BreakdownBar[] = [];
  for (const axis of V3_AXES) {
    const max = weights[axis];
    if (!(max > 0)) continue;
    const points = displayAxisPoints(result.axisPoints[axis], max);
    bars.push({ key: axis, labelJa: V3_AXIS_LABEL_JA[axis], value: Math.round((points / max) * 100), points, maxPoints: max });
  }
  // The axes sum to `baseScore`; the total is `baseScore - cut.points`, so the deduction must be listed or the rows do not add up.
  const cutPoints = appliedCutDeductionPoints(result);
  if (cutPoints !== null) {
    const reasonJa = cutPoints > 0 ? cutDeductionReasonJa(cutEvaluation, result) : null;
    bars.push({
      key: "cutDeduction",
      labelJa: CUT_DEDUCTED_LABEL_JA,
      value: Math.min(100, Math.round((cutPoints / CUT_DEDUCTION_DISPLAY_CAP) * 100)),
      points: cutPoints,
      maxPoints: CUT_DEDUCTION_DISPLAY_CAP,
      deduction: true,
      ...(reasonJa ? { reasonJa } : {}),
    });
  }
  return bars;
}

function totalSection(input: ResultBreakdownInput): BreakdownSection | null {
  const { score, sauceScore } = input;
  if (!score) return null;
  const v3Bars = scoringV3Bars(input.scoringV3, input.cutEvaluation);
  if (v3Bars) {
    return {
      id: "total",
      titleJa: t("result.breakdown.axis.total"),
      headlineJa: t("result.score.points", { n: Math.round(score.total) }),
      bars: v3Bars,
      ...(input.quantityNoteJa ? { notesJa: [input.quantityNoteJa] } : {}),
    };
  }
  const bars: BreakdownBar[] = [];
  if (sauceScore !== null) bars.push({ key: "sauce", labelJa: t("result.category.sauce"), value: Math.round(sauceScore) });
  bars.push({ key: "ingredients", labelJa: t("result.breakdown.bar.count"), value: Math.round(ingredientFeedbackScore(score)) });
  bars.push({ key: "placement", labelJa: t("result.breakdown.bar.layout"), value: Math.round(score.placementScore) });
  bars.push({ key: "bake", labelJa: t("result.feedback.bake"), value: score.bakeScore < 100 ? Math.min(99, Math.round(score.bakeScore)) : 100 });
  return {
    id: "total",
    titleJa: t("result.breakdown.axis.total"),
    headlineJa: t("result.score.points", { n: Math.round(score.total) }),
    bars,
    ...(input.quantityNoteJa ? { notesJa: [input.quantityNoteJa] } : {}),
  };
}

function cutSection(
  cut: CutEvaluation | null | undefined,
  deductedPoints: number | null,
  reasonJa: string | null,
): BreakdownSection | null {
  if (!cut) return null;
  // Issue #1036: put the actual slice count first and mark the 0-100 countCorrectness score with 「点」,
  // avoiding nested parentheses and preventing a low score like 「17（1等分（目標 6等分））」 from reading as "17 pieces".
  const slicesJa =
    cut.actualPieceCount !== cut.requestedSliceCount
      ? t("result.breakdown.slicesWithTarget", { actualPieceCount: cut.actualPieceCount, requestedSliceCount: cut.requestedSliceCount })
      : t("result.cut.slices", { n: cut.actualPieceCount });
  const notesJa = [
    deductedPoints === null ? CUT_SEPARATE_NOTE_JA : cutDeductionNoteJa(deductedPoints),
    ...(reasonJa ? [reasonJa] : []),
    CUT_REFERENCE_NOTE_JA,
  ];
  return {
    id: "cut",
    titleJa: t("result.cut.label"),
    headlineJa: t("result.score.points", { n: Math.round(cut.cutScore) }),
    rows: [
      { key: "count", labelJa: t("result.breakdown.cut.pieces"), valueJa: t("result.breakdown.cut.piecesValue", { slices: slicesJa, n: pct(cut.countCorrectness) }) },
      { key: "uniformity", labelJa: t("result.cut.evenness"), valueJa: String(pct(cut.uniformity)) },
      { key: "center", labelJa: t("result.cut.center"), valueJa: String(pct(cut.centerAccuracy)) },
      { key: "completeness", labelJa: t("result.cut.slicing"), valueJa: String(pct(cut.completeness)) },
    ],
    notesJa,
  };
}

/** The Pitz the round paid in total (quality + bonuses), the same sum the main screen's chip shows. */
export function resultTotalPitz(input: ResultBreakdownInput): number | null {
  const { pitzCredit, efficiencyCredit, orderCredit } = input;
  if (!pitzCredit) return null;
  const orderBonusPitz = orderCredit ? orderCredit.stageBonusPitz + orderCredit.conditionBonusPitz : 0;
  return (
    pitzCredit.earnedPitz +
    pitzCredit.discoveryBonusPitz +
    (efficiencyCredit?.bonusPitz ?? 0) +
    (input.menuEntryBonusPitz ?? 0) +
    orderBonusPitz +
    (input.advancedCredit?.bonusPitz ?? 0)
  );
}

function rewardSection(input: ResultBreakdownInput): BreakdownSection | null {
  const { pitzCredit, efficiencyCredit, orderCredit, reputationGain, researchPointGain } = input;
  const reputationRow: BreakdownRow | null =
    reputationGain && reputationGain.gained > 0
      ? {
          key: "reputation",
          labelJa: t("result.chip.reputation"),
          valueJa: `+${reputationGain.gained}（${reputationGain.before} → ${reputationGain.after}）`,
          emphasis: true,
          testId: "pitz-row-reputation",
        }
      : null;
  const researchPointsRow: BreakdownRow | null = researchPointGain
    ? {
        key: "research-points",
        labelJa: t("result.breakdown.researchPoints"),
        valueJa: t("result.breakdown.researchValue", { earned: researchPointGain.earned, balanceAfter: researchPointGain.balanceAfter }),
        noteJa: input.researchPointNoteJa ?? DEFAULT_RESEARCH_POINTS_NOTE_JA,
        testId: "pitz-row-research-points",
      }
    : null;
  // No Pitz credit (practice, a special order, or unit test without Pitz): only reputation / research points if any.
  if (!pitzCredit) {
    const nonPitzRows = [reputationRow, researchPointsRow].filter((r): r is BreakdownRow => r !== null);
    return nonPitzRows.length > 0 ? { id: "reward", titleJa: t("result.breakdown.reward"), rows: nonPitzRows } : null;
  }
  const menuEntryBonusPitz = input.menuEntryBonusPitz ?? 0;
  const orderBonusPitz = orderCredit ? orderCredit.stageBonusPitz + orderCredit.conditionBonusPitz : 0;
  const advancedBonusPitz = input.advancedCredit?.bonusPitz ?? 0;
  const advancedView = advancedResultView(input.advancedCredit, input.advancedStars ?? 0);
  const rows: BreakdownRow[] = [
    { key: "base", labelJa: t("result.pitz.base"), valueJa: `${pitzCredit.baseReward} Pitz` },
    { key: "multiplier", labelJa: t("result.pitz.qualityMultiplier"), valueJa: `×${pitzCredit.multiplier.toFixed(2)}` },
  ];
  if (pitzCredit.discoveryBonusPitz > 0)
    rows.push({ key: "discovery", labelJa: input.discoveryBonusLabelJa ?? t("result.pitz.menuDevBonus"), valueJa: `+${pitzCredit.discoveryBonusPitz} Pitz` });
  if (menuEntryBonusPitz > 0) rows.push({ key: "menu-entry", labelJa: t("result.pitz.menuEntryBonus"), valueJa: `+${menuEntryBonusPitz} Pitz` });
  if (orderCredit && orderCredit.stageBonusPitz > 0)
    rows.push({
      key: "stage",
      labelJa: orderStageBonusLabelJa(orderCredit.recipeStage, orderCredit.stageMultiplier),
      valueJa: `+${orderCredit.stageBonusPitz} Pitz`,
      testId: "pitz-row-stage",
    });
  if (efficiencyCredit) {
    rows.push({
      key: "efficiency",
      labelJa: t("result.pitz.efficiencyBonus"),
      valueJa: efficiencyCredit.replacedByTimeCondition ? t("result.pitz.replacedByTime") : `+${efficiencyCredit.bonusPitz} Pitz`,
      noteJa: EFFICIENCY_BONUS_NOTE_JA,
      testId: efficiencyCredit.replacedByTimeCondition ? "pitz-row-efficiency-replaced" : "pitz-row-efficiency",
    });
    rows.push({
      key: "cooking-time",
      labelJa: t("result.efficiency.cookingTime"),
      valueJa: t("result.breakdown.cookingTimeValue", { time: formatCookingTime(efficiencyCredit.cookingTimeMs), tier: EFFICIENCY_TIER_LABEL_JA[efficiencyCredit.tier] }),
      sub: true,
    });
    const steps = input.stepTimingRows ?? [];
    steps.forEach((row, i) =>
      rows.push({
        key: `step-${row.step}`,
        labelJa: STEP_LABEL[row.step],
        valueJa: formatCookingTime(row.elapsedMs),
        sub: true,
        // Audit §8: CUT is timed per step but never summed into 調理時間 -- said once, under the last step row.
        ...(i === steps.length - 1 && steps.some((r) => r.step === "CUT") ? { noteJa: CUT_TIME_EXCLUDED_NOTE_JA } : {}),
      }),
    );
  }
  if (orderCredit?.condition)
    rows.push({
      key: "condition",
      labelJa: t("result.breakdown.conditionBonus", { label: orderConditionLabelJa(orderCredit.condition), state: orderCredit.conditionMet ? t("result.order.met") : t("result.order.notMet") }),
      valueJa: orderCredit.conditionMet
        ? t("result.breakdown.conditionMetValue", { conditionBonusPitz: orderCredit.conditionBonusPitz, conditionReputation: orderCredit.conditionReputation })
        : `+${orderCredit.conditionBonusPitz} Pitz`,
      ...(orderCredit.conditionMet ? {} : { noteJa: t("result.breakdown.conditionMissNote") }),
      testId: "pitz-row-condition",
    });
  if (advancedView?.breakdownLabelJa && advancedView.breakdownValueJa)
    rows.push({
      key: "advanced",
      labelJa: advancedView.breakdownLabelJa,
      valueJa: advancedView.breakdownValueJa,
      testId: "pitz-row-advanced",
    });
  rows.push({ key: "total", labelJa: t("result.breakdown.total"), valueJa: `+${resultTotalPitz(input)} Pitz`, emphasis: true, testId: "pitz-row-total" });
  rows.push({
    key: "balance",
    labelJa: t("result.pitz.balance"),
    valueJa: `${pitzCredit.balanceBefore} → ${pitzCredit.balanceAfter + (efficiencyCredit?.bonusPitz ?? 0) + menuEntryBonusPitz + orderBonusPitz + advancedBonusPitz}`,
    sub: true,
  });
  if (reputationRow) rows.push(reputationRow);
  if (researchPointsRow) rows.push(researchPointsRow);
  const notesJa = pitzCredit.earnedPitz === 0 ? [t("result.pitz.noneEarned")] : undefined;
  return { id: "reward", titleJa: t("result.breakdown.reward"), rows, ...(notesJa ? { notesJa } : {}) };
}

/** The modal's sections in display order; a section with nothing to show is left out. */
export function buildResultBreakdownSections(input: ResultBreakdownInput): BreakdownSection[] {
  return [
    totalSection(input),
    cutSection(
      input.cutEvaluation,
      appliedCutDeductionPoints(input.scoringV3),
      cutDeductionReasonJa(input.cutEvaluation, input.scoringV3),
    ),
    rewardSection(input),
  ].filter(
    (s): s is BreakdownSection => s !== null,
  );
}
