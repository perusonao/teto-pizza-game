/**
 * 上級注文 1.0 PR-5（設計書 §6.5-3・§6.5-4）: 記録（`advancedOrders.stats`）を、Owner が実機プレイの後に読む一覧にする純関数。
 * Preview／DEV のデバッグ表示（`../components/AdvancedOrdersDebugPanel.tsx`）が使う。評価は面白さが正で、数字は判断材料（§6.5-4）。
 */
import { ADVANCED_ORDER_KINDS, type AdvancedOrderKind } from "./advancedOrdersTuning";
import type { AdvancedKindStats, AdvancedOrdersSaveState } from "./save/advancedOrdersSave";

export interface AdvancedStatsRow {
  kind: AdvancedOrderKind;
  stats: AdvancedKindStats;
  /** 普通に戻した割合 = 普通に戻した ÷ (挑戦した + 普通に戻した)。選んだ回数が 0 なら null。半分以上なら報酬が弱いか難しすぎる（§6.5-4）。 */
  downgradeRate: number | null;
  /** 失敗（Completion Gate）の割合 = 失敗 ÷ 挑戦した。0 なら null。通常注文との差を見る（焼き上級が大きく違えば §5.2.3 の案 B）。 */
  failRate: number | null;
  /** 達成率 = 達成 ÷ 提供した。0 なら null。 */
  metRate: number | null;
}

function ratio(n: number, d: number): number | null {
  return d > 0 ? n / d : null;
}

export function advancedStatsRows(state: AdvancedOrdersSaveState): AdvancedStatsRow[] {
  return ADVANCED_ORDER_KINDS.map((kind) => {
    const s = state.stats[kind];
    return {
      kind,
      stats: s,
      downgradeRate: ratio(s.downgraded, s.taken + s.downgraded),
      failRate: ratio(s.failed, s.taken),
      metRate: ratio(s.met, s.served),
    };
  });
}

/** 割合を `50%` の形に（null は `-`）。 */
export function formatRate(rate: number | null): string {
  return rate === null ? "-" : `${Math.round(rate * 100)}%`;
}

/** `?debug=1` が付いているか（stats のデバッグ表示を出す条件。Preview／DEV の `ScoringV2DebugPanel` と同じ）。 */
export function isAdvancedDebugQueryOn(search: string): boolean {
  return new URLSearchParams(search).get("debug") === "1";
}
