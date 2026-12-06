import "../test/legacyProgression";
// Phase 5 Q11 (Issue #901): cases moved verbatim from ./gameReducer.test.ts and ./gameReducer.lk8Backstop.test.ts. The shop model
// cannot build their precondition -- an empty order pool (the shop's first menu is on the menu from the first launch and always
// cookable) -- so they stay legacy-pinned until the Owner decides whether they have a shop counterpart; they are not deleted.
import { describe, expect, it } from "vitest";
import { createInitialGameState, gameReducer } from "./gameReducer";
import { EMPTY_DEX } from "./dex";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { FREE_COOK_ORDER, FREE_COOK_RECIPE_ID } from "../data/freeCook";
import { discoveredDex } from "./testSupport/guidedRound";

describe("Mission order actions (Phase 3C-4)", () => {
  it("MISSION_RESET_ORDER fails closed at Dex 0 instead of falling back to an undiscovered order", () => {
    const state = createInitialGameState(EMPTY_DEX);
    expect(gameReducer(state, { type: "MISSION_RESET_ORDER" })).toBe(state);
  });
});

describe("FREE order pool = DISCOVERED ∩ cookable, fail closed (NF-1)", () => {
  it("an empty pool never falls back to every order: Dex 0 and 'nothing discovered is cookable' both give Free Cooking", () => {
    const dex0 = createInitialGameState(EMPTY_DEX, STARTER_INGREDIENT_IDS);
    // Only bismarck discovered, egg out of stock: no discovered recipe is cookable.
    const noneCookable = createInitialGameState(discoveredDex(["bismarck"]), [...STARTER_INGREDIENT_IDS, "egg"], 0, { egg: 0 });
    for (let state of [dex0, noneCookable]) {
      for (let i = 0; i < 30; i++) {
        expect(state.phase).toBe("ORDER");
        expect(state.freeCook).toBe(true);
        expect(state.recipe.id).toBe(FREE_COOK_RECIPE_ID);
        expect(state.order.id).toBe(FREE_COOK_ORDER.id);
        state = gameReducer(state, { type: "PLAY_AGAIN" });
      }
      // The Free Cooking ORDER starts normally (the one discovery path stays open).
      const prepared = gameReducer(state, { type: "BEGIN_PREPARE", now: 1 });
      expect(prepared.phase).toBe("PREPARE");
      expect(prepared.freeCook).toBe(true);
    }
  });
});
