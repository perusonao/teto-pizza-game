/**
 * #1002 PR-B (docs/design/TETO_RANK-UP-CONDITIONS_1.0_DESIGN_2026-12-09.md §3.3 / §8.1, R-6): the shop as the STAGE readers see it
 * -- for the call sites that hand a `shop` to a reader that uses it for the stages only (the Dex's locked stages and menu counts,
 * the dinner hint, the Pizza Select menu, the technique affordances). Once the promotion is active the stages follow the SAVED
 * rank; while it is off this is `state.shop` itself (N-5). Never written back: the raw reputation stays in `state.shop` for the
 * displays, the reputation gains and the save.
 */
import type { ShopProgressState } from "../logic/progression/shopProgress";
import { stageReputationFor, stageShopView } from "../logic/progression/stageReputation";
import { isShopPromotionActive } from "./save/shopGrowthRecords";
import type { ShopGrowthSaveState } from "./save/shopGrowthSave";

/** The highest reputation the stages read now (+Infinity while the promotion is off, or without a saved rank). */
export function stageCapOf(state: { shopGrowth?: ShopGrowthSaveState }): number {
  return stageReputationFor(Number.POSITIVE_INFINITY, state.shopGrowth?.rank, isShopPromotionActive());
}

export function stageShopOf(state: { shop: ShopProgressState; shopGrowth?: ShopGrowthSaveState }): ShopProgressState {
  return stageShopView(state.shop, state.shopGrowth, isShopPromotionActive());
}
