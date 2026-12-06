import "../test/legacyProgression";
import { describe, expect, it, vi } from "vitest";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { EMPTY_DEX, registerScoreToDex, type DexState } from "./dex";
import { createInitialGameState, gameReducer, type GameState } from "./gameReducer";
import { hintSheetView } from "./discoveryHint";


// Hint 5.0 is ON in production (H5-6). This suite pins the pre-Hint-5.0 purchase behaviour, which is the
// rollback path, so it runs with the ladder flag OFF.
vi.mock("../logic/discovery/hint5Flag", () => ({ HINT5_LADDER_ENABLED: false }));
/**
 * Discovery Hint 2.0 (Issue #229, 229-B): the reducer side of the Free Cooking hint sheet --
 * SHOW_HINT / PURCHASE_DISCOVERY_HINT / CLOSE_HINT and the session-only `hintSession` lifecycle.
 * Discovery Hint Economy 1.0 (Issue #232, HE-2): from Dex 1 on a level is bought once with Pitz
 * (`gameReducer.hintPurchase.test.ts` covers the transaction); "NEXT" below unlocks whatever level
 * the sheet currently offers.
 * Discovery Hint 3.0 (Issue #238, H3-3): outside the Dex-0 Margherita onboarding the sheet is the
 * Selectable one, so "NEXT" there buys one fact (PURCHASE_SELECTABLE_HINT, sauce first).
 */

function discover(ids: readonly string[]): DexState {
  let dex = EMPTY_DEX;
  for (const id of ids) {
    dex = registerScoreToDex(dex, id, { matchScore: 100, ingredientScore: 100, placementScore: 100, bakeScore: 100, total: 60, stars: 3 }).dex;
  }
  return dex;
}

/** Dex {margherita, bismarck}, bacon owned -> breakfast-pizza is the one DISCOVERABLE recipe. */
function freeCookDex2(pitz = 500): GameState {
  const owned = [...STARTER_INGREDIENT_IDS, "egg", "bacon"];
  const dex = discover(["margherita", "bismarck"]);
  const initial = createInitialGameState(dex, owned, pitz, { egg: 10, bacon: 10 }, [], ["egg", "bacon"]);
  return gameReducer(initial, { type: "START_FREE_COOK" });
}

/** Dex 0: the initial round is already a Free Cooking ORDER; BEGIN_PREPARE lands at PREPARE. */
function freeCookDex0(): GameState {
  return gameReducer(createInitialGameState(), { type: "BEGIN_PREPARE" });
}

/** "NEXT" = the sheet's CTA: unlock the level it offers (or the level after the last one, a no-op);
 *  on the Selectable sheet, buy one fact with the paid count it shows. */
const apply = (state: GameState, ...types: ("SHOW_HINT" | "NEXT" | "CLOSE_HINT")[]) =>
  types.reduce((s, type) => {
    if (type !== "NEXT") return gameReducer(s, { type });
    const view = hintSheetView(s);
    if (view.kind === "SELECTABLE") {
      return gameReducer(s, { type: "PURCHASE_SELECTABLE_HINT", preference: "sauce", expectedPaidCount: view.presentation.paidCount });
    }
    const level = view.kind === "TARGET" ? (view.next?.level ?? view.steps.at(-1)!.level + 1) : 1;
    return gameReducer(s, { type: "PURCHASE_DISCOVERY_HINT", level });
  }, state);


/** Q11 wave 2: the Pitz-sheet purchase cases (PURCHASE_SELECTABLE_HINT, and the Dex-0 Hint 2.0 levels PURCHASE_DISCOVERY_HINT), moved unchanged (legacy-pinned) out of
 *  gameReducer.hintSheet; removed with K7. The shop versions (research-point hints) are in gameReducer.hintSheet. */
describe("PURCHASE_SELECTABLE_HINT (next fact) / CLOSE_HINT", () => {
  it("one fact per purchase, then the guidance line; repeated next after that returns the same state", () => {
    let s = apply(freeCookDex2(), "SHOW_HINT");
    const known: string[][] = [];
    for (let i = 0; i < 2; i += 1) {
      s = apply(s, "NEXT");
      const view = hintSheetView(s);
      known.push(view.kind === "SELECTABLE" ? view.presentation.rows.flatMap((r) => r.revealed.map((c) => c.ingredientId)).sort() : []);
    }
    expect(known).toEqual([
      ["bacon", "tomato-sauce"],
      ["bacon", "mozzarella", "tomato-sauce"],
    ]);
    // Dex >= 1: the progress is the fact ledger, not the session index nor the legacy ledger.
    expect(s.hintSession?.revealedIndex).toBe(0);
    expect(s.discoveryHintFacts).toEqual({ "breakfast-pizza": ["ing:tomato-sauce", "ing:mozzarella"] });
    expect(s.discoveryHintPurchases).toEqual({});
    const guided = apply(s, "NEXT");
    expect(guided.hintOutcome).toBe("GUIDANCE_ONLY");
    expect(guided.pitzBalance).toBe(s.pitzBalance);
    expect(apply(guided, "NEXT")).toBe(guided);
    expect(apply(guided, "NEXT", "NEXT", "NEXT")).toBe(guided);
  });

  it("an unlock is ignored while the sheet is closed", () => {
    const s = apply(freeCookDex2(), "SHOW_HINT", "CLOSE_HINT");
    expect(apply(s, "NEXT")).toBe(s);
  });

  it("CLOSE_HINT closes, keeps the progress, and re-opening shows the same step", () => {
    const opened = apply(freeCookDex2(), "SHOW_HINT", "NEXT", "NEXT");
    const closed = apply(opened, "CLOSE_HINT");
    expect(closed.hintSheetOpen).toBe(false);
    expect(closed.hintSession).toEqual(opened.hintSession);
    expect(apply(closed, "CLOSE_HINT")).toBe(closed);
    expect(apply(closed, "SHOW_HINT").hintSession).toEqual(opened.hintSession);
    expect(hintSheetView(apply(closed, "SHOW_HINT"))).toEqual(hintSheetView(opened));
  });
});

describe("Dex 0 onboarding through the reducer", () => {
  it("the first SHOW_HINT opens at H0 and three reveals reach count/cheese + mozzarella", () => {
    const s = apply(freeCookDex0(), "SHOW_HINT", "NEXT", "NEXT", "NEXT");
    expect(s.hintSession).toEqual({ targetId: "margherita", revealedIndex: 3 });
    const view = hintSheetView(s);
    expect(view.kind === "TARGET" && view.canRevealMore).toBe(true);
  });

});
