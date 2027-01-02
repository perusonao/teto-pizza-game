import { useState } from "react";
import type { ShopProgressState } from "../logic/progression/shopProgress";
import type { QualityStars } from "../logic/scoring";
import { DINNER_MISSIONS, type DinnerMenuMembership, type DinnerMissionDefinition } from "../mission/dinner/dinnerMission";
import type { DexState } from "../state/dex";
import type { InventoryState } from "../state/inventory";
import {
  dinnerLockedCardProgress,
  dinnerLockedProgressView,
  dinnerMissionCardView,
  dinnerReadiness,
  dinnerTightStock,
  formatDinnerClock,
  type DinnerLockedProgressView,
  type DinnerMissionCardView,
  type DinnerShortageView,
} from "../state/dinnerView";
import { dinnerStartBlock } from "../mission/dinner/dinnerRun";
import type { StarterStockMap } from "../state/starterPantry";
import { UiIcon } from "../components/UiIcon";
import { t } from "../i18n";

interface DinnerMissionScreenProps {
  dex: DexState;
  shop?: ShopProgressState;
  isOnMenu?: DinnerMenuMembership;
  ownedIngredientIds: readonly string[];
  inventory: InventoryState;
  /** P1-b: finite starter stock when `SHOP_SCALE_ENABLED` is ON; omitted = unlimited. */
  starterStock?: StarterStockMap;
  /** The START duration for a mission, or `null` while no time limit exists (OD-DM3-1). */
  durationFor: (mission: DinnerMissionDefinition) => number | null;
  /** DM-3R-2: the quality gate S for a mission, or `null` while it is untuned (DM-5, OD-R2). */
  minimumStarsFor: (mission: DinnerMissionDefinition) => QualityStars | null;
  onStart: (missionId: string, durationMs: number, minimumStars: QualityStars) => void;
  onBack: () => void;
  onOpenShop: (highlightIngredientIds?: readonly string[]) => void;
  missions?: readonly DinnerMissionDefinition[];
  /** #257: the detail to open on (the screen unmounts while the Shop it links to is open). */
  initialDetailId?: string | null;
  onDetailChange?: (missionId: string | null) => void;
}

/**
 * Dinner Mission DM-3 (Issue #242, ported from PR #243) / DM-3R-2 (Issue #250): Mission Select and
 * Mission Detail. A locked card never carries
 * a target's identity (`dinnerMissionCardView` gives it counts only), and Detail opens only for an
 * unlocked mission, so no undiscovered recipe can reach the DOM from this screen.
 */
export function DinnerMissionScreen({
  dex,
  shop,
  isOnMenu,
  ownedIngredientIds,
  inventory,
  starterStock,
  durationFor,
  minimumStarsFor,
  onStart,
  onBack,
  onOpenShop,
  missions = DINNER_MISSIONS,
  initialDetailId = null,
  onDetailChange,
}: DinnerMissionScreenProps) {
  const [detailId, setLocalDetailId] = useState<string | null>(initialDetailId);
  const setDetailId = (id: string | null) => {
    setLocalDetailId(id);
    onDetailChange?.(id);
  };
  const stockInputs = {
    dex,
    isOnMenu,
    ownedIngredientIds,
    inventory,
    ...(starterStock !== undefined ? { starterStock } : {}),
  };
  const cards = missions.map((m) => dinnerMissionCardView(m, dex, isOnMenu));
  const lockedProgress = dinnerLockedProgressView(cards, dex, shop, isOnMenu);
  // Detail resolves from the same list the cards came from, so `missions` controls the whole screen.
  const detailMission = detailId ? missions.find((m) => m.missionId === detailId) : undefined;
  const detailCard = cards.find((c) => c.missionId === detailId);

  return (
    <div className="dinner-screen">
      <header className="app-header">
        <button
          type="button"
          className="app-header__home-button"
          onClick={detailId ? () => setDetailId(null) : onBack}
        >
          {detailId ? <><UiIcon name="arrowLeft" size="text" /> {t("dinnerMission.back")}</> : <><UiIcon name="home" size="text" /> {t("dinnerMission.home")}</>}
        </button>
        <h1 className="app-header__title"><UiIcon name="moon" size="status" /> {t("dinnerMission.title")}</h1>
      </header>

      {detailMission && detailCard?.unlocked ? (
        <DinnerMissionDetail
          mission={detailMission}
          card={detailCard}
          readiness={dinnerReadiness(
            detailMission,
            stockInputs,
            durationFor(detailMission),
            minimumStarsFor(detailMission),
          )}
          tightStock={dinnerTightStock(detailMission, stockInputs)}
          onStart={onStart}
          onOpenShop={onOpenShop}
        />
      ) : (
        <div className={lockedProgress ? "dinner-screen__body dinner-screen__body--has-progress" : "dinner-screen__body"}>
          <p className="dinner-screen__lead">{t("dinnerMission.lead")}</p>
          <ul className="dinner-mission-list">
            {cards.map((card, index) => {
              const mission = missions[index];
              // Privacy boundary: stock status is computed ONLY for unlocked missions (never leaks locked targets).
              let stockStatus: "OK" | "SHORTAGE" | "TIGHT" = "OK";
              if (card.unlocked && mission) {
                const block = dinnerStartBlock(mission, stockInputs);
                if (block?.reason === "INSUFFICIENT_STOCK") stockStatus = "SHORTAGE";
                else if (block === null && dinnerTightStock(mission, stockInputs).length > 0) stockStatus = "TIGHT";
              }
              return (
                <li key={card.missionId}>
                  <DinnerMissionCard card={card} stockStatus={stockStatus} onOpen={() => setDetailId(card.missionId)} />
                </li>
              );
            })}
          </ul>
          {lockedProgress && <DinnerLockedProgressPanel progress={lockedProgress} />}
        </div>
      )}
    </div>
  );
}

function DinnerMissionCard({
  card,
  stockStatus,
  onOpen,
}: {
  card: DinnerMissionCardView;
  stockStatus: "OK" | "SHORTAGE" | "TIGHT";
  onOpen: () => void;
}) {
  if (!card.unlocked) {
    const progress = dinnerLockedCardProgress(card);
    const unit = t("dinnerMission.unit");
    const completedLabel = t("dinnerMission.completedLabel");
    return (
      <div className="dinner-mission-card dinner-mission-card--locked" aria-disabled="true">
        <div className="dinner-mission-card__head">
          <span className="dinner-mission-card__title">
            <UiIcon name="lock" size="text" /> {card.titleJa}
          </span>
          <span className="dinner-mission-card__status">{t("dinnerMission.locked")}</span>
        </div>
        <div className="dinner-mission-card__specs">
          <div className="dinner-mission-card__spec-row">
            <span className="dinner-mission-card__spec-label">{t("dinnerMission.makeLabel")}</span>
            <span className="dinner-mission-card__count">{t("dinnerMission.pizzaCount", { n: card.totalTargets })}</span>
          </div>
          <div className="dinner-mission-card__spec-row dinner-mission-card__spec-row--lock">
            <span className="dinner-mission-card__spec-label dinner-mission-card__spec-label--lock">{t("dinnerMission.unlockLabel")}</span>
            <span className="dinner-mission-card__lock">
              {t("dinnerMission.unlockRemain", { n: card.undiscoveredCount })}
            </span>
          </div>
        </div>
        <div className="dinner-mission-card__progress" data-testid="dinner-mission-progress">
          <div className="dinner-mission-card__progress-head">
            <span className="dinner-mission-card__progress-count">
              {completedLabel}{" "}
              <strong>
                {progress.completedTargets}/{progress.totalTargets}
              </strong>
              {unit}
            </span>
            <span className="dinner-mission-card__progress-remain">
              {t("dinnerMission.remain", { n: progress.remainingTargets, unit })}
            </span>
          </div>
          <div className="dinner-mission-card__meter" aria-hidden="true">
            {Array.from({ length: progress.totalTargets }, (_, i) => (
              <span
                key={i}
                className={
                  i < progress.completedTargets
                    ? "dinner-mission-card__segment dinner-mission-card__segment--done"
                    : "dinner-mission-card__segment"
                }
              />
            ))}
          </div>
        </div>
      </div>
    );
  }
  return (
    <button type="button" className="dinner-mission-card" onClick={onOpen}>
      <span className="dinner-mission-card__head">
        <span className="dinner-mission-card__title">
          <UiIcon name="moon" size="status" /> {card.titleJa}
        </span>
        {stockStatus === "SHORTAGE" && (
          <span className="dinner-mission-card__stock-badge dinner-mission-card__stock-badge--shortage" data-testid="dinner-card-shortage">
            <UiIcon name="warning" size="text" /> {t("dinnerMission.cardShortage")}
          </span>
        )}
        {stockStatus === "TIGHT" && (
          <span className="dinner-mission-card__stock-badge dinner-mission-card__stock-badge--tight" data-testid="dinner-card-tight">
            <UiIcon name="warning" size="text" /> {t("dinnerMission.cardTight")}
          </span>
        )}
      </span>
      <span className="dinner-mission-card__count">{t("dinnerMission.pizzaCount", { n: card.totalTargets })}</span>
      <span className="dinner-mission-card__targets">{card.targets.map((target) => target.nameJa).join(t("dinnerMission.targetSeparator"))}</span>
      <span className="dinner-mission-card__cta">
        {t("dinnerMission.detailsCta")} <UiIcon name="arrowRight" size="text" />
      </span>
    </button>
  );
}

function DinnerLockedProgressPanel({ progress }: { progress: DinnerLockedProgressView }) {
  const unit = t("dinnerMission.unit");
  const heading = t("dinnerMission.progressHeading");
  const stageCaption = t("dinnerMission.stageCaption", { stage: progress.stageTitleJa });
  const { nextUnlock } = progress;

  return (
    <section className="dinner-goal-area" aria-label={heading} data-testid="dinner-locked-progress">
      <div className="dinner-progress-card">
        <div className="dinner-progress-card__heading">
          <svg className="dinner-progress-card__icon" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M4 19h16M5 15l4-4 3 3 6-7"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M15 7h3v3"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <h2 className="dinner-progress-card__title">{heading}</h2>
        </div>

        <div className="dinner-progress-card__meta">
          <strong className="dinner-progress-card__fraction">
            {progress.developedCount} / {progress.stageTotal}
            <span className="dinner-progress-card__unit">{unit}</span>
          </strong>
          <span className="dinner-progress-card__stage">{stageCaption}</span>
        </div>

        <div
          className="dinner-progress-bar"
          role="progressbar"
          aria-valuenow={progress.developedCount}
          aria-valuemin={0}
          aria-valuemax={progress.stageTotal}
          aria-label={t("dinnerMission.progressAria", { caption: stageCaption, done: progress.developedCount, total: progress.stageTotal, unit })}
        >
          <div className="dinner-progress-bar__fill" style={{ width: `${progress.progressPercent}%` }} />
        </div>

        <p className="dinner-progress-card__next-pill" data-testid="dinner-next-unlock-pill">
          <UiIcon name="sparkle" size="text" />{" "}
          {t("dinnerMission.nextPill", { n: nextUnlock.undiscoveredCount, unit, title: nextUnlock.titleJa })}
        </p>
      </div>

      <div className="dinner-preview-card" data-testid="dinner-next-preview">
        <div className="dinner-preview-card__emblem" aria-hidden="true">
          <svg viewBox="0 0 64 64" className="dinner-preview-card__pizza-svg">
            <circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" strokeWidth="5" />
            <circle cx="32" cy="32" r="20" fill="currentColor" opacity="0.22" />
            <g stroke="#e6dfd1" strokeWidth="2.8" strokeLinecap="round">
              <line x1="32" y1="7" x2="32" y2="57" />
              <line x1="10.3" y1="19.5" x2="53.7" y2="44.5" />
              <line x1="53.7" y1="19.5" x2="10.3" y2="44.5" />
            </g>
          </svg>
        </div>
        <div className="dinner-preview-card__content">
          <p className="dinner-preview-card__title">{t("dinnerMission.nextTitle", { title: nextUnlock.titleJa })}</p>
          <p className="dinner-preview-card__desc">
            {t("dinnerMission.nextDescA")}
            <br />
            {t("dinnerMission.nextDescB", { n: nextUnlock.totalTargets })}
          </p>
          <span className="dinner-preview-card__badge">
            {t("dinnerMission.remain", { n: nextUnlock.undiscoveredCount, unit })}
          </span>
        </div>
      </div>

      <p className="dinner-progress-footer">
        {progress.stageRemaining > 0 ? (
          <>
            <UiIcon name="pizza" size="text" /> {t("dinnerMission.footerRemain", { stage: progress.stageTitleJa })}
            <strong>
              {progress.stageRemaining}
              {unit}
            </strong>
            {t("dinnerMission.footerEncourage")}
          </>
        ) : (
          <>
            <UiIcon name="pizza" size="text" /> {t("dinnerMission.footerNew")}
          </>
        )}
      </p>
    </section>
  );
}

function DinnerMissionDetail({
  mission,
  card,
  readiness,
  tightStock,
  onStart,
  onOpenShop,
}: {
  mission: DinnerMissionDefinition;
  card: Extract<DinnerMissionCardView, { unlocked: true }>;
  readiness: ReturnType<typeof dinnerReadiness>;
  tightStock: readonly DinnerShortageView[];
  onStart: (missionId: string, durationMs: number, minimumStars: QualityStars) => void;
  onOpenShop: (highlightIngredientIds?: readonly string[]) => void;
}) {
  return (
    <div className="dinner-detail">
      <div className="dinner-detail__body">
        <h2 className="dinner-detail__title">{card.titleJa}</h2>
        <p className="dinner-detail__lead">{t("dinnerMission.detailLead", { n: card.totalTargets })}</p>
        <p className="dinner-detail__note">
          {t("dinnerMission.detailNote")}
        </p>
        <ul className="dinner-detail__targets">
          {card.targets.map((target) => (
            <li key={target.recipeId} className="dinner-detail__target">
              <UiIcon name="pizza" size="text" /> {target.nameJa}
            </li>
          ))}
        </ul>
        <p className="dinner-detail__row">
          {t("dinnerMission.timeLimit")}{" "}
          <strong>{readiness.kind === "READY" ? formatDinnerClock(readiness.durationMs) : t("dinnerMission.tuning")}</strong>
        </p>
        {readiness.kind === "READY" && (
          <p className="dinner-detail__ready" role="status">
            <UiIcon name="check" size="text" /> {t("dinnerMission.ready")}
          </p>
        )}
        {readiness.kind === "READY" && tightStock.length > 0 && (
          <div className="dinner-detail__tight-stock" role="status" data-testid="dinner-tight-stock-warning">
            <p className="dinner-detail__tight-stock-title">
              <UiIcon name="warning" size="text" /> {t("dinnerMission.tightStockTitle")}
            </p>
            <p className="dinner-detail__tight-stock-note">{t("dinnerMission.tightStockNote")}</p>
            <ul className="dinner-detail__shortage-list">
              {tightStock.map((s) => (
                <li key={s.ingredientId}>
                  {t("dinnerMission.tightStockItem", { name: s.nameJa, need: s.need, have: s.have })}
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="cta-button cta-button--secondary"
              data-testid="dinner-tight-stock-refill"
              onClick={() => onOpenShop(tightStock.map((s) => s.ingredientId))}
            >
              <UiIcon name="cart" size="status" /> {t("dinnerMission.refillTight")}
            </button>
          </div>
        )}
        {readiness.kind === "SHORTAGE" && (
          <div className="dinner-detail__shortage" role="alert">
            <p className="dinner-detail__shortage-title"><UiIcon name="warning" size="text" /> {t("dinnerMission.shortageTitle")}</p>
            <ul className="dinner-detail__shortage-list">
              {readiness.shortages.map((s) => (
                <li key={s.ingredientId}>
                  {t("dinner.shortage", { name: s.nameJa, need: s.need, have: s.have })}
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="cta-button cta-button--secondary"
              onClick={() => onOpenShop(readiness.shortages.map((s) => s.ingredientId))}
            >
              <UiIcon name="cart" size="status" /> {t("dinnerMission.refill")}
            </button>
          </div>
        )}
        {readiness.kind === "READY" && (
          <p className="dinner-detail__row">
            {t("dinnerMission.passLine")} <strong>{t("dinnerMission.passStars", { n: readiness.minimumStars })}</strong>
          </p>
        )}
        {readiness.kind === "NOT_TUNED" && (
          <p className="dinner-detail__note" role="status">
            {t("dinnerMission.notTuned")}
          </p>
        )}
        <p className="dinner-detail__note">
          {t("dinnerMission.failNote")}
        </p>
      </div>
      <div className="action-row dinner-detail__cta-bar">
        <button
          type="button"
          className="cta-button cta-button--primary"
          disabled={readiness.kind !== "READY"}
          aria-disabled={readiness.kind !== "READY"}
          onClick={() => {
            if (readiness.kind === "READY") onStart(mission.missionId, readiness.durationMs, readiness.minimumStars);
          }}
        >
          <UiIcon name="moon" size="text" /> {t("dinnerMission.start")}
        </button>
      </div>
    </div>
  );
}
