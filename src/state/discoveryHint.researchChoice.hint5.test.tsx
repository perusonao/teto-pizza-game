import "../test/legacyProgression";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup } from "@testing-library/react";
import { DISCOVERY_LADDER } from "../data/discoveryLadder";
import { STARTER_INGREDIENT_IDS } from "../data/ingredients";
import { deriveResearchEntries } from "../logic/discovery/researchEntry";
import { createInitialGameState, gameReducer, type GameAction, type GameState } from "./gameReducer";
import { hint5SheetView } from "./discoveryHint";
import { discoveredDex } from "./testSupport/guidedRound";

/**
 * #353 (Owner Option B): with 2+ REGISTERED Research Entries and no valid Research Target the system never picks a
 * recipe for the player (no legacy sticky / purchase / session pick); the player's own Dex choice still does.
 * Production data only: ladder step 12 = 3 entries (pizza-portuguesa + brazilian-calabresa + TQ-1D's aussie), step 25 = 1 entry
 * once calabresa and aussie are found.
 */

afterEach(cleanup);

const act = (s: GameState, ...actions: GameAction[]) => actions.reduce(gameReducer, s);
const ladderOwned = (step: number) => [
  ...STARTER_INGREDIENT_IDS,
  ...DISCOVERY_LADDER.steps.filter((s) => s.step <= step).flatMap((s) => s.ingredientIds),
];
const keysBefore = (step: number) => ["margherita", ...DISCOVERY_LADDER.steps.filter((s) => s.step < step).map((s) => s.keyRecipeId)];

function save(step: number, extraDiscovered: readonly string[] = [], over: Partial<GameState> = {}, stock = 10): GameState {
  const owned = ladderOwned(step);
  const base = createInitialGameState(discoveredDex([...keysBefore(step), ...extraDiscovered]), owned, 1000);
  return { ...base, inventory: Object.fromEntries(owned.map((id) => [id, stock])), ...over };
}

const multi = (over: Partial<GameState> = {}, stock?: number) => save(12, [], over, stock);
const entryIds = (s: GameState) => deriveResearchEntries(s).entries.map((e) => e.recipeId);
const [A] = entryIds(multi());
const startFree = (s: GameState, researchTargetId?: string) => act(s, { type: "START_FREE_COOK", researchTargetId });


/** Q11 wave 2: the Pitz Hint 5.0 purchase case, moved unchanged (legacy-pinned) out of discoveryHint.researchChoice; removed with K7. */
describe("unchanged states", () => {
  it("with a Research Target nothing changes: the target's Hint, and a purchase still works", () => {
    const s = act(startFree(multi(), A), { type: "SHOW_HINT" });
    const view = hint5SheetView(s);
    expect(view?.next).toBeTruthy();
    const bought = act(s, { type: "PURCHASE_HINT5_RUNG", expectedRungIndex: view!.next!.rungIndex });
    expect(bought.pitzBalance).toBeLessThan(s.pitzBalance);
    expect(bought.discoveryHintFacts[A]?.length ?? 0).toBeGreaterThan(0);
  });

});
