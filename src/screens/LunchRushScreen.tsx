import { useState } from "react";
import { t } from "../i18n";
import { DialogueBox } from "../components/DialogueBox";
import {
  extractCurrentUserWeeklyBest,
  formatRankingScore,
  formatWeekRangeLabel,
  useWeeklyLeaderboard,
} from "../components/weeklyRanking";
import { buildWeeklyRewardLine } from "../components/weeklyRewardLine";
import { WeeklyRankingBody } from "../components/WeeklyRankingBody";
import { pickLunchRushDialoguePair } from "../data/lunchRushDialogue";
import { UiIcon } from "../components/UiIcon";
import { IconText } from "../components/IconText";

export type LunchRushStartBlockReason = "locked" | "no-cookable" | null;

export interface LunchRushScreenProps {
  durationSeconds: number;
  missionBest: number;
  canStart: boolean;
  blockReason?: LunchRushStartBlockReason;
  onStart: () => void;
  onBack: () => void;
  /** Issue #1444 (3): opens the Market directly when no recipe is cookable due to stock shortage. */
  onOpenShop?: () => void;
}

/** Production's duration is always a round number of minutes (180s), so "N分" is exact
 *  there; a dev-only shortened `?missionDuration=` override (see App.tsx) can be any number
 *  of seconds though, so this falls back to seconds instead of a misleading rounded "N分". */
function formatDuration(durationSeconds: number): string {
  return durationSeconds % 60 === 0 ? t("lunchRush.minutes", { n: durationSeconds / 60 }) : t("lunchRush.seconds", { n: durationSeconds });
}

/**
 * Dedicated Lunch Rush screen (Issue #1070, Owner decision 2026-12-07).
 *
 * Replaces the old double-modal flow (`MissionIntroOverlay` over `GameScreen` + `WeeklyRankingOverlay`
 * stacked on top) with one opaque full-screen route:
 * - Header: `🏠 ホーム` back button + `⏱ ランチラッシュ`
 * - Fixed upper hero (always visible without scroll on 390×844):
 *   a randomly selected Yui & Teto banter pair (picked fresh each time this screen opens),
 *   rule description, player's own bests (ミッション BEST & 今週のベスト), Start button,
 *   and inability notice when no recipe can currently be cooked (reusing existing startability).
 * - Scrollable lower section: inline weekly ranking list (rank, displayName, score, achievedAt,
 *   `あなた` badge, and outside-top own row).
 */
export function LunchRushScreen({
  durationSeconds,
  missionBest,
  canStart,
  blockReason = null,
  onStart,
  onBack,
  onOpenShop,
}: LunchRushScreenProps) {
  // Chosen once per mount so each visit to the Lunch Rush screen picks a fresh pair while
  // leaderboard loads/re-renders do not swap the dialogue mid-read.
  const [dialoguePair] = useState(() => pickLunchRushDialoguePair());
  const { state: leaderboardState, retry } = useWeeklyLeaderboard();
  const result = leaderboardState.phase === "loaded" ? leaderboardState.result : null;
  const weeklyBest = extractCurrentUserWeeklyBest(result);
  const rewardLine = buildWeeklyRewardLine(result);
  const duration = formatDuration(durationSeconds);

  const missionBestText = missionBest > 0 ? formatRankingScore(missionBest) : t("lunchRush.none");
  const weeklyBestText =
    leaderboardState.phase === "loading"
      ? t("lunchRush.loading")
      : result?.status === "success"
        ? weeklyBest
          ? formatRankingScore(weeklyBest.score)
          : t("lunchRush.none")
        : "—";

  const blockedMessage =
    blockReason === "locked"
      ? t("lunchRush.blockedLocked")
      : t("lunchRush.blockedNoRecipe");

  return (
    <div className="lunch-rush-screen" data-testid="lunch-rush-screen">
      <header className="app-header lunch-rush-screen__header">
        <button type="button" className="app-header__home-button" onClick={onBack}>
          <UiIcon name="home" size="status" /> {t("lunchRush.home")}
        </button>
        <h1 className="app-header__title"><UiIcon name="stopwatch" size="status" /> {t("lunchRush.title")}</h1>
      </header>

      <section className="lunch-rush-screen__hero" aria-label={t("lunchRush.overviewAria")}>
        <div
          className="lunch-rush-screen__dialogue"
          data-testid="lunch-rush-dialogue"
          data-dialogue-id={dialoguePair.id}
        >
          <DialogueBox {...dialoguePair.customer} />
          <DialogueBox {...dialoguePair.teto} />
        </div>

        <p className="lunch-rush-screen__rule">
          <span className="lunch-rush-screen__rule-clause">{t("lunchRush.ruleTime", { duration })}</span>
          <span className="lunch-rush-screen__rule-clause">{t("lunchRush.ruleGoal")}</span>
        </p>

        <div className="lunch-rush-screen__best-grid" data-testid="lunch-rush-my-best">
          <div className="lunch-rush-screen__best-card" data-testid="lunch-rush-mission-best">
            <span className="lunch-rush-screen__best-label">{t("lunchRush.missionBest")}</span>
            <strong
              className={
                missionBest > 0
                  ? "lunch-rush-screen__best-value"
                  : "lunch-rush-screen__best-value lunch-rush-screen__best-value--muted"
              }
            >
              {missionBestText}
            </strong>
          </div>
          <div className="lunch-rush-screen__best-card" data-testid="lunch-rush-weekly-best">
            <span className="lunch-rush-screen__best-label">{t("lunchRush.weeklyBest")}</span>
            <strong
              className={
                weeklyBest
                  ? "lunch-rush-screen__best-value"
                  : "lunch-rush-screen__best-value lunch-rush-screen__best-value--muted"
              }
            >
              {weeklyBestText}
              {weeklyBest && (
                <span className="lunch-rush-screen__best-rank">{t("lunchRush.rank", { rank: weeklyBest.rank })}</span>
              )}
            </strong>
          </div>
        </div>

        {rewardLine && (
          <p
            className="lunch-rush-screen__reward-line"
            data-testid="lunch-rush-reward-line"
            data-reward-kind={rewardLine.kind}
          >
            {rewardLine.text}
          </p>
        )}

        <button
          type="button"
          className="cta-button cta-button--primary lunch-rush-screen__start"
          onClick={onStart}
          disabled={!canStart}
          aria-disabled={!canStart}
        >
          {t("lunchRush.start")}
        </button>

        {!canStart && (
          <div className="lunch-rush-screen__blocked-wrap">
            <p className="lunch-rush-screen__blocked" role="status" data-testid="lunch-rush-blocked-notice">
              <IconText text={blockedMessage} size="status" />
            </p>
            {blockReason === "no-cookable" && onOpenShop && (
              <button
                type="button"
                className="cta-button cta-button--secondary lunch-rush-screen__market"
                data-testid="lunch-rush-market-button"
                onClick={onOpenShop}
              >
                <UiIcon name="cart" size="status" /> {t("lunchRush.goMarket")}
              </button>
            )}
          </div>
        )}
      </section>

      <section className="lunch-rush-screen__ranking" aria-label={t("lunchRush.rankingAria")}>
        <div className="lunch-rush-screen__ranking-header">
          <h2 className="lunch-rush-screen__ranking-title"><UiIcon name="trophy" size="status" /> {t("lunchRush.rankingTitle")}</h2>
          {result?.status === "success" && (
            <span className="ranking-overlay__week lunch-rush-screen__week">
              {t("lunchRush.week", { label: formatWeekRangeLabel(result.weekRange) })}
            </span>
          )}
        </div>

        <div className="lunch-rush-screen__ranking-body ranking-overlay__body" data-testid="lunch-rush-ranking-body">
          <WeeklyRankingBody state={leaderboardState} onRetry={retry} showWeekLabel={false} />
        </div>
      </section>
    </div>
  );
}
