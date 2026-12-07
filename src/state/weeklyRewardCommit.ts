/**
 * Lunch Rush weekly ranking rewards (Issue #1080 P2, design §3.5): the server's answer paid into the save as ONE verified write -- the
 * pattern of ./shopExpansionCommit.ts and `runHomeMenuSettlement` (./roundCommit.ts).
 *
 *   1. only the amounts the server returned are paid (`claimWeeklyRankReward`, R-6); nothing here knows the reward table.
 *   1b. a `weeklyRewards` a newer build stored is never replaced, so nothing is paid (the marker could not be recorded).
 *   2. durable progress first: the saved Pitz must still be the state's Pitz (`runHomeMenuSettlement`'s condition), else nothing is
 *      written and the HOME after the next load asks again -- the server returns the same answer.
 *   3. weeks the SAVED markers already hold pay nothing (another tab got there first); the state's own markers count too.
 *   4. `commitProgress`: Pitz, the markers and `checkedThrough` go into one `setItem`, read back. A refusal (stale-save, quota,
 *      storage, mismatch) dispatches nothing: no Pitz, no marker, no `checkedThrough` -- the next HOME asks again (R-10).
 *   5. a week with nothing to pay still writes `checkedThrough` (so the client does not ask again until a newer week has finished);
 *      only a write that paid something returns a `credited` list for the HOME dialog (P3, R-9).
 *
 * Nothing calls this yet: P3 adds the HOME flow and the dialog.
 */
import type { ClaimWeeklyRankRewardResult } from "../firebase/claimWeeklyRankReward";
import { getDefaultStorage, loadSave, SAVE_STORAGE_KEY, type StorageLike } from "./persistence";
import { gameReducer, type GameAction, type GameState } from "./gameReducer";
import { commitStep, type CommittedStep, type IgnoredStep, type RefusedStep } from "./roundCommit";
import { mergeWeeklyRewardsSave, readWeeklyRewardsSave, sameWeeklyRewardsSave, WEEKLY_REWARDS_SAVE_KEY } from "./save/weeklyRewardsSave";
import { settleWeeklyRewards } from "./save/weeklyRewardsSettle";

export interface WeeklyRewardCredited {
  periodId: string;
  rank: number;
  pitz: number;
}

export type WeeklyRewardClaimStep =
  /** Written. `credited` is empty when only `checkedThrough` moved (nothing to pay: no dialog). */
  | (CommittedStep & { credited: WeeklyRewardCredited[]; totalPitz: number })
  | RefusedStep
  /** No usable server answer, a round in progress, durable progress ahead of the state, or nothing to write. */
  | IgnoredStep;

/** A newer build's `weeklyRewards` is never overwritten, so a marker could not be recorded: paying then would pay again later. */
function storedByNewerBuild(storage: StorageLike | null): boolean {
  try {
    const raw = storage?.getItem(SAVE_STORAGE_KEY);
    if (!raw) return false;
    const root: unknown = JSON.parse(raw);
    if (typeof root !== "object" || root === null || Array.isArray(root)) return false;
    return readWeeklyRewardsSave((root as Record<string, unknown>)[WEEKLY_REWARDS_SAVE_KEY]).report.status === "newer-version";
  } catch {
    return false;
  }
}

export function runWeeklyRewardClaim(
  state: GameState,
  answer: ClaimWeeklyRankRewardResult,
  storage: StorageLike | null = getDefaultStorage(),
): WeeklyRewardClaimStep {
  if (answer.status !== "success") return { status: "ignored" };
  if (state.dinner !== null || state.isMissionRound) return { status: "ignored" };

  if (storedByNewerBuild(storage)) return { status: "ignored" };
  const saved = loadSave(storage);
  if (saved.pitzBalance !== state.pitzBalance) return { status: "ignored" };

  // Settle against what is saved AND what the state holds, so a marker either of them has is never paid a second time.
  const known = saved.weeklyRewards && state.weeklyRewards ? mergeWeeklyRewardsSave(saved.weeklyRewards, state.weeklyRewards) : (saved.weeklyRewards ?? state.weeklyRewards);
  const settled = settleWeeklyRewards(known, answer);
  if (settled.newRewards.length === 0 && sameWeeklyRewardsSave(settled.weeklyRewards, known)) return { status: "ignored" };

  // The action carries only the weeks this save is not yet paid for (against saved AND state markers), so the reducer on the real state
  // pays exactly what was written -- never more.
  const action: GameAction = { type: "CREDIT_WEEKLY_REWARDS", finalizedThrough: answer.finalizedThrough, rewards: settled.newRewards };
  const next = gameReducer({ ...state, ...(known ? { weeklyRewards: known } : {}) }, action);
  const step = commitStep(next, undefined, [action], storage, "weekly-reward", null);
  return step.status === "committed" ? { ...step, credited: settled.newRewards, totalPitz: settled.totalPitz } : step;
}
