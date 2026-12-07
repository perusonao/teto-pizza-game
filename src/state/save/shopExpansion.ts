/**
 * M2-3 (docs/design/TETO_SAVE-FORMAT_M2_DESIGN_2026-12-07.md §5 / §4.3 / §9 M-12): the shop expansion -- paying the expansion fee
 * and the promotion it buys -- and the automatic 駆け出し. Pure functions; the reducer (`EXPAND_SHOP`) and the verified commit
 * (`runShopExpansion` in ../shopExpansionCommit.ts) call them.
 *
 * - The fee table (§5.3): the rank promoted TO -> its fee. #1002's provisional numbers (300 / 800 / 1,800 / 3,500, Issue #1002 and
 *   the 2026-12-01 shop-expansion memo); they are adjusted with the shop-scale design (2027-01). The amount PAID is written to the
 *   ledger (`expansionsPaid`), so a later change of this table never changes a past payment.
 * - The target rank t (§5.1-2) is the stored rank + 1. 駆け出し (rank 2) is never bought: it has no fee and no condition (M-12), so
 *   a save at 見習い has no expansion to make.
 * - The idempotency key (§5, I-6) is t: a growth already at t or above, or with t in its ledger, is never charged again.
 * - M-12 (Owner 2026-12-07, per recommendation): 駆け出し is saved as rank 2. The first state in which the reputation reaches 15
 *   (`SHOP_RANKS`) writes `rank: 2` -- the same state step as the reputation, so the same save write. Only 1 -> 2: every rank above
 *   is reached through the expansion. No `seededRank` (the rank is reached by the game's own rule, not by the migration).
 *
 * #1002's remaining conditions (key pizzas, kinds of orders served, Dinner clears, the Lunch Rush best) are not decided down to the
 * data they read; the check takes them as `conditionsMet` (default: the reputation floor of t). See PR body "Owner 確認事項".
 */
import { rankForReputation, SHOP_RANKS } from "../../logic/progression/shopRank";
import { SHOP_GROWTH_MAX_RANK, SHOP_GROWTH_MIN_RANK, type ShopGrowthSaveState } from "./shopGrowthSave";

/** 駆け出し: reached with the reputation alone (M-12), never bought. */
export const KAKEDASHI_RANK = 2;

/** §5.3 / #1002 (provisional): the rank promoted to -> its expansion fee (Pitz). Every rank above 駆け出し has one. */
export const SHOP_EXPANSION_FEES: Readonly<Record<number, number>> = Object.freeze({ 3: 300, 4: 800, 5: 1800, 6: 3500 });

/** The fee of promoting to `rank`, or null for a rank that is never bought (見習い, 駆け出し, out of range). */
export function shopExpansionFee(rank: number): number | null {
  return Object.prototype.hasOwnProperty.call(SHOP_EXPANSION_FEES, rank) ? SHOP_EXPANSION_FEES[rank] : null;
}

/** §5.1-2: the rank the next expansion promotes to, or null (見習い: 駆け出し comes by itself; 匠: the top). */
export function nextExpansionRank(growth: ShopGrowthSaveState): number | null {
  if (growth.rank < KAKEDASHI_RANK || growth.rank >= SHOP_GROWTH_MAX_RANK) return null;
  return growth.rank + 1;
}

/** The idempotency key: whether the expansion to `targetRank` is already in this growth (reached, or paid). */
export function hasExpandedTo(growth: ShopGrowthSaveState, targetRank: number): boolean {
  return growth.rank >= targetRank || Object.prototype.hasOwnProperty.call(growth.expansionsPaid, String(targetRank));
}

/** The reputation `targetRank` is reached at (`SHOP_RANKS`). */
export function reputationFloorOf(targetRank: number): number {
  return SHOP_RANKS.find((rank) => rank.level === targetRank)?.floor ?? Number.POSITIVE_INFINITY;
}

/** What the expansion's condition check is given (a narrow view of the game state, so #1002 can add what it reads). */
export interface ShopExpansionInput {
  growth: ShopGrowthSaveState;
  reputation: number;
  pitzBalance: number;
}

/** #1002's conditions for promoting to `targetRank` (other than the fee). */
export type ShopExpansionConditions = (input: ShopExpansionInput, targetRank: number) => boolean;

/** The default (until #1002's conditions are implemented): the reputation floor of the target rank. */
export const reputationFloorReached: ShopExpansionConditions = (input, targetRank) => input.reputation >= reputationFloorOf(targetRank);

export type ShopExpansionCheck =
  | { ok: true; targetRank: number; fee: number }
  | { ok: false; reason: "no-next-rank" | "conditions" | "pitz"; targetRank: number | null; fee: number | null };

/** §5.1-2: whether the next expansion can be made now, and what it costs. */
export function checkShopExpansion(input: ShopExpansionInput, conditionsMet: ShopExpansionConditions = reputationFloorReached): ShopExpansionCheck {
  const targetRank = nextExpansionRank(input.growth);
  const fee = targetRank === null ? null : shopExpansionFee(targetRank);
  if (targetRank === null || fee === null || hasExpandedTo(input.growth, targetRank)) return { ok: false, reason: "no-next-rank", targetRank, fee };
  if (!conditionsMet(input, targetRank)) return { ok: false, reason: "conditions", targetRank, fee };
  if (!Number.isInteger(input.pitzBalance) || input.pitzBalance < fee) return { ok: false, reason: "pitz", targetRank, fee };
  return { ok: true, targetRank, fee };
}

/**
 * §5.1-3: the promotion to `targetRank` with its fee -- the rank and the ledger row. `null` when it cannot apply here (already
 * expanded to it: the idempotent no-op; not the next rank; no fee for it).
 */
export function expandShopGrowth(growth: ShopGrowthSaveState, targetRank: number): { growth: ShopGrowthSaveState; fee: number } | null {
  const fee = shopExpansionFee(targetRank);
  if (fee === null || hasExpandedTo(growth, targetRank) || nextExpansionRank(growth) !== targetRank) return null;
  return { growth: { ...growth, rank: targetRank, expansionsPaid: { ...growth.expansionsPaid, [String(targetRank)]: fee } }, fee };
}

/**
 * M-12: 駆け出し as rank 2, once the reputation reaches it. Returns the SAME object when nothing changes (any rank above 見習い,
 * or a reputation below 15), so it never makes a new state on its own.
 */
export function recordKakedashi(growth: ShopGrowthSaveState, reputation: number): ShopGrowthSaveState {
  if (growth.rank !== SHOP_GROWTH_MIN_RANK) return growth;
  if (rankForReputation(Number.isFinite(reputation) ? reputation : 0).level < KAKEDASHI_RANK) return growth;
  return { ...growth, rank: KAKEDASHI_RANK };
}

/**
 * The invariant of §4.2 (pinned by tests): every rank above `seededRank` (and above 駆け出し) up to `rank` that has a fee is in the
 * ledger -- no rank was reached without paying for it.
 */
export function unpaidExpansionRanks(growth: ShopGrowthSaveState): number[] {
  const free = Math.max(growth.seededRank ?? SHOP_GROWTH_MIN_RANK, KAKEDASHI_RANK);
  const unpaid: number[] = [];
  for (let rank = free + 1; rank <= growth.rank; rank += 1) {
    if (shopExpansionFee(rank) !== null && !Object.prototype.hasOwnProperty.call(growth.expansionsPaid, String(rank))) unpaid.push(rank);
  }
  return unpaid;
}
