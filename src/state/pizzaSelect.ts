import type { Recipe } from "../data/recipes";
import type { QualityStars } from "../logic/scoring";
import { getDexEntry } from "./dex";
import { activeProgressionModel } from "../logic/progression/progressionModel";
import { stageMenuHeading } from "../logic/progression/shopStageView";
import { buildRecipeChapters, dexRecipes } from "./recipeChapters";
import { canStartGuidedRound, countRecipeDiscoveryStates, type RecipeDiscoveryInputs } from "./recipeDiscoveryState";

/* ------------------------------------------------------------------------------------------ *
 * Progression 2.0 W1 Discovery 2.0 -- W1-a3 / W1-c (OD-DISC-1 = A′, OD-DISC-3, OD-DISC-5,
 * OD-DISC-9). Pizza Select shows DISCOVERED recipes only (name, finished preview, BEST, guided
 * CTA) plus at most one anonymous "discovery chance" prompt. Nothing about an undiscovered recipe
 * -- name, preview, ingredients, name length -- reaches this view model, and the EP1 chain
 * (`unlockCondition` / `mysteryLock`) is not read. Chapters come only from ./recipeChapters.ts.
 * ------------------------------------------------------------------------------------------ */

export interface DiscoveredRecipeCard {
  recipe: Recipe;
  bestStars: QualityStars;
  bestScore: number;
  /** Scoring 3.0 O-12: true while no order has rated the recipe (`bestStars` / `bestScore` are then not shown). */
  unrated: boolean;
  /** `canStartGuidedRound` -- false when a finite material is out of stock (F-15). */
  cookable: boolean;
  /** Discovered this very round (transient `justDiscovered`, never persisted). */
  isNew: boolean;
}

export interface PizzaSelectChapter {
  chapter: number;
  /** Issue #1109 (K12): the shop stage's heading (「見習いのメニュー」..), the same words as the Dex -- never 「第N章」. */
  titleJa: string;
  discovered: number;
  total: number;
  cards: readonly DiscoveredRecipeCard[];
}

/** The one anonymous prompt card (L1): where to go to find the next pizza. Carries `kind` only --
 *  never a candidate count (only whether any exists is decided, in `buildPizzaSelectView`). */
export type PizzaSelectPrompt =
  | { kind: "FIRST_DISCOVERY" }
  | { kind: "DISCOVERABLE" }
  | { kind: "SHOP" }
  | null;

export interface PizzaSelectView {
  prompt: PizzaSelectPrompt;
  chapters: readonly PizzaSelectChapter[];
}

export function buildPizzaSelectView(
  inputs: RecipeDiscoveryInputs,
  // B案 Phase 3a: the Dex's recipes (the curated 60).
  recipes: readonly Recipe[] = dexRecipes(),
  newlyDiscoveredId: string | null = null,
): PizzaSelectView {
  const counts = countRecipeDiscoveryStates(recipes, inputs);
  const prompt: PizzaSelectPrompt =
    counts.DISCOVERED === 0
      ? { kind: "FIRST_DISCOVERY" }
      : counts.DISCOVERABLE > 0
        ? { kind: "DISCOVERABLE" }
        : counts.KNOWN_BUT_MISSING_MATERIAL > 0
          ? { kind: "SHOP" }
          : null;
  const chapters = buildRecipeChapters(recipes).map((c): PizzaSelectChapter => {
    const cards = c.recipes.flatMap((recipe): DiscoveredRecipeCard[] => {
      const entry = getDexEntry(inputs.dex, recipe.id);
      // B案 Phase 2a: a card is a recipe the player has made (it has a BEST) that is on the menu. Legacy: the menu is the
      // discovered recipes, so this is `entry.discovered` as before. Shop: a recipe outside the menu gets no card.
      if (!entry?.discovered || !activeProgressionModel().isOnMenu(recipe.id, inputs)) return [];
      return [
        {
          recipe,
          bestStars: entry.bestStars,
          bestScore: entry.bestScore,
          // Scoring 3.0 O-12: no order has rated this recipe yet (its BEST fields are placeholders).
          unrated: entry.unrated === true,
          cookable: canStartGuidedRound(recipe.id, inputs),
          isNew: recipe.id === newlyDiscoveredId,
        },
      ];
    });
    return { chapter: c.chapter, titleJa: stageMenuHeading(c.chapter), discovered: cards.length, total: c.recipes.length, cards };
  });
  return { prompt, chapters };
}
