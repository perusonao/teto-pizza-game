import { describe, expect, it } from "vitest";
import { MENU_CATALOG } from "../../data/menuCatalog";
import { SHOP_RANKS } from "../../logic/progression/shopRank";
import { FREE_CHAPTER_MAX, FREE_RANK_LEVEL_MAX, FREE_REGULARS_MAX, isChapterOpenFor, isRankLevelOpenFor, regularsCapFor } from "./freeScope";

/**
 * 本編購入 1.0 PR-1（docs/design/TETO_PURCHASE_1.0_DESIGN_2026-12-14.md §3）: 無料範囲を SSOT §4 の改訂（2026-12-12）に結びつける。
 */
describe("free scope (SSOT §4: 第1章12品・一人前・小さな店・常連3人まで)", () => {
  it("chapter 1 is the 12 free recipes", () => {
    expect(FREE_CHAPTER_MAX).toBe(1);
    expect(MENU_CATALOG.filter((e) => e.chapter <= FREE_CHAPTER_MAX)).toHaveLength(12);
  });

  it("the last free rank is 一人前（小さな店）, and 職人（人気店）is the first that needs the full game", () => {
    const lastFree = SHOP_RANKS.find((r) => r.level === FREE_RANK_LEVEL_MAX);
    expect(lastFree).toMatchObject({ title: "一人前", stage: "小さな店" });
    const firstPaid = SHOP_RANKS.find((r) => r.level === FREE_RANK_LEVEL_MAX + 1);
    expect(firstPaid).toMatchObject({ title: "職人", stage: "人気店", floor: 110 });
  });

  it("without the full game: chapter 1 and ranks up to 一人前 only, 3 regulars", () => {
    expect(isChapterOpenFor(1, false)).toBe(true);
    for (const chapter of [2, 3, 4, 5]) expect(isChapterOpenFor(chapter, false)).toBe(false);
    for (const r of SHOP_RANKS) expect(isRankLevelOpenFor(r.level, false)).toBe(r.level <= 3);
    expect(FREE_REGULARS_MAX).toBe(3);
    expect(regularsCapFor(false)).toBe(3);
  });

  it("with the full game: everything opens, no regulars cap", () => {
    for (const chapter of [1, 2, 3, 4, 5]) expect(isChapterOpenFor(chapter, true)).toBe(true);
    for (const r of SHOP_RANKS) expect(isRankLevelOpenFor(r.level, true)).toBe(true);
    expect(regularsCapFor(true)).toBeNull();
  });
});
