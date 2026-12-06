/**
 * M2 セーブ形式（docs/design/TETO_SAVE-FORMAT_M2_DESIGN_2026-12-07.md §4）: the three new top-level items (`regulars`,
 * `shopGrowth`, `shopSetup`) share these small helpers and the read report the save diagnostics show (§7.4).
 *
 * Pure: no I/O, no import of the persistence layer.
 */
import { SAVE_ID_PATTERN } from "../saveIdGrammar";

/**
 * How one M2 item read (§7.4). Never any of the stored text -- only what happened to it.
 * - `absent`: no such key (every save today).
 * - `read`: read; `droppedEntries` counts the broken entries (a customer, a request, a paid row, an id) that were left out.
 * - `newer-version`: a newer build's version (`v` above this build's). Read as absent, and NEVER overwritten (§4 "v 違い").
 * - `unreadable`: not a plain object, an unknown `v`, or a broken core value. Read as absent; a write of this build replaces it.
 */
export interface M2ItemReadReport {
  status: "absent" | "read" | "newer-version" | "unreadable";
  droppedEntries: number;
}

export const ABSENT_REPORT: M2ItemReadReport = Object.freeze({ status: "absent", droppedEntries: 0 });

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

/** A non-negative integer, anything else as `fallback`. */
export function nonNegativeIntegerOr(value: unknown, fallback: number): number {
  return isNonNegativeInteger(value) ? value : fallback;
}

/** Is the stored item a newer build's (a plain object whose `v` is an integer above `ownVersion`)? Such a value is kept as is. */
export function isNewerVersion(raw: unknown, ownVersion: number): boolean {
  return isPlainObject(raw) && typeof raw.v === "number" && Number.isInteger(raw.v) && raw.v > ownVersion;
}

/** Well-formed ids of `raw` (an array), once each, in stored order, at most `cap`. `dropped` counts what was left out. */
export function wellFormedIds(raw: unknown, cap: number): { ids: string[]; dropped: number } {
  if (!Array.isArray(raw)) return { ids: [], dropped: raw === undefined ? 0 : 1 };
  const ids: string[] = [];
  let dropped = 0;
  for (const id of raw) {
    if (typeof id === "string" && SAVE_ID_PATTERN.test(id) && !ids.includes(id) && ids.length < cap) ids.push(id);
    else dropped += 1;
  }
  return { ids, dropped };
}

/** `base` first (its order kept), then the ids of `more` it does not hold. */
export function unionIds(base: readonly string[], more: readonly string[]): string[] {
  return [...base, ...more.filter((id) => !base.includes(id))];
}

export function sameIds(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, i) => b[i] === id);
}

/** The stored root's sub-keys this build does not own, so a write keeps them (forward compatibility). */
export function foreignSubKeys(stored: Record<string, unknown>, own: ReadonlySet<string>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(stored)) {
    if (!own.has(key) && key !== "__proto__") out[key] = value;
  }
  return out;
}
