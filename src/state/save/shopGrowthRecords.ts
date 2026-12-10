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
 * - Until #1002's promotion is active (Owner 2026-12-07, PR #1066 確認事項 1): EVERY load also raises a readable `rank` and
 *   `seededRank` to the rank the reputation holds (max, never lowered). While the rank is still shown from the reputation, this
 *   keeps the saved rank from falling behind what the player sees, so switching the display to the saved rank later never shows a
 *   lower rank (#1002 decision 5). Once the promotion is active (`SHOP_PROMOTION_ACTIVE`), only the one-time seed of §6 remains,
 *   plus 駆け出し (rank 1 -> 2 once the reputation reaches 15: M-12, ./shopExpansion.ts).
 * - Records: a recipe served as a normal order joins `servedOrderRecipeIds`; a Lunch Rush that ended normally raises
 *   `lunchRushBestServed` to its serve count. Both are monotonic and return the SAME object when nothing changes, so a repeat
 *   never makes a new state (and the save effect sees no change).
 *
 * - #1002 PR-A (docs/design/TETO_RANK-UP-CONDITIONS_1.0_DESIGN_2026-12-09.md §3.5 / §5.4, Owner R-9): the cutover mark
 *   `promotionCutover`. With the promotion active, a save WITHOUT the mark is raised to its reputation's rank ONCE and marked (so the
 *   switch never shows a lower rank: #1002 decision 5); a save WITH the mark is never raised again (only 駆け出し). The GUARD -- a
 *   marked save is not raised even while the promotion is off -- ships before the promotion is turned on, so rolling back to a
 *   build with the guard cannot promote a marked save without the conditions and the fee.
 *
 * The rank shown to the player is still derived from the reputation (#1002's implementation switches it); nothing here changes
 * what the game shows or how it plays.
 */
import { rankForReputation } from "../../logic/progression/shopRank";
import { SAVE_ID_PATTERN } from "../saveIdGrammar";
import type { M2ItemReadReport } from "./m2SaveCommon";
import { recordKakedashi } from "./shopExpansion";
import {
  DEFAULT_SHOP_GROWTH_SAVE,
  MAX_STORED_SERVED_ORDER_RECIPE_IDS,
  SHOP_GROWTH_MIN_RANK,
  type ShopGrowthSaveState,
} from "./shopGrowthSave";

/**
 * Whether #1002's promotion (the expansion fee and the new conditions, M2-3) decides the rank. #1002 PR-D (Owner 2026-12-10): on.
 * The rank above 駆け出し now comes only by the home's expansion; a save from before the switch is raised once to its reputation's
 * rank and marked (`promotionCutover`, design §5.4), and is never lowered. A build with this `false` (a rollback) still honours the
 * mark (the guard, PR-A): it never raises a marked save.
 */
export const SHOP_PROMOTION_ACTIVE = true;

let promotionOverride: boolean | null = null;

/**
 * #1002 PR-B: whether the promotion is active for this page load -- `SHOP_PROMOTION_ACTIVE`, or the Preview / DEV switch
 * (design §6.5, R-10; set by ../../preview/promotionPreview.ts, never in a production build). Every runtime reader (the startup,
 * the stage readers, the expansion commit) asks this, so the switch moves them together.
 */
export function isShopPromotionActive(): boolean {
  return promotionOverride ?? SHOP_PROMOTION_ACTIVE;
}

/** The Preview / DEV switch and the test seam (`null` = follow `SHOP_PROMOTION_ACTIVE`). */
export function setShopPromotionOverride(active: boolean | null): void {
  promotionOverride = active;
}

/** #1002 §5.2: the value of `promotionCutover` this build writes. */
export const PROMOTION_CUTOVER_MARK = 1;

/** Whether the save has passed #1002's one-time cutover. */
export function hasPromotionCutover(state: ShopGrowthSaveState): boolean {
  return state.promotionCutover !== undefined && state.promotionCutover >= PROMOTION_CUTOVER_MARK;
}

/** Marks the cutover (the SAME object when already marked). */
export function markPromotionCutover(state: ShopGrowthSaveState): ShopGrowthSaveState {
  return hasPromotionCutover(state) ? state : { ...state, promotionCutover: PROMOTION_CUTOVER_MARK };
}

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
  promotionActive: boolean = isShopPromotionActive(),
): ShopGrowthSaveState | undefined {
  if (status === "newer-version") return undefined;
  if (!stored) return promotionActive ? markPromotionCutover(seededShopGrowth(reputation)) : seededShopGrowth(reputation);
  // #1002 §5.4: a marked save follows the reputation only for 駆け出し (rank 1 -> 2), whether or not the promotion is active (the
  // guard). M2-3 / M-12.
  if (hasPromotionCutover(stored)) return recordKakedashi(stored, reputation);
  // Unmarked: raised to the reputation's rank -- on every load while the promotion is off (Owner 2026-12-07), once (with the mark)
  // when it is on.
  const raised = raiseShopGrowthToReputation(stored, reputation); // includes 駆け出し
  return promotionActive ? markPromotionCutover(raised) : raised;
}

/**
 * Owner 2026-12-07 (until #1002's promotion is active): a stored shop growth raised to the rank its reputation holds -- `rank` and
 * `seededRank` each to at least that rank (max; never lowered, a higher stored rank stays). Below 駆け出し nothing is added. Returns
 * the SAME object when nothing rises, so an up-to-date save makes no new state and no write; a second call is a no-op (idempotent).
 */
export function raiseShopGrowthToReputation(state: ShopGrowthSaveState, reputation: number): ShopGrowthSaveState {
  const reputationRank = seededShopGrowth(reputation).rank;
  if (reputationRank <= SHOP_GROWTH_MIN_RANK) return state;
  const rank = Math.max(state.rank, reputationRank);
  const seededRank = Math.max(state.seededRank ?? SHOP_GROWTH_MIN_RANK, reputationRank);
  if (rank === state.rank && seededRank === state.seededRank) return state;
  return { ...state, rank, seededRank };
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
