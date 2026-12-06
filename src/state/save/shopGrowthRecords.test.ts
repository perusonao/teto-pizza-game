import { describe, expect, it } from "vitest";
import { MAX_STORED_SERVED_ORDER_RECIPE_IDS, DEFAULT_SHOP_GROWTH_SAVE, type ShopGrowthSaveState } from "./shopGrowthSave";
import { recordLunchRushServed, recordServedOrderRecipe, seededShopGrowth, startupShopGrowth } from "./shopGrowthRecords";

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

  it("the stored value is used as it is; absent / unreadable are seeded; a newer build's leaves the game without one", () => {
    const stored: ShopGrowthSaveState = { ...DEFAULT_SHOP_GROWTH_SAVE, rank: 2 };
    expect(startupShopGrowth(stored, "read", 400)).toBe(stored);
    expect(startupShopGrowth(undefined, "absent", 120)?.rank).toBe(4);
    expect(startupShopGrowth(undefined, "unreadable", 40)).toMatchObject({ rank: 3, seededRank: 3 });
    expect(startupShopGrowth(undefined, "newer-version", 400)).toBeUndefined();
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
