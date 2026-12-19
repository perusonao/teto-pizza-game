import { describe, expect, it } from "vitest";
import { INGREDIENTS } from "../data/ingredients";
import { acquiredDescriptionIdsOf, isDefaultShopProgress, mergeShopProgress, sanitizeShopProgress, shopProgressForWrite, type ShopProgressState } from "../logic/progression/shopProgress";
import { describeUndiscoveredRecipe, maskRecipeDescription } from "../logic/dexDescriptionMask";
import { getRecipe, type RecipeId } from "../data/recipes";
import type { DexEntry, DexState } from "./dex";
import { createInitialGameState, gameReducer, type GameState } from "./gameReducer";
import { SAVE_STORAGE_KEY, commitProgress } from "./persistence";
import { progressionSnapshotOf } from "./roundCommit";
import { buildStartup } from "./startup";
import { memoryStorage } from "./testSupport/memoryStorage";

/** Issue #945 (Owner Q1 = A): `shopProgress.acquiredDescriptionIds` — persistence, migration, reducer, Dex display. */
const ALL_IDS = INGREDIENTS.map((i) => i.id);
const STOCK = Object.fromEntries(ALL_IDS.map((id) => [id, 99]));
const dexOf = (ids: readonly string[]): DexState =>
  ids.map((recipeId): DexEntry => ({ recipeId, discovered: true, bestScore: 60, bestStars: 2, timesMade: 1 }));
const shop0: ShopProgressState = { reputation: 250, grantedMenuRecipeIds: [] };
const stateWith = (shop = shop0, dex: readonly string[] = ["margherita"]): GameState =>
  createInitialGameState(dexOf(dex), ALL_IDS, 500, STOCK, [], [], {}, {}, undefined, [], {}, shop);
const acquire = (s: GameState, recipeId: string) => gameReducer(s, { type: "ACQUIRE_RECIPE_DESCRIPTION", recipeId });
const known = (id: string) => ["margherita", "funghi", "marinara"].includes(id);

describe("shopProgress.acquiredDescriptionIds", () => {
  it("an older save (no field) reads as empty and keeps its exact shape — the migration", () => {
    const read = sanitizeShopProgress({ reputation: 5, grantedMenuRecipeIds: [] }, known)!;
    expect(acquiredDescriptionIdsOf(read)).toEqual([]);
    expect(Object.keys(read)).not.toContain("acquiredDescriptionIds");
  });
  it("is non-default once set, sanitized to known ids once each, merged as a union", () => {
    expect(isDefaultShopProgress({ ...shop0, acquiredDescriptionIds: ["funghi"] })).toBe(false);
    const read = sanitizeShopProgress({ ...shop0, acquiredDescriptionIds: ["funghi", "funghi", "nope", 3] }, known)!;
    expect(read.acquiredDescriptionIds).toEqual(["funghi"]);
    const m = mergeShopProgress({ ...shop0, acquiredDescriptionIds: ["funghi"] }, { ...shop0, acquiredDescriptionIds: ["marinara", "funghi"] });
    expect(m.acquiredDescriptionIds).toEqual(["funghi", "marinara"]);
  });
  it("a write keeps a newer build's well-formed id already in storage", () => {
    const out = shopProgressForWrite({ ...shop0, acquiredDescriptionIds: ["funghi"] }, { ...shop0, acquiredDescriptionIds: ["future-recipe"] }) as ShopProgressState;
    expect(out.acquiredDescriptionIds).toEqual(["future-recipe", "funghi"]);
  });
});

describe("ACQUIRE_RECIPE_DESCRIPTION", () => {
  it("records it once; repeats, discovered, unknown and mysteryLock recipes leave the state unchanged", () => {
    const s = stateWith();
    const a = acquire(s, "funghi");
    expect(acquiredDescriptionIdsOf(a.shop)).toEqual(["funghi"]);
    expect(acquire(a, "funghi")).toBe(a);
    expect(acquire(s, "margherita")).toBe(s);
    expect(acquire(s, "no-such-recipe")).toBe(s);
    expect(acquire(s, "fugazza")).toBe(s);
  });
  it("never changes discovery or the economy", () => {
    const s = stateWith();
    const a = acquire(s, "funghi");
    expect(a.dex).toBe(s.dex);
    expect(a.pitzBalance).toBe(s.pitzBalance);
    expect(a.shop.reputation).toBe(s.shop.reputation);
  });
  it("survives a reload", () => {
    const storage = memoryStorage({});
    const a = acquire(acquire(stateWith(), "funghi"), "marinara");
    expect(commitProgress(progressionSnapshotOf(a, undefined), storage).status).toBe("ok");
    expect(JSON.parse(storage.getItem(SAVE_STORAGE_KEY)!).shopProgress.acquiredDescriptionIds).toEqual(["funghi", "marinara"]);
    expect(acquiredDescriptionIdsOf(buildStartup(storage).state.shop)).toEqual(["funghi", "marinara"]);
  });
});

describe("Dex display", () => {
  const recipe = getRecipe("funghi" as RecipeId)!;
  it("an acquired description reads in full; otherwise the P7 mask applies", () => {
    const none = new Set<string>();
    const masked = maskRecipeDescription(recipe, none)!;
    expect(masked).toContain("？？？");
    expect(describeUndiscoveredRecipe(recipe, none, [])).toBe(masked);
    const full = describeUndiscoveredRecipe(recipe, none, ["funghi"])!;
    expect(full).not.toBe(masked);
    expect(full).toContain("マッシュルーム");
  });
  it("mysteryLock stays hidden even if (hand-edited) acquired", () => {
    const f = getRecipe("fugazza" as RecipeId)!;
    expect(describeUndiscoveredRecipe(f, new Set(), ["fugazza"])).toBeNull();
  });
});
