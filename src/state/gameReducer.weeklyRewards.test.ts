import { describe, expect, it } from "vitest";
import { createInitialGameState, gameReducer } from "./gameReducer";
import { progressionSnapshotOf } from "./roundCommit";
import { settleWeeklyRewards } from "./save/weeklyRewardsSettle";

/** Issue #1080 P2: CREDIT_WEEKLY_REWARDS -- Pitz from the server's amounts only, once per week, never inside a round. */

const rewards = [
  { periodId: "weekly_2027-W05", rank: 1, pitz: 500 },
  { periodId: "weekly_2027-W04", rank: 4, pitz: 100 },
];
const credit = { type: "CREDIT_WEEKLY_REWARDS", finalizedThrough: "weekly_2027-W05", rewards } as const;

describe("CREDIT_WEEKLY_REWARDS", () => {
  it("adds the amounts and the markers, and the snapshot carries them", () => {
    const state = createInitialGameState(undefined, undefined, 1000);
    const after = gameReducer(state, credit);
    expect(after.pitzBalance).toBe(1600);
    expect(after.weeklyRewards).toEqual({
      checkedThrough: "weekly_2027-W05",
      claimed: { "weekly_2027-W04": { rank: 4, pitz: 100 }, "weekly_2027-W05": { rank: 1, pitz: 500 } },
    });
    expect(progressionSnapshotOf(after, undefined).weeklyRewards).toEqual(after.weeklyRewards);
  });

  it("is idempotent: the same weeks again add nothing", () => {
    const once = gameReducer(createInitialGameState(undefined, undefined, 1000), credit);
    const twice = gameReducer(once, credit);
    expect(twice.pitzBalance).toBe(1600);
    expect(twice.weeklyRewards).toEqual(once.weeklyRewards);
  });

  it("a state that already holds a week's marker pays only the other week", () => {
    const held = settleWeeklyRewards(undefined, { finalizedThrough: "weekly_2027-W05", rewards: [rewards[0]] }).weeklyRewards;
    const state = { ...createInitialGameState(undefined, undefined, 1000), weeklyRewards: held };
    expect(gameReducer(state, credit).pitzBalance).toBe(1100);
  });

  it("does nothing during Lunch Rush", () => {
    const state = { ...createInitialGameState(undefined, undefined, 1000), isMissionRound: true };
    expect(gameReducer(state, credit)).toBe(state);
  });

  it("an answer with no rewards still records checkedThrough and pays nothing", () => {
    const after = gameReducer(createInitialGameState(undefined, undefined, 1000), { type: "CREDIT_WEEKLY_REWARDS", finalizedThrough: "weekly_2027-W05", rewards: [] });
    expect(after.pitzBalance).toBe(1000);
    expect(after.weeklyRewards).toEqual({ checkedThrough: "weekly_2027-W05", claimed: {} });
  });
});
