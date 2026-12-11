/**
 * Original Pizza Recovery P3-3a (Owner decisions OD-P3-16..20): the one place a finished Free Cooking
 * ORIGINAL attempt is written to the session-only Trial Notebook. Pure; called from exactly one reducer
 * branch (REGISTER_TO_DEX, free-cook ORIGINAL), whose RESULT -> DISCOVERED phase guard is what makes the
 * record exactly-once. Nothing here renders, reads storage, or runs from an effect.
 *
 * - Identity is the P1 Attempt Fingerprint of the pizza (`attemptFingerprintOfPizza`), never re-derived here.
 * - The model is P3-1's `recordAttempt`; duplicate / `#n` / REVIVE / 50 + 2 000 semantics live there only.
 * - The stored feedback is `null` (Near/Far Neutralization Phase 1: no near/far / distance / candidate text is
 *   recorded) unless the caller passes a Contract 2.1 RESEARCH_ROWS line of disclosed judgments; it is never recomputed.
 * - Eligible: the ORIGINAL, AMBIGUOUS and INCOMPLETE_MATCH outcomes (OD-P3-16 as updated by OD-D3-23). Every other
 *   outcome returns the very same state references and records nothing. What is stored is the player's own
 *   combination and the line they were shown -- never the matcher outcome, a recipe, or "the combination was right".
 * - `lastTrialAttempt` is the display-only result of THIS commit (`NEW` / `DUPLICATE` with the stable `#n`, no
 *   `retryCount`, OD-P3-19). A later RESULT notice reads it; nothing may re-derive it by a lookup at render time.
 */
import { attemptFingerprintOfPizza } from "../logic/discovery/attemptFingerprint";
import type { DiscoveryOutcome } from "../logic/discovery/matcher";
import { lookupShownFeedback, recordAttempt, type ShownFeedback, type TrialNotebook } from "../logic/discovery/trialNotebook";
import type { ResultNearMissInput } from "./resultNearMiss";

/**
 * Issue #944 Phase 4 (F-6, design §3.2 L2): the line the player was last shown for this same combination (the Attempt
 * Fingerprint: the same ingredients on the same pan / dough), read from their own session Notebook before this attempt is
 * recorded; `null` when untried, evicted or shown no line. What the line means is the line builder's (`isHowLayerLineFor`).
 */
export function lastShownLineOf(input: TrialRecordInput): ShownFeedback | null {
  return lookupShownFeedback(input.trialNotebook, attemptFingerprintOfPizza(input.pizza));
}

/** What the RESULT may later say about this attempt. Never `retryCount`, never an internal outcome. */
export type LastTrialAttempt = { kind: "NEW"; number: number } | { kind: "DUPLICATE"; number: number };

export interface TrialRecordInput extends ResultNearMissInput {
  trialNotebook: TrialNotebook;
}

export interface TrialRecordResult {
  trialNotebook: TrialNotebook;
  lastTrialAttempt: LastTrialAttempt | null;
}

/**
 * OD-P3-16, updated by OD-D3-23: an ORIGINAL, an AMBIGUOUS (shown identically) and an INCOMPLETE_MATCH (also shown
 * as an ordinary original) are attempts that tried a combination. The notebook is the player's experiment
 * notebook, not a success log; and recording INCOMPLETE like any original removes a free "this combination was
 * right" signal (the missing 「試作#n」 notice on a retry).
 */
export function isTrialRecordEligible(outcome: DiscoveryOutcome): boolean {
  return outcome.kind === "ORIGINAL" || outcome.kind === "AMBIGUOUS" || outcome.kind === "INCOMPLETE_MATCH";
}

export function recordTrialAttempt(
  input: TrialRecordInput,
  outcome: DiscoveryOutcome,
  /** Contract 2.1: the RESEARCH_ROWS line for this attempt (or `null`), built by the caller from disclosed rows only. */
  feedback: ShownFeedback | null = null,
): TrialRecordResult {
  if (!isTrialRecordEligible(outcome)) return { trialNotebook: input.trialNotebook, lastTrialAttempt: null };
  return commitTrialAttempt(input, feedback);
}

/**
 * OD-R3-3: a bake-FAILED Research trial that used at least one ingredient is recorded like any other attempt (same
 * fingerprint, same feedback line, same `#n` model). There is no matcher outcome to gate on; the caller (CONFIRM_BAKE,
 * Research FAILED only) has already decided the attempt is eligible.
 */
export function recordFailedResearchAttempt(
  input: TrialRecordInput,
  feedback: ShownFeedback | null = null,
): TrialRecordResult {
  return commitTrialAttempt(input, feedback);
}

function commitTrialAttempt(input: TrialRecordInput, feedback: ShownFeedback | null): TrialRecordResult {
  const result = recordAttempt(input.trialNotebook, {
    fingerprint: attemptFingerprintOfPizza(input.pizza),
    feedback,
  });
  switch (result.outcome.kind) {
    case "NEW":
      return { trialNotebook: result.state, lastTrialAttempt: { kind: "NEW", number: result.outcome.number } };
    case "DUPLICATE":
      return { trialNotebook: result.state, lastTrialAttempt: { kind: "DUPLICATE", number: result.outcome.number } };
    case "REJECTED":
      // Fail closed: a rejected input stores nothing (the model returns the same state) and says nothing.
      return { trialNotebook: input.trialNotebook, lastTrialAttempt: null };
  }
}
