/**
 * Oven glow: whether baking the pizza on the stage as it is now would discover a new recipe. Read-only; the UI only lights the
 * 焼く！ button with it and never names, counts or describes the recipe.
 *
 * The verdict is `resolveMenuDevelopmentPizza`'s -- the one CONFIRM_BAKE uses -- on a copy baked in the middle of the generic window,
 * so the glow and the result cannot disagree about the ingredients, the sauce amount, the dough, the pan or the sear. It adds two
 * conditions of its own: the recipe is not in the Dex yet, and its stage is open (the rule the Research and hint candidates follow;
 * an unopened stage's match would only be recorded as 判明).
 *
 * Menu development (Free Cooking / Research) only: guided, Lunch Rush and Dinner rounds never glow. A late (FINISH) ingredient is
 * not on the pizza yet, so a recipe that needs one does not match before the bake.
 *
 * Note: this answers from the matcher before the bake, an exception to the Anti-Oracle Contract's "the matcher is not an oracle"
 * made for this cue only.
 */
import { FREE_COOK_BAKE_TARGET } from "../data/freeCook";
import { activeProgressionModel, type ProgressionModel } from "../logic/progression/progressionModel";
import { resolveMenuDevelopmentPizza } from "./finalizeRound";
import type { GameState } from "./gameReducer";

export function matchesUndiscoveredRecipe(state: GameState, progression: ProgressionModel = activeProgressionModel()): boolean {
  if (state.phase !== "PREPARE" || !state.freeCook || state.isMissionRound || state.dinner !== null) return false;
  const bakeResult = (FREE_COOK_BAKE_TARGET.start + FREE_COOK_BAKE_TARGET.end) / 2;
  const resolution = resolveMenuDevelopmentPizza({ ...state.pizza, bakeResult }, state.dex, state.searedLook);
  return (
    resolution.kind === "MATCHED" &&
    resolution.outcome.kind === "NEW_DISCOVERY" &&
    progression.isRecipeStageOpen(resolution.recipe.id, state)
  );
}
