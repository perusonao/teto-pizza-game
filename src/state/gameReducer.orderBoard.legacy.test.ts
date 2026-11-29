import "../test/legacyProgression";
import { describe, expect, it } from "vitest";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import type { RecipeId } from "../data/recipes";
import { LEGACY_PROGRESSION, activeProgressionModel } from "../logic/progression/progressionModel";
import { applyPitzCredit } from "../logic/pitzReward";
import type { DexEntry, DexState } from "./dex";
import { createInitialGameState, gameReducer, type GameState } from "./gameReducer";

/** 注文ボード: legacy モードの注文は現行のまま（ボードは shop モードのみ）。 */

function dexOf(ids: readonly string[]): DexState {
  return ids.map((recipeId): DexEntry => ({ recipeId, discovered: true, bestScore: 10, bestStars: 1, timesMade: 1 }));
}

function fresh(dex: DexState): GameState {
  return createInitialGameState(dex, STARTER_INGREDIENT_IDS, 0, {}, [], [], {}, {}, undefined, [], {}, { reputation: 999, grantedMenuRecipeIds: [] });
}

describe("legacy: 注文ボードは動かない", () => {
  it("OPEN_ORDER_BOARD / TAKE_BOARD_ORDER は何もしない", () => {
    expect(activeProgressionModel()).toBe(LEGACY_PROGRESSION);
    const s = fresh(dexOf(["margherita", "marinara", "pepperoni", "napoletana"]));
    expect(s.orderBoard).toBeNull();
    expect(gameReducer(s, { type: "OPEN_ORDER_BOARD" })).toBe(s);
    const forged = { ...s, orderBoard: { orders: [{ id: "board-1", recipeId: "margherita" as RecipeId, condition: null }], nextSeq: 2 } };
    expect(gameReducer(forged, { type: "TAKE_BOARD_ORDER", orderId: "board-1", now: 0 })).toBe(forged);
  });

  it("legacy の注文の Pitz は従来の式のまま（段階係数・条件なし）", () => {
    const s = fresh(dexOf(["margherita", "napoletana"]));
    const round = gameReducer(s, { type: "PLAY_AGAIN" });
    const atResult = {
      ...round,
      phase: "RESULT",
      score: { total: 80, stars: 4, matchScore: 80, ingredientScore: 80, placementScore: 80, bakeScore: 80 },
      completion: { status: "PASS" },
      activeBoardOrder: { orderId: "board-1", condition: { kind: "QUALITY", minStars: 3 } },
    } as GameState;
    const after = gameReducer(atResult, { type: "REGISTER_TO_DEX" });
    expect(after.lastOrderCredit).toBeNull();
    expect(after.pitzBalance).toBe(applyPitzCredit(atResult.recipe.baseRewardPitz, 80, 0).balanceAfter + (after.lastEfficiencyCredit?.bonusPitz ?? 0));
  });
});
