/**
 * 上級注文 1.0 PR-3 — 画面に出す値を作る純関数（docs/design/TETO_ADVANCED-ORDERS_1.0_DESIGN_2026-12-11.md §5.1・§9）。
 *
 * 画面（OrderBoardScreen・GameScreen・IngredientTray・ResultPanel）は、ここが返す値と文面をそのまま描く。数値の計算は
 * ./advancedOrders.ts と ./advancedOrdersTuning.ts が持ち、ここでは「見せ方」と文面だけを決める。`advancedOrders` が無い
 * （`ADVANCED_ORDERS_ENABLED` OFF）ときは何も作らない（呼び出し側は null を渡す）。
 *
 * 文面は仮（§9.5「文面は仮。実装 PR で Owner が確認する」）。PR 本文に一覧を載せる。ここ 1 か所に集めてあるので差し替えは 1 ファイル。
 */
import { advancedKindForOrder, type AdvancedOrderCredit } from "./advancedOrders";
import { ADVANCED_BONUS_PITZ_BY_STARS, ADVANCED_MET_MIN_STARS, type AdvancedOrderKind } from "./advancedOrdersTuning";
import { orderStagePitzMultiplier } from "./orderBoard";
import type { AdvancedOrdersSaveState } from "./save/advancedOrdersSave";
import { t } from "../i18n";

// ---------------------------------------------------------------------------------------------
// 文面（仮・§9）
// ---------------------------------------------------------------------------------------------

/** リボン（A-22: プレイヤーには何が隠れるかを直接言う。内部名は MEMORY／BAKE のまま）。 */
export const ADVANCED_RIBBON_JA: Readonly<Record<AdvancedOrderKind, string>> = Object.freeze({
  MEMORY: t("advancedOrders.memory.badge"),
  BAKE: t("advancedOrders.noGuide.badge"),
});

/** 客の注文文の置き換え（§9.1）。 */
export const ADVANCED_CUSTOMER_LINE_JA: Readonly<Record<AdvancedOrderKind, string>> = Object.freeze({
  MEMORY: t("advancedOrders.memory.request"),
  BAKE: t("advancedOrders.noGuide.request"),
});

/** 条件行の置き換え（§9.1）。ボーナスは「★3 以上で +40〜」と短く。 */
export const ADVANCED_RULE_JA: Readonly<Record<AdvancedOrderKind, string>> = Object.freeze({
  MEMORY: t("advancedOrders.memory.rule"),
  BAKE: t("advancedOrders.noGuide.rule"),
});

/** 「普通に作る」（§4.4 A・A-6。調理前・何回でも・印だけ外す）。 */
export const ADVANCED_DOWNGRADE_LABEL_JA = t("advancedOrders.declineLabel");

/** 記憶注文の「覚える」画面（§9.2）。 */
export const MEMORY_PREVIEW_NOTE_JA = t("advancedOrders.memory.cannotView");
export const MEMORY_PREVIEW_START_JA = t("advancedOrders.memory.start");
export const MEMORY_TETO_START_JA = t("advancedOrders.memory.stowing");

/** 調理中のミニ見本の「？」の札と、タップしたときの 1 行トースト（§5.1.2）。 */
export const MEMORY_MINI_REFERENCE_LABEL_JA = "？";
export const MEMORY_MINI_REFERENCE_TOAST_JA = t("advancedOrders.memory.recall");
/** 注文カードのレシピ名の横の小さな印（§9.2）。 */
export const MEMORY_NAME_MARK_JA = t("advancedOrders.memory.short");

/** 焼き上級の焼き画面（§9.3）。「目安なし」の印は既存のキャプション行に入れる（行は増やさない）。キャプションは状態を言わない（#419）。 */
export const BAKE_ADVANCED_MARK_JA = t("advancedOrders.noGuide.short");
export const BAKE_ADVANCED_CAPTION_JA = t("advancedOrders.noGuide.bakeHint");
export const BAKE_TETO_START_JA = t("advancedOrders.noGuide.bakeStart");
export const BAKE_TETO_FAILED_JA = t("advancedOrders.noGuide.bakeRetry");

/** 結果画面（§9.4）。 */
export const ADVANCED_RESULT_COMPARE_JA = t("advancedOrders.memory.compare");
export const MEMORY_RESULT_TETO_MET_JA = t("advancedOrders.memory.compareGood");
export const MEMORY_RESULT_TETO_MISSED_JA = t("advancedOrders.memory.compareClose");

/** 解放時の案内（§9.5。出す配線は PR-5 の有効化と一緒に決める。文面だけここに置く）。 */
export const ADVANCED_UNLOCK_TETO_JA =
  t("advancedOrders.intro");

// ---------------------------------------------------------------------------------------------
// ボードのカード
// ---------------------------------------------------------------------------------------------

export interface AdvancedCardView {
  kind: AdvancedOrderKind;
  ribbonJa: string;
  /** 注文文の置き換え。 */
  customerLineJa: string;
  /** 条件行（`🎓 上級：…`）の本文。 */
  ruleJa: string;
  /** 「（★3 以上で +40〜）」の括弧の中身（段階係数込みの最低額）。 */
  bonusHintJa: string;
  /** 報酬欄に添える上級ボーナスの案内（例: `＋上級ボーナス 40〜90（★3以上）`、段階係数込み）。 */
  rewardBonusJa: string;
}

/** 上級ボーナスの最低額（★3 の額 × 注文レシピの段階係数、四捨五入。`evaluateAdvancedCredit` と同じ式）。 */
export function advancedMinBonusPitz(recipeStage: number): number {
  return Math.round(ADVANCED_BONUS_PITZ_BY_STARS[ADVANCED_MET_MIN_STARS - 1] * orderStagePitzMultiplier(recipeStage));
}

/** 上級ボーナスの最大額（★5 の額 × 注文レシピの段階係数、四捨五入。`evaluateAdvancedCredit` と同じ式）。 */
export function advancedMaxBonusPitz(recipeStage: number): number {
  return Math.round(ADVANCED_BONUS_PITZ_BY_STARS[ADVANCED_BONUS_PITZ_BY_STARS.length - 1] * orderStagePitzMultiplier(recipeStage));
}

export function advancedBonusHintJa(recipeStage: number): string {
  return t("advancedOrders.bonusHint", { minStars: ADVANCED_MET_MIN_STARS, pitz: advancedMinBonusPitz(recipeStage) });
}

export function advancedRewardBonusJa(recipeStage: number): string {
  return t("advancedOrders.rewardBonus", {
    min: advancedMinBonusPitz(recipeStage),
    max: advancedMaxBonusPitz(recipeStage),
    minStars: ADVANCED_MET_MIN_STARS,
  });
}

/** ボードの注文 `orderId` の上級のカード表示（印が無い・未知の種類・上級が無効なら `null`）。 */
export function advancedCardView(
  advancedOrders: AdvancedOrdersSaveState | null | undefined,
  orderId: string,
  recipeStage: number,
): AdvancedCardView | null {
  if (!advancedOrders) return null;
  const kind = advancedKindForOrder(advancedOrders, orderId);
  if (kind === null) return null;
  return {
    kind,
    ribbonJa: ADVANCED_RIBBON_JA[kind],
    customerLineJa: ADVANCED_CUSTOMER_LINE_JA[kind],
    ruleJa: ADVANCED_RULE_JA[kind],
    bonusHintJa: advancedBonusHintJa(recipeStage),
    rewardBonusJa: advancedRewardBonusJa(recipeStage),
  };
}

// ---------------------------------------------------------------------------------------------
// 結果画面（§9.4）
// ---------------------------------------------------------------------------------------------

export interface AdvancedResultView {
  kind: AdvancedOrderKind;
  met: boolean;
  /** 上級の行の本文（`🎓` は画面側）。未達でも赤字・警告色にしない。 */
  rowJa: string;
  /** 内訳の行（`上級ボーナス（★4、×1.1）+66 Pitz・評判 +2`）。未達は `null`（行を出さない）。 */
  breakdownLabelJa: string | null;
  breakdownValueJa: string | null;
  /** 記憶注文だけ「見本と比べる」を出す（§9.4・A-18）。 */
  canCompare: boolean;
  tetoLineJa: string | null;
}

function kindShortJa(kind: AdvancedOrderKind): string {
  return kind === "MEMORY" ? t("advancedOrders.kind.memory") : t("advancedOrders.noGuide.short");
}

/** `lastAdvancedCredit` から結果画面の表示を作る。`stars` は精算した★（内訳の行に書く）。 */
export function advancedResultView(credit: AdvancedOrderCredit | null | undefined, stars: number): AdvancedResultView | null {
  if (!credit) return null;
  const short = kindShortJa(credit.kind);
  const rowJa = credit.met
    ? t("advancedOrders.result.met", { short, bonusPitz: credit.bonusPitz, reputation: credit.reputation })
    : t("advancedOrders.result.notMet", { short, minStars: ADVANCED_MET_MIN_STARS });
  const mult = credit.stageMultiplier;
  return {
    kind: credit.kind,
    met: credit.met,
    rowJa,
    breakdownLabelJa: credit.met ? t("advancedOrders.result.breakdownLabel", { stars: Math.max(1, Math.min(5, Math.floor(stars))), mult: mult.toFixed(1) }) : null,
    breakdownValueJa: credit.met ? t("advancedOrders.result.breakdownValue", { bonusPitz: credit.bonusPitz, reputation: credit.reputation }) : null,
    canCompare: credit.kind === "MEMORY",
    tetoLineJa: credit.kind === "MEMORY" ? (credit.met ? MEMORY_RESULT_TETO_MET_JA : MEMORY_RESULT_TETO_MISSED_JA) : null,
  };
}

// ---------------------------------------------------------------------------------------------
// 調理中（§5.1.2・§9.2）
// ---------------------------------------------------------------------------------------------

/**
 * 進行中のラウンドが記憶注文か（見本・ミニ見本・トレイの `×N` を隠す条件）。ボードの注文として始めた記憶注文だけ（`activeAdvanced`）。
 * 特別注文・練習・メニュー開発・自由調理には `activeAdvanced` が付かないので、ここでは種類だけ見る。
 */
export function isBakeAdvancedRound(active: { kind: AdvancedOrderKind } | null | undefined): boolean {
  return !!active && active.kind === "BAKE";
}

export function isMemoryRound(active: { kind: AdvancedOrderKind } | null | undefined): boolean {
  return !!active && active.kind === "MEMORY";
}
