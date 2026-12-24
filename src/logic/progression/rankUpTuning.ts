/**
 * Issue #1002 PR-A (docs/design/TETO_RANK-UP-CONDITIONS_1.0_DESIGN_2026-12-09.md §4.1 / §7.1): the rank-up conditions besides the
 * reputation floor and the expansion fee -- one row per rank promoted TO. Constants only; `./rankUpConditions.ts` reads this table
 * and nothing else, so adjusting a value is a change here (and the gate test `rankUpTuning.gate.test.ts`, and the design's tables).
 *
 * Owner 2026-12-24: the 達人 Lunch Rush best went from 8 to 5 (a value change only; the saved shape is unchanged).
 *
 * Every value is PROVISIONAL (Issue #1002, Owner 2026-12-04): it is measured and adjusted with the shop-scale design (2027-01).
 * The other two places a rank-up value lives:
 * - the reputation floors: `SHOP_RANKS` (./shopRank.ts) -- 40 / 110 / 210 / 340;
 * - the expansion fees: `SHOP_EXPANSION_FEES` (../../state/save/shopExpansion.ts) -- 300 / 800 / 1,800 / 3,500.
 *
 * Owner decisions read here (2026-12-04 / 2026-12-09): key pizzas only for 一人前 and 匠 (K1), "on the menu" (R-3); kinds of
 * recipes served counted over the whole catalog (R-4); Dinner as the number of distinct missions cleared (R-5); the Lunch Rush as the
 * best single run (K3). 駆け出し (rank 2) has no row: it comes with the reputation alone (M2 M-12).
 *
 * Regulars (R-1 B, Owner 2026-12-09; design §4.3): 職人 = 2 regulars at 顔なじみ (milestone 1) or above, 達人 = 2 at 常連 (milestone 2)
 * or above, 匠 = 4 at 常連 or above. Any regular counts. The column exists only while the regulars are on (R-2 A): the check gets no
 * regulars input when `GameState.regulars` is absent and then makes no row (`./rankUpConditions.ts`). Added by #1002 PR-E.
 */
import type { RecipeId } from "../../data/recipes";

/** The ranks a condition row exists for (the ones bought with an expansion fee). */
export type RankUpTargetRank = 3 | 4 | 5 | 6;

export interface RankUpRequirement {
  targetRank: RankUpTargetRank;
  /** Every one of these recipes on the shop's menu (R-3). */
  keyPizzaRecipeIds?: readonly RecipeId[];
  /** Distinct adopted recipes served as normal orders, at least (K2 / R-4). */
  servedKinds?: number;
  /** Distinct special orders (Dinner missions) cleared, at least (R-5). */
  dinnerKindsCleared?: number;
  /** Most pizzas served in one Lunch Rush, at least (K3). */
  lunchRushBestServed?: number;
  /** Regulars whose reached milestone (`max(ms)`) is at least `milestone`, at least `count` of them (R-1 B / design §4.3). */
  regulars?: Readonly<{ milestone: 1 | 2; count: number }>;
}

export const RANK_UP_REQUIREMENTS: Readonly<Record<RankUpTargetRank, RankUpRequirement>> = Object.freeze({
  3: Object.freeze({ targetRank: 3, keyPizzaRecipeIds: Object.freeze(["bismarck", "funghi", "pepperoni"]) as readonly RecipeId[] }),
  4: Object.freeze({ targetRank: 4, dinnerKindsCleared: 1, servedKinds: 10, regulars: Object.freeze({ milestone: 1, count: 2 } as const) }),
  5: Object.freeze({ targetRank: 5, dinnerKindsCleared: 2, lunchRushBestServed: 5, regulars: Object.freeze({ milestone: 2, count: 2 } as const) }),
  6: Object.freeze({
    targetRank: 6,
    keyPizzaRecipeIds: Object.freeze(["flammkuchen", "shirasu-pizza"]) as readonly RecipeId[],
    servedKinds: 40,
    regulars: Object.freeze({ milestone: 2, count: 4 } as const),
  }),
}) as Readonly<Record<RankUpTargetRank, RankUpRequirement>>;

/** The row for promoting to `rank`, or null (見習い, 駆け出し, out of range). */
export function rankUpRequirementFor(rank: number): RankUpRequirement | null {
  return Object.prototype.hasOwnProperty.call(RANK_UP_REQUIREMENTS, rank) ? RANK_UP_REQUIREMENTS[rank as RankUpTargetRank] : null;
}
