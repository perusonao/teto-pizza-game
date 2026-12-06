import { describe, expect, it } from "vitest";
import {
  EMPTY_SHOP_SETUP_SAVE,
  isDefaultShopSetupSave,
  mergeShopSetupSave,
  readShopSetupSave,
  sameShopSetupSave,
  serializeShopSetupSave,
  shopSetupForWrite,
  type ShopSetupSaveState,
} from "./shopSetupSave";

/** M2 §4.4: the `shopSetup` item -- the player's selections, the larger `rev` wins whole. */

const SAMPLE: ShopSetupSaveState = {
  menu: { rev: 5, ids: ["margherita", "funghi", "not-on-menu-yet"] },
  supply: { rev: 2, ids: ["mushroom", "egg"] },
};

describe("shopSetup: read", () => {
  it("round-trips its stored form (recipeIds / ingredientIds)", () => {
    const stored = JSON.parse(JSON.stringify(serializeShopSetupSave(SAMPLE)));
    expect(stored).toEqual({ v: 1, menu: { rev: 5, recipeIds: SAMPLE.menu!.ids }, supply: { rev: 2, ingredientIds: SAMPLE.supply!.ids } });
    expect(readShopSetupSave(stored)).toEqual({ state: SAMPLE, report: { status: "read", droppedEntries: 0 } });
  });

  it("stores the intent: ids are not cut by eligibility or slot count, only malformed / duplicate ids are left out", () => {
    const read = readShopSetupSave({ v: 1, menu: { rev: 1, recipeIds: ["a", "a", "B", 3, "zz-pizza"] } });
    expect(read.state).toEqual({ menu: { rev: 1, ids: ["a", "zz-pizza"] } });
    expect(read.report.droppedEntries).toBe(3);
  });

  it("a broken selection reads as automatic; a broken rev as 0", () => {
    const read = readShopSetupSave({ v: 1, menu: "x", supply: { rev: -1, ingredientIds: ["egg"] } });
    expect(read.state).toEqual({ supply: { rev: 0, ids: ["egg"] } });
    expect(read.report.droppedEntries).toBe(2);
    expect(readShopSetupSave({ v: 3 }).report.status).toBe("newer-version");
    expect(readShopSetupSave([]).report.status).toBe("unreadable");
  });
});

describe("shopSetup: merge", () => {
  it("per selection the larger rev wins whole (a removal survives); ties keep the stored one", () => {
    const newer: ShopSetupSaveState = { menu: { rev: 6, ids: ["margherita"] } };
    expect(mergeShopSetupSave(SAMPLE, newer)).toEqual({ menu: newer.menu, supply: SAMPLE.supply });
    expect(mergeShopSetupSave(newer, SAMPLE)).toEqual({ menu: newer.menu, supply: SAMPLE.supply });
    const tie: ShopSetupSaveState = { supply: { rev: 2, ids: ["basil"] } };
    expect(mergeShopSetupSave(SAMPLE, tie).supply).toEqual(SAMPLE.supply);
    expect(sameShopSetupSave(mergeShopSetupSave(SAMPLE, SAMPLE), SAMPLE)).toBe(true);
  });
});

describe("shopSetup: write", () => {
  it("automatic (no selection) writes nothing; a newer version is never overwritten", () => {
    expect(isDefaultShopSetupSave(EMPTY_SHOP_SETUP_SAVE)).toBe(true);
    expect(shopSetupForWrite(EMPTY_SHOP_SETUP_SAVE, undefined)).toBeUndefined();
    const newer = { v: 2 };
    expect(shopSetupForWrite(SAMPLE, newer)).toBe(newer);
  });

  it("merges into a stored object, keeping unknown sub-keys of the root and of the kept selection", () => {
    const stored = { v: 1, note: 1, menu: { rev: 9, recipeIds: ["bismarck"], pinned: true } };
    expect(shopSetupForWrite(SAMPLE, stored)).toEqual({
      note: 1,
      v: 1,
      menu: { pinned: true, rev: 9, recipeIds: ["bismarck"] },
      supply: { rev: 2, ingredientIds: ["mushroom", "egg"] },
    });
  });
});
