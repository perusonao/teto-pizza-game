import { describe, expect, it } from "vitest";
import { settleWeeklyRewards } from "./weeklyRewardsSettle";

const answer = {
  finalizedThrough: "weekly_2027-W05",
  rewards: [
    { periodId: "weekly_2027-W05", rank: 1, pitz: 500 },
    { periodId: "weekly_2027-W04", rank: 4, pitz: 100 },
  ],
};

describe("settleWeeklyRewards (the pure half of R-3's save-side guard)", () => {
  it("pays every week of a fresh save, records the markers and raises checkedThrough", () => {
    const settled = settleWeeklyRewards(undefined, answer);
    expect(settled.newRewards).toEqual(answer.rewards);
    expect(settled.totalPitz).toBe(600);
    expect(settled.weeklyRewards).toEqual({
      checkedThrough: "weekly_2027-W05",
      claimed: { "weekly_2027-W04": { rank: 4, pitz: 100 }, "weekly_2027-W05": { rank: 1, pitz: 500 } },
    });
  });

  it("pays only the weeks with no marker (the server's amount for a marked week is ignored)", () => {
    const settled = settleWeeklyRewards({ claimed: { "weekly_2027-W05": { rank: 1, pitz: 500 } } }, { ...answer, rewards: [{ ...answer.rewards[0], pitz: 300 }, answer.rewards[1]] });
    expect(settled.newRewards).toEqual([answer.rewards[1]]);
    expect(settled.totalPitz).toBe(100);
    expect(settled.weeklyRewards.claimed["weekly_2027-W05"]).toEqual({ rank: 1, pitz: 500 });
  });

  it("settling the same answer again pays nothing and changes nothing", () => {
    const first = settleWeeklyRewards(undefined, answer);
    const again = settleWeeklyRewards(first.weeklyRewards, answer);
    expect(again.newRewards).toEqual([]);
    expect(again.totalPitz).toBe(0);
    expect(again.weeklyRewards).toEqual(first.weeklyRewards);
  });

  it("an answer with no rewards still raises checkedThrough (so the client does not ask again) and pays nothing", () => {
    const settled = settleWeeklyRewards(undefined, { finalizedThrough: "weekly_2027-W05", rewards: [] });
    expect(settled.newRewards).toEqual([]);
    expect(settled.weeklyRewards).toEqual({ checkedThrough: "weekly_2027-W05", claimed: {} });
  });

  it("a week listed twice in one answer pays once", () => {
    const settled = settleWeeklyRewards(undefined, { finalizedThrough: "weekly_2027-W05", rewards: [answer.rewards[0], answer.rewards[0]] });
    expect(settled.totalPitz).toBe(500);
  });

  it("an older finalizedThrough never lowers the one held", () => {
    const settled = settleWeeklyRewards({ checkedThrough: "weekly_2027-W09", claimed: {} }, { finalizedThrough: "weekly_2027-W05", rewards: [] });
    expect(settled.weeklyRewards.checkedThrough).toBe("weekly_2027-W09");
  });

  it("excludes malformed reward entries rejected by save normalization from newRewards and totalPitz", () => {
    const settled = settleWeeklyRewards(undefined, {
      finalizedThrough: "weekly_2027-W05",
      rewards: [
        { periodId: "not-a-period", rank: 1, pitz: 500 },
        { periodId: "weekly_2027-W05", rank: 1, pitz: Number.NaN },
        { periodId: "weekly_2027-W04", rank: 0, pitz: 300 },
        { periodId: "weekly_2027-W03", rank: 2, pitz: -100 },
        { periodId: "weekly_2027-W02", rank: 3, pitz: 200 },
      ],
    });
    expect(settled.newRewards).toEqual([{ periodId: "weekly_2027-W02", rank: 3, pitz: 200 }]);
    expect(settled.totalPitz).toBe(200);
    expect(settled.weeklyRewards.claimed).toEqual({
      "weekly_2027-W02": { rank: 3, pitz: 200 },
    });
  });

  it("keeps newRewards and claimed markers consistent so re-settling malformed responses never double-pays", () => {
    const malformed = {
      finalizedThrough: "weekly_2027-W05",
      rewards: [
        { periodId: "bad-id", rank: 1, pitz: 500 },
        { periodId: "weekly_2027-W05", rank: 99, pitz: 500 },
      ],
    };
    const first = settleWeeklyRewards(undefined, malformed);
    expect(first.newRewards).toEqual([]);
    expect(first.totalPitz).toBe(0);
    expect(first.weeklyRewards.claimed).toEqual({});
  });
});
