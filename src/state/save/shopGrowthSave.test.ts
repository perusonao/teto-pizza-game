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

describe("shopGrowth P1-a: starterLedger / starterRefill / grants", () => {
  const WITH_PANTRY: ShopGrowthSaveState = {
    ...DEFAULT_SHOP_GROWTH_SAVE,
    rank: 3,
    starterLedger: {
      "tomato-sauce": { in: 20, out: 13 },
      mozzarella: { in: 60, out: 41 },
      basil: { in: 40, out: 22 },
    },
    starterRefill: { lastSlot: 163245 },
    grants: ["starter-initial", "rank-3"],
  };

  it("round-trips starterLedger, starterRefill and grants with v=1 and omits them when absent", () => {
    const serialized = serializeShopGrowthSave(WITH_PANTRY);
    expect(serialized.v).toBe(1);
    expect(Object.keys(serialized.starterLedger as Record<string, unknown>)).toEqual(["basil", "mozzarella", "tomato-sauce"]);
    const read = readShopGrowthSave(JSON.parse(JSON.stringify(serialized)));
    expect(read.report).toEqual({ status: "read", droppedEntries: 0 });
    expect(read.subKeys).toEqual({
      starterLedger: { status: "read", droppedEntries: 0 },
      starterRefill: { status: "read", droppedEntries: 0 },
      grants: { status: "read", droppedEntries: 0 },
    });
    expect(read.state).toEqual(WITH_PANTRY);

    const legacySerialized = serializeShopGrowthSave(SAMPLE);
    expect(legacySerialized).not.toHaveProperty("starterLedger");
    expect(legacySerialized).not.toHaveProperty("starterRefill");
    expect(legacySerialized).not.toHaveProperty("grants");
    expect(readShopGrowthSave(legacySerialized).subKeys).toBeUndefined();
  });

  it("fail-soft drops broken starterLedger entries (including out > in), broken starterRefill, and malformed grants", () => {
    const read = readShopGrowthSave({
      v: 1,
      rank: 2,
      starterLedger: {
        "tomato-sauce": { in: 10, out: 4 },
        mozzarella: { in: 10, out: 11 }, // violates out <= in
        basil: { in: -1, out: 0 },
        "Bad Id": { in: 5, out: 0 },
        extra: "not-an-object",
      },
      starterRefill: { lastSlot: -3 },
      grants: ["starter-initial", "starter-initial", "Bad Grant", 99],
    });
    expect(read.state).toEqual({
      rank: 2,
      expansionsPaid: {},
      servedOrderRecipeIds: [],
      lunchRushBestServed: 0,
      starterLedger: { "tomato-sauce": { in: 10, out: 4 } },
      grants: ["starter-initial"],
    });
    expect(read.report).toEqual({ status: "read", droppedEntries: 4 + 1 + 3 });
    expect(read.subKeys).toEqual({
      starterLedger: { status: "read", droppedEntries: 4 },
      starterRefill: { status: "unreadable", droppedEntries: 1 },
      grants: { status: "read", droppedEntries: 3 },
    });

    const wrongShapes = readShopGrowthSave({
      v: 1,
      rank: 1,
      starterLedger: [],
      starterRefill: "bad",
      grants: { a: 1 },
    });
    expect(wrongShapes.report).toEqual({ status: "read", droppedEntries: 3 });
    expect(wrongShapes.subKeys).toEqual({
      starterLedger: { status: "unreadable", droppedEntries: 1 },
      starterRefill: { status: "unreadable", droppedEntries: 1 },
      grants: { status: "unreadable", droppedEntries: 1 },
    });
  });

  it("merges starterLedger by per-field max (preserving out <= in), starterRefill by max, and grants by union", () => {
    const other: ShopGrowthSaveState = {
      ...DEFAULT_SHOP_GROWTH_SAVE,
      rank: 1,
      starterLedger: {
        "tomato-sauce": { in: 30, out: 10 },
        mozzarella: { in: 30, out: 30 },
        "future-starter": { in: 15, out: 5 },
      },
      starterRefill: { lastSlot: 163250 },
      grants: ["rank-3", "mid-275"],
    };
    const merged = mergeShopGrowthSave(WITH_PANTRY, other);
    expect(merged.starterLedger).toEqual({
      basil: { in: 40, out: 22 },
      "future-starter": { in: 15, out: 5 },
      mozzarella: { in: 60, out: 41 },
      "tomato-sauce": { in: 30, out: 13 },
    });
    expect(merged.starterRefill).toEqual({ lastSlot: 163250 });
    expect(merged.grants).toEqual(["starter-initial", "rank-3", "mid-275"]);
    // Idempotent and never lowers anything.
    expect(sameShopGrowthSave(mergeShopGrowthSave(merged, merged), merged)).toBe(true);
    expect(sameShopGrowthSave(mergeShopGrowthSave(WITH_PANTRY, DEFAULT_SHOP_GROWTH_SAVE), WITH_PANTRY)).toBe(true);
    // Out <= in invariant holds for every merged entry.
    for (const entry of Object.values(merged.starterLedger ?? {})) {
      expect(entry.out).toBeLessThanOrEqual(entry.in);
    }
  });

  it("isDefaultShopGrowthSave is false when any P1 sub-key is present, so writes persist rank-1 starter state", () => {
    const rank1Ledger: ShopGrowthSaveState = {
      ...DEFAULT_SHOP_GROWTH_SAVE,
      starterLedger: { "tomato-sauce": { in: 10, out: 0 } },
    };
    const rank1Refill: ShopGrowthSaveState = { ...DEFAULT_SHOP_GROWTH_SAVE, starterRefill: { lastSlot: 1 } };
    const rank1Grants: ShopGrowthSaveState = { ...DEFAULT_SHOP_GROWTH_SAVE, grants: ["starter-initial"] };
    expect(isDefaultShopGrowthSave(rank1Ledger)).toBe(false);
    expect(isDefaultShopGrowthSave(rank1Refill)).toBe(false);
    expect(isDefaultShopGrowthSave(rank1Grants)).toBe(false);
    expect(shopGrowthForWrite(rank1Ledger, undefined)).toMatchObject({
      v: 1,
      rank: 1,
      starterLedger: { "tomato-sauce": { in: 10, out: 0 } },
    });
  });

  it("sameShopGrowthSave distinguishes changes in starterLedger, starterRefill, and grants", () => {
    expect(sameShopGrowthSave(WITH_PANTRY, { ...WITH_PANTRY })).toBe(true);
    expect(
      sameShopGrowthSave(WITH_PANTRY, {
        ...WITH_PANTRY,
        starterLedger: { ...WITH_PANTRY.starterLedger, basil: { in: 40, out: 23 } },
      }),
    ).toBe(false);
    expect(sameShopGrowthSave(WITH_PANTRY, { ...WITH_PANTRY, starterRefill: { lastSlot: 163246 } })).toBe(false);
    expect(sameShopGrowthSave(WITH_PANTRY, { ...WITH_PANTRY, grants: ["starter-initial"] })).toBe(false);
  });
});

describe("shopGrowth: #1002 promotionCutover (design §5.2)", () => {
  const marked: ShopGrowthSaveState = { ...SAMPLE, promotionCutover: 1 };

  it("round-trips; a broken value reads as absent and counts as one dropped entry", () => {
    expect(readShopGrowthSave(serializeShopGrowthSave(marked)).state).toEqual(marked);
    for (const bad of [0, -1, 1.5, "1", null, true]) {
      const read = readShopGrowthSave({ ...serializeShopGrowthSave(SAMPLE), promotionCutover: bad });
      expect(read.state).not.toHaveProperty("promotionCutover");
      expect(read.report).toEqual({ status: "read", droppedEntries: 1 });
    }
  });

  it("an unmarked state serializes exactly as before (no key)", () => {
    expect(serializeShopGrowthSave(SAMPLE)).not.toHaveProperty("promotionCutover");
  });

  it("merge is max and keeps the mark from either side", () => {
    expect(mergeShopGrowthSave(SAMPLE, marked).promotionCutover).toBe(1);
    expect(mergeShopGrowthSave(marked, SAMPLE).promotionCutover).toBe(1);
    expect(mergeShopGrowthSave({ ...SAMPLE, promotionCutover: 2 }, marked).promotionCutover).toBe(2);
    expect(mergeShopGrowthSave(SAMPLE, SAMPLE)).not.toHaveProperty("promotionCutover");
    expect(sameShopGrowthSave(SAMPLE, marked)).toBe(false);
  });

  it("a marked state is never the default: rank 1 with the mark is written", () => {
    const rank1Marked: ShopGrowthSaveState = { ...DEFAULT_SHOP_GROWTH_SAVE, promotionCutover: 1 };
    expect(isDefaultShopGrowthSave(rank1Marked)).toBe(false);
    expect(shopGrowthForWrite(rank1Marked, undefined)).toMatchObject({ v: 1, rank: 1, promotionCutover: 1 });
  });

  it("a write of an unmarked state over a marked stored value keeps the mark (the merge)", () => {
    expect(shopGrowthForWrite(SAMPLE, serializeShopGrowthSave(marked))).toMatchObject({ promotionCutover: 1 });
  });
});
