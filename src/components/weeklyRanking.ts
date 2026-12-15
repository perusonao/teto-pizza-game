import { useCallback, useEffect, useState } from "react";
import { getWeeklyLeaderboard, type GetWeeklyLeaderboardResult } from "../firebase";
import type { JstWeekRange } from "../shared/lunchRushPeriodIds";
import { t } from "../i18n";

export type WeeklyLeaderboardLoadState =
  | { phase: "loading" }
  | { phase: "loaded"; result: GetWeeklyLeaderboardResult };

export interface CurrentUserWeeklyBest {
  score: number;
  rank: number;
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/** e.g. "9/14〜20" or "9/28〜10/04" -- month is only repeated on the end date when the week
 *  crosses a month boundary, so the common case stays short enough for a single-line 390px header. */
export function formatWeekRangeLabel(range: JstWeekRange): string {
  const start = `${range.monday.month}/${pad2(range.monday.day)}`;
  const end =
    range.monday.month === range.sunday.month
      ? `${pad2(range.sunday.day)}`
      : `${range.sunday.month}/${pad2(range.sunday.day)}`;
  return `${start}${t("commonUi.weeklyRanking.weekRangeSeparator")}${end}`;
}

/** 1st/2nd/3rd get a medal; everyone else gets "N位" -- matches the emoji-forward visual
 *  language MissionResultOverlay already established. */
export function rankLabel(rank: number): string {
  if (rank === 1) return "\u{1F947}";
  if (rank === 2) return "\u{1F948}";
  if (rank === 3) return "\u{1F949}";
  return t("commonUi.weeklyRanking.rank", { rank });
}

export function formatRankingScore(score: number): string {
  return score.toLocaleString("ja-JP");
}

/** Extracts the signed-in user's own weekly best score & rank from a loaded leaderboard result
 *  (whether inside TOP 10 or in `currentUserOutsideTop`). */
export function extractCurrentUserWeeklyBest(
  result: GetWeeklyLeaderboardResult | null,
): CurrentUserWeeklyBest | null {
  if (!result || result.status !== "success") return null;
  const inTop = result.top.find((entry) => entry.isCurrentUser);
  if (inTop) return { score: inTop.score, rank: inTop.rank };
  if (result.currentUserOutsideTop) {
    return { score: result.currentUserOutsideTop.score, rank: result.currentUserOutsideTop.rank };
  }
  return null;
}

/** Single read hook shared by `WeeklyRankingOverlay` (RESULT sheet) and `LunchRushScreen`
 *  (Issue #1070 integrated screen). Reads exclusively through `../firebase`'s
 *  `getWeeklyLeaderboard()` so Firebase access never scatters into UI components. */
export function useWeeklyLeaderboard(): {
  state: WeeklyLeaderboardLoadState;
  retry: () => void;
} {
  const [state, setState] = useState<WeeklyLeaderboardLoadState>({ phase: "loading" });

  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let settled = false;
    function finish(result: GetWeeklyLeaderboardResult) {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      setState({ phase: "loaded", result });
    }

    const timeout = window.setTimeout(() => finish({ status: "error", message: "Leaderboard request timed out" }), 10_000);
    void getWeeklyLeaderboard().then(finish, (error: unknown) => {
      finish({ status: "error", message: String(error) });
    });

    return () => {
      settled = true;
      window.clearTimeout(timeout);
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setState({ phase: "loading" });
    setAttempt((current) => current + 1);
  }, []);

  return { state, retry };
}
