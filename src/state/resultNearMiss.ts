/**
 * Discovery Hint 2.0 (Issue #229, slice 229-C): the one "おしい" line a Free Cooking RESULT may
 * show, from 229-A's `classifyNearMiss`. Pure; ResultPanel renders the returned copy as-is.
 *
 * Authority: docs/reports/TETO_DISCOVERY-HINT-2_FRESH-AUDIT.md §4.2 + the Owner decisions for
 * 229-C (OD-HINT-5 OFF):
 * - ORIGINAL: compared with today's DISCOVERABLE recipes only. d=1 names the direction (add one /
 *   remove one / change the sauce), d=2 says "close" with no direction, d>=3 says nothing, or
 *   only the generic "new material" nudge when the nearest recipe's key material is unused.
 * - ALREADY_DISCOVERED: one extra line only at d=1; the known-pizza result stays as it is.
 * - NEW_DISCOVERY, AMBIGUOUS, (INCOMPLETE_MATCH: see the PR-1 note on `resultNearMiss`), a FAILED
 *   round and any non-Free-Cooking round: no line.
 * The line never names a recipe, and never which ingredient to add or remove.
 *
 * Original Pizza Recovery P2 (docs/reports/TETO_ORIGINAL-PIZZA-RECOVERY_P2_RESULT-FEEDBACK_Result.md):
 * - A sauce-only difference is worded from its step (`NearMiss.sauceStep`). CHANGE and ADD (the pizza
 *   has no sauce yet) keep the existing "change the sauce" line -- true for both and directional, which
 *   the hint-to-discovery reachability walk (discoveryHint.walk.test.ts) relies on. REMOVE (the target
 *   has no sauce) uses the generic "remove one" line: "change the sauce" would be false there and would
 *   hint at the undiscovered no-sauce Technique (H5-INV-4). A refined ADD wording is an Owner copy
 *   decision (OD-P2-3) and is not changed here.
 * - The generic FAR line (`NEAR_MISS_FAR_GENERIC_COPY`, OD-P2-2 = ON) supersedes the 229-C "d>=3 says
 *   nothing" rule for an ORIGINAL. It is derived from nothing but "an ORIGINAL with candidates and no
 *   nearer line", asserts nothing about distance, recipes, ingredients or components, and is never shown
 *   for a known pizza. The key-unused nudge keeps precedence.
 * - OD-P2-3 (decided): the near-miss strength is exactly as P2 left it -- collision targets excluded,
 *   REMOVE-step generic line, ADD / CHANGE keep the existing sauce line. OD-P2-4 (decided): no Hint 5.0
 *   fact is read or reused here.
 * - Input has no hint-fact / Pitz / ladder field, so no line can replace or reuse a Hint 5.0 rung.
 */
import { t } from "../i18n";
import type { PizzaCompletionResult } from "../logic/completionGate";
import { discoverableHintCandidates } from "../logic/discovery/hintTarget";
import type { DiscoveryOutcome } from "../logic/discovery/matcher";
import { classifyNearMiss, type NearMiss, type NearMissKind } from "../logic/discovery/nearMiss";
import { signatureOfPizza } from "../logic/discovery/signature";
import type { DexState } from "./dex";
import type { InventoryState } from "./inventory";
import type { PizzaState } from "./pizzaState";

export interface ResultNearMissInput {
  freeCook: boolean;
  completion: PizzaCompletionResult | null;
  lastDiscovery: DiscoveryOutcome | null;
  pizza: PizzaState;
  dex: DexState;
  ownedIngredientIds: readonly string[];
  unlockedForShopIngredientIds: readonly string[];
  inventory: InventoryState;
  searedLook?: Readonly<Record<string, number>>;
}

export interface ResultNearMissLine {
  kind: Exclude<NearMissKind, "LATE_ONLY"> | "NEUTRAL";
  textJa: string;
}

/** OD-P2-2 (decided): the generic FAR line is shown. `false` would restore the pre-P2 silence. */
export const RESULT_FAR_GENERIC_ENABLED = true;

export const NEAR_MISS_COPY: Record<Exclude<NearMissKind, "FAR" | "LATE_ONLY">, string> & { FAR_KEY_UNUSED: string } = {
  ADD_ONE: t("hintCopy.nearMiss.addOne"),
  REMOVE_ONE: t("hintCopy.nearMiss.removeOne"),
  SAUCE_ONLY: t("hintCopy.nearMiss.sauceOnly"),
  CLOSE: t("hintCopy.nearMiss.close"),
  FAR_KEY_UNUSED: t("hintCopy.nearMiss.farKeyUnused"),
};

/** OD-P2-2 copy: recipe-agnostic advice, kept out of `NEAR_MISS_COPY` so that set (pinned by
 *  the TQ-1C gate T15) stays exactly as it was. */
export const NEAR_MISS_FAR_GENERIC_COPY = t("hintCopy.nearMiss.farGeneric");

export interface ResultNearMissOptions {
  /** Show the generic FAR line (OD-P2-2). Defaults to `RESULT_FAR_GENERIC_ENABLED`. */
  farGeneric?: boolean;
}

/**
 * The line for a classified near-miss. Pure. `known` = the pizza is an ALREADY_DISCOVERED one.
 */
export function nearMissLine(
  nearMiss: NearMiss,
  known: boolean,
  options: ResultNearMissOptions = {},
): ResultNearMissLine | null {
  if (nearMiss.kind === "FAR") {
    if (known) return null;
    if (nearMiss.keyUnused) return { kind: "FAR", textJa: NEAR_MISS_COPY.FAR_KEY_UNUSED };
    return (options.farGeneric ?? RESULT_FAR_GENERIC_ENABLED) ? { kind: "FAR", textJa: NEAR_MISS_FAR_GENERIC_COPY } : null;
  }
  if (nearMiss.kind === "LATE_ONLY") {
    // FIN-E2: the timing difference has no line of its own (it would name when to place something); the legacy path shows the
    // recipe-agnostic generic line, exactly what production's neutral line is.
    return { kind: "FAR", textJa: NEAR_MISS_FAR_GENERIC_COPY }; // known or not: every other distance-1 kind also answers, so silence would itself hint at timing
  }
  if (known && nearMiss.distance !== 1) return null;
  if (nearMiss.kind === "SAUCE_ONLY" && nearMiss.sauceStep === "REMOVE") {
    return { kind: "REMOVE_ONE", textJa: NEAR_MISS_COPY.REMOVE_ONE };
  }
  return { kind: nearMiss.kind, textJa: NEAR_MISS_COPY[nearMiss.kind] };
}

/**
 * Discovery 3.0 Near/Far Neutralization Phase 1 (Owner Option B): the one line a Free Cooking RESULT shows for an
 * undiscovered attempt. It is NOT a function of the hidden recipes: no pool, distance, tie-break winner, key
 * material or matcher candidate is read, so the same attempt gets the byte-identical line for any pool size, any
 * candidate order and any hidden recipe. It is the OD-P2-2 generic copy (`NEAR_MISS_FAR_GENERIC_COPY`), reused.
 * The directional / CLOSE / key-unused lines are no longer produced anywhere in production (`legacyResultNearMiss`
 * and `nearMissLine` remain only for the internal matcher tests and the economy simulator).
 * ORIGINAL, AMBIGUOUS and INCOMPLETE_MATCH are shown identically (OD-D3-20 / OD-D3-23); ALREADY_DISCOVERED,
 * NEW_DISCOVERY, a FAILED round and a non-Free-Cooking round get no line.
 */
export function resultNearMiss(input: ResultNearMissInput): ResultNearMissLine | null {
  if (!input.freeCook || input.completion?.status === "FAILED") return null;
  const outcome = input.lastDiscovery?.kind;
  if (outcome !== "ORIGINAL" && outcome !== "AMBIGUOUS" && outcome !== "INCOMPLETE_MATCH") return null;
  return { kind: "NEUTRAL", textJa: NEAR_MISS_FAR_GENERIC_COPY };
}

/** The pre-neutralization (Hint 2.0 / P2) pool-distance line. No production caller (gated by tests). */
export function legacyResultNearMiss(
  input: ResultNearMissInput,
  options: ResultNearMissOptions = {},
): ResultNearMissLine | null {
  if (!input.freeCook || input.completion?.status === "FAILED") return null;
  const discovery = input.lastDiscovery;
  const outcome = discovery?.kind;
  const known = outcome === "ALREADY_DISCOVERED";
  if (outcome !== "ORIGINAL" && !known && outcome !== "INCOMPLETE_MATCH") return null;

  const candidates = discoverableHintCandidates(input);
  if (discovery?.kind === "INCOMPLETE_MATCH") {
    // Discovery 3.0 PR-1 (OD-D3-20 / OD-D3-23): an INCOMPLETE_MATCH is an exact identity that failed its completion
    // gate. Shown like any other original it must not stand out, in particular not by having NO near/far row
    // (`classifyNearMiss` is `null` at distance 0, while every other original with candidates gets a line). So the
    // matched recipe is taken out of the comparison -- the row is what the same pizza would get against the other
    // candidates -- and, when nothing nearer remains, it gets the generic far line an ordinary far pizza gets. With
    // no candidates at all it gets no row, exactly like any other original in that state.
    if (candidates.length === 0) return null;
    const others = candidates.filter((r) => r.id !== discovery.recipeId);
    const nearMiss = classifyNearMiss(signatureOfPizza(input.pizza, input.searedLook), others);
    return nearMissLine(nearMiss ?? { kind: "FAR", distance: 3, keyUnused: false }, false, options);
  }
  const nearMiss = classifyNearMiss(signatureOfPizza(input.pizza, input.searedLook), candidates);
  return nearMiss ? nearMissLine(nearMiss, known, options) : null;
}
