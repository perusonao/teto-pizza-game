import "../test/legacyProgression";
// Phase 5 Q11 (Issue #901): moved verbatim from ./gameReducer.test.ts. The shop model cannot build this case's precondition -- an
// empty order pool at Dex 0 (the shop's first menu is on the menu from the first launch and always cookable) -- so it stays
// legacy-pinned until the Owner decides whether it has a shop counterpart; it is not deleted.
import { describe, expect, it } from "vitest";
import { createInitialGameState, gameReducer } from "./gameReducer";
import { EMPTY_DEX } from "./dex";

describe("Mission order actions (Phase 3C-4)", () => {
  it("MISSION_RESET_ORDER fails closed at Dex 0 instead of falling back to an undiscovered order", () => {
    const state = createInitialGameState(EMPTY_DEX);
    expect(gameReducer(state, { type: "MISSION_RESET_ORDER" })).toBe(state);
  });
});
