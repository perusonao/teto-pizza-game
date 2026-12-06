/**
 * M2-2 (docs/design/TETO_SAVE-FORMAT_M2_DESIGN_2026-12-07.md §4.3 / §6): the `shopGrowth` the game holds -- the migration seed
 * for a save without one, and the two records Issue #1002 needs. Pure functions; the reducer and the startup call them.
 *
 * - Migration (§6): a save whose `shopGrowth` is absent or unreadable starts from the rank its reputation holds
 *   (`rankForReputation`), recorded as `seededRank` too (ranks up to it were reached without the expansion fee and the new
 *   conditions: #1002 decision 5, "a rank is never lowered"). The ledger, the served set and the Lunch Rush best start empty / 0
 *   (I-5: never inferred from the Dex `timesMade` or `missionBest`). A reputation below 駆け出し gives the default state, which
 *   is never written. A newer build's `shopGrowth` is not read and the game holds none (nothing is recorded; the write keeps the
 *   stored value as it is).
 * - Records: a recipe served as a normal order joins `servedOrderRecipeIds`; a Lunch Rush that ended normally raises
 *   `lunchRushBestServed` to its serve count. Both are monotonic and return the SAME object when nothing changes, so a repeat
 *   never makes a new state (and the save effect sees no change).
 *
 * The rank shown to the player is still derived from the reputation (#1002's implementation switches it); nothing here changes
 * what the game shows or how it plays.
 */
import { rankForReputation } from "../../logic/progression/shopRank";
import { SAVE_ID_PATTERN } from "../saveIdGrammar";
import type { M2ItemReadReport } from "./m2SaveCommon";
import {
  DEFAULT_SHOP_GROWTH_SAVE,
  MAX_STORED_SERVED_ORDER_RECIPE_IDS,
  SHOP_GROWTH_MIN_RANK,
  type ShopGrowthSaveState,
} from "./shopGrowthSave";

/** §6: the migration value for a save without a readable `shopGrowth`, from its reputation. */
export function seededShopGrowth(reputation: number): ShopGrowthSaveState {
  const rank = rankForReputation(Number.isFinite(reputation) ? reputation : 0).level;
  return rank <= SHOP_GROWTH_MIN_RANK ? DEFAULT_SHOP_GROWTH_SAVE : { ...DEFAULT_SHOP_GROWTH_SAVE, rank, seededRank: rank };
}

/**
 * The `shopGrowth` the game starts from: the stored one when it was read, the §6 seed when it was absent or unreadable, and
 * none when a newer build wrote it (the game then records nothing, and every write puts the stored value back unchanged).
 */
export function startupShopGrowth(
  stored: ShopGrowthSaveState | undefined,
  status: M2ItemReadReport["status"],
  reputation: number,
): ShopGrowthSaveState | undefined {
  if (status === "newer-version") return undefined;
  if (stored) return stored;
  return seededShopGrowth(reputation);
}

/** §4.3: a recipe served as a normal order (a repeat, a malformed id or a full set changes nothing). */
export function recordServedOrderRecipe(state: ShopGrowthSaveState, recipeId: string): ShopGrowthSaveState {
  if (!SAVE_ID_PATTERN.test(recipeId) || state.servedOrderRecipeIds.includes(recipeId)) return state;
  if (state.servedOrderRecipeIds.length >= MAX_STORED_SERVED_ORDER_RECIPE_IDS) return state;
  return { ...state, servedOrderRecipeIds: [...state.servedOrderRecipeIds, recipeId] };
}

/** §4.3: the serve count of one Lunch Rush that ended normally (max; a lower or broken count changes nothing). */
export function recordLunchRushServed(state: ShopGrowthSaveState, servedCount: number): ShopGrowthSaveState {
  if (!Number.isInteger(servedCount) || servedCount <= state.lunchRushBestServed) return state;
  return { ...state, lunchRushBestServed: servedCount };
}
