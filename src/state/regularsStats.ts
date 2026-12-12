/**
 * 常連 1.0 PR-5（設計書 §6.6-6）: 常連の状態（`regulars`）を、Owner が実機プレイの後に読む一覧にする純関数。
 * Preview／DEV のデバッグ表示（`../components/RegularsDebugPanel.tsx`）が使う。読み取り専用で、何も変えない。
 */
import { ordersUntilDecline, REGULARS, regularRecordOf, activeKodawariRequests } from "./regulars";
import { REQUEST_GLOBAL_GAP } from "./regularsTuning";
import type { RegularsSaveState } from "./save/regularsSave";

export interface RegularsStatsRow {
  key: string;
  nameJa: string;
  satisfaction: number;
  served: number;
  /** 届いた節目の数 0..4。 */
  milestones: number;
  /** 完了したリクエストの数。 */
  requests: number;
  /** この常連のリクエストの待ちが明けるまで、あと何件ボードの注文を提供する必要があるか（明けていれば 0）。 */
  requestWaitOrders: number;
}

export interface RegularsStatsView {
  rows: readonly RegularsStatsRow[];
  boardServed: number;
  /** 全体の間隔（リクエストが終わってから次まで）が明けるまで、あと何件か（明けていれば 0）。 */
  requestGapOrders: number;
  /** 通常の注文を断る権利が戻るまで、あと何件か（権利があれば 0）。 */
  declineOrders: number;
  /** いまボードにあるリクエスト（常連名と注文 id）。 */
  activeRequests: readonly { nameJa: string; orderId: string }[];
  /** 全体の間隔の設定値（表示の注記用）。 */
  globalGapSetting: number;
}

export function regularsStatsView(state: RegularsSaveState): RegularsStatsView {
  const rows = REGULARS.map((r) => {
    const rec = regularRecordOf(state, r.key);
    return {
      key: r.key,
      nameJa: r.nameJa,
      satisfaction: rec.sat,
      served: rec.served,
      milestones: rec.ms.length,
      requests: rec.req,
      requestWaitOrders: Math.max(0, rec.reqAt - state.boardServed),
    };
  });
  const nameOf = new Map(REGULARS.map((r) => [r.key as string, r.nameJa]));
  return {
    rows,
    boardServed: state.boardServed,
    requestGapOrders: Math.max(0, state.reqGapAt - state.boardServed),
    declineOrders: ordersUntilDecline(state),
    activeRequests: activeKodawariRequests(state).map((q) => ({ nameJa: nameOf.get(q.customer) ?? q.customer, orderId: q.orderId })),
    globalGapSetting: REQUEST_GLOBAL_GAP,
  };
}

/** `?debug=1` が付いているか（Preview／DEV のデバッグ表示を出す条件。`ScoringV2DebugPanel` と同じ）。 */
export function isRegularsDebugQueryOn(search: string): boolean {
  return new URLSearchParams(search).get("debug") === "1";
}
