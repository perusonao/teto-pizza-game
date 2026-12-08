/**
 * Discovery Hint 2.0 (Issue #229, slice 229-B): the hint progress behind the Free Cooking
 * 「ヒント」 sheet, and the view the sheet renders. Pure; the reducer owns the state.
 *
 * Discovery Hint Economy 1.0 (Issue #232, HE-2): from Dex 1 on, what the sheet shows comes from
 * the persisted purchase ledger (`discoveryHintPurchases`, recipe x level), not from the session:
 * every level bought for the target is shown, the next one is offered at its price
 * (`../logic/discovery/hintPurchase.ts`), and `unlockNextHint` is the one way to get it.
 *
 * - `HintSession` lives on `GameState` only (target, Dex pin, and the Dex-0 reveal index). It is
 *   never written to the save; the purchases are.
 * - It is carried across Free Cooking retries (ProgressionCarry) so one discovery search keeps
 *   its target. `resolveHintSession` re-checks it every time the sheet opens: the target stays
 *   only while `selectHintTarget` still returns it (sticky once H1+ was revealed or bought, or
 *   pinned from the Dex, and only while DISCOVERABLE); any other target starts again at H0.
 *   HE-UI-4: with no session target, a DISCOVERABLE recipe with purchased levels is preferred
 *   (so a reload keeps it); once it is no longer DISCOVERABLE, a lone candidate is the target and
 *   with 2+ candidates none is (PR-4b-A D-1: `OPEN_POOL`, no arbitrary pick).
 * - Dex 0 + Margherita (OD-HE-5): the onboarding is free. The reveal stays session-only, and the
 *   pre-first-discovery escalation (`preDiscoveryFreeCookAttempts`) still counts: the sheet shows
 *   the larger of that automatic step and the manually revealed one (Fresh Audit §6 F-1/F-2).
 *
 * Discovery Hint 3.0 (Issue #238, H3-3): every target except that onboarding now uses the Selectable
 * Hint (`SELECTABLE` view, `purchaseSelectableHintFact`). The H3-1 pure authority prices and resolves
 * each purchase; H3-2's `selectableHintSavedState` supplies its input from both ledgers. A purchase
 * adds facts to `discoveryHintFacts` and never advances the legacy `discoveryHintPurchases`, which
 * stays the read-only source of `LegacyHintProgress` and `grandfatheredSteps`. Economy 1.0 levels
 * are no longer sold (`unlockNextHint` only runs for the onboarding, see the reducer).
 *
 * Discovery Hint 5.0 (Issue #292, H5-2): behind `HINT5_LADDER_ENABLED` (off in every build), one
 * ladder rung is bought through the H5-1 pure authority (`requestHint5RungFact`), and the ladder's
 * view model is `hint5SheetView`. With the flag on, the 材料 / 構成 / 特徴 purchases are refused
 * (see the reducer). The Dex-0 Margherita onboarding keeps its free Hint 2.0 reveal.
 */
import { getRecipe, type RecipeId } from "../data/recipes";
import { purchasedHintLevel, type DiscoveryHintPurchases } from "../logic/discovery/hintPurchase";
import { buildHintSteps, type HintStep } from "../logic/discovery/hintSteps";
import { discoverableHintCandidates, selectHintTarget, type HintEmptyKind } from "../logic/discovery/hintTarget";
import { activeProgressionModel, type MenuInputs, type ProgressionModel } from "../logic/progression/progressionModel";
import { deriveResearchEntries, researchEntryLabel, type ResearchEntry } from "../logic/discovery/researchEntry";
import { getIngredient } from "../data/ingredients";
import { RECIPE_HINT_ROLES } from "../data/recipeHintRoles";
import {
  HINT5_RUNG_MARKER,
  hint5ClassView,
  isKeyFreeHintRoles,
  parseHint5ClassFactId,
  subToppingClass,
} from "../logic/discovery/hint5Ladder";
import { parseHintFactId } from "../logic/discovery/selectableHint";
import { discoveredRecipeIds, type DexState } from "./dex";
import { type InventoryState } from "./inventory";


export interface HintSession {
  targetId: string;
  /** Dex 0 onboarding only: index into `buildHintSteps(target)` revealed for free (0 = H0 only).
   *  From Dex 1 on the shown steps come from `discoveryHintPurchases` and this stays 0. */
  revealedIndex: number;
  /** 229-D: the target was picked from a Dex card, so it stays even at H0 (while DISCOVERABLE). */
  fromDex?: boolean;
}

export interface DiscoveryHintState extends MenuInputs {
  ownedIngredientIds: readonly string[];
  unlockedForShopIngredientIds: readonly string[];
  inventory: InventoryState;
  preDiscoveryFreeCookAttempts: number;
  hintSession: HintSession | null;
  /** Discovery 3.0 (#346 S3): the Research Target the player picked this session, or absent / `null`.
   *  Session-only (never saved); a Hint target source and Research UI subject, never a matcher input. */
  researchTargetId?: string | null;
  pitzBalance: number;
  discoveryHintPurchases: DiscoveryHintPurchases;
  /** H3-3: the Hint 3.0 fact ledger (`recipeId -> fact ids`, H3-2). */
  discoveryHintFacts: Readonly<Record<string, readonly string[]>>;
}

export type HintSheetView =
  | {
      /** A research / hint target is on the sheet. The content is the shop's research point board, built from the session
       *  target (../logic/progression/shopHints.ts); this view model carries nothing about what the target offers. */
      kind: "TARGET";
    }
  | {
      /** #353: 2+ registered Research Entries and no Research Target. Names no recipe, count or fact: the sheet only
       *  offers the way to the Dex's anonymous Research cards. */
      kind: "CHOOSE_RESEARCH";
    }
  | { kind: HintEmptyKind };

function discoveredCount(dex: DexState): number {
  return discoveredRecipeIds(dex).length;
}

function stepsFor(targetId: string, dex: DexState): HintStep[] {
  const recipe = getRecipe(targetId as RecipeId);
  return recipe ? buildHintSteps(recipe, { discoveredCount: discoveredCount(dex) }) : [];
}

/** The session the sheet should open with: the current one while its target still holds,
 *  otherwise a fresh H0 session for today's target, or `null` when there is no target.
 *
 *  229-D: `pinnedRecipeId` is the Dex card the player tapped. It becomes the target only while it
 *  is DISCOVERABLE (`selectHintTarget`'s own rule); a stale or unknown pin falls back to the
 *  automatic target. Picking the recipe that already has a session keeps its progress; any other
 *  recipe starts at H0 (one session at a time, no per-recipe history). */
export function resolveHintSession(state: DiscoveryHintState, pinnedRecipeId?: string | null): HintSession | null {
  // #353 (Owner Option B): with 2+ registered Research Entries and no valid Research Target, the system never picks a
  // recipe for the player: not by the legacy sticky / purchase rules below, not as a lone candidate. Only the
  // player's own explicit Dex choice counts -- a Dex card's pin, or the session that pin made (`fromDex`).
  const choice = needsResearchTargetChoice(state);
  const explicitId = choice
    ? [pinnedRecipeId, state.hintSession?.fromDex ? state.hintSession.targetId : null].find((id) => isValidResearchTarget(state, id)) ?? null
    : null;
  if (choice && !explicitId) return null;
  const current = state.hintSession;
  const sessionSticky =
    current && (current.revealedIndex >= 1 || current.fromDex || hasBoughtHints(state, current.targetId)) ? current.targetId : null;
  // HE-UI-4: without a session target (a reload, or a session that never got past H0), a
  // DISCOVERABLE recipe the player already paid for is preferred, first in hint order, so
  // re-opening the sheet never trades bought information for a different recipe. Anything else
  // (no purchase still DISCOVERABLE) keeps the deterministic automatic order.
  const candidates = discoverableHintCandidates(state);
  const stickyRecipeId =
    [sessionSticky, candidates.find((r) => hasBoughtHints(state, r.id))?.id].find(
      (id) => !!id && candidates.some((r) => r.id === id),
    ) ?? null;
  const target = choice
    ? selectHintTarget(state, { pinnedRecipeId: explicitId, stickyRecipeId: explicitId, researchTargetId: state.researchTargetId })
    : selectHintTarget(state, { pinnedRecipeId, stickyRecipeId, researchTargetId: state.researchTargetId });
  if (target.kind !== "TARGET") return null;
  const fromDex = target.source === "dex" || (current?.targetId === target.recipeId && !!current.fromDex);
  if (current && current.targetId === target.recipeId) {
    return fromDex === !!current.fromDex ? current : { ...current, fromDex: true };
  }
  return fromDex ? { targetId: target.recipeId, revealedIndex: 0, fromDex: true } : { targetId: target.recipeId, revealedIndex: 0 };
}

/**
 * #353 (Owner Option B): true when the system may not pick a recipe-specific Hint subject for the player (the
 * player's explicit Dex choice, a pin or the session it made, is still honoured by `resolveHintSession`): 2 or more REGISTERED Research Entries (ownership-derived, so an entry with stock 0 still counts; never the
 * cookable count) and no valid Research Target. It reads no purchase and no session: saved Hint facts neither cause
 * nor lift it, and nothing about the recipes' contents. One entry (or none) is unchanged.
 */
export function needsResearchTargetChoice(
  state: ResearchTargetInputs & Pick<DiscoveryHintState, "researchTargetId">,
): boolean {
  if (activeResearchEntries(state).length < 2) return false;
  return !isValidResearchTarget(state, state.researchTargetId);
}

/** H3-3: the player paid for something on `recipeId` -- a legacy level or a Hint 3.0 fact. */
function hasBoughtHints(state: Pick<DiscoveryHintState, "dex" | "discoveryHintPurchases" | "discoveryHintFacts">, recipeId: string): boolean {
  if (purchasedFor(state, recipeId) >= 1) return true;
  const facts = state.discoveryHintFacts;
  const own = Object.prototype.hasOwnProperty.call(facts, recipeId) ? facts[recipeId] : undefined;
  return Array.isArray(own) && own.length > 0;
}

/** Highest purchased level for `recipeId`, clamped to what its steps offer (0 = none). */
function purchasedFor(state: Pick<DiscoveryHintState, "dex" | "discoveryHintPurchases">, recipeId: string): number {
  const steps = stepsFor(recipeId, state.dex);
  return steps.length === 0 ? 0 : purchasedHintLevel(state.discoveryHintPurchases, recipeId, lastLevel(steps));
}

function lastLevel(steps: readonly HintStep[]): number {
  return steps[steps.length - 1].level;
}

export function hintSheetView(state: DiscoveryHintState): HintSheetView {
  // #353: checked before the session, so a session carried from an earlier round cannot show a recipe either.
  if (needsResearchTargetChoice(state) && !resolveHintSession(state)) return { kind: "CHOOSE_RESEARCH" };
  const session = state.hintSession;
  const steps = session ? stepsFor(session.targetId, state.dex) : [];
  if (!session || steps.length === 0) {
    // A target without a session only happens before SHOW_HINT ran; show it as SHOW_HINT would.
    const resolved = resolveHintSession(state);
    if (resolved) return hintSheetView({ ...state, hintSession: resolved });
    // No session target resolves, so the only target-less answers apply (never a TARGET here).
    const empty = selectHintTarget(state);
    return { kind: empty.kind === "TARGET" ? "OPEN_POOL" : empty.kind };
  }
  return { kind: "TARGET" };
}

/** The sheet is on screen only during a Free Cooking PREPARE, so a flag left open by a phase
 *  change can never surface (or block cooking) anywhere else. */
export function isHintSheetVisible(state: { hintSheetOpen: boolean; phase: string; freeCook: boolean }): boolean {
  return state.hintSheetOpen && state.phase === "PREPARE" && state.freeCook;
}


// ---- Discovery 3.0 (#346 S3): Research Target + Research view ---------------------------------------

/** The Research Target is valid only while it is a registered entry AND a DISCOVERABLE Hint candidate
 *  (so cooking it is possible and `selectHintTarget` can honour it). Anything else is no target. */
export function isValidResearchTarget(
  state: ResearchTargetInputs,
  recipeId: string | null | undefined,
): boolean {
  if (!recipeId) return false;
  return (
    activeResearchEntries(state).some((e) => e.recipeId === recipeId) &&
    discoverableHintCandidates(state).some((r) => r.id === recipeId)
  );
}

/** What the Research UI (Dex card, cooking context) may show of one entry. No recipe name / id. */
export interface ResearchEntryView {
  /** Opaque key for wiring only (callbacks); never rendered. */
  recipeId: string;
  /** The shared stable label (`researchEntryLabel`): 「？？？ピザ B（たまねぎ）」 / 「？？？ピザ（チキン）」. */
  label: string;
  /** Exact ingredients known: the unlock fact, then bought exact-name Hint facts (`ing:`). */
  knownExactIngredientIds: readonly string[];
  /** Bought SUB_CLASS facts only (`cls:`), as 「🥩 肉系」, one line per fact. Never an ingredient. */
  classLinesJa: readonly string[];
  /** The ingredient total, only after STRUCTURE was bought. */
  totalIngredientCount: number | null;
}

type ResearchTargetInputs =
  MenuInputs & Pick<DiscoveryHintState, "ownedIngredientIds" | "unlockedForShopIngredientIds" | "inventory" | "discoveryHintFacts">;
type ResearchViewInputs = MenuInputs & Pick<DiscoveryHintState, "ownedIngredientIds"> & Partial<Pick<DiscoveryHintState, "discoveryHintFacts">>;

function activeResearchEntries(state: ResearchViewInputs, model = activeProgressionModel()): readonly ResearchEntry[] {
  const { entries } = deriveResearchEntries(state, undefined, model.catalogRecipes());
  return entries.filter((entry) => model.isRecipeStageOpen(entry.recipeId, state));
}

/** The fact ids stored for `recipeId` in the persisted Hint ledger (read only: Pitz no longer buys hints, K7). */
function storedFactIds(state: Pick<DiscoveryHintState, "discoveryHintFacts">, recipeId: string): readonly string[] {
  const facts = state.discoveryHintFacts;
  const own = Object.prototype.hasOwnProperty.call(facts, recipeId) ? facts[recipeId] : undefined;
  return Array.isArray(own) ? own.filter((id): id is string => typeof id === "string") : [];
}

function viewOf(entry: ResearchEntry, stored: readonly string[]): ResearchEntryView {
  const recipe = getRecipe(entry.recipeId as RecipeId);
  const inRecipe = new Set(recipe?.requiredIngredients.map((r) => r.ingredientId) ?? []);
  // Exact: S1's unlock fact, then the player's own bought `ing:` names (Hint authority), recipe-checked.
  const exact = [...entry.knownExactIngredientIds];
  for (const id of stored) {
    const name = parseHintFactId(id);
    if (name !== null && inRecipe.has(name) && getIngredient(name) && !exact.includes(name)) exact.push(name);
  }
  // Class: only a bought `cls:` fact, only once STRUCTURE was completed (the Hint sheet's own rule), only
  // for a sub-topping of this recipe that is not already shown as exact. Existing taxonomy only.
  const classLines: string[] = [];
  if (stored.includes(HINT5_RUNG_MARKER.STRUCTURE)) {
    for (const id of stored) {
      const ingredientId = parseHint5ClassFactId(id);
      if (ingredientId === null || !inRecipe.has(ingredientId) || exact.includes(ingredientId)) continue;
      const family = subToppingClass(ingredientId);
      if (family !== null) classLines.push(`△ ${hint5ClassView(family).labelJa}`);
    }
  }
  return {
    recipeId: entry.recipeId,
    label: researchEntryLabel(entry),
    knownExactIngredientIds: exact,
    classLinesJa: classLines,
    totalIngredientCount: entry.totalIngredientCount,
  };
}

/** Every registered Research Entry as the UI may show it, in S1's stable anonymous order. */
export function researchEntryViews(state: ResearchViewInputs, progression?: ProgressionModel): ResearchEntryView[] {
  return activeResearchEntries(state, progression).map((entry) =>
    viewOf(entry, storedFactIds({ discoveryHintFacts: state.discoveryHintFacts ?? {} }, entry.recipeId)),
  );
}

/** The Research Target's view for the cooking context, or `null` without a valid target. */
export function researchTargetView(state: DiscoveryHintState): ResearchEntryView | null {
  if (!isValidResearchTarget(state, state.researchTargetId)) return null;
  return researchEntryViews(state).find((v) => v.recipeId === state.researchTargetId) ?? null;
}

/** Discovery 3.0 (#346 S4): the registered Research Entries that can be researched right now (cookable =
 *  DISCOVERABLE), in S1's anonymous order. Opaque ids for wiring only -- the post-discovery CTA reads
 *  "is there one" and, for exactly one, starts it; no count is ever rendered. */
export function researchableEntryIds(
  state: ResearchTargetInputs,
): string[] {
  const cookable = new Set(discoverableHintCandidates(state).map((r) => r.id as string));
  return activeResearchEntries(state)
    .map((e) => e.recipeId)
    .filter((id) => cookable.has(id));
}

/** Issue #373 (OD-RB-1 update): where HOME's 「レシピ発見」 goes. Decided only by the cookable Research Entries
 *  (`researchableEntryIds`, the OD-RX-4 authority): none -> the targetless Free Cook as before; exactly one -> that
 *  entry is the Research Target (deterministic, never a remembered pick); 2+ -> the player chooses on the Dex's
 *  anonymous Research cards (the system never picks, #353). No count is exposed: the route is all the UI reads. */
export type HomeDiscoveryRoute =
  | { kind: "TARGETLESS" }
  | { kind: "RESEARCH"; recipeId: string }
  | { kind: "CHOOSE" };

export function homeDiscoveryRoute(
  state: ResearchTargetInputs,
): HomeDiscoveryRoute {
  const ids = researchableEntryIds(state);
  if (ids.length === 0) return { kind: "TARGETLESS" };
  return ids.length === 1 ? { kind: "RESEARCH", recipeId: ids[0] } : { kind: "CHOOSE" };
}

/** #346 S4: the Research Target's view for the RESULT of the round that just finished. Unlike
 *  `researchTargetView` it does not require the target to still be cookable: a trial that used up the last unit
 *  of a finite ingredient is still a research attempt (entries are ownership-derived, never stock-derived). Null
 *  once the target is discovered or was never a registered entry. */
export function researchResultView(state: DiscoveryHintState, progression?: ProgressionModel): ResearchEntryView | null {
  if (!state.researchTargetId) return null;
  return researchEntryViews(state, progression).find((v) => v.recipeId === state.researchTargetId) ?? null;
}

// ---- Contract 2.1 (RESULT-based identification): the Research Target context of one finished attempt ----

/** What REGISTER_TO_DEX needs of the attempt's Research Target: its already-public label and the full known(T). */
export interface ResearchAttemptContext {
  /** The registered entry's stable public label (unlock fact + cohort letter): 「？？？ピザ B（たまねぎ）」. Never a recipe name / id. */
  labelJa: string;
  /** known(T): the derived unlock fact plus every stored `ing:` fact (Contract 2.1 §2), as `researchResultView` knows it. */
  knownIngredientIds: readonly string[];
}

/**
 * The Research Target context of a finished attempt, or `null` without a registered target. Ownership-derived, NOT
 * stock-derived (the same basis as `researchResultView`): an attempt that used the target's last finite stock still
 * has its context (OD-RB-18). It reads no recipe membership for the player-facing label.
 */
export function researchAttemptContext(state: DiscoveryHintState, progression?: ProgressionModel): ResearchAttemptContext | null {
  const view = researchResultView(state, progression);
  if (!view) return null;
  // The one label authority (`researchEntryLabel`) already carries the unlock fact: no recomposition here.
  return {
    labelJa: view.label,
    knownIngredientIds: view.knownExactIngredientIds,
  };
}

/**
 * B案 Phase 3d (shop model): a recipe's KEY_TOPPING from the Hint 5.0 role data, or `null` (key-free, no topping, unknown id). The
 * research point hints open it last (../logic/progression/shopHints.ts reads it through here, the Hint 5.0 wiring boundary).
 */
export function hintKeyToppingIdOf(recipeId: string): string | null {
  if (!Object.prototype.hasOwnProperty.call(RECIPE_HINT_ROLES, recipeId)) return null;
  const roles = RECIPE_HINT_ROLES[recipeId as RecipeId];
  if (isKeyFreeHintRoles(roles)) return null;
  return typeof roles.hintKeyToppingId === "string" ? roles.hintKeyToppingId : null;
}
