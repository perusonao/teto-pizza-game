import { describe, expect, it } from "vitest";
import { MAX_STORED_SERVED_ORDER_RECIPE_IDS, DEFAULT_SHOP_GROWTH_SAVE, type ShopGrowthSaveState } from "./shopGrowthSave";
import {
  hasPromotionCutover,
  markPromotionCutover,
  PROMOTION_CUTOVER_MARK,
  raiseShopGrowthToReputation,
  recordLunchRushServed,
  recordServedOrderRecipe,
  SHOP_PROMOTION_ACTIVE,
  seededShopGrowth,
  startupShopGrowth,
} from "./shopGrowthRecords";

/** M2-2 (M2 design §6 / §4.3): the migration seed and the two records, as pure functions. */

describe("migration seed (§6)", () => {
  it.each([
    [0, 1],
    [14, 1],
    [15, 2],
    [25, 2],
    [40, 3],
    [120, 4],
    [210, 5],
    [400, 6],
  ])("reputation %i -> rank %i, recorded as seededRank; ledgers empty", (reputation, rank) => {
    const seeded = seededShopGrowth(reputation);
    expect(seeded.rank).toBe(rank);
    expect(seeded.expansionsPaid).toEqual({});
    expect(seeded.servedOrderRecipeIds).toEqual([]);
    expect(seeded.lunchRushBestServed).toBe(0);
    if (rank === 1) expect(seeded).toBe(DEFAULT_SHOP_GROWTH_SAVE);
    else expect(seeded.seededRank).toBe(rank);
  });

  it("a broken reputation seeds nothing above rank 1", () => {
    expect(seededShopGrowth(Number.NaN)).toBe(DEFAULT_SHOP_GROWTH_SAVE);
  });

  it("once the promotion is active, a marked stored value is used as it is; the seed is marked (#1002 §5.4)", () => {
    const stored: ShopGrowthSaveState = { ...DEFAULT_SHOP_GROWTH_SAVE, rank: 2, promotionCutover: 1 };
    expect(startupShopGrowth(stored, "read", 400, true)).toBe(stored);
    expect(startupShopGrowth(undefined, "absent", 120, true)).toMatchObject({ rank: 4, seededRank: 4, promotionCutover: 1 });
  });

  it("absent / unreadable are seeded; a newer build's leaves the game without one", () => {
    expect(startupShopGrowth(undefined, "absent", 120)?.rank).toBe(4);
    expect(startupShopGrowth(undefined, "unreadable", 40)).toMatchObject({ rank: 3, seededRank: 3 });
    expect(startupShopGrowth(undefined, "newer-version", 400)).toBeUndefined();
  });
});

describe("raise to the reputation until #1002's promotion is active (Owner 2026-12-07)", () => {
  const stored = (over: Partial<ShopGrowthSaveState> = {}): ShopGrowthSaveState => ({
    ...DEFAULT_SHOP_GROWTH_SAVE,
    rank: 2,
    seededRank: 2,
    servedOrderRecipeIds: ["margherita"],
    lunchRushBestServed: 7,
    ...over,
  });

  // #1002 PR-D (Owner 2026-12-10): the promotion is active. Until PR-D this case read 「the promotion is not active yet, and a read
  // value is raised on load」; now an unmarked read value is raised once (the cutover, design §5.4) and marked, so the next load
  // leaves it as it is.
  it("is what this build does: the promotion is active; an unmarked read value is raised once and marked", () => {
    expect(SHOP_PROMOTION_ACTIVE).toBe(true);
    const cut = startupShopGrowth(stored(), "read", 120);
    expect(cut).toMatchObject({ rank: 4, seededRank: 4, promotionCutover: 1 });
    expect(startupShopGrowth(cut, "read", 400)).toBe(cut);
  });

  it("raises rank and seededRank to the reputation's rank and keeps every other value", () => {
    expect(raiseShopGrowthToReputation(stored(), 120)).toEqual(stored({ rank: 4, seededRank: 4 }));
  });

  it("differs from the cutover: a marked value is never raised, an unmarked one is raised on every load", () => {
    const s = stored({ promotionCutover: 1 });
    expect(startupShopGrowth(s, "read", 120, true)).toBe(s);
    expect(startupShopGrowth(s, "read", 120, false)).toBe(s); // the guard
    expect(startupShopGrowth(stored(), "read", 120, false)).toEqual(stored({ rank: 4, seededRank: 4 }));
  });

  it("is idempotent: a second raise, or one at the same rank, returns the same object", () => {
    const once = raiseShopGrowthToReputation(stored(), 120);
    expect(raiseShopGrowthToReputation(once, 120)).toBe(once);
    const upToDate = stored({ rank: 4, seededRank: 4 });
    expect(raiseShopGrowthToReputation(upToDate, 130)).toBe(upToDate);
  });

  it("never lowers: a higher stored rank or seededRank stays; each is raised on its own", () => {
    const higher = stored({ rank: 6, seededRank: 5 });
    expect(raiseShopGrowthToReputation(higher, 40)).toBe(higher);
    expect(raiseShopGrowthToReputation(stored({ rank: 5, seededRank: 2 }), 120)).toMatchObject({ rank: 5, seededRank: 4 });
  });

  it("below 駆け出し (or a broken reputation) adds nothing, not even a seededRank", () => {
    const plain = stored({ rank: 1, seededRank: undefined });
    for (const reputation of [0, 14, Number.NaN]) expect(raiseShopGrowthToReputation(plain, reputation)).toBe(plain);
    expect(raiseShopGrowthToReputation(plain, 15)).toMatchObject({ rank: 2, seededRank: 2 });
  });
});

describe("records (§4.3)", () => {
  it("a served recipe joins the set once, in order; a repeat or malformed id returns the same object", () => {
    const one = recordServedOrderRecipe(DEFAULT_SHOP_GROWTH_SAVE, "margherita");
    const two = recordServedOrderRecipe(one, "funghi");
    expect(two.servedOrderRecipeIds).toEqual(["margherita", "funghi"]);
    expect(recordServedOrderRecipe(two, "margherita")).toBe(two);
    expect(recordServedOrderRecipe(two, "Bad Id")).toBe(two);
  });

  it("a full set is not grown past the stored bound", () => {
    const ids = Array.from({ length: MAX_STORED_SERVED_ORDER_RECIPE_IDS }, (_, i) => `r-${i}`);
    const full = { ...DEFAULT_SHOP_GROWTH_SAVE, servedOrderRecipeIds: ids };
    expect(recordServedOrderRecipe(full, "margherita")).toBe(full);
  });

  it("the Lunch Rush best is a max; a lower, equal or broken count returns the same object", () => {
    const six = recordLunchRushServed(DEFAULT_SHOP_GROWTH_SAVE, 6);
    expect(six.lunchRushBestServed).toBe(6);
    for (const count of [6, 3, 0, -1, 2.5, Number.NaN]) expect(recordLunchRushServed(six, count)).toBe(six);
    expect(recordLunchRushServed(six, 8).lunchRushBestServed).toBe(8);
  });
});

describe("#1002 cutover mark and guard (design §5.4, R-9)", () => {
  const unmarked = (rank: number): ShopGrowthSaveState => ({ ...DEFAULT_SHOP_GROWTH_SAVE, rank, ...(rank > 1 ? { seededRank: rank } : {}) });

  it.each([
    [25, 2],
    [120, 4],
    [400, 6],
  ])("promotion active, unmarked save at rank 1 with reputation %i -> raised once to %i and marked", (reputation, rank) => {
    const first = startupShopGrowth(unmarked(1), "read", reputation, true)!;
    expect(first).toMatchObject({ rank, promotionCutover: PROMOTION_CUTOVER_MARK });
    // The second load raises nothing more, however far the reputation went.
    expect(startupShopGrowth(first, "read", 999, true)).toBe(first);
  });

  it("an unmarked save already at its reputation's rank is only marked", () => {
    expect(startupShopGrowth(unmarked(4), "read", 120, true)).toEqual({ ...unmarked(4), promotionCutover: 1 });
  });

  it("a new save (absent / unreadable) starts marked when the promotion is active -- even at 見習い", () => {
    expect(startupShopGrowth(undefined, "absent", 0, true)).toEqual({ ...DEFAULT_SHOP_GROWTH_SAVE, promotionCutover: 1 });
    expect(startupShopGrowth(undefined, "unreadable", 120, true)).toMatchObject({ rank: 4, seededRank: 4, promotionCutover: 1 });
    expect(startupShopGrowth(undefined, "absent", 0, false)).toBe(DEFAULT_SHOP_GROWTH_SAVE); // off: unchanged (N-5)
  });

  it("the guard: with the promotion OFF a marked save is not raised (only 駆け出し)", () => {
    const marked = { ...unmarked(3), promotionCutover: 1 };
    expect(startupShopGrowth(marked, "read", 400, false)).toBe(marked);
    expect(startupShopGrowth({ ...DEFAULT_SHOP_GROWTH_SAVE, promotionCutover: 1 }, "read", 400, false)).toMatchObject({ rank: 2 });
  });

  it("off and unmarked: exactly the previous behaviour (raise on every load, no mark)", () => {
    const after = startupShopGrowth(unmarked(2), "read", 120, false)!;
    expect(after).toEqual(unmarked(4));
    expect(after).not.toHaveProperty("promotionCutover");
  });

  it("mark helpers are idempotent", () => {
    const marked = markPromotionCutover(unmarked(2));
    expect(hasPromotionCutover(marked)).toBe(true);
    expect(markPromotionCutover(marked)).toBe(marked);
    expect(hasPromotionCutover(unmarked(2))).toBe(false);
  });
});
