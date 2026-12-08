import { DISCOVERY_LADDER, type DiscoveryLadder } from "../../data/discoveryLadder";
import { getIngredient } from "../../data/ingredients";
import { LATE_ENTITLEMENT_FLOORS } from "../../data/lateCatalog";
import { countsTowardLadder as recipeCountsTowardLadder } from "../../data/recipes";
import { discoveredRecipeCount, resolveMaterialUnlocks } from "../discoveryLadder";
import { totalStars } from "../mastery";
import type { DexState } from "../../state/dex";
import type { ShopEntitlementResult } from "../../state/materialEntitlement";

/**
 * TEST SUPPORT ONLY (Phase 5 PR-3 S3). The discovered-count ladder entitlement that production used before the shop model
 * (the union of the persisted ledger, every owned finite material and the ladder materials reached at the Dex discovered
 * count). Production no longer calls it (the shop model's `resolveShopModelEntitlement` is the only entitlement); it is kept
 * here as the fixture builder many persistence / catalog tests use to derive a ladder-consistent shop ledger.
 */

function isFiniteMaterial(id: string): boolean {
  return !!getIngredient(id)?.unlockCondition;
}

/**
 * The ladder's own input from play: how many discovered recipes advance the ladder (`countsTowardLadder`,
 * so a `ladderCredit: false` recipe is not counted). Cooking Techniques TQ-1D (OD-TQ1D-2): the technique
 * affordance reads the Dex through this one bridge, so it can never open earlier than the ladder step its
 * recipe is derived from.
 */
export function creditedDiscoveredCount(
  dex: DexState,
  countsTowardLadder: (recipeId: string) => boolean = recipeCountsTowardLadder,
): number {
  return discoveredRecipeCount(dex, countsTowardLadder);
}

export function resolveShopEntitlement(
  dex: DexState,
  ownedIngredientIds: readonly string[],
  unlockedForShopIngredientIds: readonly string[],
  ladder: DiscoveryLadder = DISCOVERY_LADDER,
  countsTowardLadder: (recipeId: string) => boolean = recipeCountsTowardLadder,
): ShopEntitlementResult {
  const discoveredCount = discoveredRecipeCount(dex, countsTowardLadder);
  const resolved = resolveMaterialUnlocks({
    ladder,
    discoveredCount,
    // Batch 6 starGate: derived from the Dex BEST stars every call (no new save field, nothing
    // spent), so an existing save is evaluated retroactively and the union below never re-locks.
    totalStars: totalStars(dex),
    alreadyUnlockedMaterialIds: [
      ...unlockedForShopIngredientIds,
      ...ownedIngredientIds.filter(isFiniteMaterial),
    ],
  });
  // Compatibility floor for late materials (see LATE_ENTITLEMENT_FLOORS): only ids the given ladder actually sells, so an OFF / custom ladder is untouched.
  const floored = Object.entries(LATE_ENTITLEMENT_FLOORS)
    .filter(([id, floor]) => discoveredCount >= floor && ladder.steps.some((s) => s.ingredientIds.includes(id)) && !resolved.unlockedMaterialIds.includes(id))
    .map(([id]) => id);
  const unlockedMaterialIds = [...resolved.unlockedMaterialIds, ...floored];
  const newlyUnlockedMaterialIds = [...resolved.newlyUnlockedMaterialIds, ...floored];
  const unchanged =
    unlockedMaterialIds.length === unlockedForShopIngredientIds.length &&
    unlockedMaterialIds.every((id, i) => id === unlockedForShopIngredientIds[i]);
  return {
    unlockedForShopIngredientIds: unchanged ? unlockedForShopIngredientIds : unlockedMaterialIds,
    newlyUnlockedMaterialIds,
  };
}

