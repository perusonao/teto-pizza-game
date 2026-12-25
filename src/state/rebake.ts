import { bakeCompletionFailure, type PizzaCompletionResult } from "../logic/completionGate";
import { isPracticeRound, type HasRoundKind } from "./roundKind";

/**
 * Issue #886 (investigation option A2): only a PRACTICE round may bake the same pizza again, and only when the bake is the one
 * thing that failed it -- a missing / unexpected ingredient would fail the second bake too. Orders, special orders, Lunch Rush,
 * Dinner and Free Cooking are never PRACTICE, so their judgement and rewards are untouched.
 */
export function canRebake(state: HasRoundKind & { phase: string; completion: PizzaCompletionResult | null }): boolean {
  const { completion } = state;
  return (
    isPracticeRound(state) &&
    state.phase === "RESULT" &&
    completion?.status === "FAILED" &&
    bakeCompletionFailure(completion) !== null &&
    completion.failures.every((f) => f.reason === "UNDERBAKED" || f.reason === "OVERBAKED")
  );
}
