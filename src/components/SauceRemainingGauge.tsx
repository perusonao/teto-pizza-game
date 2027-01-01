import type { CSSProperties } from "react";
import { isLightSauceColor } from "../logic/sauceDisplay";
import { sauceGaugeTargetZone, sauceRemainingFraction } from "../logic/sauceRemaining";
import { t } from "../i18n";

interface SauceRemainingGaugeProps {
  /** Sum of deposits from finished strokes (PizzaStage `committedTotalRef`). */
  committedTotal: number;
  /** Sum of the in-progress stroke's deposits (PizzaStage `pendingTotalRef`). */
  pendingTotal: number;
  /** The selected sauce's own colour (hex). Absent: a neutral track-safe colour. */
  color?: string;
  /**
   * Fraction in [0, 1] of the bar that is still full for this sauce but blocked by the pizza-wide cap. Drawn as a quiet diagonal
   * hatch above the fill, so "this sauce is empty" (no hatch) reads differently from "the pizza reached its total limit" (hatch).
   */
  capBlocked?: number;
  /**
   * #1104 (Codex review): the quantity the Sauce component actually scores -- the sauce that landed INSIDE the dough
   * (`computeSauceMetrics(...).quantity`; overflow past the rim is not counted). The 適量ゾーン highlight reads this when given, so
   * it never lights up for sauce that spilled; absent, it falls back to the dispensed amount (1 - remaining).
   */
  scoredQuantity?: number;
}

/**
 * Issue #489 / #885 P6: standalone, display-only vertical gauge for the sauce left in the
 * current application. Its visible label identifies the resource, while the remaining amount
 * stays non-numeric (a % would read as a score). It is never interactive (`pointer-events:
 * none`). Owner Decision on PR #494: it shows the selected sauce's colour and tells a drained
 * sauce from the pizza-wide limit; the track, ticks, and fill outline keep a pale sauce (olive
 * oil) visible.
 * #1104: a marked band near the bottom is the 適量ゾーン (use the sauce down to it for a full amount score).
 */
export function SauceRemainingGauge({ committedTotal, pendingTotal, color, capBlocked = 0, scoredQuantity }: SauceRemainingGaugeProps) {
  const fraction = sauceRemainingFraction(committedTotal, pendingTotal);
  const now = Math.round(fraction * 100);
  const blocked = Math.round(Math.min(1, Math.max(0, capBlocked)) * 100);
  const capped = blocked > 0;
  // #1104: the 適量ゾーン (remaining-sauce band where the amount scores in full) and whether the fill is inside it.
  const zone = sauceGaugeTargetZone();
  const zoneFrom = Math.round(zone.fromRemaining * 100);
  const zoneTo = Math.round(zone.toRemaining * 100);
  const measured = scoredQuantity !== undefined && Number.isFinite(scoredQuantity) ? 1 - Math.min(1, Math.max(0, scoredQuantity)) : fraction;
  const inZone = measured >= zone.fromRemaining - 1e-9 && measured <= zone.toRemaining + 1e-9;
  return (
    <div className="sauce-remaining-gauge-group">
      <span className="sauce-remaining-gauge__label" aria-hidden="true">
        {t("commonUi.sauceGauge.label")}
      </span>
      <div
        className="sauce-remaining-gauge"
        role="meter"
        aria-label={t("commonUi.sauceGauge.aria")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={now}
        aria-valuetext={capped ? (now === 0 ? t("commonUi.sauceGauge.capReached") : t("commonUi.sauceGauge.capped", { now })) : undefined}
        data-in-zone={inZone ? "true" : undefined}
        data-empty={fraction === 0 ? "true" : undefined}
        data-limit={capped ? "total" : undefined}
        data-light-sauce={isLightSauceColor(color) ? "true" : undefined}
        style={color ? ({ "--sauce-gauge-color": color } as CSSProperties) : undefined}
      >
        <div className="sauce-remaining-gauge__fill" style={{ height: `${now}%` }} />
        {capped && <div className="sauce-remaining-gauge__cap" style={{ height: `${blocked}%` }} />}
        <div
          className="sauce-remaining-gauge__zone"
          data-testid="sauce-gauge-zone"
          aria-hidden="true"
          style={{ bottom: `${zoneFrom}%`, height: `${Math.max(0, zoneTo - zoneFrom)}%` }}
        />
      </div>

    </div>
  );
}
