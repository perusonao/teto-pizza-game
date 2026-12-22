import { MATERIAL_UNLOCK_NOTICE_LEAD_JA, type MaterialUnlockNotice } from "../state/materialEntitlement";
import type { MissionResultStats } from "../logic/missionResultStats";
import { UiIcon } from "./UiIcon";
import { IconText } from "./IconText";
import { t } from "../i18n";
import { DescriptionRewardLine } from "./DescriptionRewardLine";
import type { DescriptionRewardNotice } from "../logic/descriptionRewardGrant";

interface MissionResultOverlayProps {
  /** Batch 6 PR-3 (OD-B6-PR3-1): the materials this run's serves newly unlocked (a star gate crossed), or
   *  `null`. Message only -- the Shop CTA is not repeated here (the run result keeps its CTAs). */
  materialUnlockNotice?: MaterialUnlockNotice | null;
  /** Issue #945: the description reward a Lunch Rush milestone paid (`state.lastDescriptionReward`), or `null`. */
  descriptionReward?: DescriptionRewardNotice | null;
  /** Lunch Rush Phase 4 (Result Summary): `deriveMissionResultStats(mission.serves)` --
   *  attempts/successes/failures/successRatePercent for this run, PASS-vs-FAILED per the
   *  Completion Gate (../logic/completionGate.ts). `stats.successes` is what the old standalone
   *  `servedCount` prop used to carry (both count PASS-only serves from the same run) -- this
   *  replaces that prop rather than duplicating it alongside. */
  stats: MissionResultStats;
  averageQuality: number;
  bestQuality: number;
  score: number;
  isNewBest: boolean;
  /** This run's Pitz reward (Phase 3C-5, ../logic/economy.ts's `calculateMissionReward`) --
   *  always 0 for a 0-serve run. Shown as "+N Pitz", never as a standalone balance. */
  pitzReward: number;
  /** Pitz balance *after* this run's reward has been applied (src/state/gameReducer.ts's
   *  CLAIM_MISSION_REWARD) -- current balance, not the reward amount itself. */
  pitzBalance: number;
  onRetry: () => void;
  onExit: () => void;
  /** Firebase Ranking 1.0 Phase 2A (Issue #87): opens the weekly ranking overlay
   *  (WeeklyRankingOverlay). This run's own score submission (App.tsx's Phase 1B effect) has
   *  already fired by the time RESULT renders -- see that effect's own comment -- so tapping
   *  this immediately after a run typically already reflects the just-submitted score, though
   *  nothing here waits on or guarantees that (Phase 2A intentionally avoids adding global
   *  submission/read synchronization; a player who wants the very latest can retry from the
   *  ranking overlay itself). */
  onShowRanking: () => void;
  /** Gameplay UX Phase 2 (Issue #157): reuses App.tsx's own `handleGoHome` -- RESULT means
   *  `isRoundInProgress()` is already false, so this never shows the leave-confirmation dialog,
   *  and `handleGoHome`'s own `mission.mode !== "FREE"` branch tidies the Mission state back to
   *  FREE before navigating HOME. No new navigation/reset logic here. */
  onGoHome: () => void;
  /** Issue #212 (OD-2): the run ended before the clock because nothing left was cookable. */
  endedEarly?: boolean;
  /** Issue #212 (OD-2): no discovered recipe is cookable right now, so 「もう一度」 cannot start a
   *  run (App.tsx's `startMission` refuses it as well). */
  retryBlocked?: boolean;
}

/** Shown once a Lunch Rush run's timer expires (Phase 3C-4 section 11). One screen, no extra
 *  navigation -- summarizes the run and offers to go again or head back to free play. */
export function MissionResultOverlay({
  stats,
  averageQuality,
  bestQuality,
  score,
  isNewBest,
  pitzReward,
  pitzBalance,
  onRetry,
  onExit,
  onShowRanking,
  onGoHome,
  endedEarly = false,
  retryBlocked = false,
  materialUnlockNotice = null,
  descriptionReward = null,
}: MissionResultOverlayProps) {
  return (
    <div className="mission-overlay mission-overlay--lunch">
      <div className="mission-overlay__panel">
        <h2 className="mission-overlay__title">{t("missionResult.title")}</h2>
        {endedEarly && (
          <p className="mission-result__ended-early" role="status">
            {t("missionResult.outOfPizzas")}
          </p>
        )}
        <div className="mission-result__stats">
          {/* Lunch Rush Phase 4 (Result Summary): attempts/successes/failures/success rate,
              derived once by ../logic/missionResultStats.ts's `deriveMissionResultStats` from
              `mission.serves` -- this replaces the old standalone "提供 N枚" row (`successes`
              carries the exact same value that row used to show). Two lines, not four separate
              `.mission-result__row`s, to keep this compact on a 360x800 viewport (task's own
              "don't turn RESULT into a dense dashboard" instruction). */}
          <p className="mission-result__row mission-result__row--attempts">
            <UiIcon name="pizza" size="text" /> <strong>{stats.attempts}</strong>{t("missionResult.attemptsSuffix")}
          </p>
          <div className="mission-result__attempt-grid">
            <span className="mission-result__attempt-chip mission-result__attempt-chip--success">
              {t("missionResult.success")} <strong>{stats.successes}</strong>
            </span>
            <span className="mission-result__attempt-chip mission-result__attempt-chip--failure">
              {t("missionResult.failure")} <strong>{stats.failures}</strong>
            </span>
            <span className="mission-result__attempt-chip mission-result__attempt-chip--rate">
              {t("missionResult.rate")} <strong>{stats.successRatePercent}%</strong>
            </span>
          </div>
          <p className="mission-result__row">
            <UiIcon name="star" size="text" /> {t("missionResult.average")} <strong>{Math.round(averageQuality)}</strong>{t("missionResult.pointsSuffix")}
          </p>
          <p className="mission-result__row">
            <UiIcon name="trophy" size="text" /> {t("missionResult.best")} <strong>{Math.round(bestQuality)}</strong>{t("missionResult.pointsSuffix")}
          </p>
          <p className="mission-result__row mission-result__row--score">
            <UiIcon name="target" size="text" /> {t("missionResult.score")} <strong>{score}</strong>
            {isNewBest && <span className="mission-result__new-best">{t("missionResult.newBest")}</span>}
          </p>
          <p className="mission-result__row mission-result__row--pitz">
            <UiIcon name="coin" size="text" /> <strong>+{pitzReward} Pitz</strong>
          </p>
        </div>
        <p className="mission-result__balance">
          {t("missionResult.balance")} <UiIcon name="coin" size="text" /> {pitzBalance} Pitz
        </p>
        <DescriptionRewardLine notice={descriptionReward} />
        {materialUnlockNotice && (
          <div className="material-unlock-notice material-unlock-notice--mission" aria-live="polite">
            <p className="material-unlock-notice__message">
              <IconText text={MATERIAL_UNLOCK_NOTICE_LEAD_JA} />
              {materialUnlockNotice.namesJa.map((name, i) => (
                <span key={materialUnlockNotice.ingredientIds[i]} className="material-unlock-notice__name">
                  {name}
                  {i < materialUnlockNotice.namesJa.length - 1 ? t("missionResult.separator") : ""}
                </span>
              ))}
            </p>
          </div>
        )}
        <button type="button" className="secondary-button mission-result__ranking-link" onClick={onShowRanking}>
          <UiIcon name="trophy" size="status" /> {t("missionResult.viewRanking")}
        </button>
        <div className="action-row action-row--column">
          <button
            type="button"
            className="cta-button cta-button--primary"
            onClick={onRetry}
            disabled={retryBlocked}
            aria-disabled={retryBlocked}
          >
            {t("missionResult.again")}
          </button>
          {retryBlocked && (
            <p className="mission-result__retry-blocked"><UiIcon name="cart" size="text" /> {t("missionResult.refillToRetry")}</p>
          )}
          {/* Gameplay UX Phase 2 (Issue #157): ピザ作りへ/🏠ホームへ paired side-by-side
              (`.mission-result__nav-row`, `.home-cta-row`'s own flex:1-pair pattern) instead of
              stacked, so the 4th CTA adds ~0 vertical height to the RESULT panel and both
              existing 390x844/360x800 "fits without page scroll" e2e assertions keep holding. */}
          <div className="mission-result__nav-row">
            <button type="button" className="secondary-button mission-result__nav-button" onClick={onExit}>
              {t("missionResult.toMaking")}
            </button>
            <button type="button" className="secondary-button mission-result__nav-button" onClick={onGoHome}>
              <UiIcon name="home" size="status" /> {t("missionResult.toHome")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
