import { describe, expect, it } from "vitest";
import { SHOP_EXPANSION_FEES } from "../../state/save/shopExpansion";
import { RANK_UP_REQUIREMENTS, rankUpRequirementFor } from "./rankUpTuning";
import { SHOP_RANKS } from "./shopRank";

/**
 * Issue #1002 (design docs/design/TETO_RANK-UP-CONDITIONS_1.0_DESIGN_2026-12-09.md §7.4-2): the rank-up numbers are an Owner
 * decision -- PROVISIONAL values (Owner 2026-12-04 / R-1..R-10 2026-12-09), adjusted with the shop-scale design (2027-01). This pins
 * every one, so a value changes only together with this test, the design's §4.1 / §7.1 tables, and a recorded decision.
 */
describe("rank-up tuning gate (#1002, provisional values)", () => {
  it("holds exactly the design's §4.1 / §7.1 table, the regulars column included (R-1 B, PR-E)", () => {
    expect(RANK_UP_REQUIREMENTS).toEqual({
      3: { targetRank: 3, keyPizzaRecipeIds: ["bismarck", "funghi", "pepperoni"] },
      4: { targetRank: 4, dinnerKindsCleared: 1, servedKinds: 10, regulars: { milestone: 1, count: 2 } },
      5: { targetRank: 5, dinnerKindsCleared: 2, lunchRushBestServed: 5, regulars: { milestone: 2, count: 2 } },
      6: { targetRank: 6, keyPizzaRecipeIds: ["flammkuchen", "shirasu-pizza"], servedKinds: 40, regulars: { milestone: 2, count: 4 } },
    });
    expect(Object.isFrozen(RANK_UP_REQUIREMENTS)).toBe(true);
  });

  it("the other two places a rank-up value lives are unchanged (reputation floors, expansion fees)", () => {
    expect(SHOP_RANKS.map((r) => r.floor)).toEqual([0, 15, 40, 110, 210, 340]);
    expect(SHOP_EXPANSION_FEES).toEqual({ 3: 300, 4: 800, 5: 1800, 6: 3500 });
  });

  it("no row for 見習い / 駆け出し / out of range", () => {
    for (const rank of [0, 1, 2, 7, Number.NaN]) expect(rankUpRequirementFor(rank)).toBeNull();
    for (const rank of [3, 4, 5, 6]) expect(rankUpRequirementFor(rank)?.targetRank).toBe(rank);
  });
});
