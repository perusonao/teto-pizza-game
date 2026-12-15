import { getFunctions, httpsCallable, type Functions } from "firebase/functions";
import { getFirebaseApp } from "./client";
import { ensureAnonymousUser } from "./auth";
import {
  WEEKLY_PERIOD_ID_PATTERN,
  WEEKLY_REWARD_MAX_PITZ,
  WEEKLY_REWARD_MAX_RANK,
  WEEKLY_REWARD_MIN_SCORE,
} from "../shared/lunchRushWeeklyRewards";

/**
 * Lunch Rush weekly ranking rewards (Issue #1080 P1). The client's one call to the `claimWeeklyRankReward` Callable Function
 * (functions/src/claimWeeklyRankReward.ts): the server decides which finished weeks pay, the rank and the amount, and returns the
 * same answer for the same week every time. This module only asks and sanitizes the answer; crediting Pitz and the save marker
 * are P2. Never throws and never writes Firestore (like ./submitLunchRushScore.ts): a failed call is a typed result, so a
 * ranking problem can never become a gameplay problem (R-10).
 */

export interface WeeklyRankReward {
  periodId: string;
  rank: number;
  pitz: number;
  score: number;
}

export type ClaimWeeklyRankRewardResult =
  /** Firebase is unconfigured or no auth user could be established. */
  | { status: "unavailable" }
  /** The call failed (network, an older server without the Function, a rejected request, an unusable response). Logged only, never shown. */
  | { status: "failed"; message: string }
  | {
      status: "success";
      /** The newest finished week the server looked at, `weekly_YYYY-Www`. */
      finalizedThrough: string;
      /** Weeks that pay, newest first (only entries that passed `sanitizeRewards`). */
      rewards: WeeklyRankReward[];
    };

let cachedFunctions: Functions | null | undefined;

// Must match functions/src/index.ts's `onCall({ region })`, see ./submitLunchRushScore.ts.
const FUNCTIONS_REGION = "asia-northeast1";

function getFirebaseFunctions(): Functions | null {
  if (cachedFunctions !== undefined) return cachedFunctions;
  const app = getFirebaseApp();
  cachedFunctions = app ? getFunctions(app, FUNCTIONS_REGION) : null;
  return cachedFunctions;
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

/**
 * A reward the client will credit must look like one: a well-formed week id, rank 1..10, a positive whole Pitz amount no larger than
 * the table's top prize, and a score meeting the one-pizza minimum. The amount itself is the server's (R-6) -- this only drops an unusable entry instead of crediting it.
 * An entry for the same week twice keeps the first.
 */
function sanitizeRewards(raw: unknown): WeeklyRankReward[] | null {
  if (!Array.isArray(raw)) return null;
  const seen = new Set<string>();
  const rewards: WeeklyRankReward[] = [];
  for (const item of raw) {
    if (typeof item !== "object" || item === null) continue;
    const { periodId, rank, pitz, score } = item as Record<string, unknown>;
    if (typeof periodId !== "string" || !WEEKLY_PERIOD_ID_PATTERN.test(periodId) || seen.has(periodId)) continue;
    if (!isPositiveInteger(rank) || rank > WEEKLY_REWARD_MAX_RANK) continue;
    if (!isPositiveInteger(pitz) || pitz > WEEKLY_REWARD_MAX_PITZ) continue;
    if (typeof score !== "number" || !Number.isFinite(score) || score < WEEKLY_REWARD_MIN_SCORE) continue;
    seen.add(periodId);
    rewards.push({ periodId, rank, pitz, score });
  }
  return rewards;
}

export async function claimWeeklyRankReward(): Promise<ClaimWeeklyRankRewardResult> {
  try {
    const functions = getFirebaseFunctions();
    if (!functions) return { status: "unavailable" };

    const user = await ensureAnonymousUser();
    if (!user) return { status: "unavailable" };

    const callable = httpsCallable<Record<string, never>, unknown>(functions, "claimWeeklyRankReward");
    const response = await callable({});
    const data = response.data as { finalizedThrough?: unknown; rewards?: unknown } | null;
    const rewards = sanitizeRewards(data?.rewards);
    if (
      !data ||
      typeof data.finalizedThrough !== "string" ||
      !WEEKLY_PERIOD_ID_PATTERN.test(data.finalizedThrough) ||
      rewards === null
    ) {
      return { status: "failed", message: "Unexpected claimWeeklyRankReward response." };
    }
    return { status: "success", finalizedThrough: data.finalizedThrough, rewards };
  } catch (error) {
    return { status: "failed", message: error instanceof Error ? error.message : String(error) };
  }
}

/** Test-only: clears the cached Functions instance (mirrors ./submitLunchRushScore.ts). */
export function __resetClaimWeeklyRankRewardForTests(): void {
  cachedFunctions = undefined;
}
