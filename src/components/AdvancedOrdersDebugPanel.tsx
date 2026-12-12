import { advancedStatsRows, formatRate } from "../state/advancedOrdersStats";
import type { AdvancedOrdersSaveState } from "../state/save/advancedOrdersSave";

/**
 * 上級注文 1.0 PR-5（設計書 §6.5-3）: 記録（`stats`）の一覧。Owner の実機プレイの後に数字を読むための開発用表示。
 * Preview／DEV ビルドで URL に `?debug=1` があるときだけ出る（`ScoringV2DebugPanel` と同じ作り）。本番ビルドでは
 * `import.meta.env.DEV || VITE_PREVIEW_MODE` が静的に false なので、描画ごと除去される。`advancedOrders` が無い（フラグ OFF）なら何も出さない。
 */
export function isAdvancedDebugQueryOn(search: string): boolean {
  return new URLSearchParams(search).get("debug") === "1";
}

export function AdvancedOrdersDebugPanel({ advancedOrders }: { advancedOrders: AdvancedOrdersSaveState | null | undefined }) {
  if (!(import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE)) return null;
  if (!advancedOrders) return null;
  if (typeof window === "undefined" || !isAdvancedDebugQueryOn(window.location.search)) return null;
  const rows = advancedStatsRows(advancedOrders);
  return (
    <div className="advanced-debug-panel" data-testid="advanced-debug-panel">
      <p className="advanced-debug-panel__heading">🧪 上級注文 stats（開発用）</p>
      <table className="advanced-debug-panel__table">
        <thead>
          <tr>
            <th>種類</th>
            <th>出た</th>
            <th>挑戦</th>
            <th>普通に</th>
            <th>提供</th>
            <th>達成</th>
            <th>失敗</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.kind} data-kind={r.kind}>
              <th>{r.kind === "MEMORY" ? "記憶" : "焼き"}</th>
              <td>{r.stats.offered}</td>
              <td>{r.stats.taken}</td>
              <td>{r.stats.downgraded}</td>
              <td>{r.stats.served}</td>
              <td>{r.stats.met}</td>
              <td>{r.stats.failed}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="advanced-debug-panel__rates">
        {rows.map((r) => (
          <span key={r.kind} data-testid={`advanced-debug-rates-${r.kind}`}>
            {r.kind === "MEMORY" ? "記憶" : "焼き"}: 普通に戻した {formatRate(r.downgradeRate)}・失敗 {formatRate(r.failRate)}・達成 {formatRate(r.metRate)}
          </span>
        ))}
      </p>
    </div>
  );
}
