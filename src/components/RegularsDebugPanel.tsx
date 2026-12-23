import { UiIcon } from "./UiIcon";
import { regularsStatsView, isRegularsDebugQueryOn } from "../state/regularsStats";
import type { RegularsSaveState } from "../state/save/regularsSave";

/**
 * 常連 1.0 PR-5（設計書 §6.6-6）: 常連の状態の一覧（10 人の満足度・提供・節目・リクエスト、全体の待ち・断る・ボードのリクエスト）。
 * Owner の実機プレイの後に数字を読むための開発用表示。Preview／DEV ビルドで URL に `?debug=1` があるときだけ出る。本番ビルドでは
 * `import.meta.env.DEV || VITE_PREVIEW_MODE` が静的に false なので、描画ごと除去される。`regulars` が無い（フラグ OFF）なら何も出さない。
 */
export function RegularsDebugPanel({ regulars }: { regulars: RegularsSaveState | null | undefined }) {
  if (!(import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE)) return null;
  if (!regulars) return null;
  if (typeof window === "undefined" || !isRegularsDebugQueryOn(window.location.search)) return null;
  const view = regularsStatsView(regulars);
  return (
    <div className="regulars-debug-panel" data-testid="regulars-debug-panel">
      <p className="regulars-debug-panel__heading"><UiIcon name="flask" size="text" /> 常連 stats（開発用）</p>
      <p className="regulars-debug-panel__globals" data-testid="regulars-debug-globals">
        ボード提供 {view.boardServed}・リクエストの間隔 あと{view.requestGapOrders}・断る あと{view.declineOrders}・ボードのリクエスト{" "}
        {view.activeRequests.length === 0 ? "なし" : view.activeRequests.map((q) => `${q.nameJa}(${q.orderId})`).join("、")}
      </p>
      <table className="regulars-debug-panel__table">
        <thead>
          <tr>
            <th>常連</th>
            <th>満足</th>
            <th>提供</th>
            <th>節目</th>
            <th>依頼</th>
            <th>待ち</th>
          </tr>
        </thead>
        <tbody>
          {view.rows.map((r) => (
            <tr key={r.key} data-regular={r.key}>
              <th>{r.nameJa}</th>
              <td>{r.satisfaction}</td>
              <td>{r.served}</td>
              <td>{r.milestones}</td>
              <td>{r.requests}</td>
              <td>{r.requestWaitOrders}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
