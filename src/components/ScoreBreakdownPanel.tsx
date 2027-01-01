import { useId, type Ref } from "react";
import type { BreakdownBar } from "../logic/resultBreakdownSections";
import { buildWeakestAxisAdvice } from "../logic/weakestAxisAdvice";
import "./ScoreBreakdownPanel.css";
import { UiIcon, type UiIconName } from "./UiIcon";
import { t } from "../i18n";

/**
 * Issue #956 (PR-1): reusable always-visible 「点数の内訳」 panel for result screens.
 *
 * Renders the bar rows produced by `buildResultBreakdownSections` ("total" section) without recomputing any score.
 * Under Scoring 2.0, each axis is a 0–100 component score that does NOT sum to the total, so values are displayed
 * without a denominator alongside 「各 100 点満点」 (design doc §6.2; Owner decision O-10 keeps current 2.0 labels).
 * Scoring 3.0 weights (30/25/25/20) and the CUT bonus row belong to PR-5 and are intentionally out of scope here.
 */

export const SCORE_BREAKDOWN_PANEL_TITLE_JA = t("commonUi.scoreBreakdown.title");
export const SCORE_BREAKDOWN_PANEL_SUBTITLE_V2_JA = t("commonUi.scoreBreakdown.subtitleV2");
/** Scoring 3.0 (#1128): the axes carry their own points out of the 100-point total. */
export const SCORE_BREAKDOWN_PANEL_SUBTITLE_V3_JA = t("commonUi.scoreBreakdown.subtitleV3");
export const SCORE_BREAKDOWN_PANEL_DETAILS_LABEL_JA = t("commonUi.scoreBreakdown.detailsLabel");

/** Axis icons aligned with the design doc §6.1 & mock (🍅 / 🫓 / 🍕 / ▦ / 🔥 -> dedicated UiIcon SVGs, Issue #1134). */
const SCORE_BREAKDOWN_AXIS_ICONS: Readonly<Record<string, UiIconName>> = {
  sauce: "tomato",
  dough: "dough",
  count: "pizza",
  layout: "grid",
  ingredients: "pizza",
  placement: "grid",
  bake: "flame",
};

function clampComponentScore(raw: number): number {
  if (!Number.isFinite(raw)) return 0;
  return Math.max(0, Math.min(100, Math.round(raw)));
}

export interface ScoreBreakdownPanelProps {
  /** Axis bar rows from `buildResultBreakdownSections` ("total" section). */
  readonly bars: readonly BreakdownBar[];
  /** Always-visible notes rendered at the bottom of the panel (e.g. `quantityNoteJa`). */
  readonly notesJa?: readonly string[];
  /** Panel heading. Defaults to 「点数の内訳」. */
  readonly titleJa?: string;
  /** Small caption beside the heading. Defaults to 「各 100 点満点」 (Scoring 2.0); pass `null` to omit. */
  readonly subtitleJa?: string | null;
  /** Opens the detail modal when provided; omits the top-right 「📊 くわしく」 button when undefined. */
  readonly onOpenDetails?: () => void;
  /** Forwarded to the 「📊 くわしく」 button so callers can restore focus after closing the modal. */
  readonly detailsButtonRef?: Ref<HTMLButtonElement>;
  /** Optional extra CSS class on the root element. */
  readonly className?: string;
}

export function ScoreBreakdownPanel({
  bars,
  notesJa,
  titleJa = SCORE_BREAKDOWN_PANEL_TITLE_JA,
  subtitleJa: subtitleProp,
  onOpenDetails,
  detailsButtonRef,
  className = "",
}: ScoreBreakdownPanelProps) {
  const titleId = useId();
  if (bars.length === 0) return null;
  const hasPoints = bars.some((bar) => bar.maxPoints !== undefined);
  const hasDeduction = bars.some((bar) => bar.deduction);
  const subtitleJa =
    subtitleProp !== undefined ? subtitleProp : hasPoints ? SCORE_BREAKDOWN_PANEL_SUBTITLE_V3_JA : SCORE_BREAKDOWN_PANEL_SUBTITLE_V2_JA;

  const visibleNotes = (notesJa ?? []).filter((note) => note.trim().length > 0);
  const cutReason = bars.find((bar) => bar.deduction && bar.reasonJa)?.reasonJa ?? null;
  const weakestAdvice = buildWeakestAxisAdvice(bars);

  return (
    <section
      className={`score-breakdown-panel${hasDeduction ? " score-breakdown-panel--deduction" : ""}${cutReason ? " score-breakdown-panel--has-cut-reason" : ""}${weakestAdvice ? " score-breakdown-panel--has-advice" : ""}${className ? ` ${className}` : ""}`}
      aria-labelledby={titleId}
      data-testid="score-breakdown-panel"
    >
      <div className="score-breakdown-panel__header">
        <div className="score-breakdown-panel__heading">
          <h3 id={titleId} className="score-breakdown-panel__title">
            {titleJa}
          </h3>
          {subtitleJa && <span className="score-breakdown-panel__subtitle">{subtitleJa}</span>}
        </div>
        {onOpenDetails && (
          <button
            ref={detailsButtonRef}
            type="button"
            className="score-breakdown-panel__details-btn"
            aria-haspopup="dialog"
            onClick={onOpenDetails}
            data-testid="score-breakdown-panel-details-btn"
          >
            <UiIcon name="chart" size="text" /> {SCORE_BREAKDOWN_PANEL_DETAILS_LABEL_JA}
          </button>
        )}
      </div>

      <ul className="score-breakdown-panel__rows">
        {bars.map((bar) => {
          const icon = SCORE_BREAKDOWN_AXIS_ICONS[bar.key];
          const scoreValue = clampComponentScore(bar.value);
          const shownJa = bar.deduction
            ? bar.points
              ? `−${bar.points}`
              : "0"
            : bar.maxPoints !== undefined
              ? `${bar.points}/${bar.maxPoints}`
              : String(scoreValue);
          return (
            <li
              key={bar.key}
              className={`score-breakdown-panel__row${bar.deduction ? " score-breakdown-panel__row--deduction" : ""}`}
              data-bar={bar.key}
            >
              <span className="score-breakdown-panel__label">
                {icon && (
                  <span className="score-breakdown-panel__icon" aria-hidden="true">
                    <UiIcon name={icon} size="text" />
                  </span>
                )}
                <span className="score-breakdown-panel__label-text">{bar.labelJa}</span>
              </span>
              <div
                className="score-breakdown-panel__track"
                role="progressbar"
                aria-label={bar.labelJa}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={scoreValue}
              >
                <div className="score-breakdown-panel__fill" style={{ width: `${scoreValue}%` }} />
              </div>
              <span className="score-breakdown-panel__value" data-testid={`score-breakdown-value-${bar.key}`}>
                {shownJa}
              </span>
            </li>
          );
        })}
      </ul>

      {cutReason && (
        <p className="score-breakdown-panel__cut-reason" data-testid="cut-deduction-reason">
          {cutReason}
        </p>
      )}

      {weakestAdvice && (
        <p
          className="score-breakdown-panel__advice"
          data-testid="score-breakdown-advice"
          data-advice-axis={weakestAdvice.axisKey}
        >
          <UiIcon name="bulb" size="text" /> {weakestAdvice.textJa}
        </p>
      )}

      {visibleNotes.length > 0 && (
        <div className="score-breakdown-panel__notes" data-testid="score-breakdown-panel-notes">
          {visibleNotes.map((note, index) => (
            <p key={`${index}-${note}`} className="score-breakdown-panel__note">
              {note}
            </p>
          ))}
        </div>
      )}
    </section>
  );
}
