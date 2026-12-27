import { isoWeekId, jstWeekRange, type JstWeekRange } from "./lunchRushPeriodIds";

/**
 * Lunch Rush weekly ranking rewards (Issue #1080, design: docs/design/
 * TETO_LUNCH-RUSH-WEEKLY-REWARDS_1.0_DESIGN_2026-12-07.md, Owner decisions R-1..R-14 in PR #1081).
 * The one place the reward table and the "which weeks can be claimed" rules live; both the Cloud Function
 * (functions/src/claimWeeklyRankReward.ts) and the client import it (like ./lunchRushPeriodIds.ts), so the
 * start screen's "what would this rank pay" line can never drift from what the server pays. The amount that is
 * actually granted is always the one the server returns -- this table is display-only on the client (R-6).
 * Pure functions of an epoch-ms timestamp: no clock, no Firebase.
 */

/** Bumped whenever the reward amounts change; stored on the server's claim record. */
export const WEEKLY_REWARD_TABLE_VERSION = 1;

/** R-5: only an entry that served at least one pizza counts (score = servedCount * 100 + quality total). */
export const WEEKLY_REWARD_MIN_SCORE = 100;

/** Ranks 1..10 are paid (D-2). */
export const WEEKLY_REWARD_MAX_RANK = 10;

/** R-8: finished weeks that can still be claimed (the newest four). */
export const WEEKLY_REWARD_CLAIM_WINDOW = 4;

/** R-1: a week counts as finished only this long after Monday 00:00 JST, so a submission that was in flight at the boundary has landed. */
export const WEEKLY_FINALIZE_GRACE_MS = 10 * 60 * 1000;

/**
 * Open question 1 (Owner decision 2026-12-08): the first week that pays. Weeks before it are never paid, even inside
 * the four-week window, so nobody collects retroactively for weeks that had no announced reward. Set to the first
 * ISO week after the release that ships the claim UI; keep it in step with that release.
 */
export const WEEKLY_REWARD_FIRST_PERIOD_ID = "weekly_2027-W01";

/** The largest amount the table pays (the client uses it to reject an implausible server response). */
export const WEEKLY_REWARD_MAX_PITZ = 500;

/** D-2: 1st 500 / 2nd 300 / 3rd 200 / 4th-10th 100; anything else 0. */
export function weeklyRewardPitzForRank(rank: number): number {
  if (!Number.isInteger(rank) || rank < 1 || rank > WEEKLY_REWARD_MAX_RANK) return 0;
  if (rank === 1) return 500;
  if (rank === 2) return 300;
  if (rank === 3) return 200;
  return 100;
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * The newest `WEEKLY_REWARD_CLAIM_WINDOW` finished weeks (newest first), as leaderboard period ids. "Finished" =
 * strictly before the week that `nowMs - GRACE` falls in, so during the first ten minutes of a new week the week
 * that just ended is still not finished. Period ids are zero-padded `YYYY-Www`, so their string order is time order.
 */
export function finalizedWeeklyPeriodIds(nowMs: number): string[] {
  if (!Number.isFinite(nowMs)) return [];
  const reference = nowMs - WEEKLY_FINALIZE_GRACE_MS;
  const ids: string[] = [];
  for (let back = 1; back <= WEEKLY_REWARD_CLAIM_WINDOW; back += 1) {
    ids.push(`weekly_${isoWeekId(reference - back * WEEK_MS)}`);
  }
  return ids;
}

/** `finalizedWeeklyPeriodIds` minus the weeks before `WEEKLY_REWARD_FIRST_PERIOD_ID`: the weeks the server may pay. */
export function claimableWeeklyPeriodIds(nowMs: number): string[] {
  return finalizedWeeklyPeriodIds(nowMs).filter((periodId) => periodId >= WEEKLY_REWARD_FIRST_PERIOD_ID);
}

/** `weekly_YYYY-Www` -- the only shape a period id may have in a claim record or a server response. */
export const WEEKLY_PERIOD_ID_PATTERN = /^weekly_\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/;

/**
 * The Monday..Sunday JST dates of a `weekly_YYYY-Www` period (for the dialog's "3/08〜14" label), or `null` for anything that is not
 * a period id. ISO week 1 is the week with January 4th; Monday of week N is that Monday plus N-1 weeks.
 */
export function weeklyPeriodRange(periodId: string): JstWeekRange | null {
  if (!WEEKLY_PERIOD_ID_PATTERN.test(periodId)) return null;
  const year = Number(periodId.slice(7, 11));
  const week = Number(periodId.slice(13));
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const mondayOfWeek1 = Date.UTC(year, 0, 4 - ((jan4.getUTCDay() + 6) % 7));
  const monday = mondayOfWeek1 + (week - 1) * WEEK_MS;
  // 03:00 UTC = 12:00 JST on that Monday: well inside the day, so `jstWeekRange` reads the intended week.
  const mondayNoonJst = monday + 3 * 60 * 60 * 1000;
  // Reject non-existent ISO week 53 in 52-week years instead of silently rolling over into next year's W01.
  if (`weekly_${isoWeekId(mondayNoonJst)}` !== periodId) return null;
  return jstWeekRange(mondayNoonJst);
}
