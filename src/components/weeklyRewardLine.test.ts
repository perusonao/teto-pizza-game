import { describe, expect, it } from "vitest";
import type { GetWeeklyLeaderboardResult } from "../firebase";
import { buildWeeklyRewardLine } from "./weeklyRewardLine";

const WEEK_RANGE = {
  monday: { year: 2026, month: 12, day: 7 },
  sunday: { year: 2026, month: 12, day: 13 },
};

function entry(rank: number, score: number, isCurrentUser = false) {
  return {
    rank,
    score,
    achievedAt: null,
    isCurrentUser,
    displayName: `p${rank}`,
  };
}

function top10(
  me: number | null,
  scoreOf: (rank: number) => number = (rank) => 2000 - rank * 100,
) {
  return Array.from({ length: 10 }, (_, index) =>
    entry(index + 1, scoreOf(index + 1), me === index + 1),
  );
}

function success(
  top: ReturnType<typeof top10>,
  outside: { rank: number; score: number } | null = null,
): GetWeeklyLeaderboardResult {
  return {
    status: "success",
    periodId: "weekly_2026-W50",
    weekRange: WEEK_RANGE,
    top,
    currentUserOutsideTop: outside
      ? { ...outside, displayName: "me", achievedAt: null }
      : null,
  };
}

describe("buildWeeklyRewardLine (Issue #1080 P4)", () => {
  it("shows nothing while loading, unavailable, or failed", () => {
    expect(buildWeeklyRewardLine(null)).toBeNull();
    expect(buildWeeklyRewardLine({ status: "unavailable" })).toBeNull();
    expect(buildWeeklyRewardLine({ status: "error", message: "x" })).toBeNull();
  });

  it("no entry this week: the reward range with the 100-point floor", () => {
    expect(buildWeeklyRewardLine(success(top10(null)))).toEqual({
      kind: "none",
      text: "100点以上で10位以内 → 100〜500 Pitz",
    });
    expect(buildWeeklyRewardLine(success([]))?.kind).toBe("none");
  });

  it.each([
    [1, 500],
    [2, 300],
    [3, 200],
    [4, 100],
    [10, 100],
  ])("in the top 10 at rank %i pays %i Pitz", (rank, pitz) => {
    expect(buildWeeklyRewardLine(success(top10(rank)))).toEqual({
      kind: "in-top",
      text: `いま ${rank}位 → ${pitz} Pitz（週末に確定）`,
    });
  });

  it("a top-10 entry under 100 points pays nothing, so it shows the floor instead of a Pitz amount", () => {
    const board = success([entry(1, 80, true)]);
    expect(buildWeeklyRewardLine(board)).toEqual({
      kind: "below-min",
      text: "100点以上で報酬の対象になります",
    });
  });

  it("outside the top 10: no rank number, and the points to pass the current 10th (a tie loses)", () => {
    const board = success(top10(null), { rank: 14, score: 700 });
    // 10th has 1000; own 700 needs 1001 -> 301
    expect(buildWeeklyRewardLine(board)).toEqual({
      kind: "outside",
      text: "いま圏外。10位まであと301点（100 Pitz）",
    });
  });

  it("outside entry under 100 points shows the floor, not a distance", () => {
    expect(
      buildWeeklyRewardLine(success(top10(null), { rank: 30, score: 90 }))
        ?.kind,
    ).toBe("below-min");
  });
});
