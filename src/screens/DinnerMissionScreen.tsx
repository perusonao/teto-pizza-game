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
  formatDinnerClock,
  type DinnerLockedProgressView,
  type DinnerMissionCardView,
} from "../state/dinnerView";
import type { StarterStockMap } from "../state/starterPantry";
import { UiIcon } from "../components/UiIcon";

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
  onOpenShop: () => void;
  missions?: readonly DinnerMissionDefinition[];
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
}: DinnerMissionScreenProps) {
  const [detailId, setDetailId] = useState<string | null>(null);
  const cards = missions.map((m) => dinnerMissionCardView(m, dex, isOnMenu));
  const lockedProgress = dinnerLockedProgressView(cards, dex, shop);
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
          {detailId ? "← もどる" : <><UiIcon name="home" size="text" /> ホーム</>}
        </button>
        <h1 className="app-header__title"><UiIcon name="moon" size="status" /> 特別注文</h1>
      </header>

      {detailMission && detailCard?.unlocked ? (
        <DinnerMissionDetail
          mission={detailMission}
          card={detailCard}
          readiness={dinnerReadiness(
            detailMission,
            {
              dex,
              isOnMenu,
              ownedIngredientIds,
              inventory,
              ...(starterStock !== undefined ? { starterStock } : {}),
            },
            durationFor(detailMission),
            minimumStarsFor(detailMission),
          )}
          onStart={onStart}
          onOpenShop={onOpenShop}
        />
      ) : (
        <div className={lockedProgress ? "dinner-screen__body dinner-screen__body--has-progress" : "dinner-screen__body"}>
          <p className="dinner-screen__lead">指定されたピザを、時間内に全部作ろう！</p>
          <ul className="dinner-mission-list">
            {cards.map((card) => (
              <li key={card.missionId}>
                <DinnerMissionCard card={card} onOpen={() => setDetailId(card.missionId)} />
              </li>
            ))}
          </ul>
          {lockedProgress && <DinnerLockedProgressPanel progress={lockedProgress} />}
        </div>
      )}
    </div>
  );
}

function DinnerMissionCard({ card, onOpen }: { card: DinnerMissionCardView; onOpen: () => void }) {
  if (!card.unlocked) {
    const progress = dinnerLockedCardProgress(card);
    const unit = "品";
    const completedLabel = "メニュー入り";
    return (
      <div className="dinner-mission-card dinner-mission-card--locked" aria-disabled="true">
        <div className="dinner-mission-card__head">
          <span className="dinner-mission-card__title">
            <UiIcon name="lock" size="text" /> {card.titleJa}
          </span>
          <span className="dinner-mission-card__status">未解放</span>
        </div>
        <div className="dinner-mission-card__specs">
          <div className="dinner-mission-card__spec-row">
            <span className="dinner-mission-card__spec-label">作るピザ</span>
            <span className="dinner-mission-card__count">ピザ {card.totalTargets} 種類</span>
          </div>
          <div className="dinner-mission-card__spec-row dinner-mission-card__spec-row--lock">
            <span className="dinner-mission-card__spec-label dinner-mission-card__spec-label--lock">解放条件</span>
            <span className="dinner-mission-card__lock">
              {`あと${card.undiscoveredCount}品メニュー開発すると解放`}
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
              あと{progress.remainingTargets}
              {unit}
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
      <span className="dinner-mission-card__title">
        <UiIcon name="moon" size="status" /> {card.titleJa}
      </span>
      <span className="dinner-mission-card__count">ピザ {card.totalTargets} 種類</span>
      <span className="dinner-mission-card__targets">{card.targets.map((t) => t.nameJa).join("・")}</span>
      <span className="dinner-mission-card__cta">くわしく見る {"→"}</span>
    </button>
  );
}

function DinnerLockedProgressPanel({ progress }: { progress: DinnerLockedProgressView }) {
  const unit = "品";
  const heading = "メニュー開発の進み具合";
  const stageCaption = `${progress.stageTitleJa}のメニュー`;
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
          aria-label={`${stageCaption} ${progress.developedCount} / ${progress.stageTotal}${unit}`}
        >
          <div className="dinner-progress-bar__fill" style={{ width: `${progress.progressPercent}%` }} />
        </div>

        <p className="dinner-progress-card__next-pill" data-testid="dinner-next-unlock-pill">
          <UiIcon name="sparkle" size="text" />{" "}
          あと{nextUnlock.undiscoveredCount}
          {unit}で{nextUnlock.titleJa}が解放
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
          <p className="dinner-preview-card__title">次の解放：{nextUnlock.titleJa}</p>
          <p className="dinner-preview-card__desc">
            対象のピザを{"メニュー開発"}すると解放！
            <br />
            時間内に {nextUnlock.totalTargets} 種類を完成させよう
          </p>
          <span className="dinner-preview-card__badge">
            あと{nextUnlock.undiscoveredCount}
            {unit}
          </span>
        </div>
      </div>

      <p className="dinner-progress-footer">
        {progress.stageRemaining > 0 ? (
          <>
            <UiIcon name="pizza" size="text" /> {progress.stageTitleJa}
            {"メニュー完成"}まであと
            <strong>
              {progress.stageRemaining}
              {unit}
            </strong>
            ！頑張ろう！
          </>
        ) : (
          <>
            <UiIcon name="pizza" size="text" /> 新しいピザの{"メニュー開発"}に挑戦しよう！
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
  onStart,
  onOpenShop,
}: {
  mission: DinnerMissionDefinition;
  card: Extract<DinnerMissionCardView, { unlocked: true }>;
  readiness: ReturnType<typeof dinnerReadiness>;
  onStart: (missionId: string, durationMs: number, minimumStars: QualityStars) => void;
  onOpenShop: () => void;
}) {
  return (
    <div className="dinner-detail">
      <div className="dinner-detail__body">
        <h2 className="dinner-detail__title">{card.titleJa}</h2>
        <p className="dinner-detail__lead">この {card.totalTargets} 種類を、時間内に全部作ろう！</p>
        <p className="dinner-detail__note">
          作るピザは選びません。焼き上がったピザを見て、どのピザかを自動で判定します。
        </p>
        <ul className="dinner-detail__targets">
          {card.targets.map((t) => (
            <li key={t.recipeId} className="dinner-detail__target">
              <UiIcon name="pizza" size="text" /> {t.nameJa}
            </li>
          ))}
        </ul>
        <p className="dinner-detail__row">
          制限時間{" "}
          <strong>{readiness.kind === "READY" ? formatDinnerClock(readiness.durationMs) : "調整中"}</strong>
        </p>
        {readiness.kind === "READY" && (
          <p className="dinner-detail__ready" role="status">
            <UiIcon name="check" size="text" /> 材料はそろっています
          </p>
        )}
        {readiness.kind === "SHORTAGE" && (
          <div className="dinner-detail__shortage" role="alert">
            <p className="dinner-detail__shortage-title"><UiIcon name="warning" size="text" /> 材料が足りません</p>
            <ul className="dinner-detail__shortage-list">
              {readiness.shortages.map((s) => (
                <li key={s.ingredientId}>
                  {s.nameJa} 必要 {s.need} / 所持 {s.have}
                </li>
              ))}
            </ul>
            <button type="button" className="cta-button cta-button--secondary" onClick={onOpenShop}>
              <UiIcon name="cart" size="status" /> お店で補充する
            </button>
          </div>
        )}
        {readiness.kind === "READY" && (
          <p className="dinner-detail__row">
            合格ライン <strong>{"★"}{readiness.minimumStars} 以上</strong>
          </p>
        )}
        {readiness.kind === "NOT_TUNED" && (
          <p className="dinner-detail__note" role="status">
            制限時間を調整中のため、まだ始められません
          </p>
        )}
        <p className="dinner-detail__note">
          材料を使いすぎて残りのピザが作れなくなると失敗です。始めたらお店には行けません。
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
          <UiIcon name="moon" size="text" /> スタート
        </button>
      </div>
    </div>
  );
}
