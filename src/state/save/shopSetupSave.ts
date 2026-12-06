/**
 * M2 セーブ形式 §4.4 (docs/design/TETO_SAVE-FORMAT_M2_DESIGN_2026-12-07.md): the `shopSetup` item -- the player's menu
 * selection (メニュー枠) and supply selection (仕入れ枠).
 *
 * Top-level key `shopSetup` of `teto-pizza-save-v1` (save v2, no schema bump). A selection grows AND shrinks, so it is not a
 * ledger: each selection carries a change number `rev` (+1 per change) and the merge keeps the selection with the larger
 * `rev` whole (ties: the stored one).
 *
 * What is stored is the player's INTENT: the ids as chosen (well-formed ids, once each, in the chosen order). Neither the
 * eligibility (on the menu / in the market) nor the slot count (it comes from the shop's scale, M-4, and is not stored) is
 * applied when reading or writing -- the game derives the effective selection at run time, so a temporary loss of
 * eligibility never erases the player's choice. M2-1: read, merged and written only; nothing in the game reads it yet.
 *
 * A selection that is absent means "automatic" (the shop-scale design decides what that picks).
 */
import {
  ABSENT_REPORT,
  foreignSubKeys,
  isNewerVersion,
  isNonNegativeInteger,
  isPlainObject,
  sameIds,
  wellFormedIds,
  type M2ItemReadReport,
} from "./m2SaveCommon";

export const SHOP_SETUP_SAVE_KEY = "shopSetup";
export const SHOP_SETUP_SAVE_VERSION = 1;
/** Bound on a stored selection (far above any slot count). */
export const MAX_STORED_SELECTION_IDS = 256;

export interface ShopSelection {
  /** The change number: +1 per change by the player. The larger one wins a merge. */
  rev: number;
  /** The chosen ids in the chosen order (recipe ids for the menu, ingredient ids for the supply). */
  ids: readonly string[];
}

export interface ShopSetupSaveState {
  /** メニュー枠. Absent = automatic. */
  menu?: ShopSelection;
  /** 仕入れ枠. Absent = automatic. */
  supply?: ShopSelection;
}

export const EMPTY_SHOP_SETUP_SAVE: ShopSetupSaveState = Object.freeze({});

const ROOT_KEYS: ReadonlySet<string> = new Set(["v", "menu", "supply"]);
/** The stored id field of each selection. */
const ID_FIELD = { menu: "recipeIds", supply: "ingredientIds" } as const;
type SelectionKey = keyof typeof ID_FIELD;
const SELECTION_KEYS: readonly SelectionKey[] = ["menu", "supply"];

function readSelection(raw: unknown, idField: string): { selection: ShopSelection | undefined; dropped: number } {
  if (raw === undefined) return { selection: undefined, dropped: 0 };
  if (!isPlainObject(raw) || !Array.isArray(raw[idField])) return { selection: undefined, dropped: 1 };
  const ids = wellFormedIds(raw[idField], MAX_STORED_SELECTION_IDS);
  const revValid = isNonNegativeInteger(raw.rev);
  return { selection: { rev: revValid ? (raw.rev as number) : 0, ids: ids.ids }, dropped: ids.dropped + (revValid ? 0 : 1) };
}

export function readShopSetupSave(raw: unknown): { state: ShopSetupSaveState | undefined; report: M2ItemReadReport } {
  if (raw === undefined) return { state: undefined, report: ABSENT_REPORT };
  if (isNewerVersion(raw, SHOP_SETUP_SAVE_VERSION)) return { state: undefined, report: { status: "newer-version", droppedEntries: 0 } };
  if (!isPlainObject(raw) || raw.v !== SHOP_SETUP_SAVE_VERSION) return { state: undefined, report: { status: "unreadable", droppedEntries: 0 } };
  let dropped = 0;
  const state: { menu?: ShopSelection; supply?: ShopSelection } = {};
  for (const key of SELECTION_KEYS) {
    const read = readSelection(raw[key], ID_FIELD[key]);
    dropped += read.dropped;
    if (read.selection) state[key] = read.selection;
  }
  return { state, report: { status: "read", droppedEntries: dropped } };
}

export function isDefaultShopSetupSave(state: ShopSetupSaveState): boolean {
  return state.menu === undefined && state.supply === undefined;
}

/** The selection with the larger `rev` (ties: `base`, the stored one). */
function mergeSelection(base: ShopSelection | undefined, more: ShopSelection | undefined): ShopSelection | undefined {
  if (!base) return more;
  if (!more) return base;
  return more.rev > base.rev ? more : base;
}

export function mergeShopSetupSave(base: ShopSetupSaveState, more: ShopSetupSaveState): ShopSetupSaveState {
  const out: { menu?: ShopSelection; supply?: ShopSelection } = {};
  for (const key of SELECTION_KEYS) {
    const merged = mergeSelection(base[key], more[key]);
    if (merged) out[key] = merged;
  }
  return out;
}

function sameSelection(a: ShopSelection | undefined, b: ShopSelection | undefined): boolean {
  if (!a || !b) return a === b;
  return a.rev === b.rev && sameIds(a.ids, b.ids);
}

export function sameShopSetupSave(a: ShopSetupSaveState | undefined, b: ShopSetupSaveState | undefined): boolean {
  if (!a || !b) return a === b;
  return sameSelection(a.menu, b.menu) && sameSelection(a.supply, b.supply);
}

export function serializeShopSetupSave(state: ShopSetupSaveState): Record<string, unknown> {
  const out: Record<string, unknown> = { v: SHOP_SETUP_SAVE_VERSION };
  for (const key of SELECTION_KEYS) {
    const selection = state[key];
    if (selection) out[key] = { rev: selection.rev, [ID_FIELD[key]]: [...selection.ids] };
  }
  return out;
}

/** What a write stores under `shopSetup` (`undefined` = write no key). Same rules as the other M2 items. */
export function shopSetupForWrite(next: ShopSetupSaveState | undefined, stored: unknown): unknown {
  if (next === undefined || isDefaultShopSetupSave(next)) return stored;
  if (isNewerVersion(stored, SHOP_SETUP_SAVE_VERSION)) return stored;
  const read = readShopSetupSave(stored);
  if (!read.state || !isPlainObject(stored)) return serializeShopSetupSave(next);
  const merged = serializeShopSetupSave(mergeShopSetupSave(read.state, next));
  // Each selection's unknown sub-keys stay when the stored selection is the one kept.
  const out: Record<string, unknown> = { ...foreignSubKeys(stored, ROOT_KEYS), ...merged };
  for (const key of SELECTION_KEYS) {
    const storedSelection = stored[key];
    const value = merged[key] as Record<string, unknown> | undefined;
    if (value && isPlainObject(storedSelection)) {
      out[key] = { ...foreignSubKeys(storedSelection, new Set(["rev", ID_FIELD[key]])), ...value };
    }
  }
  return out;
}

export function normalizeShopSetupSave(state: ShopSetupSaveState): ShopSetupSaveState {
  return readShopSetupSave(serializeShopSetupSave(state)).state ?? EMPTY_SHOP_SETUP_SAVE;
}
