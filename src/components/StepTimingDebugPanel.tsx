import { STEP_LABEL } from "../data/makingStepLabels";
import type { StepTimingRow } from "../logic/cookingTimingDisplay";
import { UiIcon } from "./UiIcon";

interface StepTimingDebugPanelProps {
  rows: readonly StepTimingRow[];
  /** `cookingTiming.completedMs`: the time up to 「焼く！」 (BAKE and the post-bake steps are not in it). */
  prepareTotalMs: number | null;
}

function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)}秒`;
}

/**
 * Issue #886: the already-measured per-step times (`cookingTiming.perStepElapsedMs`) in seconds, for reading a real play
 * session's tempo. Development only, the same gate as `AdvancedOrdersDebugPanel`: DEV / Preview build AND `?debug=1`.
 * A production build never renders it. Unlike the player-facing time detail it also shows on a failed pizza.
 */
export function StepTimingDebugPanel({ rows, prepareTotalMs }: StepTimingDebugPanelProps) {
  if (!(import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE)) return null;
  if (typeof window === "undefined" || new URLSearchParams(window.location.search).get("debug") !== "1") return null;
  if (rows.length === 0) return null;
  return (
    <div className="cut-debug-panel" data-testid="step-timing-debug-panel">
      <p className="cut-debug-panel__heading">
        <UiIcon name="stopwatch" size="text" /> 工程ごとの秒数（開発用）
      </p>
      {prepareTotalMs !== null && <p className="cut-debug-panel__total">焼く前の合計: {seconds(prepareTotalMs)}</p>}
      <div className="cut-debug-panel__row">
        {rows.map((row) => (
          <span key={row.step} className="cut-debug-panel__chip" data-step={row.step}>
            {STEP_LABEL[row.step]} {seconds(row.elapsedMs)}
          </span>
        ))}
      </div>
    </div>
  );
}
