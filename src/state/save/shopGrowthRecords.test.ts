import { describe, expect, it } from "vitest";
import { MAX_STORED_SERVED_ORDER_RECIPE_IDS, DEFAULT_SHOP_GROWTH_SAVE, type ShopGrowthSaveState } from "./shopGrowthSave";
import {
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

  it("once the promotion is active, the stored value is used as it is (the one-time seed of §6 only)", () => {
    const stored: ShopGrowthSaveState = { ...DEFAULT_SHOP_GROWTH_SAVE, rank: 2 };
    expect(startupShopGrowth(stored, "read", 400, true)).toBe(stored);
    expect(startupShopGrowth(undefined, "absent", 120, true)).toMatchObject({ rank: 4, seededRank: 4 });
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

  it("is what this build does: the promotion is not active yet, and a read value is raised on load", () => {
    expect(SHOP_PROMOTION_ACTIVE).toBe(false);
    expect(startupShopGrowth(stored(), "read", 120)).toMatchObject({ rank: 4, seededRank: 4 });
  });

  it("raises rank and seededRank to the reputation's rank and keeps every other value", () => {
    expect(raiseShopGrowthToReputation(stored(), 120)).toEqual(stored({ rank: 4, seededRank: 4 }));
  });

  it("differs from the one-time seed: the seed ignores a stored value, the raise updates it on every load", () => {
    const s = stored();
    expect(startupShopGrowth(s, "read", 120, true)).toBe(s);
    expect(startupShopGrowth(s, "read", 120, false)).toEqual(stored({ rank: 4, seededRank: 4 }));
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
