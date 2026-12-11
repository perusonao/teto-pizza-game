/**
 * 上級注文 1.0 §10（docs/design/TETO_ADVANCED-ORDERS_1.0_DESIGN_2026-12-11.md）: the `advancedOrders` item -- the advanced marks
 * on board orders and the per-kind counts (`stats`, A-17).
 *
 * Top-level key `advancedOrders` of `teto-pizza-save-v1` (save v2, no schema bump). It lives apart from `orderBoard` on purpose:
 * an older build's `sanitizeStoredOrderBoard` drops unknown order fields and writes the board back, which would erase a mark kept
 * on the order (the same reason the regulars' requests live in `regulars.requests[]`). The rules (§10.2):
 *
 * - Read (fail-soft): absent / not an object / an unknown `v` -> absent (no marks, every count 0). A newer build's `v` is read as
 *   absent and never overwritten. A broken mark row is left out on its own; a count that is not a non-negative integer reads 0.
 *   A mark of a kind this build does not know is NOT dropped: it is kept verbatim (ignored by the game, written back), so a later
 *   build can add a kind without raising `v`.
 * - Merge (§10.2 table): `onBoard` is the snapshot's list (latest wins, like the board); each count is the maximum (monotonic).
 * - Write: a default state writes nothing (no key is created). A stored plain object of this version is merged into; its unknown
 *   sub-keys, its unknown `stats` kinds and the unknown sub-keys of a known kind's counts are kept.
 *
 * Pure: no I/O. The game does not read or change it until 上級注文 PR-2 (and never while `ADVANCED_ORDERS_ENABLED` is off).
 */
import { ADVANCED_ORDER_KINDS, type AdvancedOrderKind } from "../advancedOrdersTuning";
import {
  ABSENT_REPORT,
  foreignSubKeys,
  isNewerVersion,
  isNonNegativeInteger,
  isPlainObject,
  type M2ItemReadReport,
} from "./m2SaveCommon";

export const ADVANCED_ORDERS_SAVE_KEY = "advancedOrders";
export const ADVANCED_ORDERS_SAVE_VERSION = 1;
/** Bounds on the stored mark list (a huge stored array is not walked). The board holds 3 orders. */
export const MAX_STORED_ADVANCED_MARKS = 8;
const MAX_FOREIGN_MARK_CHARS = 1024;

const BOARD_ORDER_ID_PATTERN = /^board-\d{1,9}$/;
const KIND_PATTERN = /^[A-Z][A-Z0-9_]{0,31}$/;
const KNOWN_KINDS: ReadonlySet<string> = new Set(ADVANCED_ORDER_KINDS);

export function isAdvancedOrderKind(value: unknown): value is AdvancedOrderKind {
  return typeof value === "string" && KNOWN_KINDS.has(value);
}

/** The counts kept per kind (§6.5-3): offered / taken (cooking started) / downgraded (「普通に作る」) / served / met / failed (gate). */
export const ADVANCED_STAT_FIELDS = Object.freeze(["offered", "taken", "downgraded", "served", "met", "failed"] as const);
export type AdvancedStatField = (typeof ADVANCED_STAT_FIELDS)[number];
export type AdvancedKindStats = Readonly<Record<AdvancedStatField, number>>;

/** A mark on a board order of a kind this build knows. */
export interface KnownAdvancedMark {
  kind: AdvancedOrderKind;
  orderId: string;
}

/** A mark of a kind this build does not know: kept verbatim (never interpreted, never dropped while its order is on the board). */
export interface ForeignAdvancedMark {
  kind: "FOREIGN";
  orderId: string;
  raw: Readonly<Record<string, unknown>>;
}

export type AdvancedMarkRecord = KnownAdvancedMark | ForeignAdvancedMark;

export interface AdvancedOrdersSaveState {
  onBoard: readonly AdvancedMarkRecord[];
  stats: Readonly<Record<AdvancedOrderKind, AdvancedKindStats>>;
}

export const EMPTY_ADVANCED_KIND_STATS: AdvancedKindStats = Object.freeze({ offered: 0, taken: 0, downgraded: 0, served: 0, met: 0, failed: 0 });

export const EMPTY_ADVANCED_ORDERS_SAVE: AdvancedOrdersSaveState = Object.freeze({
  onBoard: Object.freeze([]) as readonly AdvancedMarkRecord[],
  stats: Object.freeze({ MEMORY: EMPTY_ADVANCED_KIND_STATS, BAKE: EMPTY_ADVANCED_KIND_STATS }),
});

const ROOT_KEYS: ReadonlySet<string> = new Set(["v", "onBoard", "stats"]);
const STAT_KEYS: ReadonlySet<string> = new Set(ADVANCED_STAT_FIELDS);

// ---------------------------------------------------------------------------------------------
// Read
// ---------------------------------------------------------------------------------------------

function sanitizeMark(raw: unknown): AdvancedMarkRecord | null {
  if (!isPlainObject(raw)) return null;
  if (typeof raw.orderId !== "string" || !BOARD_ORDER_ID_PATTERN.test(raw.orderId)) return null;
  if (typeof raw.kind !== "string" || !KIND_PATTERN.test(raw.kind)) return null;
  if (isAdvancedOrderKind(raw.kind)) return { kind: raw.kind, orderId: raw.orderId };
  // `FOREIGN` is this build's in-memory tag, never a stored kind (a stored "FOREIGN" would be read back as another row).
  if (raw.kind === "FOREIGN") return null;
  let size: number;
  try {
    size = JSON.stringify(raw).length;
  } catch {
    return null;
  }
  if (size > MAX_FOREIGN_MARK_CHARS) return null;
  return { kind: "FOREIGN", orderId: raw.orderId, raw: { ...raw } };
}

function readKindStats(raw: unknown): { stats: AdvancedKindStats; dropped: number } {
  if (raw === undefined) return { stats: EMPTY_ADVANCED_KIND_STATS, dropped: 0 };
  if (!isPlainObject(raw)) return { stats: EMPTY_ADVANCED_KIND_STATS, dropped: 1 };
  let dropped = 0;
  const out: Record<string, number> = {};
  for (const field of ADVANCED_STAT_FIELDS) {
    const value = raw[field];
    if (value === undefined) out[field] = 0;
    else if (isNonNegativeInteger(value)) out[field] = value;
    else {
      out[field] = 0;
      dropped += 1;
    }
  }
  return { stats: out as AdvancedKindStats, dropped };
}

/** The stored `advancedOrders` value as this build reads it, with what happened to it. Never throws. */
export function readAdvancedOrdersSave(raw: unknown): { state: AdvancedOrdersSaveState | undefined; report: M2ItemReadReport } {
  if (raw === undefined) return { state: undefined, report: ABSENT_REPORT };
  if (isNewerVersion(raw, ADVANCED_ORDERS_SAVE_VERSION)) return { state: undefined, report: { status: "newer-version", droppedEntries: 0 } };
  if (!isPlainObject(raw) || raw.v !== ADVANCED_ORDERS_SAVE_VERSION) return { state: undefined, report: { status: "unreadable", droppedEntries: 0 } };
  let dropped = 0;

  const onBoard: AdvancedMarkRecord[] = [];
  if (Array.isArray(raw.onBoard)) {
    for (const entry of raw.onBoard.slice(0, MAX_STORED_ADVANCED_MARKS)) {
      const mark = sanitizeMark(entry);
      // One mark per board order: a second row for the same order is left out.
      if (mark && !onBoard.some((m) => m.orderId === mark.orderId)) onBoard.push(mark);
      else dropped += 1;
    }
    dropped += Math.max(0, raw.onBoard.length - MAX_STORED_ADVANCED_MARKS);
  } else if (raw.onBoard !== undefined) {
    dropped += 1;
  }

  const stats: Record<string, AdvancedKindStats> = {};
  const rawStats = raw.stats;
  if (rawStats !== undefined && !isPlainObject(rawStats)) dropped += 1;
  for (const kind of ADVANCED_ORDER_KINDS) {
    const read = readKindStats(isPlainObject(rawStats) ? rawStats[kind] : undefined);
    stats[kind] = read.stats;
    dropped += read.dropped;
  }

  return {
    state: { onBoard, stats: stats as Record<AdvancedOrderKind, AdvancedKindStats> },
    report: { status: "read", droppedEntries: dropped },
  };
}

// ---------------------------------------------------------------------------------------------
// Merge / compare
// ---------------------------------------------------------------------------------------------

function isZeroStats(stats: AdvancedKindStats): boolean {
  return ADVANCED_STAT_FIELDS.every((f) => stats[f] === 0);
}

export function isDefaultAdvancedOrdersSave(state: AdvancedOrdersSaveState): boolean {
  return state.onBoard.length === 0 && ADVANCED_ORDER_KINDS.every((k) => isZeroStats(state.stats[k]));
}

function maxStats(a: AdvancedKindStats, b: AdvancedKindStats): AdvancedKindStats {
  const out: Record<string, number> = {};
  for (const f of ADVANCED_STAT_FIELDS) out[f] = Math.max(a[f], b[f]);
  return out as AdvancedKindStats;
}

/**
 * The merge of two states. `base` is the one already stored; `more` is the snapshot, whose `onBoard` list wins (it follows the
 * board, which is latest-wins). Every count is the maximum. Idempotent; commutative except for `onBoard` (by design).
 */
export function mergeAdvancedOrdersSave(base: AdvancedOrdersSaveState, more: AdvancedOrdersSaveState): AdvancedOrdersSaveState {
  const stats: Record<string, AdvancedKindStats> = {};
  for (const k of ADVANCED_ORDER_KINDS) stats[k] = maxStats(base.stats[k], more.stats[k]);
  return { onBoard: more.onBoard, stats: stats as Record<AdvancedOrderKind, AdvancedKindStats> };
}

function serializeMark(mark: AdvancedMarkRecord): Record<string, unknown> {
  if (mark.kind === "FOREIGN") return { ...mark.raw };
  return { orderId: mark.orderId, kind: mark.kind };
}

export function sameAdvancedOrdersSave(a: AdvancedOrdersSaveState | undefined, b: AdvancedOrdersSaveState | undefined): boolean {
  if (!a || !b) return a === b;
  return JSON.stringify(serializeAdvancedOrdersSave(a)) === JSON.stringify(serializeAdvancedOrdersSave(b));
}

// ---------------------------------------------------------------------------------------------
// Write
// ---------------------------------------------------------------------------------------------

/** The stored form of a state (key order fixed, so equal states serialize equally). */
export function serializeAdvancedOrdersSave(state: AdvancedOrdersSaveState): Record<string, unknown> {
  const stats: Record<string, unknown> = {};
  for (const k of ADVANCED_ORDER_KINDS) {
    const s = state.stats[k];
    stats[k] = { offered: s.offered, taken: s.taken, downgraded: s.downgraded, served: s.served, met: s.met, failed: s.failed };
  }
  return { v: ADVANCED_ORDERS_SAVE_VERSION, onBoard: state.onBoard.map(serializeMark), stats };
}

/**
 * What a write stores under `advancedOrders` (`undefined` = write no key), given this build's state and what storage holds now:
 * - our state is absent or the default: storage keeps what it holds, verbatim;
 * - storage holds a newer build's version: kept verbatim (never overwritten);
 * - storage holds a readable object of this version: merged into it, its unknown sub-keys, unknown `stats` kinds and the unknown
 *   sub-keys of a known kind's counts kept;
 * - otherwise (nothing, or a value this build cannot read): our state is written.
 */
export function advancedOrdersForWrite(next: AdvancedOrdersSaveState | undefined, stored: unknown): unknown {
  if (next === undefined || isDefaultAdvancedOrdersSave(next)) return stored;
  if (isNewerVersion(stored, ADVANCED_ORDERS_SAVE_VERSION)) return stored;
  const read = readAdvancedOrdersSave(stored);
  if (!read.state || !isPlainObject(stored)) return serializeAdvancedOrdersSave(next);
  const merged = serializeAdvancedOrdersSave(mergeAdvancedOrdersSave(read.state, next));
  const storedStats = isPlainObject(stored.stats) ? stored.stats : {};
  const stats: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(storedStats)) {
    // A kind this build does not know (a later build's): kept as stored.
    if (!isAdvancedOrderKind(key) && KIND_PATTERN.test(key)) stats[key] = value;
  }
  for (const [key, value] of Object.entries(merged.stats as Record<string, Record<string, unknown>>)) {
    const storedKind = storedStats[key];
    stats[key] = isPlainObject(storedKind) ? { ...foreignSubKeys(storedKind, STAT_KEYS), ...value } : value;
  }
  return { ...foreignSubKeys(stored, ROOT_KEYS), ...merged, stats };
}

/** Normalizes an in-memory state through its stored form (a snapshot is never trusted as typed). */
export function normalizeAdvancedOrdersSave(state: AdvancedOrdersSaveState): AdvancedOrdersSaveState {
  return readAdvancedOrdersSave(serializeAdvancedOrdersSave(state)).state ?? EMPTY_ADVANCED_ORDERS_SAVE;
}
