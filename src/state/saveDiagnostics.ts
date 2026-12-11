/**
 * Issue #1035: a short in-memory trail of save-write attempts, so a refused save can be explained afterwards.
 *
 * Records only: which step, the outcome and reason, the round id, the screen phase and the length of the text written.
 * NEVER the save text itself (nor any part of it). Session-only: nothing is persisted. Pure bookkeeping, no I/O.
 */
import type { CommitResult } from "./persistence";
import type { M2ItemReadReport } from "./save/m2SaveCommon";
import type { ShopGrowthSubKeyReports } from "./save/shopGrowthSave";

export const SAVE_DIAGNOSTICS_LIMIT = 20;

export type SaveAttemptStep =
  | "bake"
  | "post-bake"
  | "leave"
  | "dinner-clear"
  | "home-menu"
  | "acknowledge"
  | "shop-expansion"
  | "weekly-reward"
  | "auto-save"
  | "storage-event";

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

/** M2 §7.4: what the startup read made of each of the three M2 items (`regulars` / `shopGrowth` / `shopSetup`), plus 上級注文 1.0
 *  §10.3's `advancedOrders` (same read report; an absent item, every save while the flag is off, gives no diagnostics line). */
export interface M2ReadReports {
  regulars: M2ItemReadReport;
  shopGrowth: M2ItemReadReport;
  shopSetup: M2ItemReadReport;
  advancedOrders: M2ItemReadReport;
}

/** The startup report as the diagnostics keep it. #1002 §8.6: `shopGrowthPromotionCutover` is present (true) only when the read
 *  `shopGrowth` carries the cutover mark (`promotionCutover`). */
export type M2DiagnosticsReports = M2ReadReports & { shopGrowthPromotionCutover?: true };

let m2Reports: M2DiagnosticsReports | null = null;
let shopGrowthSubKeyReports: ShopGrowthSubKeyReports | null = null;

/** Called by the startup read (persistence.ts). Replaces the previous report; listeners are told only when it changed. */
export function noteM2ReadReports(reports: M2DiagnosticsReports, subKeys?: ShopGrowthSubKeyReports | null): void {
  const nextSubKeys = subKeys ?? null;
  const reportsSame = m2Reports !== null && JSON.stringify(m2Reports) === JSON.stringify(reports);
  const subKeysSame = JSON.stringify(shopGrowthSubKeyReports) === JSON.stringify(nextSubKeys);
  if (reportsSame && subKeysSame) return;
  m2Reports = reports;
  shopGrowthSubKeyReports = nextSubKeys;
  for (const listener of listeners) listener();
}

/** The last startup read's M2 report, or null before any. Replaced (never mutated), so it is safe as a store snapshot. */
export function getM2ReadReports(): M2DiagnosticsReports | null {
  return m2Reports;
}

/** P1-a (§6.3): the last startup read's `shopGrowth` sub-key reports (starterLedger / starterRefill / grants), or null when none appeared. */
export function getShopGrowthSubKeyReports(): ShopGrowthSubKeyReports | null {
  return shopGrowthSubKeyReports;
}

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
  m2Reports = null;
  shopGrowthSubKeyReports = null;
  listeners = new Set();
}
