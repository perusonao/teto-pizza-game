/**
 * M2 セーブ形式 §4.1 (docs/design/TETO_SAVE-FORMAT_M2_DESIGN_2026-12-07.md): the `regulars` item -- each regular's
 * satisfaction and serve count, the milestone ledger, the board clocks and the requests in progress.
 *
 * Top-level key `regulars` of `teto-pizza-save-v1` (save v2, no schema bump). M2-1: read, merged and written only; no
 * gameplay reads or changes it yet (常連 1.0 PR-1 onward). The rules:
 *
 * - Read (fail-soft): absent / not an object / an unknown `v` -> absent (every regular at 0, D-18). A newer build's `v` is
 *   read as absent and never overwritten. A broken customer, request or clock is left out on its own; nothing throws.
 * - Merge (§4.1 table): per customer the record with the larger `served` (the version number) wins whole, ties to the larger
 *   `sat`, then to the stored one; `ms` (the milestone ledger, i.e. "bonus paid") is a union; `req` / `reqAt` are maxima.
 *   The clocks (`boardServed`, `declineAt`, `reqGapAt`, `nextRequestSeq`) are maxima. `requests` is the snapshot's list
 *   (latest wins, like the board).
 * - Write: a default state writes nothing (no key is created). A stored plain object of this version is merged into, its
 *   unknown sub-keys and its well-formed customer keys this build does not know are kept. A request of a kind this build does
 *   not know (`NEW_RECIPE` is reserved for the release, §4.1) is kept verbatim and written back.
 */
import { ORDER_CUSTOMERS, type OrderCustomerKey } from "../../data/orderCustomers";
import { SAVE_ID_PATTERN } from "../saveIdGrammar";
import {
  ABSENT_REPORT,
  foreignSubKeys,
  isNewerVersion,
  isNonNegativeInteger,
  isPlainObject,
  nonNegativeIntegerOr,
  type M2ItemReadReport,
} from "./m2SaveCommon";

export const REGULARS_SAVE_KEY = "regulars";
export const REGULARS_SAVE_VERSION = 1;
/** D-19: the satisfaction cap (the last milestone). The stored value is clamped into 0..this. */
export const REGULAR_SATISFACTION_MAX = 130;
/** D-3: four milestones, stored as their numbers 1..4. */
export const REGULAR_MILESTONE_COUNT = 4;
/** Bounds on stored lists (a huge stored array is not walked). */
export const MAX_STORED_REGULAR_REQUESTS = 16;
const MAX_FOREIGN_REQUEST_CHARS = 2048;
const MAX_STORED_LINE_INDEX = 99;

const REQUEST_ID_PATTERN = /^rq-(\d{1,9})$/;
const BOARD_ORDER_ID_PATTERN = /^board-\d{1,9}$/;
const REQUEST_KIND_PATTERN = /^[A-Z][A-Z0-9_]{0,31}$/;

const CUSTOMER_KEYS: ReadonlySet<string> = new Set(ORDER_CUSTOMERS.map((c) => c.key));

export function isOrderCustomerKey(value: string): value is OrderCustomerKey {
  return CUSTOMER_KEYS.has(value);
}

/** One regular (`byCustomer.<key>`). */
export interface RegularRecord {
  /** Satisfaction 0..`REGULAR_SATISFACTION_MAX`. */
  sat: number;
  /** Board orders of this regular served (the version number of the record). */
  served: number;
  /** Milestones reached (1..4), ascending: the milestone bonus ledger. */
  ms: readonly number[];
  /** Requests completed. */
  req: number;
  /** The `boardServed` value from which this regular may ask again. */
  reqAt: number;
}

/** A こだわり注文 in progress, tied to a board order (its condition lives on that order). */
export interface KodawariRequestRecord {
  kind: "KODAWARI";
  id: string;
  customer: OrderCustomerKey;
  orderId: string;
  line: number;
}

/** A request of a kind this build does not know: kept verbatim (never interpreted, never dropped). */
export interface ForeignRequestRecord {
  kind: "FOREIGN";
  id: string;
  raw: Readonly<Record<string, unknown>>;
}

export type RegularRequestRecord = KodawariRequestRecord | ForeignRequestRecord;

export interface RegularsSaveState {
  byCustomer: Readonly<Partial<Record<OrderCustomerKey, RegularRecord>>>;
  boardServed: number;
  declineAt: number;
  reqGapAt: number;
  requests: readonly RegularRequestRecord[];
  nextRequestSeq: number;
}

export const EMPTY_REGULARS_SAVE: RegularsSaveState = Object.freeze({
  byCustomer: Object.freeze({}),
  boardServed: 0,
  declineAt: 0,
  reqGapAt: 0,
  requests: Object.freeze([]) as readonly RegularRequestRecord[],
  nextRequestSeq: 1,
});

const ROOT_KEYS: ReadonlySet<string> = new Set([
  "v",
  "byCustomer",
  "boardServed",
  "declineAt",
  "reqGapAt",
  "requests",
  "nextRequestSeq",
]);
const RECORD_KEYS: ReadonlySet<string> = new Set(["sat", "served", "ms", "req", "reqAt"]);

// ---------------------------------------------------------------------------------------------
// Read
// ---------------------------------------------------------------------------------------------

function sanitizeRecord(raw: unknown): RegularRecord | null {
  if (!isPlainObject(raw)) return null;
  if (typeof raw.sat !== "number" || !Number.isInteger(raw.sat)) return null;
  if (!isNonNegativeInteger(raw.served)) return null;
  // The milestone ledger is the "bonus paid" record: a record whose ledger cannot be read is left out whole rather than read
  // as "nothing paid".
  if (raw.ms !== undefined && !Array.isArray(raw.ms)) return null;
  const ms: number[] = [];
  for (const m of (raw.ms as unknown[] | undefined) ?? []) {
    if (typeof m === "number" && Number.isInteger(m) && m >= 1 && m <= REGULAR_MILESTONE_COUNT && !ms.includes(m)) ms.push(m);
  }
  ms.sort((a, b) => a - b);
  return {
    sat: Math.min(REGULAR_SATISFACTION_MAX, Math.max(0, raw.sat)),
    served: raw.served,
    ms,
    req: nonNegativeIntegerOr(raw.req, 0),
    reqAt: nonNegativeIntegerOr(raw.reqAt, 0),
  };
}

function sanitizeRequest(raw: unknown): RegularRequestRecord | null {
  if (!isPlainObject(raw) || typeof raw.id !== "string" || !REQUEST_ID_PATTERN.test(raw.id)) return null;
  if (typeof raw.kind !== "string" || !REQUEST_KIND_PATTERN.test(raw.kind)) return null;
  if (raw.kind === "KODAWARI") {
    if (typeof raw.customer !== "string" || !isOrderCustomerKey(raw.customer)) return null;
    if (typeof raw.orderId !== "string" || !BOARD_ORDER_ID_PATTERN.test(raw.orderId)) return null;
    if (!isNonNegativeInteger(raw.line) || raw.line > MAX_STORED_LINE_INDEX) return null;
    return { kind: "KODAWARI", id: raw.id, customer: raw.customer, orderId: raw.orderId, line: raw.line };
  }
  // Another kind (NEW_RECIPE is reserved for the release): kept as stored, bounded.
  let size: number;
  try {
    size = JSON.stringify(raw).length;
  } catch {
    return null;
  }
  if (size > MAX_FOREIGN_REQUEST_CHARS) return null;
  return { kind: "FOREIGN", id: raw.id, raw: { ...raw } };
}

function requestSeq(id: string): number {
  return Number(REQUEST_ID_PATTERN.exec(id)?.[1] ?? 0);
}

/** The stored `regulars` value as this build reads it, with what happened to it. Never throws. */
export function readRegularsSave(raw: unknown): { state: RegularsSaveState | undefined; report: M2ItemReadReport } {
  if (raw === undefined) return { state: undefined, report: ABSENT_REPORT };
  if (isNewerVersion(raw, REGULARS_SAVE_VERSION)) return { state: undefined, report: { status: "newer-version", droppedEntries: 0 } };
  if (!isPlainObject(raw) || raw.v !== REGULARS_SAVE_VERSION) return { state: undefined, report: { status: "unreadable", droppedEntries: 0 } };
  let dropped = 0;

  const byCustomer: Partial<Record<OrderCustomerKey, RegularRecord>> = {};
  if (isPlainObject(raw.byCustomer)) {
    for (const [key, value] of Object.entries(raw.byCustomer)) {
      const record = isOrderCustomerKey(key) ? sanitizeRecord(value) : null;
      if (record && isOrderCustomerKey(key)) byCustomer[key] = record;
      else dropped += 1;
    }
  } else if (raw.byCustomer !== undefined) {
    dropped += 1;
  }

  const requests: RegularRequestRecord[] = [];
  if (Array.isArray(raw.requests)) {
    for (const entry of raw.requests.slice(0, MAX_STORED_REGULAR_REQUESTS)) {
      const request = sanitizeRequest(entry);
      const duplicate =
        request !== null &&
        requests.some(
          (r) => r.id === request.id || (r.kind === "KODAWARI" && request.kind === "KODAWARI" && r.orderId === request.orderId),
        );
      if (request && !duplicate) requests.push(request);
      else dropped += 1;
    }
    dropped += Math.max(0, raw.requests.length - MAX_STORED_REGULAR_REQUESTS);
  } else if (raw.requests !== undefined) {
    dropped += 1;
  }

  const servedSum = Object.values(byCustomer).reduce((sum, r) => sum + (r?.served ?? 0), 0);
  const maxSeq = requests.reduce((max, r) => Math.max(max, requestSeq(r.id)), 0);
  const clock = (value: unknown, fallback: number) => {
    if (value === undefined) return fallback;
    if (isNonNegativeInteger(value)) return value;
    dropped += 1;
    return fallback;
  };
  const boardServed = Math.max(clock(raw.boardServed, servedSum), servedSum);
  const storedSeq = raw.nextRequestSeq;
  const storedSeqValid = typeof storedSeq === "number" && Number.isInteger(storedSeq) && storedSeq >= 1;
  if (storedSeq !== undefined && !storedSeqValid) dropped += 1;
  const nextRequestSeq = storedSeqValid ? Math.max(storedSeq, maxSeq + 1) : maxSeq + 1;

  return {
    state: {
      byCustomer,
      boardServed,
      declineAt: clock(raw.declineAt, 0),
      reqGapAt: clock(raw.reqGapAt, 0),
      requests,
      nextRequestSeq,
    },
    report: { status: "read", droppedEntries: dropped },
  };
}

// ---------------------------------------------------------------------------------------------
// Merge / compare
// ---------------------------------------------------------------------------------------------

export function isDefaultRegularsSave(state: RegularsSaveState): boolean {
  return (
    Object.keys(state.byCustomer).length === 0 &&
    state.boardServed === 0 &&
    state.declineAt === 0 &&
    state.reqGapAt === 0 &&
    state.requests.length === 0 &&
    state.nextRequestSeq === 1
  );
}

function unionMilestones(a: readonly number[], b: readonly number[]): number[] {
  return [...new Set([...a, ...b])].sort((x, y) => x - y);
}

/** §3.1 案 C: the record with the larger `served` wins whole (ties: larger `sat`, then `base`); `ms` union; `req` / `reqAt` max. */
export function mergeRegularRecord(base: RegularRecord, more: RegularRecord): RegularRecord {
  const winner = more.served > base.served || (more.served === base.served && more.sat > base.sat) ? more : base;
  return {
    sat: winner.sat,
    served: winner.served,
    ms: unionMilestones(base.ms, more.ms),
    req: Math.max(base.req, more.req),
    reqAt: Math.max(base.reqAt, more.reqAt),
  };
}

/**
 * The merge of two states. `base` is the one already stored; `more` is the snapshot, whose `requests` list wins (the list
 * follows the board, which is latest-wins). Idempotent; commutative except for `requests` (by design).
 */
export function mergeRegularsSave(base: RegularsSaveState, more: RegularsSaveState): RegularsSaveState {
  const byCustomer: Partial<Record<OrderCustomerKey, RegularRecord>> = {};
  for (const c of ORDER_CUSTOMERS) {
    const a = base.byCustomer[c.key];
    const b = more.byCustomer[c.key];
    if (a && b) byCustomer[c.key] = mergeRegularRecord(a, b);
    else if (a || b) byCustomer[c.key] = (a ?? b)!;
  }
  const maxSeq = more.requests.reduce((max, r) => Math.max(max, requestSeq(r.id)), 0);
  return {
    byCustomer,
    boardServed: Math.max(base.boardServed, more.boardServed),
    declineAt: Math.max(base.declineAt, more.declineAt),
    reqGapAt: Math.max(base.reqGapAt, more.reqGapAt),
    requests: more.requests,
    nextRequestSeq: Math.max(base.nextRequestSeq, more.nextRequestSeq, maxSeq + 1),
  };
}

function sameRecord(a: RegularRecord | undefined, b: RegularRecord | undefined): boolean {
  if (!a || !b) return a === b;
  return (
    a.sat === b.sat &&
    a.served === b.served &&
    a.req === b.req &&
    a.reqAt === b.reqAt &&
    a.ms.length === b.ms.length &&
    a.ms.every((m, i) => b.ms[i] === m)
  );
}

export function sameRegularsSave(a: RegularsSaveState | undefined, b: RegularsSaveState | undefined): boolean {
  if (!a || !b) return a === b;
  return (
    ORDER_CUSTOMERS.every((c) => sameRecord(a.byCustomer[c.key], b.byCustomer[c.key])) &&
    a.boardServed === b.boardServed &&
    a.declineAt === b.declineAt &&
    a.reqGapAt === b.reqGapAt &&
    a.nextRequestSeq === b.nextRequestSeq &&
    JSON.stringify(a.requests.map(serializeRequest)) === JSON.stringify(b.requests.map(serializeRequest))
  );
}

// ---------------------------------------------------------------------------------------------
// Write
// ---------------------------------------------------------------------------------------------

function serializeRequest(request: RegularRequestRecord): Record<string, unknown> {
  if (request.kind === "FOREIGN") return { ...request.raw };
  return { id: request.id, kind: "KODAWARI", customer: request.customer, orderId: request.orderId, line: request.line };
}

function serializeRecord(record: RegularRecord): Record<string, unknown> {
  return { sat: record.sat, served: record.served, ms: [...record.ms], req: record.req, reqAt: record.reqAt };
}

/** The stored form of a state (key order fixed, so equal states serialize equally). */
export function serializeRegularsSave(state: RegularsSaveState): Record<string, unknown> {
  const byCustomer: Record<string, unknown> = {};
  for (const c of ORDER_CUSTOMERS) {
    const record = state.byCustomer[c.key];
    if (record) byCustomer[c.key] = serializeRecord(record);
  }
  return {
    v: REGULARS_SAVE_VERSION,
    byCustomer,
    boardServed: state.boardServed,
    declineAt: state.declineAt,
    reqGapAt: state.reqGapAt,
    requests: state.requests.map(serializeRequest),
    nextRequestSeq: state.nextRequestSeq,
  };
}

/**
 * What a write stores under `regulars` (`undefined` = write no key), given this build's state and what storage holds now:
 * - our state is absent or the default: storage keeps what it holds, verbatim;
 * - storage holds a newer build's version: kept verbatim (never overwritten);
 * - storage holds a readable object of this version: merged into it, its unknown sub-keys and well-formed unknown customer
 *   keys (and their unknown sub-keys) kept;
 * - otherwise (nothing, or a value this build cannot read): our state is written.
 */
export function regularsForWrite(next: RegularsSaveState | undefined, stored: unknown): unknown {
  if (next === undefined || isDefaultRegularsSave(next)) return stored;
  if (isNewerVersion(stored, REGULARS_SAVE_VERSION)) return stored;
  const read = readRegularsSave(stored);
  if (!read.state || !isPlainObject(stored)) return serializeRegularsSave(next);
  const merged = serializeRegularsSave(mergeRegularsSave(read.state, next));
  const storedCustomers = isPlainObject(stored.byCustomer) ? stored.byCustomer : {};
  const byCustomer: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(storedCustomers)) {
    // A well-formed key this build does not know (a later cast member): kept as stored.
    if (!isOrderCustomerKey(key) && SAVE_ID_PATTERN.test(key) && key !== "__proto__") byCustomer[key] = value;
  }
  for (const [key, value] of Object.entries(merged.byCustomer as Record<string, Record<string, unknown>>)) {
    const storedRecord = storedCustomers[key];
    byCustomer[key] = isPlainObject(storedRecord) ? { ...foreignSubKeys(storedRecord, RECORD_KEYS), ...value } : value;
  }
  return { ...foreignSubKeys(stored, ROOT_KEYS), ...merged, byCustomer };
}

/** Normalizes an in-memory state through its stored form (a snapshot is never trusted as typed). */
export function normalizeRegularsSave(state: RegularsSaveState): RegularsSaveState {
  return readRegularsSave(serializeRegularsSave(state)).state ?? EMPTY_REGULARS_SAVE;
}
