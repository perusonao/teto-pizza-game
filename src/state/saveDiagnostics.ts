/**
 * Issue #1035: a short in-memory trail of save-write attempts, so a refused save can be explained afterwards.
 *
 * Records only: which step, the outcome and reason, the round id, the screen phase and the length of the text written.
 * NEVER the save text itself (nor any part of it). Session-only: nothing is persisted. Pure bookkeeping, no I/O.
 */
import type { CommitResult } from "./persistence";

export const SAVE_DIAGNOSTICS_LIMIT = 20;

export type SaveAttemptStep = "bake" | "post-bake" | "leave" | "dinner-clear" | "home-menu" | "acknowledge";

export interface SaveAttemptRecord {
  /** Monotonic within the page (not a clock, so it is stable in tests). */
  seq: number;
  step: SaveAttemptStep;
  outcome: "ok" | "blocked" | "failed";
  /** `SaveWriteBlock` or `CommitFailure` for a refusal; null for ok. */
  reason: string | null;
  roundId: string | null;
  phase: string;
  /** Length of the text written; null when nothing was written (refused before the write, or nothing changed). */
  length: number | null;
}

let records: SaveAttemptRecord[] = [];
let seq = 0;
let lastLength: number | null = null;
let listeners = new Set<() => void>();

/** Called by the write itself: the length of the text it handed to `setItem`. */
export function noteWriteAttemptLength(length: number): void {
  lastLength = length;
}

/** Call right before a commit so the length reported afterwards belongs to that commit. */
export function beginSaveAttempt(): void {
  lastLength = null;
}

export function recordSaveAttempt(input: { step: SaveAttemptStep; result: CommitResult | { status: "failed"; failure: "records-refused" }; roundId: string | null; phase: string }): void {
  const { result } = input;
  seq += 1;
  records = [
    ...records,
    {
      seq,
      step: input.step,
      outcome: result.status,
      reason: result.status === "blocked" ? result.block : result.status === "failed" ? result.failure : null,
      roundId: input.roundId,
      phase: input.phase,
      length: lastLength,
    },
  ].slice(-SAVE_DIAGNOSTICS_LIMIT);
  lastLength = null;
  for (const listener of listeners) listener();
}

/** Newest last. The array is replaced on every change, so it is safe as a `useSyncExternalStore` snapshot. */
export function getSaveAttempts(): readonly SaveAttemptRecord[] {
  return records;
}

export function subscribeSaveAttempts(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function resetSaveDiagnosticsForTests(): void {
  records = [];
  seq = 0;
  lastLength = null;
  listeners = new Set();
}
