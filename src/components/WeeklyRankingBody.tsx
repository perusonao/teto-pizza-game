import { formatAchievedAt } from "../shared/formatAchievedAt";
import {
  formatRankingScore,
  formatWeekRangeLabel,
  rankLabel,
  type WeeklyLeaderboardLoadState,
} from "./weeklyRanking";
import { IconText } from "./IconText";
import { t } from "../i18n";

interface WeeklyRankingBodyProps {
  state: WeeklyLeaderboardLoadState;
  onRetry: () => void;
  /** When true (default), renders the "今週 M/DD〜DD" subheading inside the body (used by
   *  `WeeklyRankingOverlay`). `LunchRushScreen` shows the week range in its section header instead. */
  showWeekLabel?: boolean;
}

/** Shared weekly ranking list & status presenter used by both `WeeklyRankingOverlay` (RESULT)
 *  and `LunchRushScreen` (Issue #1070). */
export function WeeklyRankingBody({
  state,
  onRetry,
  showWeekLabel = true,
}: WeeklyRankingBodyProps) {
  const result = state.phase === "loaded" ? state.result : null;

  return (
    <>
      {showWeekLabel && result?.status === "success" && (
        <p className="ranking-overlay__week">{t("weeklyRanking.thisWeek")} {formatWeekRangeLabel(result.weekRange)}</p>
      )}

      {state.phase === "loading" && (
        <p className="ranking-overlay__status" role="status">
          {t("weeklyRanking.loading")}
        </p>
      )}

      {result?.status === "unavailable" && (
        <p className="ranking-overlay__status">{t("weeklyRanking.unavailable")}</p>
      )}

      {result?.status === "error" && (
        <>
          <p className="ranking-overlay__status ranking-overlay__status--error" role="alert">
            {t("weeklyRanking.loadFailed")}
          </p>
          <button type="button" className="secondary-button" onClick={onRetry}>
            {t("weeklyRanking.reload")}
          </button>
        </>
      )}

      {result?.status === "success" && result.top.length === 0 && (
        <p className="ranking-overlay__status">{t("weeklyRanking.empty")}</p>
      )}

      {result?.status === "success" && result.top.length > 0 && (
        <ol className="ranking-overlay__list">
          {result.top.map((entry) => (
            <li
              key={entry.rank}
              className={
                entry.isCurrentUser
                  ? "ranking-overlay__row ranking-overlay__row--you"
                  : "ranking-overlay__row"
              }
            >
              <span className="ranking-overlay__rank"><IconText text={rankLabel(entry.rank)} size="status" /></span>
              <div className="ranking-overlay__identity">
                <span className="ranking-overlay__name" title={entry.displayName}>
                  {entry.displayName}
                </span>
                <span className="ranking-overlay__achieved-at">
                  {formatAchievedAt(entry.achievedAt)}
                </span>
              </div>
              <span className="ranking-overlay__score">{formatRankingScore(entry.score)}</span>
              {entry.isCurrentUser && <span className="ranking-overlay__you-badge">{t("weeklyRanking.you")}</span>}
            </li>
          ))}
        </ol>
      )}

      {result?.status === "success" && result.currentUserOutsideTop && (
        <div className="ranking-overlay__row ranking-overlay__row--you ranking-overlay__row--outside">
          <span className="ranking-overlay__rank">{result.currentUserOutsideTop.rank}{t("weeklyRanking.rankSuffix")}</span>
          <div className="ranking-overlay__identity">
            <span className="ranking-overlay__name" title={result.currentUserOutsideTop.displayName}>
              {result.currentUserOutsideTop.displayName}
            </span>
            <span className="ranking-overlay__achieved-at">
              {formatAchievedAt(result.currentUserOutsideTop.achievedAt)}
            </span>
          </div>
          <span className="ranking-overlay__score">
            {formatRankingScore(result.currentUserOutsideTop.score)}
          </span>
          <span className="ranking-overlay__you-badge">{t("weeklyRanking.you")}</span>
        </div>
      )}
    </>
  );
}
