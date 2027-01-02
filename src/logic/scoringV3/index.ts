/**
 * Scoring 3.0 (Issue #176) -- the single entry point, `computeScoringV3`. S1 built it unwired; S2 wires it (design §7, O-17): the
 * round finalization (../../state/finalizeRound.ts, CONFIRM_BAKE / FINISH) and the special-order (Dinner) rating are its only callers
 * (pinned by wiring.test.ts). Lunch Rush keeps Scoring 2.0 (O-15).
 *
 * Five axes (O-1 plan B): dough 15 / sauce 25 / count 20 / layout 20 / bake 20 (NO_SAUCE: count and layout take the sauce's 25,
 * half each -- O-4), minus the CUT deduction (O-10). Design: docs/design/TETO_SCORING-3.0_DESIGN-DRAFT_2026-12-06.md.
 *
 * Reuse of Scoring 2.0 (deliberate, S1):
 * - the sauce axis IS Scoring 2.0's Sauce component, unchanged (O-7) -- read from `computeScoringV2`'s result;
 * - every Reference / recipe validity check (wrong recipe, malformed or non-authoritative data, ...) is Scoring 2.0's: when its
 *   result is unavailable for a reason other than the bake target, this result is unavailable with the same reason (fail closed).
 * The count axis reads the Reference groups' targets (`positions.length` = the recipe's `minCount`); the layout axis never reads the
 * Reference's positions (balance, draft §3).
 */
import type { Recipe } from "../../data/recipes";
import type { CutEvaluation } from "../cut/types";
import { effectivePanShape } from "../pan/effectivePan";
import { createEmptyPizza, type PizzaState } from "../../state/pizzaState";
import { sanitizeToppings } from "../scoringV2/boundary";
import { computeScoringV2, type ComputeScoringV2Options } from "../scoringV2";
import type { ScoringReferencePizza } from "../scoringV2/types";
import { getReferencePizza } from "../../data/referencePizza";
import { scoreBakeAxisV3 } from "./bakeAxis";
import { combineAxesV3 } from "./combine";
import { SCORING_V3_RULESET_VERSION, SCORING_V3_WEIGHT_PROFILES } from "./constants";
import { scoreCountAxisV3 } from "./countAxis";
import { computeCutDeductionV3 } from "./cutDeduction";
import { scoreDoughAxisV3 } from "./doughAxis";
import { scoreLayoutAxisV3 } from "./layoutAxis";
import type { AxisUnavailable, CutDeductionV3, ScoringV3Axes, ScoringV3Result } from "./types";
import { t } from "../../i18n";

export { SCORING_V3_RULESET_VERSION, SCORING_V3_WEIGHT_PROFILES } from "./constants";
export { combineAxesV3 } from "./combine";
export { toScoreBreakdownV3, withCutDeductionV3 } from "./adapter";
export type { ScoringV3Result } from "./types";

const NO_SAUCE_REASON = t("logicLabels.scoringReason.noSauceV3");
const SQUARE_PAN_REASON = t("logicLabels.scoringReason.squarePanV3");
const NO_PIECE_GROUPS_REASON = t("logicLabels.scoringReason.noPieceGroupsV3");

export interface ComputeScoringV3Options extends ComputeScoringV2Options {
  /** The round's CUT evaluation, or null / absent when it was not cut (no deduction). */
  cut?: CutEvaluation | null;
}

function unavailable(recipe: Recipe, reason: string, axes: ScoringV3Axes, cut: CutDeductionV3): ScoringV3Result {
  return {
    rulesetVersion: SCORING_V3_RULESET_VERSION,
    recipeId: recipe.id,
    available: false,
    unavailableReason: reason,
    weightProfile: null,
    axes,
    axisPoints: null,
    baseScore: null,
    cut,
    totalScore: null,
    stars: null,
  };
}

export function computeScoringV3(recipe: Recipe, pizza: PizzaState, options: ComputeScoringV3Options = {}): ScoringV3Result {
  const safePizza: PizzaState = typeof pizza === "object" && pizza !== null ? pizza : createEmptyPizza();
  const optionsValue: Partial<ComputeScoringV3Options> = typeof options === "object" && options !== null ? options : {};
  const cut = computeCutDeductionV3(optionsValue.cut ?? null);
  const v2Options: ComputeScoringV2Options = "reference" in optionsValue ? { reference: optionsValue.reference } : {};
  const v2 = computeScoringV2(recipe, safePizza, v2Options);

  const bake = scoreBakeAxisV3(safePizza.bakeResult, recipe.bakeTarget);
  const dough = scoreDoughAxisV3(safePizza.doughShape);
  const pending: AxisUnavailable = { available: false, reason: v2.unavailableReason ?? "" };
  const axes: ScoringV3Axes = { dough, sauce: pending, count: pending, layout: pending, bake };

  if (!v2.available) {
    // A malformed bake target makes Scoring 2.0 fail too; report the bake axis's own reason in that case.
    return unavailable(recipe, bake.available ? (v2.unavailableReason ?? "") : bake.reason, axes, cut);
  }
  if (!bake.available) return unavailable(recipe, bake.reason, axes, cut);
  if (effectivePanShape(recipe, safePizza) === "square") {
    return unavailable(recipe, SQUARE_PAN_REASON, { ...axes, sauce: { available: false, reason: SQUARE_PAN_REASON } }, cut);
  }
  if (!dough.available) return unavailable(recipe, dough.reason, axes, cut);

  const reference = ("reference" in optionsValue ? optionsValue.reference : getReferencePizza(recipe.id)) as ScoringReferencePizza;
  const groups = reference.pieceGroups;
  if (groups.length === 0) {
    const none: AxisUnavailable = { available: false, reason: NO_PIECE_GROUPS_REASON };
    return unavailable(recipe, NO_PIECE_GROUPS_REASON, { ...axes, count: none, layout: none }, cut);
  }

  const toppings = sanitizeToppings(safePizza.toppings);
  const count = scoreCountAxisV3(
    toppings,
    groups.map((g) => ({ ingredientId: g.ingredientId, targetCount: g.positions.length })),
  );
  const layout = scoreLayoutAxisV3(
    toppings,
    groups.map((g) => g.ingredientId),
    safePizza.doughShape,
  );
  const v2Sauce = v2.components.sauce;
  const profileId = v2.weightProfile === "NO_SAUCE" ? "NO_SAUCE" : "STANDARD";
  // Issue #1452: in Scoring 3.0, sparse sauce should not coast on free evenness/edge credit.
  // When quantitySimilarity >= 0.7 (including every ideal/near-target pizza), the gate is 1.0 (exact 2.0 parity).
  const sauceQuantityGate =
    v2Sauce.available && v2Sauce.quantitySimilarity < 0.7
      ? 0.35 + 0.65 * (v2Sauce.quantitySimilarity / 0.7)
      : 1;
  const sauce =
    profileId === "NO_SAUCE" || !v2Sauce.available
      ? ({ available: false, reason: NO_SAUCE_REASON } as const)
      : { available: true as const, sourceScore: v2Sauce.score, unit: (v2Sauce.score / 100) * sauceQuantityGate };
  const profile = SCORING_V3_WEIGHT_PROFILES[profileId];
  const combined = combineAxesV3(
    {
      dough: dough.unit,
      sauce: sauce.available ? sauce.unit : 0,
      count: count.unit,
      layout: layout.unit,
      bake: bake.unit,
    },
    profile,
    cut.points,
    bake.bakeState,
  );
  return {
    rulesetVersion: SCORING_V3_RULESET_VERSION,
    recipeId: recipe.id,
    available: true,
    unavailableReason: null,
    weightProfile: profile.id,
    axes: { dough, sauce, count, layout, bake },
    axisPoints: combined.axisPoints,
    baseScore: combined.baseScore,
    cut,
    totalScore: combined.totalScore,
    stars: combined.stars,
  };
}
