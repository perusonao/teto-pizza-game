/**
 * Lunch Rush weekly ranking rewards (Issue #1080 P2, design §3.5): the pure part of paying the server's answer into the save.
 *
 * The amounts are the SERVER's (R-6): `claimWeeklyRankReward` (src/firebase/claimWeeklyRankReward.ts) returns the weeks that pay and
 * what each paid, and this only decides which of them are new for this save. A week whose marker is already in `claimed` pays nothing
 * again (the save-side half of R-3's double guard; the server returns the same answer for a week every time, so a failed save is
 * simply asked again). `checkedThrough` moves up to the server's `finalizedThrough` even when nothing pays, so the client does not ask
 * again until a newer week has finished (§3.5-6).
 */
import type { WeeklyRankReward } from "../../firebase/claimWeeklyRankReward";
import {
  DEFAULT_WEEKLY_REWARDS_SAVE,
  mergeWeeklyRewardsSave,
  normalizeWeeklyRewardsSave,
  type WeeklyRewardsSaveState,
} from "./weeklyRewardsSave";

export interface WeeklyRewardsServerAnswer {
  finalizedThrough: string;
  rewards: readonly Pick<WeeklyRankReward, "periodId" | "rank" | "pitz">[];
}

export interface WeeklyRewardsSettlement {
  /** The weeks this save had not been paid for yet, in the server's order (newest first). */
  newRewards: { periodId: string; rank: number; pitz: number }[];
  totalPitz: number;
  /** The save state once the answer is applied (markers for `newRewards`, `checkedThrough` raised). */
  weeklyRewards: WeeklyRewardsSaveState;
}

/** Applies a server answer to the held `weeklyRewards` (absent = nothing claimed). Pure; idempotent: settling the result again pays nothing. */
export function settleWeeklyRewards(current: WeeklyRewardsSaveState | undefined, answer: WeeklyRewardsServerAnswer): WeeklyRewardsSettlement {
  const base = current ?? DEFAULT_WEEKLY_REWARDS_SAVE;
  const candidateOrder: string[] = [];
  const markers: Record<string, { rank: number; pitz: number }> = {};
  for (const reward of answer.rewards) {
    if (base.claimed[reward.periodId] !== undefined || markers[reward.periodId] !== undefined) continue;
    candidateOrder.push(reward.periodId);
    markers[reward.periodId] = { rank: reward.rank, pitz: reward.pitz };
  }
  const normalized = normalizeWeeklyRewardsSave({ checkedThrough: answer.finalizedThrough, claimed: markers });
  const weeklyRewards = mergeWeeklyRewardsSave(base, normalized);
  const newRewards: WeeklyRewardsSettlement["newRewards"] = [];
  for (const periodId of candidateOrder) {
    const marker = normalized.claimed[periodId];
    if (marker === undefined || weeklyRewards.claimed[periodId] === undefined) continue;
    newRewards.push({ periodId, rank: marker.rank, pitz: marker.pitz });
  }
  return { newRewards, totalPitz: newRewards.reduce((sum, reward) => sum + reward.pitz, 0), weeklyRewards };
}
