import { describe, expect, it } from "vitest";
import { INGREDIENTS } from "../data/ingredients";
import { DESCRIPTION_FALLBACK_RESEARCH_POINTS, LUNCH_RUSH_DESCRIPTION_STEP, grantDescriptionReward } from "../logic/descriptionRewardGrant";
import { lunchRushServedTotalOf, researchPointsEarnedOf, sanitizeShopProgress, type ShopProgressState } from "../logic/progression/shopProgress";
import type { DexEntry } from "./dex";
import { createInitialGameState, gameReducer, type GameState } from "./gameReducer";
import { SAVE_STORAGE_KEY, commitProgress } from "./persistence";
import { progressionSnapshotOf } from "./roundCommit";
import { buildStartup } from "./startup";
import { memoryStorage } from "./testSupport/memoryStorage";

/** Issue #945 (Owner Q4): the Lunch Rush milestone, the research point fallback (Q6) and the lifetime total's persistence. */
const ALL_IDS = INGREDIENTS.map((i) => i.id);
const dex = ["margherita"].map((recipeId): DexEntry => ({ recipeId, discovered: true, bestScore: 60, bestStars: 2, timesMade: 1 }));
const shop0: ShopProgressState = { reputation: 250, grantedMenuRecipeIds: [] };
const stateWith = (shop = shop0): GameState => createInitialGameState(dex, ALL_IDS, 0, {}, [], [], {}, {}, undefined, [], {}, shop);
const claim = (s: GameState, runId: number, servedCount: number) => gameReducer(s, { type: "CLAIM_MISSION_REWARD", runId, amount: 10, servedCount });

describe("Lunch Rush description milestone", () => {
  it("the total adds up across runs; the run that crosses a multiple of the step pays one reward", () => {
    const a = claim(stateWith(), 1, LUNCH_RUSH_DESCRIPTION_STEP - 1);
    expect(a.lastDescriptionReward).toBeNull();
    expect(lunchRushServedTotalOf(a.shop)).toBe(LUNCH_RUSH_DESCRIPTION_STEP - 1);
    const b = claim(a, 2, 2);
    expect(b.lastDescriptionReward).toMatchObject({ source: "LUNCH_RUSH", kind: "description" });
    expect(b.shop.acquiredDescriptionIds).toHaveLength(1);
    expect(lunchRushServedTotalOf(b.shop)).toBe(LUNCH_RUSH_DESCRIPTION_STEP + 1);
  });

  it("a repeated claim of the same run changes nothing (no double count, no double reward)", () => {
    const b = claim(stateWith(), 1, LUNCH_RUSH_DESCRIPTION_STEP);
    expect(claim(b, 1, LUNCH_RUSH_DESCRIPTION_STEP)).toBe(b);
  });

  it("a 0-serve run adds nothing; one run can cross two milestones and pays two", () => {
    expect(lunchRushServedTotalOf(claim(stateWith(), 1, 0).shop)).toBe(0);
    const big = claim(stateWith(), 1, LUNCH_RUSH_DESCRIPTION_STEP * 2);
    expect(big.shop.acquiredDescriptionIds).toHaveLength(2);
  });

  it("the total survives a reload and an older save reads 0", () => {
    const storage = memoryStorage({});
    const b = claim(stateWith(), 1, 30);
    expect(commitProgress(progressionSnapshotOf(b, undefined), storage).status).toBe("ok");
    expect(JSON.parse(storage.getItem(SAVE_STORAGE_KEY)!).shopProgress.lunchRushServedTotal).toBe(30);
    expect(lunchRushServedTotalOf(buildStartup(storage).state.shop)).toBe(30);
    const old = sanitizeShopProgress({ reputation: 1, grantedMenuRecipeIds: [] }, () => true)!;
    expect(Object.keys(old)).not.toContain("lunchRushServedTotal");
  });
});

describe("empty pool falls back to research points (Q6)", () => {
  it("no candidate recipe: the points are paid and nothing is acquired", () => {
    const { shop, notice } = grantDescriptionReward({ shop: shop0, dex, source: "SPECIAL_ORDER", recipes: [], isOpen: () => true });
    expect(notice).toEqual({ source: "SPECIAL_ORDER", kind: "points", points: DESCRIPTION_FALLBACK_RESEARCH_POINTS });
    expect(researchPointsEarnedOf(shop)).toBe(DESCRIPTION_FALLBACK_RESEARCH_POINTS);
    expect(shop.acquiredDescriptionIds).toBeUndefined();
  });
});
