/**
 * Cooking Steps 2.0 CS-1b (Issue #294, PR-C): the round finalization that `CONFIRM_BAKE` performs,
 * extracted as one pure function. It is the seam a later post-bake step (FINISH, CUT scoring) plugs
 * into; this slice only moves the code, so every result -- and the single inventory consumption -- is
 * byte-identical to the inline version it replaces.
 *
 * What it finalizes, once, from the exact canonical pizza that was just baked:
 *   - free-cook identification (the Phase 3-1 matcher),
 *   - the score: Scoring 3.0 (S2, Issue #176) for every round but Lunch Rush, which keeps Scoring 2.0 (O-15); a square-pan round
 *     also stays on Scoring 2.0 until the square dough axis exists (O-6). Scoring 2.0 is computed for every round either way (it
 *     is 3.0's sauce axis, O-7, and RESULT still reads its Sauce component),
 *   - the Completion Gate,
 *   - the bake classification,
 *   - the one inventory consumption (`consumePizzaInventory`).
 *
 * What it deliberately does NOT do (they stay in `gameReducer.ts`'s CONFIRM_BAKE): choosing the next
 * phase / making step (the #256 post-BAKE skip via `bakeCompletionFailure`), cooking-timing, the
 * non-MATCHED Free Cooking side effects (hint-attempt counter, failed Research trial), and the Dinner
 * wrapper, which reads the result of the base reducer. No input is mutated.
 */
import { RECIPE_DISCOVERY_CATALOG } from "../data/discoveryCatalog";
import { MENU_CATALOG } from "../data/menuCatalog";
import { getRecipe, type Recipe } from "../data/recipes";
import { FREE_COOK_BAKE_TARGET } from "../data/freeCook";
import { classifyBake, type BakeState } from "../logic/bake";
import { evaluatePizzaCompletion, type PizzaCompletionResult } from "../logic/completionGate";
import { resolveFreeCookPizza, withFreeCookBakeWindow, type FreeCookResolution, type FreeCookResolveSources } from "../logic/discovery/freeCook";
import type { ScoreBreakdown } from "../logic/scoring";
import { computeScoringV2, toLegacyScoreBreakdown, type ScoringV2Result } from "../logic/scoringV2";
import { computeScoringV3, toScoreBreakdownV3, type ScoringV3Result } from "../logic/scoringV3";
import { effectivePanShape } from "../logic/pan/effectivePan";
import type { DexState } from "./dex";
import { consumePizzaInventory, consumePostBakeInventory, type InventoryState } from "./inventory";
import { pizzaForFinalEvaluation, withoutPostBakeRequirements } from "./finishEngine";
import type { PizzaState } from "./pizzaState";
import { completionPolicyForRound, isRecipeFirstRound, type RoundKind } from "./roundKind";

export interface FinalizeRoundInput {
  /** The round's recipe (the free-cook / Dinner sentinel for recipe-free rounds). */
  recipe: Recipe;
  /** The baked pizza; `bakeResult` is set from `bakeValue` here. */
  pizza: PizzaState;
  /** The raw 0..100 needle position CONFIRM_BAKE received. */
  bakeValue: number;
  freeCook: boolean;
  isMissionRound: boolean;
  roundKind: RoundKind;
  dex: DexState;
  inventory: InventoryState;
  /**
   * Cooking Steps 2.0 FINISH engine (OD-CS-2 = B). Absent / `"SINGLE"` = today's one-shot finalization (every call
   * site). `"PROVISIONAL"` = CONFIRM_BAKE of a recipe with late requirements: they are left out of the Completion Gate
   * only. Scoring 2.0 keeps the full recipe (its Reference is loaded by recipe id), so the provisional score reads the
   * late ingredient as missing -- it is exactly what the FINAL pass would score on the same pre-bake pizza. It is shown
   * only when a failed bake skips FINISH (the late ingredient then never reaches the pizza, so that IS the final
   * score); otherwise FINISH replaces it. `"FINAL"` = the FINISH confirmation: the full recipe is judged on the finished pizza, and only
   * the pieces placed in FINISH are consumed (the rest were consumed provisionally). For a recipe with no late
   * requirement PROVISIONAL judges exactly like SINGLE.
   *
   * Free Cooking (FIN-E3a, UD-B): the identification is the finalization, so a Free round has no PROVISIONAL pass -- while it waits
   * in FINISH nothing is identified or scored (`deferFreeCookAtBake`, ./finishFreeCook.ts). It runs as SINGLE (a one-pass round, or a
   * failed bake that skips FINISH) or as FINAL (the FINISH confirmation: identification, scoring and the Completion Gate on the
   * finished pizza, consuming only the pieces placed in FINISH). Any other value is read as SINGLE.
   */
  finalization?: "SINGLE" | "PROVISIONAL" | "FINAL";
  /** Cooking Sear (Issue #941): seared amounts by ingredient id (`GameState.searedLook`, 0..1). */
  searedLook?: Readonly<Record<string, number>>;
}

/** A Free Cooking pizza the matcher did not resolve to a recipe (FAILED / ORIGINAL / AMBIGUOUS /
 *  INCOMPLETE_MATCH): unscored, with the sentinel recipe kept. */
export interface UnmatchedFreeCookFinalization {
  kind: "UNMATCHED_FREE_COOK";
  pizza: PizzaState;
  /** The non-MATCHED resolution, for the reducer's own side effects. */
  freeCook: Exclude<FreeCookResolution, { kind: "MATCHED" }>;
  bakeState: BakeState;
  completion: PizzaCompletionResult;
  inventory: InventoryState;
}

/** Every other round (guided, Lunch Rush, Dinner's sentinel, and a MATCHED free-cook pizza). */
export interface ScoredFinalization {
  kind: "SCORED";
  /** The recipe the round continues as (the matched recipe for a MATCHED free-cook pizza). */
  recipe: Recipe;
  pizza: PizzaState;
  score: ScoreBreakdown;
  bakeState: BakeState;
  scoringV2Result: ScoringV2Result;
  /** The Scoring 3.0 result `score` was derived from, or null when this round is scored by Scoring 2.0 (`usesScoringV3`). */
  scoringV3Result: ScoringV3Result | null;
  completion: PizzaCompletionResult;
  inventory: InventoryState;
}

export type FinalizedRound = UnmatchedFreeCookFinalization | ScoredFinalization;

const SHOP_DEVELOPMENT_SOURCES: FreeCookResolveSources = {
  catalog: RECIPE_DISCOVERY_CATALOG,
  getRecipe,
  allowsRecipe: (id) => MENU_CATALOG.some((entry) => entry.recipeId === id),
};

/**
 * Scoring 3.0 S2 (O-15): Scoring 3.0 rates every round except a Lunch Rush order, which keeps Scoring 2.0 (its own ruleset and
 * ranking). O-6: the square pan has no Scoring 3.0 dough / layout yet ("made when it reaches orders"), so a square-pan round keeps
 * Scoring 2.0 too rather than going unrated. A menu-development round is rated here only for the RESULT screen until S3 removes the
 * number; its rewards and the Dex never read it (O-11 / O-12, `REGISTER_TO_DEX`).
 */
export function usesScoringV3(roundKind: RoundKind, recipe: Recipe, pizza: PizzaState): boolean {
  return roundKind !== "LUNCH_RUSH" && effectivePanShape(recipe, pizza) !== "square";
}

/** Shared by finalizing and registering a finished Free Cooking pizza. */
export function resolveMenuDevelopmentPizza(
  pizza: PizzaState,
  dex: DexState,
  searedLook?: Readonly<Record<string, number>>,
): FreeCookResolution {
  return resolveFreeCookPizza(pizza, dex, SHOP_DEVELOPMENT_SOURCES, searedLook);
}

/**
 * What a Free Cooking round's pizza would be if it were baked now in the middle of the generic window -- the verdict CONFIRM_BAKE
 * would reach, without writing anything. Takes the round itself so every input the bake judges by comes along.
 */
export function previewMenuDevelopmentBake(round: {
  pizza: PizzaState;
  dex: DexState;
  searedLook?: Readonly<Record<string, number>>;
}): FreeCookResolution {
  const bakeResult = (FREE_COOK_BAKE_TARGET.start + FREE_COOK_BAKE_TARGET.end) / 2;
  return resolveMenuDevelopmentPizza({ ...round.pizza, bakeResult }, round.dex, round.searedLook);
}

export function finalizeRound(input: FinalizeRoundInput): FinalizedRound {
  const { bakeValue } = input;
  const pizza: PizzaState = { ...input.pizza, bakeResult: bakeValue };
  const searedLook = input.searedLook ?? pizza.searedLook;
  // Progression 2.0 Phase 3-2: a free-cook pizza is identified here, once, by the Phase 3-1 matcher.
  // A MATCHED pizza becomes that recipe's round from this point on; anything else keeps the sentinel
  // and is either FAILED (not a dish) or an unscored ORIGINAL pizza.
  const freeCook = input.freeCook ? resolveMenuDevelopmentPizza(pizza, input.dex, searedLook) : null;
  if (freeCook && freeCook.kind !== "MATCHED") {
    return {
      kind: "UNMATCHED_FREE_COOK",
      pizza,
      freeCook,
      bakeState: classifyBake(bakeValue, input.recipe.bakeTarget),
      completion: freeCook.kind === "FAILED" ? freeCook.completion : { status: "PASS" },
      // FINAL (a Free round's FINISH confirmation): the pre-bake pieces were consumed when the bake was confirmed.
      inventory:
        input.freeCook && input.finalization === "FINAL"
          ? consumePostBakeInventory(pizza, input.inventory)
          : consumePizzaInventory(pizza, input.inventory),
    };
  }
  const recipe = freeCook ? freeCook.recipe : input.recipe;
  const finalization = input.freeCook ? (input.finalization === "FINAL" ? "FINAL" : "SINGLE") : (input.finalization ?? "SINGLE");
  // What the Completion Gate judges against: the same object as `recipe` unless this is a PROVISIONAL pass over a recipe
  // with late requirements. Scoring 2.0 keeps the FULL recipe: its Reference is loaded by recipe id and must match the
  // recipe's requirements, so a recipe with a requirement removed would make the whole provisional score unavailable.
  // A provisional score is replaced by the FINAL one, and a failed round earns no credit either way.
  const gateRecipe = finalization === "PROVISIONAL" ? withoutPostBakeRequirements(recipe) : recipe;
  // FINAL: a late requirement is met by FINISH pieces only (the same object as `pizza` unless the recipe has one).
  const judgedPizza = finalization === "FINAL" ? pizzaForFinalEvaluation(recipe, pizza) : pizza;
  // Issue #482 (OD-B6 F1): a MATCHED free-cook pizza is judged -- Completion Gate, badge, star cap --
  // by the generic window its gauge showed; the matched recipe's own window is only Scoring 2.0's
  // (`computeScoringV2` below reads it from `recipe`). Every other round uses its recipe's window.
  const judgedBakeTarget = freeCook ? FREE_COOK_BAKE_TARGET : recipe.bakeTarget;
  const bakeState = classifyBake(bakeValue, judgedBakeTarget);
  // Scoring 3.0 S2: the one call site of both rulesets. Scoring 2.0 is always computed (3.0's sauce axis, RESULT's sauce row);
  // `score` comes from Scoring 3.0 unless `usesScoringV3` keeps the round on Scoring 2.0 (Lunch Rush, the square pan).
  // The CUT deduction is applied when CUT is confirmed (`withCutDeductionV3`, gameReducer CONFIRM_MAKING_STEP).
  const scoringV2Result = computeScoringV2(recipe, judgedPizza);
  // `isMissionRound` is Lunch Rush too (the same flag picks the "order" completion policy below).
  const v3RoundKind: RoundKind = input.isMissionRound ? "LUNCH_RUSH" : input.roundKind;
  const scoringV3Result = usesScoringV3(v3RoundKind, recipe, judgedPizza) ? computeScoringV3(recipe, judgedPizza) : null;
  const score = scoringV3Result
    ? toScoreBreakdownV3(scoringV3Result, bakeState)
    : toLegacyScoreBreakdown(scoringV2Result, bakeValue, judgedBakeTarget);
  // Completion Gate Phase 1 / Lunch Rush Completion Gate 1A: computed unconditionally, from this exact
  // canonical pizza, independently of Scoring 2.0. Issue #215 (OD-1 = G1 / OD-4 = LR-A): a Lunch Rush
  // round still needs the ordered quantity ("order"); every other round completes with one piece of
  // each required ingredient ("recipe"); Dinner reads the round kind.
  // Scoring 3.0 O-13: an order (a served or practice round of its recipe) with an ingredient the recipe does not use fails here.
  const rejectUnexpectedIngredients = !freeCook && isRecipeFirstRound({ roundKind: input.roundKind });
  const completion = evaluatePizzaCompletion(
    freeCook ? withFreeCookBakeWindow(recipe) : gateRecipe,
    judgedPizza,
    input.isMissionRound ? "order" : completionPolicyForRound({ roundKind: input.roundKind }),
    searedLook || rejectUnexpectedIngredients
      ? {
          ...(searedLook ? { searedLook } : {}),
          ...(rejectUnexpectedIngredients ? { rejectUnexpectedIngredients, expectedIngredientsRecipe: recipe } : {}),
        }
      : undefined,
  );
  // EP2: the sole inventory-consumption transaction, from this exact pizza -- ingredients used on a
  // FAILED pizza were still genuinely used, so it does not depend on `completion`.
  const inventory =
    finalization === "FINAL" ? consumePostBakeInventory(pizza, input.inventory) : consumePizzaInventory(pizza, input.inventory);
  return { kind: "SCORED", recipe, pizza, score, bakeState, scoringV2Result, scoringV3Result, completion, inventory };
}
