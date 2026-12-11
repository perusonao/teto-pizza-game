import { useState } from "react";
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
}

/** Production's duration is always a round number of minutes (180s), so "N分" is exact
 *  there; a dev-only shortened `?missionDuration=` override (see App.tsx) can be any number
 *  of seconds though, so this falls back to seconds instead of a misleading rounded "N分". */
function formatDuration(durationSeconds: number): string {
  return durationSeconds % 60 === 0 ? `${durationSeconds / 60}分` : `${durationSeconds}秒`;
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
}: LunchRushScreenProps) {
  // Chosen once per mount so each visit to the Lunch Rush screen picks a fresh pair while
  // leaderboard loads/re-renders do not swap the dialogue mid-read.
  const [dialoguePair] = useState(() => pickLunchRushDialoguePair());
  const { state: leaderboardState, retry } = useWeeklyLeaderboard();
  const result = leaderboardState.phase === "loaded" ? leaderboardState.result : null;
  const weeklyBest = extractCurrentUserWeeklyBest(result);
  const rewardLine = buildWeeklyRewardLine(result);
  const duration = formatDuration(durationSeconds);

  const missionBestText = missionBest > 0 ? formatRankingScore(missionBest) : "未記録";
  const weeklyBestText =
    leaderboardState.phase === "loading"
      ? "読み込み中..."
      : result?.status === "success"
        ? weeklyBest
          ? formatRankingScore(weeklyBest.score)
          : "未記録"
        : "—";

  const blockedMessage =
    blockReason === "locked"
      ? `\u{1F512} まずメニューを1品開発しよう`
      : `\u{1F6D2} 作れるレシピがありません（市場で材料を補充してから挑戦しよう）`;

  return (
    <div className="lunch-rush-screen" data-testid="lunch-rush-screen">
      <header className="app-header lunch-rush-screen__header">
        <button type="button" className="app-header__home-button" onClick={onBack}>
          <UiIcon name="home" size="status" /> ホーム
        </button>
        <h1 className="app-header__title"><UiIcon name="stopwatch" size="status" /> ランチラッシュ</h1>
      </header>

      <section className="lunch-rush-screen__hero" aria-label="ランチラッシュ概要">
        <div
          className="lunch-rush-screen__dialogue"
          data-testid="lunch-rush-dialogue"
          data-dialogue-id={dialoguePair.id}
        >
          <DialogueBox {...dialoguePair.customer} />
          <DialogueBox {...dialoguePair.teto} />
        </div>

        <p className="lunch-rush-screen__rule">
          <span className="lunch-rush-screen__rule-clause">制限時間{duration}以内に、</span>
          <span className="lunch-rush-screen__rule-clause">できるだけ多くのピザを提供しよう！</span>
        </p>

        <div className="lunch-rush-screen__best-grid" data-testid="lunch-rush-my-best">
          <div className="lunch-rush-screen__best-card" data-testid="lunch-rush-mission-best">
            <span className="lunch-rush-screen__best-label">ミッション BEST</span>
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
            <span className="lunch-rush-screen__best-label">今週のベスト</span>
            <strong
              className={
                weeklyBest
                  ? "lunch-rush-screen__best-value"
                  : "lunch-rush-screen__best-value lunch-rush-screen__best-value--muted"
              }
            >
              {weeklyBestText}
              {weeklyBest && (
                <span className="lunch-rush-screen__best-rank">{weeklyBest.rank}位</span>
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
          スタート
        </button>

        {!canStart && (
          <p className="lunch-rush-screen__blocked" role="status" data-testid="lunch-rush-blocked-notice">
            <IconText text={blockedMessage} size="status" />
          </p>
        )}
      </section>

      <section className="lunch-rush-screen__ranking" aria-label="週間ランキング">
        <div className="lunch-rush-screen__ranking-header">
          <h2 className="lunch-rush-screen__ranking-title"><UiIcon name="trophy" size="status" /> 週間ランキング</h2>
          {result?.status === "success" && (
            <span className="ranking-overlay__week lunch-rush-screen__week">
              今週 {formatWeekRangeLabel(result.weekRange)}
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
