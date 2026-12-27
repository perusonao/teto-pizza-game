import { describe, expect, it } from "vitest";
import { isoWeekId, jstWeekRange } from "./lunchRushPeriodIds";
import {
  claimableWeeklyPeriodIds,
  finalizedWeeklyPeriodIds,
  WEEKLY_PERIOD_ID_PATTERN,
  WEEKLY_REWARD_FIRST_PERIOD_ID,
  WEEKLY_REWARD_MAX_PITZ,
  weeklyPeriodRange,
  weeklyRewardPitzForRank,
} from "./lunchRushWeeklyRewards";

const jst = (iso: string) => Date.parse(`${iso}+09:00`);

describe("weeklyRewardPitzForRank (D-2)", () => {
  it.each([
    [1, 500],
    [2, 300],
    [3, 200],
    [4, 100],
    [7, 100],
    [10, 100],
    [11, 0],
    [0, 0],
    [-1, 0],
    [1.5, 0],
    [Number.NaN, 0],
  ])("rank %s pays %s", (rank, pitz) => {
    expect(weeklyRewardPitzForRank(rank)).toBe(pitz);
  });

  it("the largest payout is WEEKLY_REWARD_MAX_PITZ", () => {
    const all = Array.from({ length: 12 }, (_, i) => weeklyRewardPitzForRank(i + 1));
    expect(Math.max(...all)).toBe(WEEKLY_REWARD_MAX_PITZ);
  });
});

describe("finalizedWeeklyPeriodIds (R-1 grace, R-8 window)", () => {
  it("mid-week: the four weeks before the current one, newest first", () => {
    // 2026-12-09 is Wednesday of ISO week 2026-W50.
    expect(finalizedWeeklyPeriodIds(jst("2026-12-09T12:00:00"))).toEqual([
      "weekly_2026-W49",
      "weekly_2026-W48",
      "weekly_2026-W47",
      "weekly_2026-W46",
    ]);
  });

  it("Monday 00:09 JST: the week that just ended is not finished yet", () => {
    // 2026-12-14 is Monday of W51; the grace keeps W50 open until 00:10.
    expect(finalizedWeeklyPeriodIds(jst("2026-12-14T00:09:59"))[0]).toBe("weekly_2026-W49");
  });

  it("Monday 00:10 JST: the week that just ended is finished", () => {
    expect(finalizedWeeklyPeriodIds(jst("2026-12-14T00:10:00"))[0]).toBe("weekly_2026-W50");
  });

  it("Sunday 23:59 JST is still inside the week: nothing new yet", () => {
    expect(finalizedWeeklyPeriodIds(jst("2026-12-13T23:59:59"))[0]).toBe("weekly_2026-W49");
  });

  it("crosses a 53-week year: 2026-W53 then 2027-W01", () => {
    expect(finalizedWeeklyPeriodIds(jst("2027-01-12T12:00:00"))).toEqual([
      "weekly_2027-W01",
      "weekly_2026-W53",
      "weekly_2026-W52",
      "weekly_2026-W51",
    ]);
  });

  it("every id has the period-id shape and sorts in time order", () => {
    const ids = finalizedWeeklyPeriodIds(jst("2027-01-12T12:00:00"));
    for (const id of ids) expect(id).toMatch(WEEKLY_PERIOD_ID_PATTERN);
    expect([...ids].sort().reverse()).toEqual(ids);
  });
});

describe("claimableWeeklyPeriodIds (open question 1: first paying week)", () => {
  it("the first paying week is a real, well-formed ISO week", () => {
    expect(WEEKLY_REWARD_FIRST_PERIOD_ID).toMatch(WEEKLY_PERIOD_ID_PATTERN);
  });

  it("before the first week has finished nothing is claimable, even though weeks are finished", () => {
    const now = jst("2027-01-05T12:00:00"); // W01 is the current week
    expect(finalizedWeeklyPeriodIds(now).length).toBe(4);
    expect(claimableWeeklyPeriodIds(now)).toEqual([]);
  });

  it("the first paying week becomes claimable at 00:10 on the Monday after it", () => {
    expect(claimableWeeklyPeriodIds(jst("2027-01-11T00:09:00"))).toEqual([]);
    expect(claimableWeeklyPeriodIds(jst("2027-01-11T00:10:00"))).toEqual(["weekly_2027-W01"]);
  });

  it("weeks before the first paying week never come back, however long the window", () => {
    const ids = claimableWeeklyPeriodIds(jst("2027-01-12T12:00:00"));
    expect(ids).toEqual(["weekly_2027-W01"]);
  });

  it("once four paying weeks exist the whole window is claimable", () => {
    const ids = claimableWeeklyPeriodIds(jst("2027-02-09T12:00:00"));
    expect(ids).toEqual(["weekly_2027-W05", "weekly_2027-W04", "weekly_2027-W03", "weekly_2027-W02"]);
  });
});

describe("WEEKLY_PERIOD_ID_PATTERN", () => {
  it.each(["weekly_2026-W01", "weekly_2026-W53", "weekly_2027-W10"])("accepts %s", (id) => {
    expect(id).toMatch(WEEKLY_PERIOD_ID_PATTERN);
  });
  it.each(["weekly_2026-W00", "weekly_2026-W54", "monthly_2026-09", "weekly_2026-W5", "all_all", "weekly_2026-W01/x"])(
    "rejects %s",
    (id) => {
      expect(id).not.toMatch(WEEKLY_PERIOD_ID_PATTERN);
    },
  );
});

describe("weeklyPeriodRange", () => {
  it("maps a period id to its Monday..Sunday (round-trips isoWeekId)", () => {
    expect(weeklyPeriodRange("weekly_2027-W05")).toEqual({ monday: { year: 2027, month: 2, day: 1 }, sunday: { year: 2027, month: 2, day: 7 } });
    expect(weeklyPeriodRange("weekly_2027-W01")).toEqual({ monday: { year: 2027, month: 1, day: 4 }, sunday: { year: 2027, month: 1, day: 10 } });
  });
  it("handles a 53-week year and a week that spans a month / year end", () => {
    expect(weeklyPeriodRange("weekly_2026-W53")).toEqual({ monday: { year: 2026, month: 12, day: 28 }, sunday: { year: 2027, month: 1, day: 3 } });
    expect(weeklyPeriodRange("weekly_2026-W01")).toEqual({ monday: { year: 2025, month: 12, day: 29 }, sunday: { year: 2026, month: 1, day: 4 } });
  });
  it("agrees with isoWeekId / jstWeekRange for every week of 2026-2028", () => {
    for (let ms = jst("2026-01-07T12:00:00"); ms < jst("2028-12-31T12:00:00"); ms += 7 * 24 * 3600 * 1000) {
      expect(weeklyPeriodRange(`weekly_${isoWeekId(ms)}`)).toEqual(jstWeekRange(ms));
    }
  });
  it("is null for anything that is not a weekly period id", () => {
    expect(weeklyPeriodRange("monthly_2027-02")).toBeNull();
    expect(weeklyPeriodRange("weekly_2027-W54")).toBeNull();
  });

  it("is null for week 53 of a 52-week ISO year (does not silently roll over into next year's W01)", () => {
    expect(weeklyPeriodRange("weekly_2027-W53")).toBeNull();
    expect(weeklyPeriodRange("weekly_2025-W53")).toBeNull();
  });
});

describe("non-finite timestamp resilience", () => {
  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    "returns empty lists for non-finite nowMs (%s)",
    (badNow) => {
      expect(finalizedWeeklyPeriodIds(badNow)).toEqual([]);
      expect(claimableWeeklyPeriodIds(badNow)).toEqual([]);
    },
  );
});
