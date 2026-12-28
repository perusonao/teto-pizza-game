import { describe, expect, it } from "vitest";
import { chapterForReputation } from "./shopProgression";
import { completeReputationTable } from "./progressionModel";
import { SHOP_RANKS } from "./shopRank";
import { stageReputationFor, stageShopView } from "./stageReputation";

/** #1002 §3.3 (R-6): the stage reputation. */
describe("stageReputationFor", () => {
  const floors = completeReputationTable().chapterFloors;

  it("is the reputation itself while the promotion is off, or without a saved rank (N-5 / §5.5)", () => {
    for (const reputation of [0, 39, 120, 275, 400]) {
      expect(stageReputationFor(reputation, 1, false)).toBe(reputation);
      expect(stageReputationFor(reputation, null, true)).toBe(reputation);
      expect(stageReputationFor(reputation, undefined, true)).toBe(reputation);
    }
  });

  it.each([
    [1, 400, 39],
    [2, 400, 39],
    [3, 400, 109],
    [4, 400, 209],
    [5, 400, 339],
    [6, 900, 900],
    [4, 150, 150],
  ])("saved rank %i, reputation %i -> %i", (rank, reputation, expected) => {
    expect(stageReputationFor(reputation, rank, true)).toBe(expected);
  });

  it("lies in the saved rank's chapter whenever the reputation has reached that rank (N-2)", () => {
    const chapterOfRank = (level: number) => chapterForReputation(SHOP_RANKS[level - 1].floor, floors);
    for (const rank of SHOP_RANKS) {
      for (let reputation = rank.floor; reputation <= 600; reputation += 7) {
        expect(chapterForReputation(stageReputationFor(reputation, rank.level, true), floors)).toBe(chapterOfRank(rank.level));
      }
    }
  });

  it("R-6: the stage-4 arrivals at 275 mean 達人 and reputation 275", () => {
    expect(stageReputationFor(300, 4, true)).toBeLessThan(275); // 職人: capped at 209
    expect(stageReputationFor(300, 5, true)).toBe(300);
    expect(stageReputationFor(260, 5, true)).toBeLessThan(275);
  });

  it("caps non-finite and fractional savedRank safely instead of bypassing the stage cap", () => {
    expect(stageReputationFor(400, Number.NaN, true)).toBe(39);
    expect(stageReputationFor(400, Number.POSITIVE_INFINITY, true)).toBe(39);
    expect(stageReputationFor(400, Number.NEGATIVE_INFINITY, true)).toBe(39);
    expect(stageReputationFor(400, 2.5, true)).toBe(39);
    expect(stageReputationFor(400, 3.9, true)).toBe(109);
  });

  it("passes +Infinity through so the cap itself can be read (the `stageCapOf` sentinel)", () => {
    expect(stageReputationFor(Number.POSITIVE_INFINITY, 1, false)).toBe(Number.POSITIVE_INFINITY);
    expect(stageReputationFor(Number.POSITIVE_INFINITY, undefined, true)).toBe(Number.POSITIVE_INFINITY);
    expect(stageReputationFor(Number.POSITIVE_INFINITY, 4, true)).toBe(209);
    expect(stageReputationFor(Number.POSITIVE_INFINITY, 6, true)).toBe(Number.POSITIVE_INFINITY);
  });

  it("normalizes NaN and negative reputation values to 0", () => {
    for (const bad of [Number.NaN, Number.NEGATIVE_INFINITY, -10]) {
      expect(stageReputationFor(bad, 1, true)).toBe(0);
      expect(stageReputationFor(bad, 6, true)).toBe(0);
      expect(stageReputationFor(bad, 1, false)).toBe(0);
    }
    const sanitized = stageShopView({ reputation: Number.NaN }, { rank: 1 }, true);
    expect(sanitized.reputation).toBe(0);
  });
});
