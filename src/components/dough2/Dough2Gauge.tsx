import { useSyncExternalStore } from "react";
import "./dough2.css";
import { dough2ReadoutStore } from "../../logic/dough2/dough2Session";
import {
  SIZE_BAR_GOAL,
  coverageWord,
  cornersWord,
  roundnessWord,
  sizeBarFill,
  sizeWord,
  unitBarFill,
} from "../../logic/dough2/dough2Readout";
import { t } from "../../i18n";
import { UiIcon } from "../UiIcon";

/**
 * Dough Shaping 2.0 (design §6.3, Q7): the DOUGH dock's live gauges -- two bars with a word each, never a number. Round: 大きさ (with
 * the completion tick, Q3) and 丸さ (it lights up while a gather works on it, with ↑ once the dough got rounder:
 * finding c). Square: 四すみ and 広がり. Reads the stage's read-out store, so it follows the finger.
 */
export function Dough2Gauge() {
  const r = useSyncExternalStore(dough2ReadoutStore.subscribe, dough2ReadoutStore.get, dough2ReadoutStore.get);
  if (!r.active) return null;
  return (
    <div className="dough2-gauge" data-testid="dough2-gauge">
      {r.square ? (
        <>
          <Bar label={t("referencePreview.gauge.corners")} fill={unitBarFill(r.cornerReach)} word={cornersWord(r.cornersReached)} />
          <Bar label={t("referencePreview.gauge.coverage")} fill={unitBarFill(r.coverage)} word={coverageWord(r.coverage)} live={r.holding} />
        </>
      ) : (
        <>
          <Bar label={t("referencePreview.gauge.size")} fill={sizeBarFill(r.size)} goal={SIZE_BAR_GOAL} word={sizeWord(r.size)} live={r.holding} />
          <Bar label={t("referencePreview.gauge.roundness")} fill={unitBarFill(r.roundness)} word={roundnessWord(r.roundness)} live={r.gathering || r.roundnessUp} up={r.roundnessUp} />
        </>
      )}
    </div>
  );
}

/** Finding c: `live` -- a gather is working on this gauge right now (it glows); `up` -- that gather has made it better (↑). */
function Bar({ label, fill, goal, word, live = false, up = false }: { label: string; fill: number; goal?: number; word: string; live?: boolean; up?: boolean }) {
  return (
    <div className={`dough2-gauge__item${live ? " dough2-gauge__item--live" : ""}`} data-live={live ? "true" : undefined} data-up={up ? "true" : undefined}>
      <span className="dough2-gauge__label">{label}</span>
      <span className="dough2-gauge__bar" aria-hidden="true">
        <span className="dough2-gauge__fill" style={{ width: `${(fill * 100).toFixed(1)}%` }} />
        {goal !== undefined && <span className="dough2-gauge__goal" style={{ left: `${(goal * 100).toFixed(1)}%` }} />}
      </span>
      <span className="dough2-gauge__word">
        {word}
        {up && (
          <span className="dough2-gauge__up" aria-label={t("referencePreview.gauge.improved")}>
            <UiIcon name="arrowUp" size="text" />
          </span>
        )}
      </span>
    </div>
  );
}
