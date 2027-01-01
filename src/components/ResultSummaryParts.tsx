import { useCallback, useRef, useState } from "react";
import tetoImg from "../assets/characters/teto.webp";
import { BAKE_LEVEL5_LABEL, BAKE_STATE_LABEL, isNearMiss, type BakeLevel5, type BakeState } from "../logic/bake";
import { formatCookingTime } from "../logic/efficiency";
import type { BreakdownSection } from "../logic/resultBreakdownSections";
import { ScoreBreakdownModal } from "./ScoreBreakdownModal";
import { pizzaResultTitleJa } from "../logic/resultTitle";
import { UiIcon } from "./UiIcon";
import { IconText } from "./IconText";
import { t } from "../i18n";

/**
 * P10: the pieces the order / practice result (ResultPanel) and the special-order result (DinnerAttemptResultPanel) share,
 * top to bottom: a small Teto with a one-line bubble, the big ★ + total, a chip row, the small bake badge with the
 * cooking time chip beside it, and the 「点数の内訳」 button with its modal. The free-cook (menu development) result does
 * not use these -- it keeps its own markup.
 */

const BAKE_STATE_ICON: Record<BakeState, string> = {
  raw: "\u{1F4A7}",
  perfect: "✅",
  burnt: "\u{1F525}",
};

/** Issue #481: the 5-level badge icon. Unset levels fall back to the 3-level icon. */
const BAKE_LEVEL5_ICON: Partial<Record<BakeLevel5, string>> = {
  just: "⭐",
  underdone: "⬅️",
  overdone: "➡️",
};

function bakeBadgeClass(bakeState: BakeState, level: BakeLevel5 | null | undefined): string {
  const tone = level === "just" ? " result-panel__bake-badge--just" : isNearMiss(level) ? " result-panel__bake-badge--near" : "";
  return `result-panel__bake-badge result-panel__bake-badge--${bakeState}${tone}`;
}

export function BakeBadgeText({ bakeState, level }: { bakeState: BakeState; level: BakeLevel5 | null | undefined }) {
  const icon = (level && BAKE_LEVEL5_ICON[level]) ?? BAKE_STATE_ICON[bakeState];
  return (
    <>
      <IconText text={icon} /> {t("resultSummary.bakeLabel")} {level ? BAKE_LEVEL5_LABEL[level] : BAKE_STATE_LABEL[bakeState]}
    </>
  );
}

/** The bake badge paragraph (same markup every result kind has used). */
export function BakeBadge({ bakeState, level }: { bakeState: BakeState; level: BakeLevel5 | null | undefined }) {
  return (
    <p className={bakeBadgeClass(bakeState, level)}>
      <BakeBadgeText bakeState={bakeState} level={level} />
    </p>
  );
}

/** Small Teto + one bubble line. */
export function ResultTetoLine({ textJa, className = "" }: { textJa: string; className?: string }) {
  return (
    <div className={`result-teto${className ? ` ${className}` : ""}`} data-testid="result-teto">
      <img className="result-teto__portrait" src={tetoImg} alt={t("resultSummary.tetoAlt")} />
      <p className="result-teto__bubble result-panel__heading">{textJa}</p>
    </div>
  );
}

const MAX_STARS = 5;

/** Issue #1134: 5-star quality rating row using dedicated UiIcon SVGs (star = filled, starEmpty = outline). */
export function ResultStars({ stars, ariaLabel }: { stars: number; ariaLabel: string }) {
  const filled = Math.max(0, Math.min(MAX_STARS, stars));
  return (
    <div className="result-panel__stars" role="img" aria-label={ariaLabel} data-stars={filled}>
      {Array.from({ length: MAX_STARS }, (_, i) => (
        <UiIcon key={i} name={i < filled ? "star" : "starEmpty"} size="status" />
      ))}
    </div>
  );
}

/** The big ★ + paired title & total score hero. */
export function ResultStarsScore({ stars, total }: { stars: number; total: number | null }) {
  const filled = Math.max(0, Math.min(MAX_STARS, stars));
  return (
    <div className="result-panel__headline result-panel__headline--hero">
      <ResultStars stars={filled} ariaLabel={t("resultSummary.starsAria", { stars: filled })} />
      {total !== null && (
        <div className="result-panel__title-score" data-testid="result-title-score">
          <span className="result-panel__title-badge" data-testid="result-title-badge">
            {pizzaResultTitleJa(filled, Math.round(total))}
          </span>
          <div className="result-panel__score">{t("result.score.points", { n: Math.round(total) })}</div>
        </div>
      )}
    </div>
  );
}

/** The small bake badge with the cooking time chip beside it. Renders nothing with neither. */
export function ResultBadges({
  bakeState,
  bakeLevel5,
  cookingTimeMs,
}: {
  bakeState: BakeState | null;
  bakeLevel5?: BakeLevel5 | null;
  cookingTimeMs?: number | null;
}) {
  const hasTime = typeof cookingTimeMs === "number";
  if (!bakeState && !hasTime) return null;
  return (
    <div className="result-badges">
      {bakeState && (
        <BakeBadge bakeState={bakeState} level={bakeLevel5} />
      )}
      {hasTime && (
        <p className="result-chip result-chip--time" data-testid="result-cooking-time">
          <UiIcon name="stopwatch" size="text" /> {t("resultSummary.cookingTime")} {formatCookingTime(cookingTimeMs)}
        </p>
      )}
    </div>
  );
}

/** 「点数の内訳」 button + its modal. Renders nothing when there is no section. */
export function ScoreBreakdownButton({ sections }: { sections: readonly BreakdownSection[] }) {
  const [open, setOpen] = useState(false);
  const openerRef = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => {
    setOpen(false);
    queueMicrotask(() => openerRef.current?.focus());
  }, []);
  if (sections.length === 0) return null;
  return (
    <>
      <button
        ref={openerRef}
        type="button"
        className="result-breakdown-open"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <UiIcon name="chart" size="text" /> {t("resultSummary.breakdown")}
      </button>
      {open && <ScoreBreakdownModal sections={sections} onClose={close} />}
    </>
  );
}
