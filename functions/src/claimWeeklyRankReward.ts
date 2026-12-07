/**
 * Lunch Rush weekly ranking rewards (Issue #1080 P1; design docs/design/
 * TETO_LUNCH-RUSH-WEEKLY-REWARDS_1.0_DESIGN_2026-12-07.md section 3.2, Owner decisions in PR #1081).
 * `claimWeeklyRankReward`'s core, kept like ./submitLunchRushScore.ts: a function over an injected `ClaimFirestoreLike`
 * port so every scenario runs against an in-memory fake; ./index.ts is the only place wiring it to the Admin SDK.
 *
 * Trust boundary: the uid is the Callable's verified auth context and the payload is ignored entirely -- the client never
 * names a week, a rank or an amount. The weeks come from the server clock (`claimableWeeklyPeriodIds`), the rank from the
 * leaderboard entries the server itself wrote, the amount from the shared reward table. A claim record
 * (`users/{uid}/weeklyRewards/{periodId}`) is created once and never changed; asking again for the same week returns the
 * stored record as it is (R-3), so a client that failed to save the grant is simply told the same thing again.
 */
import {
  claimableWeeklyPeriodIds,
  finalizedWeeklyPeriodIds,
  WEEKLY_REWARD_MAX_RANK,
  WEEKLY_REWARD_MIN_SCORE,
  WEEKLY_REWARD_TABLE_VERSION,
  weeklyRewardPitzForRank,
} from "../../src/shared/lunchRushWeeklyRewards";

export type ClaimWeeklyRankRewardErrorCode = "unauthenticated";

export class ClaimWeeklyRankRewardError extends Error {
  readonly code: ClaimWeeklyRankRewardErrorCode;

  constructor(code: ClaimWeeklyRankRewardErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = "ClaimWeeklyRankRewardError";
  }
}

export interface ClaimWeeklyRankRewardAuthContext {
  uid: string;
}

/** What a claim record holds (the stored fields the response is made from). */
export interface StoredWeeklyClaim {
  rank: number;
  pitz: number;
  score: number;
  tableVersion: number;
}

/** One leaderboard entry as the port returns it: only what ranking needs. */
export interface WeeklyEntryRow {
  uid: string;
  score: number;
}

export interface ClaimFirestoreLike {
  /** `users/{uid}/weeklyRewards/{periodId}`, or `null` when none exists (or it is malformed). */
  getClaim(uid: string, periodId: string): Promise<StoredWeeklyClaim | null>;
  /**
   * The top `limit` entries of `leaderboards/{periodId}/entries` ordered `score DESC, achievedAt ASC, uid ASC` (R-4: the
   * leaderboard's own order, with the document id as the last key so an exact tie is still a fixed order).
   */
  readTopEntries(periodId: string, limit: number): Promise<WeeklyEntryRow[]>;
  /**
   * Creates the claim record iff none exists, in one transaction, and returns the record that is stored afterwards (the
   * existing one when a concurrent call won). Never overwrites.
   */
  createClaimIfAbsent(uid: string, periodId: string, claim: StoredWeeklyClaim): Promise<StoredWeeklyClaim>;
}

export interface ClaimWeeklyRankRewardDeps {
  firestore: ClaimFirestoreLike;
  /** Server clock only -- never a client timestamp. */
  now: () => number;
}

export interface WeeklyRewardResult {
  periodId: string;
  rank: number;
  pitz: number;
  score: number;
}

export interface ClaimWeeklyRankRewardResponse {
  /** The newest finished week the server looked at (`weekly_YYYY-Www`); the client records it so it does not ask again until a newer week finishes. */
  finalizedThrough: string;
  /** Weeks that pay, newest first. Weeks with no reward (out of the top 10, score below the floor) are not listed. */
  rewards: WeeklyRewardResult[];
}

export async function handleClaimWeeklyRankReward(
  auth: ClaimWeeklyRankRewardAuthContext | null,
  deps: ClaimWeeklyRankRewardDeps,
): Promise<ClaimWeeklyRankRewardResponse> {
  if (!auth || typeof auth.uid !== "string" || auth.uid.length === 0) {
    throw new ClaimWeeklyRankRewardError("unauthenticated", "Sign-in required.");
  }

  const now = deps.now();
  // The newest finished week, whether or not it pays yet (open question 1): the client's "asked up to here" marker.
  const finalizedThrough = finalizedWeeklyPeriodIds(now)[0];
  const rewards: WeeklyRewardResult[] = [];

  for (const periodId of claimableWeeklyPeriodIds(now)) {
    const stored = await deps.firestore.getClaim(auth.uid, periodId);
    if (stored) {
      rewards.push({ periodId, rank: stored.rank, pitz: stored.pitz, score: stored.score });
      continue;
    }

    const top = await deps.firestore.readTopEntries(periodId, WEEKLY_REWARD_MAX_RANK);
    const index = top.findIndex((row) => row.uid === auth.uid);
    if (index < 0) continue;
    const entry = top[index];
    if (entry.score < WEEKLY_REWARD_MIN_SCORE) continue;

    const rank = index + 1;
    const pitz = weeklyRewardPitzForRank(rank);
    if (pitz <= 0) continue;

    const created = await deps.firestore.createClaimIfAbsent(auth.uid, periodId, {
      rank,
      pitz,
      score: entry.score,
      tableVersion: WEEKLY_REWARD_TABLE_VERSION,
    });
    rewards.push({ periodId, rank: created.rank, pitz: created.pitz, score: created.score });
  }

  return { finalizedThrough, rewards };
}
