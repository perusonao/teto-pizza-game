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
export const CUT_SEPARATE_NOTE_JA = "※総合スコアとは別の評価です";
export const CUT_REFERENCE_NOTE_JA = "切り分けの上手さの参考スコア。ピースが均等なほど高くなります";
/** The 手際ボーナス note (Owner copy, always shown under that row). */
export const EFFICIENCY_BONUS_NOTE_JA = "調理が速いと付くボーナス（最大+10）。出来栄えが高いほど効きます";
/** Default research-point usage note (same copy as ResearchPointsNote). */
const DEFAULT_RESEARCH_POINTS_NOTE_JA = "ピザ図鑑やヒント画面で、ヒントと交換できます";

/**
 * Owner 2026-11-30 (P10 follow-up): the order board's stage bonus reads by the shop owner's title, never 「第N段階」.
 * Stage 1-5 -> 見習い / 一人前 / 職人 / 達人 / 匠 (an out-of-range stage clamps to the nearest end).
 */
export const ORDER_STAGE_TITLE_JA: readonly string[] = ["見習い", "一人前", "職人", "達人", "匠"];

export function orderStageTitleJa(recipeStage: number): string {
  const i = Math.min(ORDER_STAGE_TITLE_JA.length, Math.max(1, Math.round(Number.isFinite(recipeStage) ? recipeStage : 1))) - 1;
  return ORDER_STAGE_TITLE_JA[i];
}

/** 「一人前のメニュー ×1.10」 */
export function orderStageBonusLabelJa(recipeStage: number, stageMultiplier: number): string {
  return `${orderStageTitleJa(recipeStage)}のメニュー ×${stageMultiplier.toFixed(2)}`;
}

/** Scoring 3.0 (O-10): the deduction is part of 総合, so the CUT section says so instead of 「別の評価」. */
export const CUT_DEDUCTED_LABEL_JA = "カット減点";
export function cutDeductionNoteJa(points: number): string {
  return points > 0 ? `※カットの出来で総合から${points}点引かれています` : "※カットは丁寧だったので、総合から引かれた点はありません";
}

/** Shown when a CUT step row is listed: the 調理時間 total excludes it. */
export const CUT_TIME_EXCLUDED_NOTE_JA = "※「調理時間」にカットの時間は含みません";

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
export interface ResultScoringV3 {
  readonly available: boolean;
  readonly weightProfile: "STANDARD" | "NO_SAUCE" | null;
  readonly axisPoints: Readonly<Record<V3Axis, number>> | null;
  /** The CUT deduction already applied to the total (`ScoringV3Result.cut`); absent / `applied: false` = CUT is not in the total. */
  readonly cut?: { readonly applied: boolean; readonly points: number } | null;
}

/** The applied CUT deduction in points (0..CUT_DEDUCTION_CAP), or `null` when the round's total does not include CUT. */
export function appliedCutDeductionPoints(result: ResultScoringV3 | null | undefined): number | null {
  if (!result || !result.available || !result.cut || !result.cut.applied) return null;
  const points = result.cut.points;
  return Number.isFinite(points) && points >= 0 ? points : null;
}
/** Equal to `CUT_DEDUCTION_CAP` (scoringV3/constants.ts; pinned by resultBreakdownSections.v3.test.ts). */
export const CUT_DEDUCTION_DISPLAY_CAP = 10;
const V3_AXES: readonly V3Axis[] = ["dough", "sauce", "count", "layout", "bake"];
export const V3_DISPLAY_WEIGHTS: Readonly<Record<"STANDARD" | "NO_SAUCE", Readonly<Record<V3Axis, number>>>> = {
  STANDARD: { dough: 15, sauce: 25, count: 20, layout: 20, bake: 20 },
  NO_SAUCE: { dough: 15, sauce: 0, count: 32.5, layout: 32.5, bake: 20 },
};

const V3_AXIS_LABEL_JA: Readonly<Record<V3Axis, string>> = {
  dough: "生地",
  sauce: "ソース量",
  count: "個数",
  layout: "レイアウト",
  bake: "焼き",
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
export function scoringV3Bars(result: ResultScoringV3 | null | undefined): BreakdownBar[] | null {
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
    bars.push({
      key: "cutDeduction",
      labelJa: CUT_DEDUCTED_LABEL_JA,
      value: Math.min(100, Math.round((cutPoints / CUT_DEDUCTION_DISPLAY_CAP) * 100)),
      points: cutPoints,
      maxPoints: CUT_DEDUCTION_DISPLAY_CAP,
      deduction: true,
    });
  }
  return bars;
}

function totalSection(input: ResultBreakdownInput): BreakdownSection | null {
  const { score, sauceScore } = input;
  if (!score) return null;
  const v3Bars = scoringV3Bars(input.scoringV3);
  if (v3Bars) {
    return {
      id: "total",
      titleJa: "総合",
      headlineJa: `${Math.round(score.total)}点`,
      bars: v3Bars,
      ...(input.quantityNoteJa ? { notesJa: [input.quantityNoteJa] } : {}),
    };
  }
  const bars: BreakdownBar[] = [];
  if (sauceScore !== null) bars.push({ key: "sauce", labelJa: "ソース", value: Math.round(sauceScore) });
  bars.push({ key: "ingredients", labelJa: "具材の数", value: Math.round(ingredientFeedbackScore(score)) });
  bars.push({ key: "placement", labelJa: "並べ方", value: Math.round(score.placementScore) });
  bars.push({ key: "bake", labelJa: "焼き", value: score.bakeScore < 100 ? Math.min(99, Math.round(score.bakeScore)) : 100 });
  return {
    id: "total",
    titleJa: "総合",
    headlineJa: `${Math.round(score.total)}点`,
    bars,
    ...(input.quantityNoteJa ? { notesJa: [input.quantityNoteJa] } : {}),
  };
}

function cutSection(cut: CutEvaluation | null | undefined, deductedPoints: number | null): BreakdownSection | null {
  if (!cut) return null;
  // Issue #1036: put the actual slice count first and mark the 0-100 countCorrectness score with 「点」,
  // avoiding nested parentheses and preventing a low score like 「17（1等分（目標 6等分））」 from reading as "17 pieces".
  const slicesJa =
    cut.actualPieceCount !== cut.requestedSliceCount
      ? `${cut.actualPieceCount}等分／目標 ${cut.requestedSliceCount}等分`
      : `${cut.actualPieceCount}等分`;
  return {
    id: "cut",
    titleJa: "カット",
    headlineJa: `${Math.round(cut.cutScore)}点`,
    rows: [
      { key: "count", labelJa: "ピースの数", valueJa: `${slicesJa}（${pct(cut.countCorrectness)}点）` },
      { key: "uniformity", labelJa: "均等さ", valueJa: String(pct(cut.uniformity)) },
      { key: "center", labelJa: "中心", valueJa: String(pct(cut.centerAccuracy)) },
      { key: "completeness", labelJa: "切り分け", valueJa: String(pct(cut.completeness)) },
    ],
    notesJa: [deductedPoints === null ? CUT_SEPARATE_NOTE_JA : cutDeductionNoteJa(deductedPoints), CUT_REFERENCE_NOTE_JA],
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
          labelJa: "評判",
          valueJa: `+${reputationGain.gained}（${reputationGain.before} → ${reputationGain.after}）`,
          emphasis: true,
          testId: "pitz-row-reputation",
        }
      : null;
  const researchPointsRow: BreakdownRow | null = researchPointGain
    ? {
        key: "research-points",
        labelJa: "研究ポイント",
        valueJa: `+${researchPointGain.earned}（所持 ${researchPointGain.balanceAfter}）`,
        noteJa: input.researchPointNoteJa ?? DEFAULT_RESEARCH_POINTS_NOTE_JA,
        testId: "pitz-row-research-points",
      }
    : null;
  // No Pitz credit (practice, a special order, or unit test without Pitz): only reputation / research points if any.
  if (!pitzCredit) {
    const nonPitzRows = [reputationRow, researchPointsRow].filter((r): r is BreakdownRow => r !== null);
    return nonPitzRows.length > 0 ? { id: "reward", titleJa: "報酬", rows: nonPitzRows } : null;
  }
  const menuEntryBonusPitz = input.menuEntryBonusPitz ?? 0;
  const orderBonusPitz = orderCredit ? orderCredit.stageBonusPitz + orderCredit.conditionBonusPitz : 0;
  const advancedBonusPitz = input.advancedCredit?.bonusPitz ?? 0;
  const advancedView = advancedResultView(input.advancedCredit, input.advancedStars ?? 0);
  const rows: BreakdownRow[] = [
    { key: "base", labelJa: "基本報酬", valueJa: `${pitzCredit.baseReward} Pitz` },
    { key: "multiplier", labelJa: "出来栄え倍率", valueJa: `×${pitzCredit.multiplier.toFixed(2)}` },
  ];
  if (pitzCredit.discoveryBonusPitz > 0)
    rows.push({ key: "discovery", labelJa: input.discoveryBonusLabelJa ?? "メニュー開発ボーナス", valueJa: `+${pitzCredit.discoveryBonusPitz} Pitz` });
  if (menuEntryBonusPitz > 0) rows.push({ key: "menu-entry", labelJa: "メニュー入りボーナス", valueJa: `+${menuEntryBonusPitz} Pitz` });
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
      labelJa: "手際ボーナス",
      valueJa: efficiencyCredit.replacedByTimeCondition ? "時間条件に置き換え" : `+${efficiencyCredit.bonusPitz} Pitz`,
      noteJa: EFFICIENCY_BONUS_NOTE_JA,
      testId: efficiencyCredit.replacedByTimeCondition ? "pitz-row-efficiency-replaced" : "pitz-row-efficiency",
    });
    rows.push({
      key: "cooking-time",
      labelJa: "調理時間",
      valueJa: `${formatCookingTime(efficiencyCredit.cookingTimeMs)}（手際: ${EFFICIENCY_TIER_LABEL_JA[efficiencyCredit.tier]}）`,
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
      labelJa: `条件ボーナス「${orderConditionLabelJa(orderCredit.condition)}」（${orderCredit.conditionMet ? "達成" : "未達"}）`,
      valueJa: orderCredit.conditionMet
        ? `+${orderCredit.conditionBonusPitz} Pitz・評判 +${orderCredit.conditionReputation}`
        : `+${orderCredit.conditionBonusPitz} Pitz`,
      ...(orderCredit.conditionMet ? {} : { noteJa: "未達でも基本報酬は入ります" }),
      testId: "pitz-row-condition",
    });
  if (advancedView?.breakdownLabelJa && advancedView.breakdownValueJa)
    rows.push({
      key: "advanced",
      labelJa: advancedView.breakdownLabelJa,
      valueJa: advancedView.breakdownValueJa,
      testId: "pitz-row-advanced",
    });
  rows.push({ key: "total", labelJa: "合計", valueJa: `+${resultTotalPitz(input)} Pitz`, emphasis: true, testId: "pitz-row-total" });
  rows.push({
    key: "balance",
    labelJa: "所持Pitz",
    valueJa: `${pitzCredit.balanceBefore} → ${pitzCredit.balanceAfter + (efficiencyCredit?.bonusPitz ?? 0) + menuEntryBonusPitz + orderBonusPitz + advancedBonusPitz}`,
    sub: true,
  });
  if (reputationRow) rows.push(reputationRow);
  if (researchPointsRow) rows.push(researchPointsRow);
  const notesJa = pitzCredit.earnedPitz === 0 ? ["出来栄えが基準に届かず、今回はPitzを獲得できませんでした。"] : undefined;
  return { id: "reward", titleJa: "報酬", rows, ...(notesJa ? { notesJa } : {}) };
}

/** The modal's sections in display order; a section with nothing to show is left out. */
export function buildResultBreakdownSections(input: ResultBreakdownInput): BreakdownSection[] {
  return [totalSection(input), cutSection(input.cutEvaluation, appliedCutDeductionPoints(input.scoringV3)), rewardSection(input)].filter(
    (s): s is BreakdownSection => s !== null,
  );
}
