/**
 * 常連 1.0 PR-3 — 画面に出す値を作る純関数（docs/design/TETO_REGULARS-SYSTEM_1.0_DESIGN_2026-12-06.md §5.1〜§5.3）。
 *
 * 画面（OrderBoardScreen・ResultPanel）は、ここが返す値をそのまま描く。数値の計算（満足度・節目・リクエスト）は
 * ./regulars.ts と ./regularsTuning.ts が持ち、ここでは「見せ方」だけを決める。`regulars` が無い（フラグ OFF）ときは何も作らない。
 */
import { ORDER_CUSTOMERS, type OrderCustomerKey } from "../data/orderCustomers";
import { milestoneLineFor, reactionLineFor, requestLineFor } from "../data/regularProfiles";
import type { OrderBoard } from "./orderBoard";
import {
  canDeclineOrder,
  ordersUntilDecline,
  regularForRecipe,
  regularHeartLevel,
  regularRecordOf,
  requestForOrder,
  requestRewardPitz,
  type RegularServiceCredit,
} from "./regulars";
import { MILESTONES, REQUEST_REWARD, SATISFACTION_REQUEST_BONUS } from "./regularsTuning";
import type { RegularsSaveState } from "./save/regularsSave";
import { t } from "../i18n";

/** カードの「はじめて」ラベルを出す条件: その常連の注文をまだ 1 度も提供していない。 */
export interface BoardCardRegularView {
  customerKey: OrderCustomerKey;
  /** ハートの段階 0..4（届いた節目の最高。下がらない）。 */
  hearts: number;
  /** まだ提供したことがない（ハートの代わりに「はじめて」）。 */
  firstTime: boolean;
  /** ボードの注文がリクエスト（こだわり注文）なら、その文面の番号。 */
  requestLine: number | null;
}

export function boardCardRegularView(regulars: RegularsSaveState, orderId: string, recipeId: string): BoardCardRegularView | null {
  const key = regularForRecipe(recipeId);
  if (key === null) return null;
  const record = regularRecordOf(regulars, key);
  const request = requestForOrder(regulars, orderId);
  return {
    customerKey: key,
    hearts: regularHeartLevel(record),
    firstTime: record.served === 0,
    requestLine: request && request.customer === key ? request.line : null,
  };
}

/** ボード上部の「断れる」表示と、断るボタンの状態。 */
export interface BoardDeclineView {
  /** 通常の注文を断れるか（リクエストは常に断れる）。 */
  canDeclineOrder: boolean;
  /** 権利が戻るまであと何件提供するか（権利があれば 0）。 */
  ordersUntil: number;
  /** 「断れる：1」の数（0 または 1。貯めは 1 回）。 */
  charges: 0 | 1;
}

export function boardDeclineView(regulars: RegularsSaveState): BoardDeclineView {
  const can = canDeclineOrder(regulars);
  return { canDeclineOrder: can, ordersUntil: ordersUntilDecline(regulars), charges: can ? 1 : 0 };
}

/** 権利が無いときに断るを押した案内（トースト 1 行）。 */
export function declineUnavailableMessageJa(ordersUntil: number): string {
  return t("stateCopy.regularsView.declineUnavailable", { n: Math.max(1, ordersUntil) });
}

/** 断る確認ダイアログの文面（D-20: 1 回確認する）。 */
export function declineConfirmMessageJa(input: { isRequest: boolean; customerNameJa: string }): string {
  return input.isRequest
    ? t("stateCopy.regularsView.declineConfirmRequest", { name: input.customerNameJa })
    : t("stateCopy.regularsView.declineConfirmOrder", { name: input.customerNameJa });
}

/** リクエストカードの注文文。 */
export function requestCardLineJa(customerKey: OrderCustomerKey, line: number, pizzaNameJa: string): string {
  return requestLineFor(customerKey, line, pizzaNameJa);
}

/** リクエストカードの依頼行の報酬部分（成功で +Pitz・評判・満足度）。 */
export function requestRewardLabelJa(recipeStage: number): string {
  return t("stateCopy.regularsView.requestReward", { pitz: requestRewardPitz(recipeStage), reputation: REQUEST_REWARD.reputation, satisfaction: SATISFACTION_REQUEST_BONUS });
}

// ---------------------------------------------------------------------------------------------
// 結果画面（§5.3）
// ---------------------------------------------------------------------------------------------

export interface ResultRegularMilestoneView {
  level: number;
  nameJa: string;
  reputation: number;
  pitz: number;
  lineJa: string;
}

export interface ResultRegularView {
  customerKey: OrderCustomerKey;
  nameJa: string;
  /** 客のひとこと（★の帯・提供回数で巡回）。 */
  lineJa: string;
  /** 満足度の増減（上限・下限で丸めた実際の差）。0 のときは増減を出さない。 */
  change: number;
  /** 次の節目までの残り（最後の節目に届いていれば null）。 */
  untilNext: { nameJa: string; remaining: number } | null;
  /** このラウンドで初めて届いた節目（複数同時もある。最高のものを先頭にせず、番号順）。 */
  milestones: readonly ResultRegularMilestoneView[];
  /** リクエストだったときの結果。 */
  request: { met: boolean } | null;
}

/**
 * 結果画面の 1 行・節目・依頼の表示用の値。`credit` はそのラウンドの `lastRegularCredit`、`stars` はそのラウンドの★、
 * `servedAfter` は提供後のその常連の提供回数（文面の巡回に使う）、`reachedLevels` は提供後のその常連の節目の台帳（`ms`）。
 */
export function resultRegularView(
  credit: RegularServiceCredit,
  stars: number,
  servedAfter: number,
  reachedLevels: readonly number[],
): ResultRegularView {
  // 次の節目: 台帳にまだ無い最初の節目（#1152 Codex 指摘）。満足度が閾値を割っても届いた節目は下がらず（`regularHeartLevel`）、
  // 二度と払われない（`newlyReachedMilestones`）ので、届いた節目を「次」として出さない。全部届いていれば null。
  const upcoming = MILESTONES.find((m) => !reachedLevels.includes(m.level)) ?? null;
  return {
    customerKey: credit.customerKey,
    nameJa: ORDER_CUSTOMERS.find((c) => c.key === credit.customerKey)?.nameJa ?? "",
    lineJa: reactionLineFor(credit.customerKey, stars, servedAfter),
    change: credit.after - credit.before,
    untilNext: upcoming ? { nameJa: upcoming.nameJa, remaining: Math.max(0, upcoming.at - credit.after) } : null,
    milestones: credit.milestones.map((m) => {
      const def = MILESTONES.find((d) => d.level === m.level)!;
      return { level: m.level, nameJa: def.nameJa, reputation: m.reputation, pitz: m.pitz, lineJa: milestoneLineFor(credit.customerKey, m.level) };
    }),
    request: credit.request ? { met: credit.request.met } : null,
  };
}

/** ボード上のリクエストのカードがあるか（テスト・表示の補助）。 */
export function boardHasRequest(regulars: RegularsSaveState, board: OrderBoard | null): boolean {
  return !!board && board.orders.some((o) => requestForOrder(regulars, o.id) !== null);
}
