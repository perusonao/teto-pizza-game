/**
 * Completion Gate Phase 1 (see docs/reports/TETO_COMPLETION-GATE_PHASE1_Result.md): the
 * "is this even a finished dish" question, deliberately kept separate from Scoring 2.0's own
 * "how well was it made" question (../logic/scoringV2/). A pizza that fails this gate is never
 * scored at all -- it is not a ★1 pizza, it is not a pizza. `evaluatePizzaCompletion` is the one
 * pure entry point `gameReducer.ts`'s `CONFIRM_BAKE` calls, mirroring `computeScoringV2`'s own
 * "one call site, computed from the exact canonical pizza that was just baked" contract.
 *
 * Every threshold below is *derived* from data the recipe/Reference already defines
 * (`Recipe.requiredIngredients[].minCount`, `Recipe.bakeTarget`, `ReferenceSauce.quantity`/
 * `.coverage`) rather than a new hand-picked number per recipe -- see each check's own comment
 * for exactly what it is derived from and why.
 */
import { getIngredient } from "../data/ingredients";
import type { Recipe, RecipeRequirement } from "../data/recipes";
import { getReferencePizza } from "../data/referencePizza";
import type { PizzaState } from "../state/pizzaState";
import { sauceOwnDeposits } from "../state/sauceLedger";
import { SAUCE_TOO_LITTLE_TO_JUDGE_RATIO } from "./sauceEvaluation";
import { effectivePanShape } from "./pan/effectivePan";
import type { PanShape } from "./pan/panShape";
import { sauceMetricsForPan, sauceTargetForPan } from "./pan/squareReference";
import { sanitizeSauceDeposits, sanitizeStringArray, sanitizeToppings } from "./scoringV2/boundary";
import { countUsedIngredient } from "./scoring";
import { evaluateSearAmount } from "./sear/searWindow";

/**
 * Issue #215 (Owner Decision OD-1 = G1, OD-4 = LR-A): how much of each required ingredient a
 * pizza needs to count as that dish at all.
 * - `"recipe"` (recipe mode and Free Cooking / discovery): one piece is enough. Being below the
 *   ideal (`minCount`, which stays the Reference quantity) is a Scoring 2.0 quality question
 *   (../logic/scoringV2/quantityComponent.ts), not a completion one.
 * - `"order"` (Lunch Rush): the ordered quantity (`minCount`) is required, exactly as before
 *   #215 -- keeps Lunch Rush ranking scores comparable (ruleset unchanged).
 * Zero pieces is `MISSING_REQUIRED_INGREDIENT` under both policies.
 */
export type CompletionPolicy = "recipe" | "order";

/** The minimum count of `req` a pizza needs under `policy` (Fresh Audit DS-A: `minCount`
 *  itself keeps meaning the ideal quantity for every other reader). */
export function completionMinimum(req: RecipeRequirement, policy: CompletionPolicy): number {
  return policy === "order" ? req.minCount : 1;
}

export type CompletionFailureReason =
  | "MISSING_REQUIRED_INGREDIENT"
  | "INSUFFICIENT_REQUIRED_AMOUNT"
  | "UNEXPECTED_INGREDIENT"
  | "INSUFFICIENT_SAUCE"
  | "UNDERSEARED"
  | "OVERSEARED"
  | "UNDERBAKED"
  | "OVERBAKED";

/** One failed condition. `ingredientId` is only ever set for the ingredient/sauce/sear
 *  reasons -- UNDERBAKED/OVERBAKED describe the whole pizza, not one ingredient. */
export interface CompletionFailureDetail {
  reason: CompletionFailureReason;
  ingredientId?: string;
}

export interface PizzaCompletionPass {
  status: "PASS";
}

export interface PizzaCompletionFailed {
  status: "FAILED";
  /** The single most important reason to show the player (Human Feel: one big reason, not a
   *  wall of text) -- see PRIORITY_ORDER below for how this is chosen among `failures`. */
  reason: CompletionFailureReason;
  ingredientId?: string;
  /** Every condition that failed, primary first -- kept for a future "詳細を見る" expansion
   *  (Phase 1 itself only ever surfaces the primary reason, per its own Scope Guard). */
  failures: readonly CompletionFailureDetail[];
}

export type PizzaCompletionResult = PizzaCompletionPass | PizzaCompletionFailed;

/**
 * Human Feel priority (section 16): composition failures ("this isn't even the right dish")
 * are more fundamental than a bake mistake ("the right dish, baked a bit wrong"), so they take
 * priority as the one reason shown. A completely missing ingredient outranks a merely
 * insufficient one (a pizza with zero mushrooms is a bigger miss than one with two instead of
 * three), and a bad required-ingredient count outranks a thin sauce (the sauce check only fires
 * once the sauce ingredient itself already passed the generic presence/amount check below).
 * Sear failures (Issue #941) fire only once the ingredient itself is present, after sauce and
 * before whole-pizza bake failures.
 */
const PRIORITY_ORDER: readonly CompletionFailureReason[] = [
  "MISSING_REQUIRED_INGREDIENT",
  "INSUFFICIENT_REQUIRED_AMOUNT",
  "UNEXPECTED_INGREDIENT",
  "INSUFFICIENT_SAUCE",
  "UNDERSEARED",
  "OVERSEARED",
  "UNDERBAKED",
  "OVERBAKED",
];

/**
 * Below this fraction of the Reference's own quantity/coverage target, there isn't a real
 * sauce application to speak of -- half of `COVERAGE_POOR_RATIO` (../sauceEvaluation.ts, the
 * existing "poor" tier floor players already see in the 広さ tier), so anything that would
 * still read as a genuine (if bad) "poor" sauce stays a completable pizza for Scoring 2.0 to
 * grade, and only something meaningfully thinner than "poor" fails outright.
 */
const SAUCE_MIN_RATIO = SAUCE_TOO_LITTLE_TO_JUDGE_RATIO; // = COVERAGE_POOR_RATIO / 2, shared with the 均一さ/ふち "－" chips

/**
 * Issue #482 (OD-CUT256-1 revised, OD-B1): how far outside a window counts as "acceptable but
 * degraded" versus a hard failure, as a fraction of the window's own width. It is 0: the Gate's
 * bake window IS the window `classifyBake` (and the gauge) shows, so 生焼け / 焦げ is always FAILED
 * and only 惜しい / ジャスト (inside the window) are servable. (Until #482 this was 0.5, a 10-point
 * margin on each side of a 20-point window, so a 生焼け / 焦げ badge could still be scored, paid
 * and cut.) Scoring 2.0's Bake component keeps grading the distance continuously inside the window.
 */
const BAKE_ACCEPTABLE_MARGIN_RATIO = 0;

function ratioOf(value: number, target: number): number {
  if (target <= 0) return value > 0 ? 1 : 0;
  return value / target;
}

/**
 * Same defensive posture as ../logic/scoringV2/recipeComponent.ts's own `safePizzaForRecipeCheck`
 * -- `countUsedIngredient` (./scoring.ts) trusts `pizza.sauceIds`/`pizza.toppings` to already be
 * real arrays and throws on a malformed `PizzaState` (a non-array, or an element missing its own
 * fields) at runtime. Real gameplay can never actually produce one (`PizzaState` is only ever
 * built through gameReducer.ts's own validated actions), but this gate must fail closed the same
 * way Scoring 2.0 does rather than let a malformed pizza crash CONFIRM_BAKE.
 */
function safePizzaForCompletionCheck(pizza: PizzaState): PizzaState {
  return {
    ...pizza,
    sauceIds: sanitizeStringArray(pizza?.sauceIds),
    toppings: sanitizeToppings(pizza?.toppings).map((t, i) => ({ id: `safe-${i}`, ...t })),
  };
}

/**
 * Discovery 3.0 PR-1: the one sauce-amount floor, as a pure function of the player's own deposits and a
 * reference amount. `checkSauceQuantity` below calls it unchanged (same numbers, same exemption), and the
 * RESULT's recipe-independent execution advice calls it with the shared reference, so "the sauce is too thin"
 * means exactly one thing.
 */
export function isSauceBelowMinimum(
  rawDeposits: unknown,
  rawReference: { readonly quantity: number; readonly coverage: number },
  pan: PanShape = "round",
): boolean {
  // Square Dough E-1: on the square pan the floor is measured against the square Reference (round: `rawReference` as given).
  const reference = sauceTargetForPan(pan, rawReference);
  const deposits = sanitizeSauceDeposits(rawDeposits);
  // The legacy one-shot `APPLY_SAUCE` action (gameReducer.ts) always applies full coverage
  // instantly and never populates `sauceDeposits` at all (see that action's own comment). In
  // practice every real sauce (spread) ingredient tap or drag now goes through
  // COMMIT_SAUCE_DISPENSE's incremental session instead -- PizzaStage.tsx's own `isPaintMode`
  // starts that session unconditionally on pointerdown for any spread ingredient, so APPLY_SAUCE
  // is effectively unreachable from the real touch/mouse UI today -- but it remains a real,
  // directly dispatchable reducer action (tests, a future non-drag interaction). An empty
  // deposit log with a sauce ingredient present means "applied via that instant-fill action",
  // not "barely touched", so it is exempted from this quantity check rather than misread as a
  // near-empty gesture. A real single-tap dispense session (COMMIT_SAUCE_DISPENSE, one starter
  // tick's worth of deposits) is NOT exempted -- see ../logic/sauceDispenseController.ts's own
  // `start()` doc comment -- so "a single touch must not pass" (the spec's own Human Feel
  // requirement) still holds for actual gameplay.
  if (deposits.length === 0) return false;

  const metrics = sauceMetricsForPan(pan, deposits);
  const quantityRatio = ratioOf(metrics.quantity, reference.quantity);
  const coverageRatio = ratioOf(metrics.coverage, reference.coverage);
  return quantityRatio < SAUCE_MIN_RATIO || coverageRatio < SAUCE_MIN_RATIO;
}

/**
 * The generic sauce ingredient's minCount is always 1 (§4/§5 -- presence is the whole
 * requirement at this layer), so it can never itself be "insufficient", only missing or
 * present. Its actual *amount* is instead a quality question (§6), checked separately below
 * once presence has already passed.
 */
function checkSauceQuantity(
  recipe: Recipe,
  pizza: PizzaState,
  safeSauceIds: readonly string[],
): CompletionFailureDetail | null {
  const reference = getReferencePizza(recipe.id);
  // TQ-1D: a recipe made without a sauce has no sauce amount to check.
  if (!reference?.sauce) return null;
  const sauceIngredientId = reference.sauce.ingredientId;
  const isRequired = recipe.requiredIngredients.some((req) => req.ingredientId === sauceIngredientId);
  if (!isRequired || !safeSauceIds.includes(sauceIngredientId)) return null;

  // (the empty-deposit exemption and its rationale live in `isSauceBelowMinimum`, which this check and the
  // recipe-independent RESULT advice (../state/executionAdvice.ts) share, so the two can never drift)
  //
  // Sauce B1: the required sauce is judged by ITS OWN deposits. With one sauce kind on the pizza that is every deposit
  // (unchanged); with several, another sauce's deposits never stand in for it. The one-shot exemption still applies only
  // when the whole log is empty -- a log that holds only OTHER sauces' deposits is not "applied instantly".
  if (sanitizeSauceDeposits(pizza.sauceDeposits).length === 0) return null;
  const own = sauceOwnDeposits(pizza, sauceIngredientId);
  if (own.length === 0) return { reason: "INSUFFICIENT_SAUCE", ingredientId: sauceIngredientId };
  return isSauceBelowMinimum(own, reference.sauce, effectivePanShape(recipe, pizza))
    ? { reason: "INSUFFICIENT_SAUCE", ingredientId: sauceIngredientId }
    : null;
}

/**
 * Play-test fix (2026-12-11): the SAUCE-step hint used to say "ソースが塗れたよ" as soon as the required sauce was merely
 * present (one dab), while this gate then refused to bake for INSUFFICIENT_SAUCE. The hint asks this instead -- the very
 * same `checkSauceQuantity` the gate runs (same floor, same empty-log exemption, same per-kind ledger, same pan) -- so the
 * two can never disagree about whether the sauce is enough.
 */
export function isRequiredSauceTooThin(recipe: Recipe, pizza: PizzaState): boolean {
  return checkSauceQuantity(recipe, pizza, safePizzaForCompletionCheck(pizza).sauceIds) !== null;
}

function checkBake(recipe: Recipe, pizza: PizzaState): CompletionFailureDetail | null {
  const { start, end } = recipe.bakeTarget;
  const bakeResult = pizza.bakeResult;
  if (typeof bakeResult !== "number" || !Number.isFinite(bakeResult)) return null;

  const margin = (end - start) * BAKE_ACCEPTABLE_MARGIN_RATIO;
  if (bakeResult < start - margin) return { reason: "UNDERBAKED" };
  if (bakeResult > end + margin) return { reason: "OVERBAKED" };
  return null;
}

export interface CompletionEvaluationOptions {
  /** Issue #941: sear amounts by ingredient id (`GameState.searedLook`, 0..1). Falls back to `pizza.searedLook`. */
  searedLook?: Readonly<Record<string, number>>;
  /**
   * Scoring 3.0 O-13 (Issue #176): an order (a served or practice round of a known recipe) fails when the pizza carries an
   * ingredient type -- a sauce or a piece -- the recipe does not use. Scoring 3.0 has no purity term, so this gate is where a
   * wrong ingredient is caught. Menu development, Lunch Rush and Dinner never set it.
   */
  rejectUnexpectedIngredients?: boolean;
  /** The recipe whose ingredients are "expected" for `rejectUnexpectedIngredients`, when the gate judges a reduced recipe (a
   *  PROVISIONAL pass drops the late FINISH requirement, which is still the recipe's own ingredient). Defaults to the gate recipe. */
  expectedIngredientsRecipe?: Recipe;
}

/** O-13: each ingredient type on the pizza that `recipe` does not list, in first-seen order (sauces first). */
function checkUnexpectedIngredients(recipe: Recipe, safePizza: PizzaState): CompletionFailureDetail[] {
  const allowed = new Set(recipe.requiredIngredients.map((req) => req.ingredientId));
  const seen = new Set<string>();
  const failures: CompletionFailureDetail[] = [];
  for (const id of [...safePizza.sauceIds, ...safePizza.toppings.map((t) => t.ingredientId)]) {
    if (allowed.has(id) || seen.has(id)) continue;
    seen.add(id);
    failures.push({ reason: "UNEXPECTED_INGREDIENT", ingredientId: id });
  }
  return failures;
}

/**
 * Cooking Sear (Issue #941): checks each required ingredient that declares a `searTarget` window.
 * Only runs under `"recipe"` policy (GUIDED / PRACTICE / FREE_COOK); Lunch Rush and Dinner (`"order"`)
 * do not offer the sear UI (`isCookingStepRound` is false) and keep their existing ruleset unchanged.
 * Only fires once at least one piece of the ingredient is present (a missing ingredient reports
 * `MISSING_REQUIRED_INGREDIENT` instead).
 */
function checkSear(
  recipe: Recipe,
  safePizza: PizzaState,
  policy: CompletionPolicy,
  searedLook?: Readonly<Record<string, number>>,
): CompletionFailureDetail[] {
  if (policy !== "recipe") return [];
  const look = searedLook ?? safePizza.searedLook;
  const failures: CompletionFailureDetail[] = [];
  for (const req of recipe.requiredIngredients) {
    if (!req.searTarget) continue;
    if (countUsedIngredient(safePizza, req.ingredientId) === 0) continue;
    const verdict = evaluateSearAmount(look?.[req.ingredientId], req.searTarget);
    if (verdict === "UNDERSEARED") failures.push({ reason: "UNDERSEARED", ingredientId: req.ingredientId });
    else if (verdict === "OVERSEARED") failures.push({ reason: "OVERSEARED", ingredientId: req.ingredientId });
  }
  return failures;
}

/**
 * The Completion Gate: PASS (this pizza is a real, servable dish -- Scoring 2.0 may now grade
 * *how well*) or FAILED (it never became one -- no score, no reward, no Dex/progression credit,
 * see the Result Report's FAILED semantics section for the full list of what a FAILED round
 * never does). Pure and total: never throws, and only ever reads `recipe`/`pizza`, exactly like
 * `computeScoringV2` (../logic/scoringV2/index.ts) -- the two are deliberately independent, so
 * this gate has no opinion on score/stars and Scoring 2.0 has no opinion on PASS/FAILED.
 */
export function evaluatePizzaCompletion(
  recipe: Recipe,
  pizza: PizzaState,
  policy: CompletionPolicy = "recipe",
  options?: CompletionEvaluationOptions,
): PizzaCompletionResult {
  const failures: CompletionFailureDetail[] = [];
  const safePizza = safePizzaForCompletionCheck(pizza);

  for (const req of recipe.requiredIngredients) {
    const count = countUsedIngredient(safePizza, req.ingredientId);
    if (count === 0) {
      failures.push({ reason: "MISSING_REQUIRED_INGREDIENT", ingredientId: req.ingredientId });
    } else if (count < completionMinimum(req, policy)) {
      failures.push({ reason: "INSUFFICIENT_REQUIRED_AMOUNT", ingredientId: req.ingredientId });
    }
  }

  if (options?.rejectUnexpectedIngredients) {
    failures.push(...checkUnexpectedIngredients(options.expectedIngredientsRecipe ?? recipe, safePizza));
  }

  const sauceFailure = checkSauceQuantity(recipe, pizza, safePizza.sauceIds);
  if (sauceFailure) failures.push(sauceFailure);

  for (const searFailure of checkSear(recipe, safePizza, policy, options?.searedLook)) {
    failures.push(searFailure);
  }

  const bakeFailure = checkBake(recipe, pizza);
  if (bakeFailure) failures.push(bakeFailure);

  if (failures.length === 0) return { status: "PASS" };

  let primary = failures[0];
  for (const failure of failures) {
    if (PRIORITY_ORDER.indexOf(failure.reason) < PRIORITY_ORDER.indexOf(primary.reason)) {
      primary = failure;
    }
  }

  return {
    status: "FAILED",
    reason: primary.reason,
    ingredientId: primary.ingredientId,
    failures,
  };
}

/** A Completion Gate bake failure: the pizza is outside its window's acceptable band. */
export type BakeCompletionFailure = Extract<CompletionFailureReason, "UNDERBAKED" | "OVERBAKED">;

/**
 * Issue #256 (OD-CUT256-1 / 6): the bake failure recorded in an existing Completion Gate result,
 * or null. It reads the *full* `failures` list, never only the primary `reason` -- a pizza that is
 * both missing an ingredient and underbaked still has a certain bake failure. No threshold is
 * evaluated here: `checkBake` above stays the one place the band is computed. `checkBake` pushes
 * at most one bake entry, so UNDERBAKED and OVERBAKED never both appear.
 */
export function bakeCompletionFailure(
  completion: PizzaCompletionResult | null | undefined,
): BakeCompletionFailure | null {
  if (completion?.status !== "FAILED") return null;
  for (const failure of completion.failures) {
    if (failure.reason === "UNDERBAKED" || failure.reason === "OVERBAKED") return failure.reason;
  }
  return null;
}

/** The composition failures (#320): the pizza is not the dish -- an ingredient is missing / below the ordered amount, or the sauce is too thin. */
export type CompositionCompletionFailure = Extract<
  CompletionFailureReason,
  "MISSING_REQUIRED_INGREDIENT" | "INSUFFICIENT_REQUIRED_AMOUNT" | "INSUFFICIENT_SAUCE"
>;

/**
 * Issue #320: the composition failure recorded in an existing Completion Gate result, or null. Like `bakeCompletionFailure` it only
 * reads `failures` (no threshold is evaluated here). Callers decide which round kinds may act on it.
 */
export function compositionCompletionFailure(
  completion: PizzaCompletionResult | null | undefined,
): CompositionCompletionFailure | null {
  if (completion?.status !== "FAILED") return null;
  for (const failure of completion.failures) {
    if (
      failure.reason === "MISSING_REQUIRED_INGREDIENT" ||
      failure.reason === "INSUFFICIENT_REQUIRED_AMOUNT" ||
      failure.reason === "INSUFFICIENT_SAUCE"
    ) {
      return failure.reason;
    }
  }
  return null;
}

/** Convenience re-export so callers that only need an ingredient's display name for a failure
 *  don't need their own import of ../data/ingredients. */
export function completionFailureIngredientName(ingredientId: string | undefined): string | null {
  if (!ingredientId) return null;
  return getIngredient(ingredientId)?.nameJa ?? null;
}
