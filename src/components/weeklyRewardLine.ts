import type { GetWeeklyLeaderboardResult } from "../firebase";
import {
  WEEKLY_REWARD_MAX_RANK,
  WEEKLY_REWARD_MIN_SCORE,
  weeklyRewardPitzForRank,
} from "../shared/lunchRushWeeklyRewards";

export type WeeklyRewardLineKind = "none" | "below-min" | "in-top" | "outside";

export interface WeeklyRewardLine {
  kind: WeeklyRewardLineKind;
  text: string;
}

/** Cheapest and richest reward, read from the shared table (R-6) rather than repeated here. */
const MIN_REWARD = weeklyRewardPitzForRank(WEEKLY_REWARD_MAX_RANK);
const MAX_REWARD = weeklyRewardPitzForRank(1);

/**
 * Issue #1080 P4 (design section 3.6 B, R-14=A). The one line under 今週のベスト on the Lunch Rush
 * start screen: "what would I get if the week ended now". Built only from the leaderboard result the
 * screen already loads (no extra read). Returns `null` while loading or when the read failed or the
 * board is unavailable, so the screen shows no line at all (same as the "—" of 今週のベスト).
 *
 * - no entry this week            -> the range of rewards, with the 100-point floor spelled out
 * - own entry below the floor     -> the floor (a rank inside the top 10 pays nothing under 100)
 * - own entry in the top 10       -> "いま N位 → X Pitz（週末に確定）"
 * - own entry outside the top 10  -> "いま圏外" (the outside rank is an approximation, so no number)
 *                                    and the points still needed to take 10th place
 */
export function buildWeeklyRewardLine(
  result: GetWeeklyLeaderboardResult | null,
): WeeklyRewardLine | null {
  if (!result || result.status !== "success") return null;

  const inTop = result.top.find((entry) => entry.isCurrentUser);
  const own = inTop ?? result.currentUserOutsideTop;
  if (!own) {
    return {
      kind: "none",
      text: `${WEEKLY_REWARD_MIN_SCORE}点以上で10位以内 → ${MIN_REWARD}〜${MAX_REWARD} Pitz`,
    };
  }
  if (own.score < WEEKLY_REWARD_MIN_SCORE) {
    return {
      kind: "below-min",
      text: `${WEEKLY_REWARD_MIN_SCORE}点以上で報酬の対象になります`,
    };
  }
  if (inTop) {
    return {
      kind: "in-top",
      text: `いま ${inTop.rank}位 → ${weeklyRewardPitzForRank(inTop.rank)} Pitz（週末に確定）`,
    };
  }
  const tenth = result.top[WEEKLY_REWARD_MAX_RANK - 1];
  if (!tenth) return { kind: "outside", text: "いま圏外" };
  // A tie loses to the earlier achiever, so 10th place needs strictly more than the current 10th. (Own is already
  // at or above the 100-point floor here, so the 10th's score + 1 is never a target below it.)
  const needed = tenth.score + 1 - own.score;
  return {
    kind: "outside",
    text: `いま圏外。10位まであと${needed.toLocaleString("ja-JP")}点（${MIN_REWARD} Pitz）`,
  };
}
