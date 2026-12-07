import { describe, expect, it } from "vitest";
import {
  DEFAULT_WEEKLY_REWARDS_SAVE,
  isDefaultWeeklyRewardsSave,
  MAX_STORED_WEEKLY_MARKERS,
  mergeWeeklyRewardsSave,
  normalizeWeeklyRewardsSave,
  readWeeklyRewardsSave,
  sameWeeklyRewardsSave,
  serializeWeeklyRewardsSave,
  weeklyRewardsForWrite,
  type WeeklyRewardsSaveState,
} from "./weeklyRewardsSave";

/** Issue #1080 P2 (R-11): the `weeklyRewards` item -- monotonic, fail-soft, M2 style. */

const SAMPLE: WeeklyRewardsSaveState = {
  checkedThrough: "weekly_2027-W05",
  claimed: { "weekly_2027-W04": { rank: 2, pitz: 300 }, "weekly_2027-W05": { rank: 10, pitz: 100 } },
};

describe("weeklyRewards: read (fail-soft)", () => {
  it("round-trips its own stored form", () => {
    const read = readWeeklyRewardsSave(JSON.parse(JSON.stringify(serializeWeeklyRewardsSave(SAMPLE))));
    expect(read.report).toEqual({ status: "read", droppedEntries: 0 });
    expect(read.state).toEqual(SAMPLE);
  });

  it("absent -> absent; a newer version is read as absent (and flagged); any other version / shape is unreadable", () => {
    expect(readWeeklyRewardsSave(undefined)).toMatchObject({ state: undefined, report: { status: "absent" } });
    expect(readWeeklyRewardsSave({ v: 2, claimed: {} })).toMatchObject({ state: undefined, report: { status: "newer-version" } });
    for (const raw of [{ v: 0 }, { claimed: {} }, "x", 3, null, []]) {
      expect(readWeeklyRewardsSave(raw)).toMatchObject({ state: undefined, report: { status: "unreadable" } });
    }
  });

  it("drops one broken marker or a malformed checkedThrough on its own and keeps the rest", () => {
    const read = readWeeklyRewardsSave({
      v: 1,
      checkedThrough: "2027-W05",
      claimed: {
        "weekly_2027-W01": { rank: 1, pitz: 500 },
        "weekly_2027-W02": { rank: 11, pitz: 100 },
        "weekly_2027-W03": { rank: 3, pitz: 0 },
        "weekly_2027-W04": { rank: 3, pitz: 501 },
        "weekly_2027-W05": { rank: 3.5, pitz: 200 },
        "monthly_2027-02": { rank: 1, pitz: 500 },
        "weekly_2027-W06": "x",
        "weekly_2027-W07": { rank: 4, pitz: 100 },
      },
    });
    expect(read.report).toEqual({ status: "read", droppedEntries: 7 });
    expect(read.state).toEqual({ claimed: { "weekly_2027-W01": { rank: 1, pitz: 500 }, "weekly_2027-W07": { rank: 4, pitz: 100 } } });
  });

  it("a marker's amount is not held to today's table: a past amount (rank 1 once paid 250) stays readable, or the server would pay that week again", () => {
    const read = readWeeklyRewardsSave({ v: 1, claimed: { "weekly_2027-W01": { rank: 1, pitz: 250 } } });
    expect(read.state?.claimed["weekly_2027-W01"]).toEqual({ rank: 1, pitz: 250 });
  });

  it("keeps only the newest 12 markers", () => {
    const claimed: Record<string, { rank: number; pitz: number }> = {};
    for (let week = 1; week <= 20; week += 1) claimed[`weekly_2027-W${String(week).padStart(2, "0")}`] = { rank: 5, pitz: 100 };
    const keys = Object.keys(readWeeklyRewardsSave({ v: 1, claimed }).state!.claimed);
    expect(keys.length).toBe(MAX_STORED_WEEKLY_MARKERS);
    expect(keys[0]).toBe("weekly_2027-W09");
    expect(keys.at(-1)).toBe("weekly_2027-W20");
  });
});

describe("weeklyRewards: merge (union / max; the stored marker stays)", () => {
  it("unions the markers, keeps the stored one for the same week and takes the larger checkedThrough", () => {
    const base: WeeklyRewardsSaveState = { checkedThrough: "weekly_2027-W05", claimed: { "weekly_2027-W05": { rank: 2, pitz: 300 } } };
    const more: WeeklyRewardsSaveState = {
      checkedThrough: "weekly_2027-W04",
      claimed: { "weekly_2027-W05": { rank: 1, pitz: 500 }, "weekly_2027-W04": { rank: 7, pitz: 100 } },
    };
    expect(mergeWeeklyRewardsSave(base, more)).toEqual({
      checkedThrough: "weekly_2027-W05",
      claimed: { "weekly_2027-W04": { rank: 7, pitz: 100 }, "weekly_2027-W05": { rank: 2, pitz: 300 } },
    });
  });

  it("an older snapshot never lowers anything; a missing checkedThrough on either side is the other's", () => {
    expect(mergeWeeklyRewardsSave(SAMPLE, DEFAULT_WEEKLY_REWARDS_SAVE)).toEqual(SAMPLE);
    expect(mergeWeeklyRewardsSave(DEFAULT_WEEKLY_REWARDS_SAVE, SAMPLE)).toEqual(SAMPLE);
  });

  it("is idempotent", () => {
    expect(mergeWeeklyRewardsSave(SAMPLE, SAMPLE)).toEqual(SAMPLE);
  });
});

describe("weeklyRewards: default / same / normalize", () => {
  it("only an empty state with no checkedThrough is the default", () => {
    expect(isDefaultWeeklyRewardsSave(DEFAULT_WEEKLY_REWARDS_SAVE)).toBe(true);
    expect(isDefaultWeeklyRewardsSave({ checkedThrough: "weekly_2027-W05", claimed: {} })).toBe(false);
    expect(isDefaultWeeklyRewardsSave({ claimed: { "weekly_2027-W05": { rank: 1, pitz: 500 } } })).toBe(false);
  });

  it("same compares checkedThrough and every marker", () => {
    expect(sameWeeklyRewardsSave(SAMPLE, { ...SAMPLE })).toBe(true);
    expect(sameWeeklyRewardsSave(SAMPLE, { ...SAMPLE, checkedThrough: "weekly_2027-W06" })).toBe(false);
    expect(sameWeeklyRewardsSave(SAMPLE, { ...SAMPLE, claimed: { ...SAMPLE.claimed, "weekly_2027-W05": { rank: 10, pitz: 99 } } })).toBe(false);
    expect(sameWeeklyRewardsSave(undefined, undefined)).toBe(true);
    expect(sameWeeklyRewardsSave(SAMPLE, undefined)).toBe(false);
  });

  it("normalize drops what the read would drop", () => {
    const bad = { claimed: { "weekly_2027-W05": { rank: 99, pitz: 1 } } } as unknown as WeeklyRewardsSaveState;
    expect(normalizeWeeklyRewardsSave(bad)).toEqual({ claimed: {} });
  });
});

describe("weeklyRewards: write", () => {
  it("the default state writes no key; the stored value is put back as it is", () => {
    expect(weeklyRewardsForWrite(DEFAULT_WEEKLY_REWARDS_SAVE, undefined)).toBeUndefined();
    expect(weeklyRewardsForWrite(undefined, { v: 1, claimed: {} })).toEqual({ v: 1, claimed: {} });
  });

  it("a state with nothing stored is written whole", () => {
    expect(weeklyRewardsForWrite(SAMPLE, undefined)).toEqual({ v: 1, checkedThrough: "weekly_2027-W05", claimed: SAMPLE.claimed });
  });

  it("merges into a stored object of this version and keeps its unknown sub-keys", () => {
    const stored = { v: 1, checkedThrough: "weekly_2027-W03", claimed: { "weekly_2027-W03": { rank: 1, pitz: 500 } }, future: { a: 1 } };
    expect(weeklyRewardsForWrite(SAMPLE, stored)).toEqual({
      v: 1,
      future: { a: 1 },
      checkedThrough: "weekly_2027-W05",
      claimed: { "weekly_2027-W03": { rank: 1, pitz: 500 }, "weekly_2027-W04": { rank: 2, pitz: 300 }, "weekly_2027-W05": { rank: 10, pitz: 100 } },
    });
  });

  it("never replaces a newer build's value", () => {
    const newer = { v: 2, something: "else" };
    expect(weeklyRewardsForWrite(SAMPLE, newer)).toBe(newer);
  });

  it("replaces an unreadable stored value of this build's shape problems", () => {
    expect(weeklyRewardsForWrite(SAMPLE, { v: 0 })).toEqual(serializeWeeklyRewardsSave(SAMPLE));
    expect(weeklyRewardsForWrite(SAMPLE, "garbage")).toEqual(serializeWeeklyRewardsSave(SAMPLE));
  });
});
