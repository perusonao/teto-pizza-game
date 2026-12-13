import { describe, expect, it, vi } from "vitest";

// M2-2: the records are made under the shop model (the model the served-order rule belongs to). The flag is a per-page-load
// constant, so the module is replaced before anything imports it (same as ./gameReducer.shopPractice.test.ts).
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { EMPTY_SHOP_PROGRESS } from "../logic/progression/shopProgress";
import type { QualityStars } from "../logic/scoring";
import type { DexEntry, DexState } from "./dex";
import { createInitialGameState, gameReducer, type GameState } from "./gameReducer";
import { settlePendingRound } from "./pendingRoundSettle";
import { progressionSnapshotOf } from "./roundCommit";
import { DEFAULT_SHOP_GROWTH_SAVE, type ShopGrowthSaveState } from "./save/shopGrowthSave";
import { fugazzaAtBake } from "./testSupport/r8Harness";


// 2026-12-13: 常連／店の規模は本番 ON。このテストは旧（OFF）経路の回帰として、両フラグを OFF に固定する。
vi.mock("./shopScaleFlag", () => import("../test/legacyShopScaleOff"));
vi.mock("./regularsFlag", () => import("../test/legacyRegularsOff"));

/**
 * M2-2 (docs/design/TETO_SAVE-FORMAT_M2_DESIGN_2026-12-07.md §4.3, M-9 / M-10): what the game records in `shopGrowth` -- the recipe
 * of every normal order served (the first guided order, board orders, an order the R8 journal completed), never practice, Lunch
 * Rush, a FAILED pizza; and the serve count of a Lunch Rush that reached RESULT, with its reward, once. The Dex `timesMade` and
 * `missionBest` are never read. Nothing else in the round changes.
 */

const GROWTH: ShopGrowthSaveState = { ...DEFAULT_SHOP_GROWTH_SAVE, rank: 3, seededRank: 3 };

function dexOf(ids: readonly string[]): DexState {
  return ids.map((recipeId): DexEntry => ({ recipeId, discovered: true, bestScore: 10, bestStars: 1, timesMade: 7 }));
}

/** `null` = a state without shopGrowth (a newer build's value, or before M2-2). */
function fresh(growth: ShopGrowthSaveState | null = GROWTH, dex: DexState = dexOf(["margherita"])): GameState {
  return createInitialGameState(dex, STARTER_INGREDIENT_IDS, 100, {}, [], [], {}, {}, undefined, [], {}, EMPTY_SHOP_PROGRESS, null, growth ?? undefined);
}

function atResult(state: GameState, stars: QualityStars = 4, failed = false): GameState {
  return {
    ...state,
    phase: "RESULT",
    score: { total: 80, stars, matchScore: 80, ingredientScore: 80, placementScore: 80, bakeScore: 80 },
    completion: failed ? { status: "FAILED", reasons: [] } : { status: "PASS" },
    cookingTiming: { startedAt: 0, pausedAt: null, accumulatedPauseMs: 0, completedMs: 30_000 },
  } as GameState;
}

const register = (s: GameState) => gameReducer(s, { type: "REGISTER_TO_DEX" });

describe("the state holds shopGrowth through every round", () => {
  it("createInitialGameState takes it; without one the state has none (as before M2-2)", () => {
    expect(fresh().shopGrowth).toBe(GROWTH);
    expect(fresh(null)).not.toHaveProperty("shopGrowth");
  });

  it("is carried through new rounds (PLAY_AGAIN, practice, Lunch Rush rounds) and goes into the save snapshot", () => {
    const next = gameReducer(register(atResult(fresh())), { type: "PLAY_AGAIN" });
    expect(next.shopGrowth?.rank).toBe(3);
    const practice = gameReducer(next, { type: "SELECT_RECIPE", recipeId: "margherita", now: 0 });
    expect(practice.shopGrowth).toBe(next.shopGrowth);
    expect(progressionSnapshotOf(practice, undefined).shopGrowth).toBe(next.shopGrowth);
  });
});

describe("servedOrderRecipeIds: normal orders served", () => {
  it("the first guided order (margherita) is recorded once; a repeat keeps the same object", () => {
    const first = register(atResult(fresh()));
    expect(first.roundKind).toBe("GUIDED");
    expect(first.shopGrowth?.servedOrderRecipeIds).toEqual(["margherita"]);
    const again = register(atResult(gameReducer(first, { type: "PLAY_AGAIN" })));
    expect(again.shopGrowth).toBe(first.shopGrowth);
  });

  it("the records never come from the Dex timesMade: an already-made recipe starts unrecorded", () => {
    expect(fresh().shopGrowth?.servedOrderRecipeIds).toEqual([]);
  });

  it("practice, a Lunch Rush pizza and a FAILED pizza are not recorded", () => {
    const practice = register(atResult(gameReducer(fresh(), { type: "SELECT_RECIPE", recipeId: "margherita", now: 0 })));
    expect(practice.roundKind).toBe("PRACTICE");
    expect(practice.shopGrowth).toBe(GROWTH);
    const lunch = register(atResult({ ...fresh(), isMissionRound: true, roundKind: "LUNCH_RUSH" } as GameState));
    expect(lunch.shopGrowth).toBe(GROWTH);
    const failed = register(atResult(fresh(), 4, true));
    expect(failed.phase).toBe("RESULT");
    expect(failed.shopGrowth).toBe(GROWTH);
  });

  it("everything else the order does is unchanged by the record", () => {
    const withGrowth = register(atResult(fresh()));
    const without = register(atResult(fresh(null)));
    expect(without).not.toHaveProperty("shopGrowth");
    const { shopGrowth: _ignored, ...rest } = withGrowth;
    expect(rest).toEqual(without);
  });

  it("an order the R8 journal completes is recorded like one finished by hand", () => {
    const base = fresh(GROWTH, dexOf(["margherita", "fugazza"]));
    const atBake = fugazzaAtBake({ onion: 20 }, { base: { ...base, ownedIngredientIds: [...base.ownedIngredientIds, "onion"] } });
    const baked = gameReducer(atBake, { type: "CONFIRM_BAKE", value: 70, roundId: "round-1", now: 5 });
    const settled = settlePendingRound(baked, baked.pendingRound!)!;
    expect(settled.state.shopGrowth?.servedOrderRecipeIds).toEqual(["fugazza"]);
    const practiceBake = gameReducer({ ...atBake, roundKind: "PRACTICE" }, { type: "CONFIRM_BAKE", value: 70, roundId: "round-2", now: 5 });
    const settledPractice = settlePendingRound(practiceBake, practiceBake.pendingRound!)!;
    expect(settledPractice.state.shopGrowth?.servedOrderRecipeIds).toEqual([]);
  });

  it("a state without shopGrowth (a newer build's value) records nothing", () => {
    expect(register(atResult(fresh(null)))).not.toHaveProperty("shopGrowth");
  });
});

describe("lunchRushBestServed: with the run's reward, once", () => {
  const claim = (s: GameState, runId: number, servedCount?: number) =>
    gameReducer(s, { type: "CLAIM_MISSION_REWARD", runId, amount: 50, ...(servedCount === undefined ? {} : { servedCount }) });

  it("records the serve count as a max, in the same step as the reward", () => {
    const one = claim(fresh(), 1, 6);
    expect(one.pitzBalance).toBe(150);
    expect(one.shopGrowth?.lunchRushBestServed).toBe(6);
    const lower = claim(one, 2, 4);
    expect(lower.shopGrowth).toBe(one.shopGrowth);
    expect(claim(lower, 3, 9).shopGrowth?.lunchRushBestServed).toBe(9);
  });

  it("a repeated claim of the same run changes nothing (the reward's own once-per-run guard)", () => {
    const one = claim(fresh(), 1, 6);
    expect(claim(one, 1, 20)).toBe(one);
  });

  it("without a count (as before M2-2) or without shopGrowth nothing is recorded", () => {
    expect(claim(fresh(), 1).shopGrowth).toBe(GROWTH);
    expect(claim(fresh(null), 1, 8)).not.toHaveProperty("shopGrowth");
  });
});
