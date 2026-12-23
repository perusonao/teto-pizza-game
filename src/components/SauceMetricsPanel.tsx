import { UiIcon } from "./UiIcon";
import { useState } from "react";
import type { ReferenceSauce } from "../data/referencePizza";
import type { SauceMetrics } from "../logic/sauceField";
import type { SauceReferenceShadowScore } from "../logic/referenceScoring";
import type { PieceReferenceMetrics } from "../logic/referenceMatching";
import {
  deriveSauceLiveMessage,
  evaluateSauceForPlayer,
  SAUCE_TIER_SYMBOL,
  type SauceTier,
} from "../logic/sauceEvaluation";
import { t } from "../i18n";

interface SauceMetricsPanelProps {
  metrics: SauceMetrics;
  shadowScore: SauceReferenceShadowScore;
  /** Human Feel Fix 2: the player-facing 広さ/均一さ/ふち tiers and the live message are both
   *  derived from `metrics` against this target (see ../logic/sauceEvaluation.ts). */
  reference: ReferenceSauce;
  /** Human Feel Fix 2 brief section 4: the live message shows only *while painting* --
   *  App.tsx derives this from whether a dispense session currently has any buffered
   *  deposits (`pendingSauceDeposits.length > 0`), the same signal that already drives the
   *  live-updating `metrics` themselves. */
  isDispensing?: boolean;
  pieceMetrics?: readonly PieceReferenceMetrics[];
}

function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

/** Preview builds show the raw metrics only when the URL carries `?debug=1`. */
function isDebugQueryOn(): boolean {
  return new URLSearchParams(window.location.search).get("debug") === "1";
}

function TierValue({ tier }: { tier: SauceTier }) {
  return (
    <strong className={`sauce-metrics-panel__tier sauce-metrics-panel__tier--${tier}`}>
      {SAUCE_TIER_SYMBOL[tier]}
    </strong>
  );
}

/**
 * Human Feel Fix 2 (Sauce Painting Visual/Scoring Discoverability): the player-facing part of
 * this panel is now three tiers -- 広さ/均一さ/ふち (../logic/sauceEvaluation.ts) -- plus a
 * short live message while painting. The original Quantity/Coverage/Evenness/Overflow
 * percentages (plus the shadow-similarity readout) move into the same "開発用" expandable
 * detail the shadow score already lived behind, rather than being deleted -- still there for
 * debugging, just no longer what a player sees by default.
 *
 * Everything here remains explicitly shadow/QA-facing in the sense that follows
 * ../logic/referenceScoring.ts's file header: none of it is the player's actual ★ score.
 * Shown only during Margherita FREE PREPARE (App.tsx's `referenceModeEnabled`).
 */
export function SauceMetricsPanel({
  metrics,
  shadowScore,
  reference,
  isDispensing = false,
  pieceMetrics = [],
}: SauceMetricsPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const evaluation = evaluateSauceForPlayer(metrics, reference);
  const liveMessage = isDispensing ? deriveSauceLiveMessage(metrics, reference) : null;
  const showDebugMetrics = import.meta.env.VITE_PREVIEW_MODE && isDebugQueryOn();

  return (
    <div className="sauce-metrics-panel">
      <div className="sauce-metrics-panel__player-row">
        <span className="sauce-metrics-panel__player-heading">{t("sauceMetrics.title")}</span>
        <span className="sauce-metrics-panel__player-chip">
          {t("sauceMetrics.area")} <TierValue tier={evaluation.coverageTier} />
        </span>
        <span className="sauce-metrics-panel__player-chip">
          {t("sauceMetrics.evenness")} <TierValue tier={evaluation.evennessTier} />
        </span>
        <span className="sauce-metrics-panel__player-chip">
          {t("sauceMetrics.edge")} <TierValue tier={evaluation.edgeTier} />
        </span>
      </div>

      {/* Exactly one short line, replaced wholesale every render -- never stacked with a
          previous message (brief section 4: "常時文章を大量表示せず、短い1メッセージのみ").
          DM-3R-0 (Issue #245): the line is always laid out (empty and aria-hidden while not
          painting) so the panel never grows mid-stroke -- it used to push the pizza up and
          shrink it under the player's finger the moment painting started. The Preview-only
          toggle below shares this line instead of adding one of its own. */}
      <div className="sauce-metrics-panel__live-row">
        <p
          className="sauce-metrics-panel__live-message"
          aria-hidden={liveMessage ? undefined : true}
        >
          {liveMessage ?? "\u00a0"}
        </p>

        {/* Phase 4A-1B.1 Fix C: the toggle and its raw/debug detail below require Preview + ?debug=1 --
            import.meta.env.VITE_PREVIEW_MODE is the project's existing Preview/Production SSOT
            (see PreviewBadge.tsx, persistence.ts's SAVE_STORAGE_KEY), statically false in a
            production `vite build` so Vite dead-code-eliminates this whole subtree there. The
            player-facing 広さ/均一さ/ふち row and live message above are never gated -- only
            this internal-numbers block is. */}
        {showDebugMetrics && (
          <button
            type="button"
            className="sauce-metrics-panel__toggle"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            aria-label={t("sauceMetrics.protoAria")}
          >
            <UiIcon name="flask" size="text" /> {t("sauceMetrics.dev")} {expanded ? "▴" : "▾"}
          </button>
        )}
      </div>

      {showDebugMetrics && (
        <>
          {expanded && (
            <div className="sauce-metrics-panel__detail">
              <p className="sauce-metrics-panel__detail-note">
                {t("sauceMetrics.devNote")}
              </p>
              <div className="sauce-metrics-panel__row">
                <span className="sauce-metrics-panel__chip">
                  {t("sauceMetrics.amount")} <strong>{percent(metrics.quantity)}</strong>
                </span>
                <span className="sauce-metrics-panel__chip">
                  {t("sauceMetrics.coverage")} <strong>{percent(metrics.coverage)}</strong>
                </span>
                <span className="sauce-metrics-panel__chip">
                  {t("sauceMetrics.uniformity")} <strong>{percent(metrics.evenness)}</strong>
                </span>
                <span
                  className={`sauce-metrics-panel__chip ${
                    metrics.overflowRatio > 0 ? "sauce-metrics-panel__chip--warn" : ""
                  }`}
                >
                  {t("sauceMetrics.overflow")} <strong>{percent(metrics.overflowRatio)}</strong>
                </span>
                <span
                  className={`sauce-metrics-panel__chip ${
                    metrics.edgeRatio > 0 ? "sauce-metrics-panel__chip--warn" : ""
                  }`}
                >
                  {t("sauceMetrics.edgeAmount")} <strong>{percent(metrics.edgeRatio)}</strong>
                </span>
              </div>
              <div className="sauce-metrics-panel__row">
                <span className="sauce-metrics-panel__chip">
                  {t("sauceMetrics.amountSim")} <strong>{percent(shadowScore.quantitySimilarity)}</strong>
                </span>
                <span className="sauce-metrics-panel__chip">
                  {t("sauceMetrics.areaSim")} <strong>{percent(shadowScore.coverageSimilarity)}</strong>
                </span>
                <span className="sauce-metrics-panel__chip">
                  {t("sauceMetrics.total")} <strong>{percent(shadowScore.overall)}</strong>
                </span>
              </div>
              {pieceMetrics.map((piece) => (
                <div className="sauce-metrics-panel__row" key={piece.ingredientId}>
                  <span className="sauce-metrics-panel__chip">
                    {piece.ingredientId === "mozzarella" ? t("sauceMetrics.mozzarella") : t("sauceMetrics.basil")} {t("sauceMetrics.count")}{" "}
                    <strong>{piece.playerCount}/{piece.targetCount}</strong>
                  </span>
                  <span className="sauce-metrics-panel__chip">
                    {t("sauceMetrics.amountSim")} <strong>{percent(piece.quantitySimilarity)}</strong>
                  </span>
                  <span className="sauce-metrics-panel__chip">
                    {t("sauceMetrics.placementSim")}{" "}
                    <strong>
                      {piece.placementSimilarity === null ? t("sauceMetrics.unrated") : percent(piece.placementSimilarity)}
                    </strong>
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
