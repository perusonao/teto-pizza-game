import { describe, expect, it } from "vitest";
import { REPUTATION_TABLE } from "../logic/progression/reputationTable";
import { SHOP_RANKS, rankForReputation } from "../logic/progression/shopRank";
import { shopHeroArtFor } from "./shopHeroArt";

/** Phase 4 UI P4: the HOME hero's shop picture follows the title ladder's stage (0 / 40 / 110 / 210 / 340). */
describe("shopHeroArtFor", () => {
  it("maps each reputation band to its stage picture, switching on the chapter floors", () => {
    const cases: Array<[number, string]> = [
      [0, "stall"],
      [15, "stall"],
      [39, "stall"],
      [40, "small"],
      [109, "small"],
      [110, "popular"],
      [209, "popular"],
      [210, "famous"],
      [339, "famous"],
      [340, "legendary"],
      [9999, "legendary"],
    ];
    for (const [reputation, key] of cases) {
      expect(shopHeroArtFor(rankForReputation(reputation)).key, `reputation ${reputation}`).toBe(key);
    }
  });

  it("the picture changes exactly on the chapter floors (where materials open), never at 駆け出し 15", () => {
    const switches: number[] = [];
    for (let r = 1; r <= 400; r++) {
      if (shopHeroArtFor(rankForReputation(r)).key !== shopHeroArtFor(rankForReputation(r - 1)).key) switches.push(r);
    }
    expect(switches).toEqual(REPUTATION_TABLE.chapterFloors.slice(1));
  });

  it("every stage on the ladder has its own picture, and the stage name matches", () => {
    const stages = [...new Set(SHOP_RANKS.map((r) => r.stage))];
    const arts = stages.map((stage) => shopHeroArtFor({ stage }));
    expect(arts.map((a) => a.stage)).toEqual(stages);
    expect(new Set(arts.map((a) => a.src)).size).toBe(5);
    for (const art of arts) {
      expect(art.src).toMatch(new RegExp(`/shop-${art.key}-bg\\.webp$`));
    }
  });

  it("an unknown stage falls back to the 屋台", () => {
    expect(shopHeroArtFor({ stage: "?" }).key).toBe("stall");
  });
});
