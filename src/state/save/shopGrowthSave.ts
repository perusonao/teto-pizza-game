/**
 * M2 セーブ形式 §4.2 (docs/design/TETO_SAVE-FORMAT_M2_DESIGN_2026-12-07.md): the `shopGrowth` item -- the rank reached, the
 * expansion-fee ledger and the two records Issue #1002 needs (the recipes served as normal orders, the most pizzas served in
 * one Lunch Rush).
 *
 * Top-level key `shopGrowth` of `teto-pizza-save-v1` (save v2, no schema bump). Every value is MONOTONIC: the merge is max and
 * union only. M2-1: read, merged and written only; nothing in the game reads or changes it yet (M2-2 adds the migration
 * seed and the records, M2-3 the expansion commit).
 *
 * - Read (fail-soft): absent / not an object / an unknown `v` / a `rank` outside 1..6 -> absent. A newer build's `v` is read
 *   as absent and never overwritten. A broken paid row or id is left out on its own.
 * - Merge: `rank` max, `seededRank` max, `expansionsPaid` a per-rank union where the stored amount stays (the first payment is
 *   the true one), `servedOrderRecipeIds` a union (stored order first), `lunchRushBestServed` max.
 * - `servedOrderRecipeIds` keeps every well-formed id, a recipe this build does not know included (forward compatibility);
 *   gameplay reads it through `knownServedOrderRecipeIds`.
 * - Write: the default state (rank 1, nothing else) writes nothing; a stored object of this version is merged into, its unknown
 *   sub-keys kept.
 * - #1002 PR-A (docs/design/TETO_RANK-UP-CONDITIONS_1.0_DESIGN_2026-12-09.md §5.2 / §5.4): `promotionCutover`, the mark that the
 *   save has entered #1002's promotion (a positive integer; 1 is the only meaning today). Optional sub-key (`v` stays 1); a broken
 *   value reads as absent and counts as one dropped entry; the merge is max; a state carrying it is never the default (a save at
 *   rank 1 with the mark is written, so the mark is never lost).
 */
import {
  ABSENT_REPORT,
  foreignSubKeys,
  isNewerVersion,
  isNonNegativeInteger,
  isPlainObject,
  sameIds,
  unionIds,
  wellFormedIds,
  type M2ItemReadReport,
} from "./m2SaveCommon";

export const SHOP_GROWTH_SAVE_KEY = "shopGrowth";
export const SHOP_GROWTH_SAVE_VERSION = 1;
/** The title ladder's levels (`SHOP_RANKS` in ../../logic/progression/shopRank.ts): 1 見習い .. 6 匠. */
export const SHOP_GROWTH_MIN_RANK = 1;
export const SHOP_GROWTH_MAX_RANK = 6;
/** Bound on the stored id list (the catalog is far smaller). */
export const MAX_STORED_SERVED_ORDER_RECIPE_IDS = 512;

export interface ShopGrowthSaveState {
  /** The rank reached (1..6). Never lowered. */
  rank: number;
  /** The rank the migration put in (§6), when it did: ranks up to it were reached without the fee and the new conditions. */
  seededRank?: number;
  /** Rank level -> the expansion fee paid for it (Pitz). The ledger the promotion is idempotent on (§5). */
  expansionsPaid: Readonly<Record<string, number>>;
  /** Recipes served as normal orders (#1002 "注文の種類"). Well-formed ids, known or not. */
  servedOrderRecipeIds: readonly string[];
  /** The most pizzas served in one Lunch Rush that ended normally (#1002 "1 回で 8 枚"). */
  lunchRushBestServed: number;
  /** #1002 §5.4: the save has passed the one-time cutover to the promotion (no more raising to the reputation on load). */
  promotionCutover?: number;
}

export const DEFAULT_SHOP_GROWTH_SAVE: ShopGrowthSaveState = Object.freeze({
  rank: SHOP_GROWTH_MIN_RANK,
  expansionsPaid: Object.freeze({}),
  servedOrderRecipeIds: Object.freeze([]) as readonly string[],
  lunchRushBestServed: 0,
});

const ROOT_KEYS: ReadonlySet<string> = new Set(["v", "rank", "seededRank", "expansionsPaid", "servedOrderRecipeIds", "lunchRushBestServed", "promotionCutover"]);

function isRankLevel(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= SHOP_GROWTH_MIN_RANK && value <= SHOP_GROWTH_MAX_RANK;
}

/** Rank keys in ascending order, so equal ledgers serialize equally. */
function sortedPaid(paid: Readonly<Record<string, number>>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const key of Object.keys(paid).sort((a, b) => Number(a) - Number(b))) out[key] = paid[key];
  return out;
}

export function readShopGrowthSave(raw: unknown): { state: ShopGrowthSaveState | undefined; report: M2ItemReadReport } {
  if (raw === undefined) return { state: undefined, report: ABSENT_REPORT };
  if (isNewerVersion(raw, SHOP_GROWTH_SAVE_VERSION)) return { state: undefined, report: { status: "newer-version", droppedEntries: 0 } };
  if (!isPlainObject(raw) || raw.v !== SHOP_GROWTH_SAVE_VERSION || !isRankLevel(raw.rank)) {
    return { state: undefined, report: { status: "unreadable", droppedEntries: 0 } };
  }
  let dropped = 0;

  let seededRank: number | undefined;
  if (raw.seededRank !== undefined) {
    if (isRankLevel(raw.seededRank)) seededRank = raw.seededRank;
    else dropped += 1;
  }

  const paid: Record<string, number> = {};
  if (isPlainObject(raw.expansionsPaid)) {
    for (const [key, value] of Object.entries(raw.expansionsPaid)) {
      if (/^[1-9]$/.test(key) && isRankLevel(Number(key)) && isNonNegativeInteger(value)) paid[key] = value;
      else dropped += 1;
    }
  } else if (raw.expansionsPaid !== undefined) {
    dropped += 1;
  }

  const served = wellFormedIds(raw.servedOrderRecipeIds, MAX_STORED_SERVED_ORDER_RECIPE_IDS);
  dropped += served.dropped;

  let lunchRushBestServed = 0;
  if (raw.lunchRushBestServed !== undefined) {
    if (isNonNegativeInteger(raw.lunchRushBestServed)) lunchRushBestServed = raw.lunchRushBestServed;
    else dropped += 1;
  }

  let promotionCutover: number | undefined;
  if (raw.promotionCutover !== undefined) {
    if (isNonNegativeInteger(raw.promotionCutover) && raw.promotionCutover > 0) promotionCutover = raw.promotionCutover;
    else dropped += 1;
  }

  return {
    state: {
      rank: raw.rank,
      ...(seededRank === undefined ? {} : { seededRank }),
      expansionsPaid: sortedPaid(paid),
      servedOrderRecipeIds: served.ids,
      lunchRushBestServed,
      ...(promotionCutover === undefined ? {} : { promotionCutover }),
    },
    report: { status: "read", droppedEntries: dropped },
  };
}

export function isDefaultShopGrowthSave(state: ShopGrowthSaveState): boolean {
  return (
    state.rank === SHOP_GROWTH_MIN_RANK &&
    state.seededRank === undefined &&
    Object.keys(state.expansionsPaid).length === 0 &&
    state.servedOrderRecipeIds.length === 0 &&
    state.lunchRushBestServed === 0 &&
    state.promotionCutover === undefined
  );
}

/** Max / union. `base` is the one already stored: its paid amounts and id order come first. Idempotent and commutative in value. */
export function mergeShopGrowthSave(base: ShopGrowthSaveState, more: ShopGrowthSaveState): ShopGrowthSaveState {
  const seeded =
    base.seededRank === undefined ? more.seededRank : more.seededRank === undefined ? base.seededRank : Math.max(base.seededRank, more.seededRank);
  const cutover =
    base.promotionCutover === undefined
      ? more.promotionCutover
      : more.promotionCutover === undefined
        ? base.promotionCutover
        : Math.max(base.promotionCutover, more.promotionCutover);
  return {
    rank: Math.max(base.rank, more.rank),
    ...(seeded === undefined ? {} : { seededRank: seeded }),
    expansionsPaid: sortedPaid({ ...more.expansionsPaid, ...base.expansionsPaid }),
    servedOrderRecipeIds: unionIds(base.servedOrderRecipeIds, more.servedOrderRecipeIds).slice(0, MAX_STORED_SERVED_ORDER_RECIPE_IDS),
    lunchRushBestServed: Math.max(base.lunchRushBestServed, more.lunchRushBestServed),
    ...(cutover === undefined ? {} : { promotionCutover: cutover }),
  };
}

export function sameShopGrowthSave(a: ShopGrowthSaveState | undefined, b: ShopGrowthSaveState | undefined): boolean {
  if (!a || !b) return a === b;
  const paidA = Object.entries(sortedPaid(a.expansionsPaid));
  const paidB = Object.entries(sortedPaid(b.expansionsPaid));
  return (
    a.rank === b.rank &&
    a.seededRank === b.seededRank &&
    a.lunchRushBestServed === b.lunchRushBestServed &&
    a.promotionCutover === b.promotionCutover &&
    sameIds(a.servedOrderRecipeIds, b.servedOrderRecipeIds) &&
    paidA.length === paidB.length &&
    paidA.every(([k, v], i) => paidB[i][0] === k && paidB[i][1] === v)
  );
}

/** The known recipes among the served ones (what #1002's count reads once M2-2 wires it). */
export function knownServedOrderRecipeIds(state: ShopGrowthSaveState, isKnownRecipeId: (id: string) => boolean): string[] {
  return state.servedOrderRecipeIds.filter(isKnownRecipeId);
}

export function serializeShopGrowthSave(state: ShopGrowthSaveState): Record<string, unknown> {
  return {
    v: SHOP_GROWTH_SAVE_VERSION,
    rank: state.rank,
    ...(state.seededRank === undefined ? {} : { seededRank: state.seededRank }),
    expansionsPaid: sortedPaid(state.expansionsPaid),
    servedOrderRecipeIds: [...state.servedOrderRecipeIds],
    lunchRushBestServed: state.lunchRushBestServed,
    ...(state.promotionCutover === undefined ? {} : { promotionCutover: state.promotionCutover }),
  };
}

/** What a write stores under `shopGrowth` (`undefined` = write no key). Same rules as `regularsForWrite`. */
export function shopGrowthForWrite(next: ShopGrowthSaveState | undefined, stored: unknown): unknown {
  if (next === undefined || isDefaultShopGrowthSave(next)) return stored;
  if (isNewerVersion(stored, SHOP_GROWTH_SAVE_VERSION)) return stored;
  const read = readShopGrowthSave(stored);
  if (!read.state || !isPlainObject(stored)) return serializeShopGrowthSave(next);
  return { ...foreignSubKeys(stored, ROOT_KEYS), ...serializeShopGrowthSave(mergeShopGrowthSave(read.state, next)) };
}

export function normalizeShopGrowthSave(state: ShopGrowthSaveState): ShopGrowthSaveState {
  return readShopGrowthSave(serializeShopGrowthSave(state)).state ?? DEFAULT_SHOP_GROWTH_SAVE;
}
