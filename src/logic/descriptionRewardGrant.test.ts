import { describe, expect, it } from "vitest";
import { INITIAL_SHOP_PROGRESS } from "./progression/shopProgress";
import { milestonesCrossed, revokeDescriptionReward } from "./descriptionRewardGrant";

describe("descriptionRewardGrant (#945)", () => {
  describe("milestonesCrossed", () => {
    it("counts crossed positive multiples of step", () => {
      expect(milestonesCrossed(0, 24, 25)).toBe(0);
      expect(milestonesCrossed(0, 25, 25)).toBe(1);
      expect(milestonesCrossed(24, 50, 25)).toBe(2);
      expect(milestonesCrossed(25, 25, 25)).toBe(0);
      expect(milestonesCrossed(30, 20, 25)).toBe(0);
    });

    it("returns 0 for non-finite inputs or negative counts instead of spurious milestones or Infinity", () => {
      expect(milestonesCrossed(-1, 1, 25)).toBe(0);
      expect(milestonesCrossed(0, Number.POSITIVE_INFINITY, 25)).toBe(0);
      expect(milestonesCrossed(Number.NEGATIVE_INFINITY, 25, 25)).toBe(0);
      expect(milestonesCrossed(0, 25, Number.POSITIVE_INFINITY)).toBe(0);
      expect(milestonesCrossed(Number.NaN, 25, 25)).toBe(0);
      expect(milestonesCrossed(0, Number.NaN, 25)).toBe(0);
    });
  });

  describe("revokeDescriptionReward", () => {
    it("subtracts valid point grants and clamps at 0", () => {
      const shop = { ...INITIAL_SHOP_PROGRESS, researchPointsEarned: 5 };
      expect(
        revokeDescriptionReward(shop, { source: "SPECIAL_ORDER", kind: "points", points: 3 }).researchPointsEarned,
      ).toBe(2);
      expect(
        revokeDescriptionReward(shop, { source: "SPECIAL_ORDER", kind: "points", points: 10 }).researchPointsEarned,
      ).toBe(0);
    });

    it("ignores non-finite or non-positive point notices without corrupting researchPointsEarned", () => {
      const shop = { ...INITIAL_SHOP_PROGRESS, researchPointsEarned: 5 };
      expect(
        revokeDescriptionReward(shop, { source: "SPECIAL_ORDER", kind: "points", points: Number.NaN }).researchPointsEarned,
      ).toBe(5);
      expect(
        revokeDescriptionReward(shop, { source: "SPECIAL_ORDER", kind: "points", points: Number.POSITIVE_INFINITY })
          .researchPointsEarned,
      ).toBe(5);
      expect(
        revokeDescriptionReward(shop, { source: "SPECIAL_ORDER", kind: "points", points: -3 }).researchPointsEarned,
      ).toBe(5);
    });
  });
});
