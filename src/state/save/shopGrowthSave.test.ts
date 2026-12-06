import { describe, expect, it } from "vitest";
import {
  DEFAULT_SHOP_GROWTH_SAVE,
  isDefaultShopGrowthSave,
  knownServedOrderRecipeIds,
  mergeShopGrowthSave,
  readShopGrowthSave,
  sameShopGrowthSave,
  serializeShopGrowthSave,
  shopGrowthForWrite,
  type ShopGrowthSaveState,
} from "./shopGrowthSave";

/** M2 §4.2: the `shopGrowth` item -- every value monotonic (max / union). */

const SAMPLE: ShopGrowthSaveState = {
  rank: 4,
  seededRank: 3,
  expansionsPaid: { "4": 800 },
  servedOrderRecipeIds: ["margherita", "funghi", "future-pizza"],
  lunchRushBestServed: 8,
};

describe("shopGrowth: read (fail-soft)", () => {
  it("round-trips its own stored form", () => {
    const read = readShopGrowthSave(JSON.parse(JSON.stringify(serializeShopGrowthSave(SAMPLE))));
    expect(read.report).toEqual({ status: "read", droppedEntries: 0 });
    expect(read.state).toEqual(SAMPLE);
  });

  it("a rank outside 1..6 (or no rank) makes the whole item unreadable", () => {
    for (const rank of [0, 7, 2.5, "3", undefined]) {
      expect(readShopGrowthSave({ v: 1, rank }).report.status).toBe("unreadable");
    }
    expect(readShopGrowthSave({ v: 9, rank: 1 }).report.status).toBe("newer-version");
  });

  it("drops a broken paid row, seed, id or best on its own", () => {
    const read = readShopGrowthSave({
      v: 1,
      rank: 3,
      seededRank: 9,
      expansionsPaid: { "3": 300, "0": 1, "7": 5, "4": -1, x: 2, "5": 1.5 },
      servedOrderRecipeIds: ["margherita", "margherita", "Bad Id", 4],
      lunchRushBestServed: -2,
    });
    expect(read.state).toEqual({ rank: 3, expansionsPaid: { "3": 300 }, servedOrderRecipeIds: ["margherita"], lunchRushBestServed: 0 });
    expect(read.report.droppedEntries).toBe(1 + 5 + 3 + 1);
  });
});

describe("shopGrowth: merge (max / union)", () => {
  it("rank, seed and best are maxima; the served ids a union in stored order; a stored paid amount stays", () => {
    const other: ShopGrowthSaveState = {
      rank: 5,
      expansionsPaid: { "4": 999, "5": 1800 },
      servedOrderRecipeIds: ["bismarck", "funghi"],
      lunchRushBestServed: 6,
    };
    expect(mergeShopGrowthSave(SAMPLE, other)).toEqual({
      rank: 5,
      seededRank: 3,
      expansionsPaid: { "4": 800, "5": 1800 },
      servedOrderRecipeIds: ["margherita", "funghi", "future-pizza", "bismarck"],
      lunchRushBestServed: 8,
    });
  });

  it("is idempotent and never lowers anything", () => {
    expect(sameShopGrowthSave(mergeShopGrowthSave(SAMPLE, SAMPLE), SAMPLE)).toBe(true);
    const merged = mergeShopGrowthSave(SAMPLE, DEFAULT_SHOP_GROWTH_SAVE);
    expect(merged.rank).toBe(4);
    expect(merged.servedOrderRecipeIds).toEqual(SAMPLE.servedOrderRecipeIds);
  });

  it("gameplay reads only the known served recipes", () => {
    expect(knownServedOrderRecipeIds(SAMPLE, (id) => id !== "future-pizza")).toEqual(["margherita", "funghi"]);
  });
});

describe("shopGrowth: write", () => {
  it("the default state writes nothing and puts back what is stored", () => {
    expect(isDefaultShopGrowthSave(DEFAULT_SHOP_GROWTH_SAVE)).toBe(true);
    expect(shopGrowthForWrite(DEFAULT_SHOP_GROWTH_SAVE, undefined)).toBeUndefined();
    const stored = { v: 1, rank: 2 };
    expect(shopGrowthForWrite(DEFAULT_SHOP_GROWTH_SAVE, stored)).toBe(stored);
  });

  it("never overwrites a newer version; merges into its own version keeping unknown sub-keys", () => {
    const newer = { v: 2, rank: 6 };
    expect(shopGrowthForWrite(SAMPLE, newer)).toBe(newer);
    const out = shopGrowthForWrite(SAMPLE, { v: 1, rank: 6, keep: 1, expansionsPaid: { "4": 700 } }) as Record<string, unknown>;
    expect(out).toMatchObject({ keep: 1, rank: 6, expansionsPaid: { "4": 700 } });
  });
});
