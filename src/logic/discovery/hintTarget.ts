/**
 * Discovery Hint 2.0 (Issue #229, slice 229-A): which undiscovered recipe a hint talks about.
 * Pure and unwired -- 229-B connects it to the Free Cooking hint sheet, 229-D to the Dex card.
 *
 * Authority: docs/reports/TETO_DISCOVERY-HINT-2_FRESH-AUDIT.md §2 (on the audit branch).
 *
 * - Only DISCOVERABLE recipes are ever a target (`recipeDiscoveryState`, the same derivation the
 *   Dex / HOME / Pizza Select use). DISCOVERED, KNOWN_BUT_MISSING_MATERIAL and UNKNOWN never are.
 * - Order is deterministic, no randomness: `recipeKeyStep` asc -> distinct ingredient count asc ->
 *   `RECIPES` declaration index. It reads nothing else (not the Dex array order, not inventory key
 *   order), so identical state always yields the identical target.
 * - A Dex card pins its own recipe, a revealed or purchased target stays sticky; both only while
 *   still DISCOVERABLE. With a pool > 1 a pin is honoured only when it is the sticky target (OD-4b-A-2).
 * - Otherwise the pool decides (Discovery 3.0 PR-4b-A, D-1): exactly one DISCOVERABLE recipe is the
 *   automatic target; with TWO OR MORE nothing is chosen (`OPEN_POOL`), because picking one by the
 *   candidate order below would hand the player an arbitrary hint about an arbitrary recipe. The
 *   order itself is still used (`discoverableHintCandidates`) wherever a deterministic list is
 *   needed, but it is never a reason to target.
 * - No target -> a `HintEmpty` that names no recipe: SHOP_NEW (a needed material is in the Shop
 *   but not bought yet), REFILL (owned but out of stock), COMPLETE (all found), OPEN_POOL (more
 *   than one recipe can be found right now and none is chosen; says nothing about how many).
 */
import { getIngredient } from "../../data/ingredients";
import { RECIPES, type Recipe, type RecipeId } from "../../data/recipes";
import { recipeKeyStep } from "../../state/recipeChapters";
import { recipeDiscoveryState, type RecipeDiscoveryInputs } from "../../state/recipeDiscoveryState";
import { activeProgressionModel } from "../progression/progressionModel";
import { activeShopCatalog, catalogChapterOf } from "../progression/shopProgression";
import { currentFullGameAccess, isMenuChapterAllowed } from "../../state/purchase/fullGameAccess";

export type HintTargetSource = "auto" | "dex" | "research";

export interface HintTarget {
  kind: "TARGET";
  recipeId: RecipeId;
  /** "dex" only when a Dex card pinned this recipe; "research" only when the player picked it as the
   *  Research Target (Discovery 3.0 #346 S3); "auto" for the sole-candidate / sticky choice. */
  source: HintTargetSource;
}

/**
 * `STAGE_LOCKED` (title lock): every undiscovered recipe that is still open to research on materials alone sits in a stage the
 * shop has not reached (e.g. waiting for 達人 / 匠), so neither buying nor refilling materials is what blocks the player.
 */
export type HintEmptyKind = "SHOP_NEW" | "REFILL" | "COMPLETE" | "OPEN_POOL" | "STAGE_LOCKED";

export interface HintEmpty {
  kind: HintEmptyKind;
}

export type HintTargetResult = HintTarget | HintEmpty;

export interface HintTargetOptions {
  /** The recipe of the Dex `？？？` card the sheet was opened from (229-D). */
  pinnedRecipeId?: string | null;
  /** The target whose H1+ was already revealed this session (229-B keeps it, never saved). */
  stickyRecipeId?: string | null;
  /** Discovery 3.0 (#346 S3): the Research Target the player explicitly picked this session. Unlike a
   *  pin it DOES choose among several candidates (the player, not the order, chose it), but only
   *  while it is still DISCOVERABLE. It never reaches the matcher: it names a Hint subject only. */
  researchTargetId?: string | null;
  /** Recipe population; `RECIPES` in production, injectable for tests. */
  recipes?: readonly Recipe[];
}

function distinctIngredientCount(recipe: Recipe): number {
  return new Set(recipe.requiredIngredients.map((r) => r.ingredientId)).size;
}

/** The §2.2 order. `recipes` gives the declaration index used as the last tie-break. */
export function compareHintCandidates(a: Recipe, b: Recipe, recipes: readonly Recipe[] = RECIPES): number {
  return (
    recipeKeyStep(a) - recipeKeyStep(b) ||
    distinctIngredientCount(a) - distinctIngredientCount(b) ||
    recipes.findIndex((r) => r.id === a.id) - recipes.findIndex((r) => r.id === b.id)
  );
}

/** Shop Hint and Research share the adopted population before choosing an eligible target. */
export function hintRecipePopulation(recipes?: readonly Recipe[]): readonly Recipe[] {
  const catalog = activeProgressionModel().catalogRecipes();
  if (catalog === RECIPES) return recipes ?? catalog;
  if (!recipes || recipes === RECIPES) return catalog;
  const adopted = new Set(catalog.map((recipe) => recipe.id));
  return recipes.filter((recipe) => adopted.has(recipe.id));
}

/** Every DISCOVERABLE recipe in the active population, in hint order. */
export function discoverableHintCandidates(
  inputs: RecipeDiscoveryInputs,
  recipes?: readonly Recipe[],
): Recipe[] {
  // B案 Phase 3b (shop model only): a recipe whose stage is not open is no candidate -- the Research Target, the researchable
  // entries and the Hint target all read this list.
  const model = activeProgressionModel();
  const population = hintRecipePopulation(recipes);
  return population
    .filter((recipe) => recipeDiscoveryState(recipe, inputs) === "DISCOVERABLE" && model.isRecipeStageOpen(recipe.id, inputs))
    .sort((a, b) => compareHintCandidates(a, b, population));
}

function emptyKind(inputs: RecipeDiscoveryInputs, recipes: readonly Recipe[]): HintEmptyKind {
  const states = recipes.map((recipe) => recipeDiscoveryState(recipe, inputs));
  if (states.every((s) => s === "DISCOVERED")) return "COMPLETE";
  // Name the REAL limiting reason: a recipe whose stage the shop's TITLE has not reached is not blocked by materials, whatever its
  // material state. So the material reasons (SHOP_NEW / REFILL) are judged over the title-open recipes only; when nothing undiscovered
  // is left below the title line, the lock itself is what stops the player (STAGE_LOCKED). A stage closed only because the full game is
  // not purchased is a different reason (not a title one) and keeps its previous reading.
  const model = activeProgressionModel();
  const titleLocked = recipes.map(
    (recipe) =>
      !model.isRecipeStageOpen(recipe.id, inputs) &&
      (currentFullGameAccess() || isMenuChapterAllowed(catalogChapterOf(recipe.id, activeShopCatalog()), false)),
  );
  const undiscoveredOpen = states.some((s, i) => s !== "DISCOVERED" && !titleLocked[i]);
  const undiscoveredLocked = states.some((s, i) => s !== "DISCOVERED" && titleLocked[i]);
  if (!undiscoveredOpen && undiscoveredLocked) return "STAGE_LOCKED";
  const owned = new Set(inputs.ownedIngredientIds);
  const needsPurchase = recipes.some(
    (recipe, i) =>
      !titleLocked[i] &&
      states[i] === "KNOWN_BUT_MISSING_MATERIAL" &&
      recipe.requiredIngredients.some((r) => !!getIngredient(r.ingredientId)?.unlockCondition && !owned.has(r.ingredientId)),
  );
  const onlyRefill = states.some((s, i) => !titleLocked[i] && s === "KNOWN_BUT_MISSING_MATERIAL") && !needsPurchase;
  // Only UNKNOWN left: not expected on the shipped ladder (each step's key recipe is DISCOVERABLE or
  // KBMM). The ladder only moves forward through the Shop, so point there without naming a recipe.
  return onlyRefill ? "REFILL" : "SHOP_NEW";
}

export function selectHintTarget(inputs: RecipeDiscoveryInputs, options: HintTargetOptions = {}): HintTargetResult {
  const candidates = discoverableHintCandidates(inputs, options.recipes);
  // S3: an explicit player-selected Research Target is the one exception to OPEN_POOL privacy. It is
  // the player's own choice (picked from an anonymous card), so it leaks nothing about the pool; with
  // no Research Target every branch below is exactly as before.
  const research = options.researchTargetId ? candidates.find((r) => r.id === options.researchTargetId) : undefined;
  if (research) return { kind: "TARGET", recipeId: research.id, source: "research" };
  const sticky = candidates.find((r) => r.id === options.stickyRecipeId);
  // OD-4b-A-2: a pin never CHOOSES among several candidates. With a pool > 1 it counts only when it
  // is the sticky / purchased target itself, so a pin on another recipe cannot move a kept target
  // and cannot start one. With a pool of one (or the sticky itself) the pin works as before.
  const pinned = candidates.find((r) => r.id === options.pinnedRecipeId && (candidates.length === 1 || r.id === sticky?.id));
  if (pinned) return { kind: "TARGET", recipeId: pinned.id, source: "dex" };
  if (sticky) return { kind: "TARGET", recipeId: sticky.id, source: "auto" };
  // D-1: a lone candidate is unambiguous; with 2+ and no pin / sticky / purchase, choose nothing.
  if (candidates.length === 1) return { kind: "TARGET", recipeId: candidates[0].id, source: "auto" };
  if (candidates.length > 1) return { kind: "OPEN_POOL" };
  return { kind: emptyKind(inputs, hintRecipePopulation(options.recipes)) };
}
