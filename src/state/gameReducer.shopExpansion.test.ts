import { describe, expect, it, vi } from "vitest";

// M2-3: under the shop model (where the reputation is earned). The flag is a per-page-load constant, so the module is replaced
// before anything imports it (same as ./gameReducer.shopGrowth.test.ts).
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { activeProgressionModel } from "../logic/progression/progressionModel";
import { EMPTY_SHOP_PROGRESS } from "../logic/progression/shopProgress";
import type { DexEntry } from "./dex";
import { createInitialGameState, gameReducer, type GameState } from "./gameReducer";
import { DEFAULT_SHOP_GROWTH_SAVE, type ShopGrowthSaveState } from "./save/shopGrowthSave";


// 2026-12-13: 常連／店の規模は本番 ON。このテストは旧（OFF）経路の回帰として、両フラグを OFF に固定する（ON 側の移行は flagsOnMigration.test.ts）。
vi.mock("./shopScaleFlag", () => import("../test/legacyShopScaleOff"));
vi.mock("./regularsFlag", () => import("../test/legacyRegularsOff"));

/**
 * M2-3 (docs/design/TETO_SAVE-FORMAT_M2_DESIGN_2026-12-07.md §5.1-6 / M-12): EXPAND_SHOP pays the fee and promotes, idempotent on
 * the target rank; 駆け出し is written as rank 2 in the same state step the reputation reaches 15.
 */

const GROWTH: ShopGrowthSaveState = { ...DEFAULT_SHOP_GROWTH_SAVE, rank: 2 };

function fresh(growth: ShopGrowthSaveState | null = GROWTH, pitz = 1000, reputation = 45): GameState {
  const dex: DexEntry[] = [{ recipeId: "margherita", discovered: true, bestScore: 10, bestStars: 1, timesMade: 1 }];
  const shop = { ...EMPTY_SHOP_PROGRESS, reputation };
  // The material ledger as the game keeps it (entitled for this reputation), so the expansion's own entitlement step (#1002 §8.1)
  // has nothing to add when no stage opens.
  const unlocked = activeProgressionModel().resolveEntitlement({ dex, ownedIngredientIds: STARTER_INGREDIENT_IDS, unlockedForShopIngredientIds: [], inventory: {}, shop }).unlockedForShopIngredientIds;
  return createInitialGameState(dex, STARTER_INGREDIENT_IDS, pitz, {}, [], unlocked, {}, {}, undefined, [], {}, shop, null, growth ?? undefined);
}

const expand = (s: GameState, targetRank: number) => gameReducer(s, { type: "EXPAND_SHOP", targetRank });

describe("EXPAND_SHOP (§5.1-6)", () => {
  it("takes the fee and promotes in one state step, writing the fee paid to the ledger", () => {
    const next = expand(fresh(), 3);
    expect(next.pitzBalance).toBe(700);
    expect(next.shopGrowth).toEqual({ ...GROWTH, rank: 3, expansionsPaid: { "3": 300 } });
  });

  it("is idempotent on the target rank: a repeat (or a stale lower target) returns the same state", () => {
    const once = expand(fresh(GROWTH, 2000), 3);
    expect(expand(once, 3)).toBe(once);
    const twice = expand(once, 4);
    expect(twice.pitzBalance).toBe(2000 - 300 - 800);
    expect(twice.shopGrowth?.expansionsPaid).toEqual({ "3": 300, "4": 800 });
    expect(expand(twice, 4)).toBe(twice);
    expect(expand(twice, 3)).toBe(twice);
  });

  it("refuses without enough Pitz, a skipped rank, or without shopGrowth (a newer build's value)", () => {
    const poor = fresh(GROWTH, 299);
    expect(expand(poor, 3)).toBe(poor);
    const s = fresh();
    expect(expand(s, 4)).toBe(s);
    const none = fresh(null);
    expect(expand(none, 3)).toBe(none);
  });

  it("refuses inside a Lunch Rush round", () => {
    const lunch = { ...fresh(), isMissionRound: true } as GameState;
    expect(expand(lunch, 3)).toBe(lunch);
  });

  it("with nothing waiting for a stage, changes nothing but the Pitz and shopGrowth (and the session-only notice, #1002 §8.1)", () => {
    const before = fresh();
    const { pitzBalance: _p, shopGrowth: _g, lastShopExpansion, ...rest } = expand(before, 3);
    const { pitzBalance: _p2, shopGrowth: _g2, ...restBefore } = before;
    expect(rest).toEqual(restBefore);
    expect(lastShopExpansion).toMatchObject({ targetRank: 3, fee: 300, enteredRecipeIds: [], bonusPitz: 0 });
  });
});

describe("M-12: 駆け出し written in the step that brings the reputation to 15", () => {
  const atResult = (s: GameState): GameState =>
    ({
      ...s,
      phase: "RESULT",
      score: { total: 80, stars: 4, matchScore: 80, ingredientScore: 80, placementScore: 80, bakeScore: 80 },
      completion: { status: "PASS" },
      cookingTiming: { startedAt: 0, pausedAt: null, accumulatedPauseMs: 0, completedMs: 30_000 },
    }) as GameState;

  it("a served order that takes the reputation from 12 to 15 or more writes rank 2 in the same state", () => {
    const before = fresh(DEFAULT_SHOP_GROWTH_SAVE, 100, 12);
    const served = gameReducer(atResult(before), { type: "REGISTER_TO_DEX" });
    expect(served.shop.reputation).toBeGreaterThanOrEqual(15);
    expect(served.shopGrowth).toEqual({ ...DEFAULT_SHOP_GROWTH_SAVE, rank: 2, servedOrderRecipeIds: ["margherita"] });
  });

  it("below 15 the rank stays 1 and nothing new is made for it", () => {
    const before = fresh(DEFAULT_SHOP_GROWTH_SAVE, 100, 0);
    const served = gameReducer(atResult(before), { type: "REGISTER_TO_DEX" });
    expect(served.shop.reputation).toBeLessThan(15);
    expect(served.shopGrowth?.rank).toBe(1);
    const idle = gameReducer(before, { type: "PAUSE_COOKING_TIMING", now: 0 });
    expect(idle).toBe(before);
  });

  it("never more than 駆け出し: a reputation past 40 does not promote to 一人前 (that is the expansion)", () => {
    const before = fresh(DEFAULT_SHOP_GROWTH_SAVE, 100, 38);
    const served = gameReducer(atResult(before), { type: "REGISTER_TO_DEX" });
    expect(served.shop.reputation).toBeGreaterThanOrEqual(40);
    expect(served.shopGrowth?.rank).toBe(2);
  });

  it("a state without shopGrowth stays without one", () => {
    const served = gameReducer(atResult(fresh(null, 100, 12)), { type: "REGISTER_TO_DEX" });
    expect(served).not.toHaveProperty("shopGrowth");
  });
});
