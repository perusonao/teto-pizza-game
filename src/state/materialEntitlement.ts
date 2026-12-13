import { DISCOVERY_LADDER, type DiscoveryLadder } from "../data/discoveryLadder";
import { INGREDIENTS, getIngredient } from "../data/ingredients";
import { materialIdsOfSteps } from "../logic/discoveryLadder";
import { t } from "../i18n";

/**
 * Material entitlement helpers shared by the shop model (Phase 5 PR-3 S3: the discovered-count ladder entitlement
 * `resolveShopEntitlement` / `creditedDiscoveredCount` left production; test fixtures read them from
 * ../logic/testSupport/legacyLadderEntitlement.ts). The shop model's entitlement is `resolveShopModelEntitlement`
 * (../logic/progression/shopProgression.ts); it returns `ShopEntitlementResult`.
 */

export interface ShopEntitlementResult {
  unlockedForShopIngredientIds: readonly string[];
  /** Ladder materials this call unlocked that were not entitled before, in ladder order. */
  newlyUnlockedMaterialIds: readonly string[];
}

function isFiniteMaterial(id: string): boolean {
  return !!getIngredient(id)?.unlockCondition;
}

/** Transient NEW MATERIAL notice for the DISCOVERED screen (never persisted, reset every round,
 *  same lifecycle as `lastPitzCredit`). */
export interface MaterialUnlockNotice {
  /** Newly unlocked material ids, in ladder order -- never empty. */
  ingredientIds: readonly string[];
  /** Display names of `ingredientIds`, same order. ResultPanel renders each as its own
   *  non-breaking run so a name never splits across lines ("ベーコ/ン"). */
  namesJa: readonly string[];
  /** Plain-text form of the notice, e.g. `🆕 新しい材料が入荷：たまご・ベーコン`. The "where to buy
   *  it" half is the notice's own Shop CTA (ResultPanel), kept out of the text so the notice stays
   *  within RESULT 1-Screen 2.0's height budget (at most two lines at 360x800, Chromium and WebKit). */
  messageJa: string;
}

/** The notice's lead-in, shared by `messageJa` and ResultPanel's structured rendering. */
export const MATERIAL_UNLOCK_NOTICE_LEAD_JA = t("stateCopy.materialUnlock.lead");

export function buildMaterialUnlockNotice(
  newlyUnlockedMaterialIds: readonly string[],
): MaterialUnlockNotice | null {
  if (newlyUnlockedMaterialIds.length === 0) return null;
  const namesJa = newlyUnlockedMaterialIds.map((id) => getIngredient(id)?.nameJa ?? id);
  return {
    ingredientIds: newlyUnlockedMaterialIds,
    namesJa,
    messageJa: `${MATERIAL_UNLOCK_NOTICE_LEAD_JA}${namesJa.join(t("stateCopy.materialUnlock.separator"))}`,
  };
}

/**
 * Progression 2.0 W1 Integration I5a-3: the ingredients a player can obtain in this build -- the
 * onboarding starters plus every material the current Discovery Ladder can unlock -- in catalog
 * order. A catalog row nothing unlocks yet (the W1 materials until their recipes and ladder
 * ship) is not counted, so the player-facing "所持 N/M種" never promises an unobtainable total.
 * Grows with the ladder on its own (e.g. to 29 with the 25-recipe ladder).
 */
export function obtainableIngredientIds(ladder: DiscoveryLadder = DISCOVERY_LADDER): readonly string[] {
  const ladderMaterials = new Set(materialIdsOfSteps(ladder.steps));
  return INGREDIENTS.filter((i) => !i.unlockCondition || ladderMaterials.has(i.id)).map((i) => i.id);
}

/**
 * Cooking Techniques TQ-1C: the ladder step at which `ingredientId` becomes obtainable -- 0 for an
 * onboarding starter, `null` for an unknown id or a material no step unlocks. The technique
 * affordance (../logic/techniques/runtime.ts) reads the ladder only through this bridge.
 */
export function ingredientUnlockStep(ingredientId: string, ladder: DiscoveryLadder = DISCOVERY_LADDER): number | null {
  const ingredient = getIngredient(ingredientId);
  if (!ingredient) return null;
  if (!ingredient.unlockCondition) return 0;
  const step = ladder.steps.find((s) => s.ingredientIds.includes(ingredientId));
  return step ? step.step : null;
}

export interface IngredientCollectionCount {
  /** Obtainable ingredients the player owns. */
  owned: number;
  /** Every obtainable ingredient (`obtainableIngredientIds`). */
  total: number;
}

/** The "所持 N/M種" pair shown by Home and Inventory -- one SSOT for both. An owned id that is not
 *  obtainable in this build (a future save's material) is not counted, so N never exceeds M. */
export function ingredientCollectionCount(
  ownedIngredientIds: readonly string[],
  ladder: DiscoveryLadder = DISCOVERY_LADDER,
): IngredientCollectionCount {
  const obtainable = obtainableIngredientIds(ladder);
  const owned = new Set(ownedIngredientIds);
  return { owned: obtainable.filter((id) => owned.has(id)).length, total: obtainable.length };
}

/** Progression 2.0 W1 Discovery 2.0 (W1-e): how many materials wait in the Shop as NEW rows --
 *  unlocked for the Shop, not bought yet (onboarding starters never count). Derived only. */
export function newShopMaterialCount(
  ownedIngredientIds: readonly string[],
  unlockedForShopIngredientIds: readonly string[],
): number {
  const owned = new Set(ownedIngredientIds);
  return unlockedForShopIngredientIds.filter((id) => isFiniteMaterial(id) && !owned.has(id)).length;
}
