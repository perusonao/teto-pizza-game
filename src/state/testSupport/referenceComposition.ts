/**
 * Issue #320: test-only helper. Since #320 a GUIDED / PRACTICE round whose pizza already failed the Completion Gate on its
 * composition (a missing ingredient, below the ordered amount, too little sauce) skips CUT (and FINISH) at CONFIRM_BAKE and lands
 * on RESULT. Tests that walk a round into CUT to check CUT itself (the gesture, the readout, step timing, the step walk) therefore
 * bake a pizza whose composition passes: this puts the round recipe's Reference sauce and pieces on the pizza in progress.
 *
 * Only the composition is replaced (sauce ids, sauce deposits, pieces); everything else on the pizza -- the dough shape a test
 * committed, the bake value -- is kept. Use it before START_BAKE. The Reference models one sauce, so a recipe that also asks for
 * an oil or a second sauce (olive oil, balsamic, ...) still fails composition with it: margherita, marinara and
 * quattro-formaggi, the recipes these tests use, do not.
 */
import type { GameState } from "../gameReducer";
import { referencePizzaFor } from "./confirmBakeMatrix";

export function withReferenceComposition(state: GameState): GameState {
  const reference = referencePizzaFor(state.recipe.id);
  return {
    ...state,
    pizza: {
      ...state.pizza,
      sauceIds: reference.sauceIds,
      sauceDeposits: reference.sauceDeposits,
      toppings: reference.toppings,
    },
  };
}
