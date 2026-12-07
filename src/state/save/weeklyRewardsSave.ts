/**
 * Lunch Rush weekly ranking rewards (Issue #1080 P2; design docs/design/TETO_LUNCH-RUSH-WEEKLY-REWARDS_1.0_DESIGN_2026-12-07.md
 * §3.4, Owner decision R-11): the `weeklyRewards` item -- which finished weeks this save has already been paid for, and the newest
 * finished week the server was asked about.
 *
 * Top-level key `weeklyRewards` of `teto-pizza-save-v1` (save v2, no schema bump), written the way the M2 items are
 * (./m2SaveCommon.ts, ./shopGrowthSave.ts): OPTIONAL, fail-soft, a default state writes nothing, a newer build's version is read as
 * absent and never overwritten, unknown sub-keys are kept. Every value is MONOTONIC (union / max), so an older snapshot never lowers it.
 *
 * - `claimed`: period id (`weekly_YYYY-Www`) -> `{ rank, pitz }`. The marker that makes a week pay once (R-3's save-side guard).
 *   Read: a marker whose key is not a period id, whose rank is not 1..10 or whose pitz is not a positive whole amount up to the
 *   table's top prize is left out on its own. The amount is NOT checked against today's table: it is what the server paid at the time,
 *   and a later table must not turn an old marker unreadable (the server would return that week again and it would pay twice).
 * - `checkedThrough`: the newest finished week the server answered for (even a week that paid nothing), so the client asks again only
 *   when a newer week has finished.
 * - Merge: `claimed` a union where the stored marker stays; `checkedThrough` the larger period id (string order is time order).
 *   Only the newest `MAX_STORED_WEEKLY_MARKERS` (12) markers are kept -- three times the four-week claim window, so a pruned week can no
 *   longer be returned by the server.
 */
import {
  WEEKLY_PERIOD_ID_PATTERN,
  WEEKLY_REWARD_CLAIM_WINDOW,
  WEEKLY_REWARD_MAX_PITZ,
  WEEKLY_REWARD_MAX_RANK,
} from "../../shared/lunchRushWeeklyRewards";
import { ABSENT_REPORT, foreignSubKeys, isNewerVersion, isPlainObject, type M2ItemReadReport } from "./m2SaveCommon";

export const WEEKLY_REWARDS_SAVE_KEY = "weeklyRewards";
export const WEEKLY_REWARDS_SAVE_VERSION = 1;
export const MAX_STORED_WEEKLY_MARKERS = WEEKLY_REWARD_CLAIM_WINDOW * 3;

export interface WeeklyRewardMarker {
  rank: number;
  pitz: number;
}

export interface WeeklyRewardsSaveState {
  /** The newest finished week (`weekly_YYYY-Www`) the server answered for. Absent until the first answer. */
  checkedThrough?: string;
  /** Period id -> what that week paid. */
  claimed: Readonly<Record<string, WeeklyRewardMarker>>;
}

export const DEFAULT_WEEKLY_REWARDS_SAVE: WeeklyRewardsSaveState = Object.freeze({ claimed: Object.freeze({}) });

const ROOT_KEYS: ReadonlySet<string> = new Set(["v", "checkedThrough", "claimed"]);

function isPeriodId(value: unknown): value is string {
  return typeof value === "string" && WEEKLY_PERIOD_ID_PATTERN.test(value);
}

function isMarker(value: unknown): value is WeeklyRewardMarker {
  if (!isPlainObject(value)) return false;
  const { rank, pitz } = value;
  return (
    typeof rank === "number" &&
    Number.isInteger(rank) &&
    rank >= 1 &&
    rank <= WEEKLY_REWARD_MAX_RANK &&
    typeof pitz === "number" &&
    Number.isInteger(pitz) &&
    pitz >= 1 &&
    pitz <= WEEKLY_REWARD_MAX_PITZ
  );
}

/** Period ids in time order (zero-padded `YYYY-Www`: string order is time order), then only the newest `MAX_STORED_WEEKLY_MARKERS`. */
function sortedPruned(claimed: Readonly<Record<string, WeeklyRewardMarker>>): Record<string, WeeklyRewardMarker> {
  const keys = Object.keys(claimed).sort().slice(-MAX_STORED_WEEKLY_MARKERS);
  const out: Record<string, WeeklyRewardMarker> = {};
  for (const key of keys) out[key] = { rank: claimed[key].rank, pitz: claimed[key].pitz };
  return out;
}

export function readWeeklyRewardsSave(raw: unknown): { state: WeeklyRewardsSaveState | undefined; report: M2ItemReadReport } {
  if (raw === undefined) return { state: undefined, report: ABSENT_REPORT };
  if (isNewerVersion(raw, WEEKLY_REWARDS_SAVE_VERSION)) return { state: undefined, report: { status: "newer-version", droppedEntries: 0 } };
  if (!isPlainObject(raw) || raw.v !== WEEKLY_REWARDS_SAVE_VERSION) return { state: undefined, report: { status: "unreadable", droppedEntries: 0 } };

  let dropped = 0;
  let checkedThrough: string | undefined;
  if (raw.checkedThrough !== undefined) {
    if (isPeriodId(raw.checkedThrough)) checkedThrough = raw.checkedThrough;
    else dropped += 1;
  }

  const claimed: Record<string, WeeklyRewardMarker> = {};
  if (isPlainObject(raw.claimed)) {
    for (const [periodId, marker] of Object.entries(raw.claimed)) {
      if (isPeriodId(periodId) && isMarker(marker)) claimed[periodId] = marker;
      else dropped += 1;
    }
  } else if (raw.claimed !== undefined) {
    dropped += 1;
  }

  return {
    state: { ...(checkedThrough === undefined ? {} : { checkedThrough }), claimed: sortedPruned(claimed) },
    report: { status: "read", droppedEntries: dropped },
  };
}

export function isDefaultWeeklyRewardsSave(state: WeeklyRewardsSaveState): boolean {
  return state.checkedThrough === undefined && Object.keys(state.claimed).length === 0;
}

/** Union / max. `base` is the one already stored: its markers win on the same week. Idempotent and commutative in value. */
export function mergeWeeklyRewardsSave(base: WeeklyRewardsSaveState, more: WeeklyRewardsSaveState): WeeklyRewardsSaveState {
  const checkedThrough =
    base.checkedThrough === undefined ? more.checkedThrough : more.checkedThrough === undefined ? base.checkedThrough : base.checkedThrough >= more.checkedThrough ? base.checkedThrough : more.checkedThrough;
  return {
    ...(checkedThrough === undefined ? {} : { checkedThrough }),
    claimed: sortedPruned({ ...more.claimed, ...base.claimed }),
  };
}

export function sameWeeklyRewardsSave(a: WeeklyRewardsSaveState | undefined, b: WeeklyRewardsSaveState | undefined): boolean {
  if (!a || !b) return a === b;
  const claimedA = Object.entries(sortedPruned(a.claimed));
  const claimedB = Object.entries(sortedPruned(b.claimed));
  return (
    a.checkedThrough === b.checkedThrough &&
    claimedA.length === claimedB.length &&
    claimedA.every(([key, marker], i) => claimedB[i][0] === key && claimedB[i][1].rank === marker.rank && claimedB[i][1].pitz === marker.pitz)
  );
}

export function serializeWeeklyRewardsSave(state: WeeklyRewardsSaveState): Record<string, unknown> {
  return {
    v: WEEKLY_REWARDS_SAVE_VERSION,
    ...(state.checkedThrough === undefined ? {} : { checkedThrough: state.checkedThrough }),
    claimed: sortedPruned(state.claimed),
  };
}

/** What a write stores under `weeklyRewards` (`undefined` = write no key). Same rules as `shopGrowthForWrite`. */
export function weeklyRewardsForWrite(next: WeeklyRewardsSaveState | undefined, stored: unknown): unknown {
  if (next === undefined || isDefaultWeeklyRewardsSave(next)) return stored;
  if (isNewerVersion(stored, WEEKLY_REWARDS_SAVE_VERSION)) return stored;
  const read = readWeeklyRewardsSave(stored);
  if (!read.state || !isPlainObject(stored)) return serializeWeeklyRewardsSave(next);
  return { ...foreignSubKeys(stored, ROOT_KEYS), ...serializeWeeklyRewardsSave(mergeWeeklyRewardsSave(read.state, next)) };
}

export function normalizeWeeklyRewardsSave(state: WeeklyRewardsSaveState): WeeklyRewardsSaveState {
  return readWeeklyRewardsSave(serializeWeeklyRewardsSave(state)).state ?? DEFAULT_WEEKLY_REWARDS_SAVE;
}
