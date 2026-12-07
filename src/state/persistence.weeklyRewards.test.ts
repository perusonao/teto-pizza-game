import { beforeEach, describe, expect, it } from "vitest";
import { commitProgress, createDefaultSave, loadSave, persistProgress, SAVE_STORAGE_KEY, type ProgressionSnapshot } from "./persistence";
import { resetSaveSessionsForTests } from "./saveSession";
import { memoryStorage } from "./testSupport/memoryStorage";

/** Issue #1080 P2: `weeklyRewards` through the real save read / write (the M2 persistence tests' scenes, for this item). */

const base = (extra: Record<string, unknown> = {}) => ({ schemaVersion: 2, dex: [], pitzBalance: 100, ...extra });
const snapshot = (over: Partial<ProgressionSnapshot> = {}): ProgressionSnapshot => {
  const d = createDefaultSave();
  return {
    dex: d.dex,
    pitzBalance: 100,
    ownedIngredientIds: d.ownedIngredientIds,
    inventory: d.inventory,
    starterGrantClaimedRecipeIds: d.starterGrantClaimedRecipeIds,
    ...over,
  };
};
const parse = (raw: string | null) => JSON.parse(raw ?? "null") as Record<string, unknown>;

beforeEach(() => resetSaveSessionsForTests());

describe("weeklyRewards in the save", () => {
  it("a save without the key loads without it, and a write that does not carry it never creates it", () => {
    const storage = memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify(base()) });
    expect(loadSave(storage).weeklyRewards).toBeUndefined();
    persistProgress(snapshot({ pitzBalance: 150 }), storage);
    expect(parse(storage.getItem(SAVE_STORAGE_KEY)).weeklyRewards).toBeUndefined();
  });

  it("the default state writes no key either", () => {
    const storage = memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify(base()) });
    persistProgress(snapshot({ pitzBalance: 150, weeklyRewards: { claimed: {} } }), storage);
    expect(parse(storage.getItem(SAVE_STORAGE_KEY)).weeklyRewards).toBeUndefined();
  });

  it("the key and every other top-level field stay exactly as they are (schemaVersion 2, save key unchanged)", () => {
    const storage = memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify(base({ missionBest: { "lunch-rush": 700 } })) });
    expect(commitProgress(snapshot({ weeklyRewards: { checkedThrough: "weekly_2027-W05", claimed: { "weekly_2027-W05": { rank: 2, pitz: 300 } } } }), storage).status).toBe("ok");
    const root = parse(storage.getItem(SAVE_STORAGE_KEY));
    expect(root).toMatchObject({ schemaVersion: 2, pitzBalance: 100, missionBest: { "lunch-rush": 700 }, weeklyRewards: { v: 1, checkedThrough: "weekly_2027-W05" } });
    expect(loadSave(storage).weeklyRewards).toEqual({ checkedThrough: "weekly_2027-W05", claimed: { "weekly_2027-W05": { rank: 2, pitz: 300 } } });
  });

  it("an older snapshot cannot take a stored marker away or lower checkedThrough", () => {
    const stored = base({ weeklyRewards: { v: 1, checkedThrough: "weekly_2027-W06", claimed: { "weekly_2027-W06": { rank: 1, pitz: 500 } } } });
    const storage = memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify(stored) });
    commitProgress(snapshot({ pitzBalance: 120, weeklyRewards: { checkedThrough: "weekly_2027-W04", claimed: { "weekly_2027-W04": { rank: 5, pitz: 100 } } } }), storage);
    expect(loadSave(storage).weeklyRewards).toEqual({
      checkedThrough: "weekly_2027-W06",
      claimed: { "weekly_2027-W04": { rank: 5, pitz: 100 }, "weekly_2027-W06": { rank: 1, pitz: 500 } },
    });
  });

  it("a snapshot without the item leaves a stored one as it is, unknown sub-keys included", () => {
    const stored = { v: 1, claimed: { "weekly_2027-W05": { rank: 1, pitz: 500 } }, future: [1] };
    const storage = memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify(base({ weeklyRewards: stored })) });
    persistProgress(snapshot({ pitzBalance: 130 }), storage);
    expect(parse(storage.getItem(SAVE_STORAGE_KEY)).weeklyRewards).toEqual(stored);
  });

  it("a newer build's value is never replaced and reads as absent", () => {
    const newer = { v: 3, anything: true };
    const storage = memoryStorage({ [SAVE_STORAGE_KEY]: JSON.stringify(base({ weeklyRewards: newer })) });
    expect(loadSave(storage).weeklyRewards).toBeUndefined();
    commitProgress(snapshot({ weeklyRewards: { checkedThrough: "weekly_2027-W05", claimed: {} } }), storage);
    expect(parse(storage.getItem(SAVE_STORAGE_KEY)).weeklyRewards).toEqual(newer);
  });

  it("a broken stored marker is dropped on its own when read", () => {
    const storage = memoryStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify(base({ weeklyRewards: { v: 1, claimed: { "weekly_2027-W05": { rank: 1, pitz: 500 }, "weekly_2027-W04": "x" } } })),
    });
    expect(loadSave(storage).weeklyRewards).toEqual({ claimed: { "weekly_2027-W05": { rank: 1, pitz: 500 } } });
  });
});
