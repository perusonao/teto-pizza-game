import { describe, expect, it, vi } from "vitest";
import { createInitialGameState, gameReducer, type GameState } from "./gameReducer";
import { EMPTY_DEX, registerScoreToDex } from "./dex";
import { getRecipe } from "../data/recipes";
import { calculatePitzReward } from "../logic/pitzReward";
import { loadSave, persistProgress, type StorageLike } from "./persistence";
import { walkPostBakeToResult } from "./testSupport/postBakeFlow";


// 2026-12-13: 常連／店の規模は本番 ON。このテストは旧（OFF）経路の回帰として、両フラグを OFF に固定する。
vi.mock("./shopScaleFlag", () => import("../test/legacyShopScaleOff"));
vi.mock("./regularsFlag", () => import("../test/legacyRegularsOff"));

const MARGHERITA_DISCOVERED_DEX = registerScoreToDex(EMPTY_DEX, "margherita", {
  total: 80,
  stars: 4,
  matchScore: 80,
  ingredientScore: 80,
  placementScore: 80,
  bakeScore: 80,
}).dex;

/**
 * Issue #38 E-P1/E-P2: FREE per-pizza Pitz reward, wired into REGISTER_TO_DEX
 * (../state/gameReducer.ts). Reuses `gameReducer.test.ts`'s own `playToResult` shape (Margherita,
 * PREPARE -> BAKE -> RESULT through the real reducer, never a hand-built RESULT fixture) so this
 * suite exercises the exact same production path -- see that file's `playToResult` for the
 * pattern this mirrors.
 */

function fakeStorage(initial: Record<string, string> = {}): StorageLike {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

/** Plays a full FREE Margherita round through PREPARE -> BAKE -> RESULT, confirming the bake at
 *  `bakeValue` (60-80 is Margherita's perfect zone). Mirrors gameReducer.test.ts's own
 *  `playToResult` exactly, duplicated here (rather than imported) since that helper isn't
 *  exported and this suite's own file header documents the equivalence. */
function playFreeMargheritaToResult(bakeValue: number, startState?: GameState): GameState {
  let state = startState ?? createInitialGameState();
  state = gameReducer(state, { type: "BEGIN_PREPARE" });
  state = gameReducer(state, { type: "CONFIRM_MAKING_STEP" }); // DOUGH -> SAUCE
  state = gameReducer(state, { type: "APPLY_SAUCE", ingredientId: "tomato-sauce", x: 50, y: 50 });
  state = gameReducer(state, { type: "CONFIRM_MAKING_STEP" }); // SAUCE -> CHEESE
  state = gameReducer(state, { type: "PLACE_TOPPING", ingredientId: "mozzarella", x: 40, y: 50 });
  state = gameReducer(state, { type: "PLACE_TOPPING", ingredientId: "mozzarella", x: 60, y: 50 });
  state = gameReducer(state, { type: "PLACE_TOPPING", ingredientId: "mozzarella", x: 50, y: 30 });
  state = gameReducer(state, { type: "CONFIRM_MAKING_STEP" }); // CHEESE -> TOPPING
  state = gameReducer(state, { type: "PLACE_TOPPING", ingredientId: "basil", x: 50, y: 65 });
  state = gameReducer(state, { type: "PLACE_TOPPING", ingredientId: "basil", x: 35, y: 65 });
  state = gameReducer(state, { type: "START_BAKE" });
  state = gameReducer(state, { type: "CONFIRM_BAKE", value: bakeValue });
  return walkPostBakeToResult(state);
}

/** An intentionally minimal/incomplete round (no sauce, no cheese, no topping, baked at the
 *  extreme edge). Completion Gate Phase 1 (../logic/completionGate.ts): this is now a FAILED
 *  pizza, not merely a low-scoring one -- it never reaches Scoring 2.0's reward path at all
 *  (see the "Completion Gate Phase 1" describe block below), which is exactly the behavior
 *  change this phase exists to make. */
function playFreeMargheritaMinimalToResult(): GameState {
  let state = createInitialGameState();
  state = gameReducer(state, { type: "BEGIN_PREPARE" });
  state = gameReducer(state, { type: "CONFIRM_MAKING_STEP" }); // DOUGH -> SAUCE
  state = gameReducer(state, { type: "CONFIRM_MAKING_STEP" }); // SAUCE -> CHEESE
  state = gameReducer(state, { type: "CONFIRM_MAKING_STEP" }); // CHEESE -> TOPPING
  state = gameReducer(state, { type: "START_BAKE" });
  state = gameReducer(state, { type: "CONFIRM_BAKE", value: 5 }); // far outside 60-80
  // Pizza Cutting 1.0 Phase 2: FAILED completion never gates CUT (requiredForCompletion is
  // false) -- this pizza still walks through POST_BAKE's own CUT step to reach RESULT, same
  // as a PASSing round.
  return walkPostBakeToResult(state);
}

describe("FREE per-pizza Pitz credit (REGISTER_TO_DEX)", () => {
  it("credits a high-quality FREE pizza using the recipe's baseRewardPitz and the round's score", () => {
    const resultState = playFreeMargheritaToResult(70); // Margherita's perfect zone
    const totalBefore = resultState.score?.total;
    expect(typeof totalBefore).toBe("number");

    const after = gameReducer(resultState, { type: "REGISTER_TO_DEX" });
    // OD-02 / Phase 5 (Q11, Issue #901): under the shop model a fresh save's margherita is the first menu's service order, not a
    // discovery (development discovers), so the credit has no first-discovery bonus -- the contract
    // ./gameReducer.shopService.test.ts pins ("serving it registers margherita ... but is not a discovery").
    expect(resultState.freeCook).toBe(false);
    const expected = calculatePitzReward(getRecipe("margherita")!.baseRewardPitz, totalBefore!, false);

    expect(after.lastPitzCredit).not.toBeNull();
    expect(after.lastPitzCredit?.baseReward).toBe(expected.baseReward);
    expect(after.lastPitzCredit?.multiplier).toBe(expected.multiplier);
    expect(after.lastPitzCredit?.earnedPitz).toBe(expected.earnedPitz);
    expect(after.lastPitzCredit?.discoveryBonusPitz).toBe(expected.discoveryBonusPitz);
    expect(after.lastPitzCredit?.balanceBefore).toBe(0);
    expect(after.lastPitzCredit?.balanceAfter).toBe(expected.earnedPitz + expected.discoveryBonusPitz);
    expect(after.pitzBalance).toBe(expected.earnedPitz + expected.discoveryBonusPitz);
  });

  it("credits an off-centre FREE pizza from its real Scoring 2.0 score, not a fabricated one", () => {
    // Issue #482: 生焼け / 焦げ is FAILED, so the off-centre bake is the generic window's far edge (78): still
    // servable, and the real Scoring 2.0 total (margherita's own window is 60-80) drives the multiplier.
    const resultState = playFreeMargheritaToResult(78);
    const totalBefore = resultState.score!.total;
    const after = gameReducer(resultState, { type: "REGISTER_TO_DEX" });
    // OD-02 / Phase 5 (Q11): the same first-menu service order -- no first-discovery bonus.
    const expected = calculatePitzReward(100, totalBefore, false);

    expect(after.lastPitzCredit?.earnedPitz).toBe(expected.earnedPitz);
    expect(after.pitzBalance).toBe(expected.earnedPitz + expected.discoveryBonusPitz);
  });

  it("Completion Gate Phase 1: a FAILED FREE pizza (empty pizza, no sauce/cheese/topping) never credits Pitz at all -- it stays parked at RESULT, unregistered", () => {
    const resultState = playFreeMargheritaMinimalToResult();
    expect(resultState.completion?.status).toBe("FAILED");

    const after = gameReducer(resultState, { type: "REGISTER_TO_DEX" });
    // Completion Gate Phase 1: REGISTER_TO_DEX is a complete no-op for a FAILED round -- no
    // Pitz credit at all (not even a `{ earnedPitz: 0 }` snapshot -- see gameReducer.ts's own
    // REGISTER_TO_DEX case comment), no phase transition, no balance change.
    expect(after.lastPitzCredit).toBeNull();
    expect(after.pitzBalance).toBe(0);
    expect(after.phase).toBe("RESULT");
  });

  it("REGISTER_TO_DEX credits Pitz exactly once, even if dispatched twice (double-click/duplicate dispatch)", () => {
    const resultState = playFreeMargheritaToResult(70);
    const afterFirst = gameReducer(resultState, { type: "REGISTER_TO_DEX" });
    const earnedFirst = afterFirst.pitzBalance;
    expect(earnedFirst).toBeGreaterThan(0);

    // Same atomicity guard as Dex registration (phase already DISCOVERED) -- the second
    // dispatch must be a structural no-op, not merely "the amount happens to be the same".
    const afterSecond = gameReducer(afterFirst, { type: "REGISTER_TO_DEX" });
    expect(afterSecond).toBe(afterFirst);
    expect(afterSecond.pitzBalance).toBe(earnedFirst);
  });

  it("an un-registered RESULT leaves pitzBalance unchanged (no credit without the player's REGISTER_TO_DEX action)", () => {
    const resultState = playFreeMargheritaToResult(70);
    expect(resultState.pitzBalance).toBe(0);
    expect(resultState.lastPitzCredit).toBeNull();
  });

  it("RETRY_SAME_RECIPE after a credited RESULT resets lastPitzCredit to null for the fresh round", () => {
    const resultState = playFreeMargheritaToResult(70);
    const discovered = gameReducer(resultState, { type: "REGISTER_TO_DEX" });
    expect(discovered.lastPitzCredit).not.toBeNull();
    const creditedBalance = discovered.pitzBalance;

    const retried = gameReducer(discovered, { type: "RETRY_SAME_RECIPE" });
    expect(retried.lastPitzCredit).toBeNull();
    // The credited balance itself is progression, not round state -- it must carry forward.
    expect(retried.pitzBalance).toBe(creditedBalance);
  });

  it("PLAY_AGAIN after a credited RESULT resets lastPitzCredit to null for the fresh round", () => {
    const resultState = playFreeMargheritaToResult(70);
    const discovered = gameReducer(resultState, { type: "REGISTER_TO_DEX" });
    const playAgain = gameReducer(discovered, { type: "PLAY_AGAIN" });
    expect(playAgain.lastPitzCredit).toBeNull();
    expect(playAgain.pitzBalance).toBe(discovered.pitzBalance);
  });

  it("a second full round accumulates on top of the first round's credited balance", () => {
    const firstResult = playFreeMargheritaToResult(70);
    const firstDiscovered = gameReducer(firstResult, { type: "REGISTER_TO_DEX" });
    const firstBalance = firstDiscovered.pitzBalance;
    expect(firstBalance).toBeGreaterThan(0);

    // Phase 5 (Q11, Issue #901): under the shop model a retry is practice (no Pitz), so the second paid round is the next service
    // order (PLAY_AGAIN draws it from the menu). The practice round itself credits nothing and leaves the balance as it was.
    const retried = gameReducer(firstDiscovered, { type: "RETRY_SAME_RECIPE" });
    const practised = gameReducer(playFreeMargheritaToResult(70, retried), { type: "REGISTER_TO_DEX" });
    expect(practised.lastPitzCredit).toBeNull();
    expect(practised.pitzBalance).toBe(firstBalance);
    const next = gameReducer(firstDiscovered, { type: "PLAY_AGAIN" });
    expect(next.recipe.id).toBe("margherita");
    const secondResult = playFreeMargheritaToResult(70, next);
    const secondDiscovered = gameReducer(secondResult, { type: "REGISTER_TO_DEX" });

    expect(secondDiscovered.lastPitzCredit?.balanceBefore).toBe(firstBalance);
    expect(secondDiscovered.pitzBalance).toBe(firstBalance + (secondDiscovered.lastPitzCredit?.earnedPitz ?? 0));
  });
});

describe("Lunch Rush isolation -- no per-pizza FREE reward leakage", () => {
  function playMissionMargheritaToResult(): GameState {
    let state = createInitialGameState(MARGHERITA_DISCOVERED_DEX);
    state = gameReducer(state, { type: "MISSION_RESET_ORDER" });
    for (let i = 0; i < 30 && state.recipe.id !== "margherita"; i++) {
      state = gameReducer(state, { type: "MISSION_RESET_ORDER" });
    }
    expect(state.recipe.id).toBe("margherita");
    state = gameReducer(state, { type: "BEGIN_PREPARE" });
    state = gameReducer(state, { type: "APPLY_SAUCE", ingredientId: "tomato-sauce", x: 50, y: 50 });
    state = gameReducer(state, { type: "PLACE_TOPPING", ingredientId: "mozzarella", x: 40, y: 50 });
    state = gameReducer(state, { type: "PLACE_TOPPING", ingredientId: "mozzarella", x: 60, y: 50 });
    state = gameReducer(state, { type: "PLACE_TOPPING", ingredientId: "mozzarella", x: 50, y: 30 });
    state = gameReducer(state, { type: "PLACE_TOPPING", ingredientId: "basil", x: 50, y: 65 });
    state = gameReducer(state, { type: "PLACE_TOPPING", ingredientId: "basil", x: 35, y: 65 });
    state = gameReducer(state, { type: "START_BAKE" });
    state = gameReducer(state, { type: "CONFIRM_BAKE", value: 70 });
    state = walkPostBakeToResult(state);
    expect(state.isMissionRound).toBe(true);
    expect(state.phase).toBe("RESULT");
    return state;
  }

  it("MISSION_NEXT_ORDER (Lunch Rush's own advance action) never sets lastPitzCredit and never touches pitzBalance", () => {
    const resultState = playMissionMargheritaToResult();
    const before = resultState.pitzBalance;
    const after = gameReducer(resultState, { type: "MISSION_NEXT_ORDER" });
    expect(after.lastPitzCredit).toBeNull();
    expect(after.pitzBalance).toBe(before);
  });

  it("a stray REGISTER_TO_DEX dispatched against a Mission RESULT never applies a per-pizza credit (reducer-level backstop)", () => {
    const resultState = playMissionMargheritaToResult();
    const before = resultState.pitzBalance;
    const after = gameReducer(resultState, { type: "REGISTER_TO_DEX" });
    expect(after.lastPitzCredit).toBeNull();
    expect(after.pitzBalance).toBe(before);
  });
});

describe("Persistence -- credited pitzBalance round-trips, no schema migration", () => {
  it("a FREE-credited pitzBalance survives persistProgress -> loadSave unchanged, schemaVersion stays 2", () => {
    const resultState = playFreeMargheritaToResult(70);
    const discovered = gameReducer(resultState, { type: "REGISTER_TO_DEX" });
    expect(discovered.pitzBalance).toBeGreaterThan(0);

    const storage = fakeStorage();
    persistProgress(
      {
        dex: discovered.dex,
        pitzBalance: discovered.pitzBalance,
        ownedIngredientIds: discovered.ownedIngredientIds,
        inventory: discovered.inventory,
        starterGrantClaimedRecipeIds: discovered.starterGrantClaimedRecipeIds,
      },
      storage,
    );

    const loaded = loadSave(storage);
    expect(loaded.schemaVersion).toBe(2);
    expect(loaded.pitzBalance).toBe(discovered.pitzBalance);
  });

  it("createInitialGameState hydrated from a loaded save carries the credited pitzBalance forward, with no leftover round credit", () => {
    const resultState = playFreeMargheritaToResult(70);
    const discovered = gameReducer(resultState, { type: "REGISTER_TO_DEX" });

    const storage = fakeStorage();
    persistProgress(
      {
        dex: discovered.dex,
        pitzBalance: discovered.pitzBalance,
        ownedIngredientIds: discovered.ownedIngredientIds,
        inventory: discovered.inventory,
        starterGrantClaimedRecipeIds: discovered.starterGrantClaimedRecipeIds,
      },
      storage,
    );
    const loaded = loadSave(storage);

    const rehydrated = createInitialGameState(EMPTY_DEX, loaded.ownedIngredientIds, loaded.pitzBalance);
    expect(rehydrated.phase).toBe("ORDER");
    expect(rehydrated.pitzBalance).toBe(discovered.pitzBalance);
    expect(rehydrated.lastPitzCredit).toBeNull();
  });
});
