/**
 * Phase 5 (Q11, Issue #901): test support for "is it reached yet?" under the shop model. A material is reached at the reputation the
 * source itself gives it (`materialOpenReputationOf`: its stage's floor, or a later mid-stage arrival), so a technique target is
 * reached at the highest of its items' -- the boundary the technique tests take instead of the legacy ladder step.
 */
import { EMPTY_SHOP_PROGRESS, type ShopProgressState } from "../progression/shopProgress";
import { isReputationTableComplete, REPUTATION_TABLE, type CompleteReputationTable } from "../progression/reputationTable";
import { activeShopCatalog, materialOpenReputationOf } from "../progression/shopProgression";

export function productionReputationTable(): CompleteReputationTable {
  if (!isReputationTableComplete(REPUTATION_TABLE)) throw new Error("REPUTATION_TABLE is incomplete");
  return REPUTATION_TABLE;
}

/** A shop progress at `reputation` (nothing else granted). */
export function shopAt(reputation: number): ShopProgressState {
  return { ...EMPTY_SHOP_PROGRESS, reputation };
}

/** The reputation from which every one of `items` is reached under the shop model; `null` if one of them never is. */
export function openReputationOfItems(items: readonly string[]): number | null {
  let open = 0;
  for (const id of items) {
    const at = materialOpenReputationOf(id, productionReputationTable(), activeShopCatalog());
    if (at === null) return null;
    open = Math.max(open, at);
  }
  return open;
}
