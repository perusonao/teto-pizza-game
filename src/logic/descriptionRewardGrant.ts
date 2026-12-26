/**
 * Issue #945 (Owner decisions 2026-12-19): the description reward's grant, as a pure function of the shop state.
 *
 * - Q4 sources: the first clear of a special order (Dinner), the first met advanced order (per kind), and every Nth Lunch Rush
 *   order served in total.
 * - Q5 pool: undiscovered, not yet acquired recipes of the shop catalog whose stage the TITLE (reputation) has opened.
 * - Q6: an empty pool pays research points instead, so an achievement never reads as a miss.
 * - Q7: the notice never names the recipe (its own name stays hidden for an undiscovered recipe, as in the P7 mask).
 * Values below are PLACEHOLDERS (PR #1300 body): `DESCRIPTION_FALLBACK_RESEARCH_POINTS`, `LUNCH_RUSH_DESCRIPTION_STEP`.
 */
import type { DexState } from "../state/dex";
import { pickDescriptionReward, type RecipeLike } from "./recipeDescriptionAcquisition";
import {
  acquiredDescriptionIdsOf,
  researchPointsEarnedOf,
  type ShopProgressState,
} from "./progression/shopProgress";

/** Placeholder: ≈ one stage-3 trial's worth (the trial table is 1..5 per stage). */
export const DESCRIPTION_FALLBACK_RESEARCH_POINTS = 3;
/** Placeholder: one reward per this many Lunch Rush orders served in total. */
export const LUNCH_RUSH_DESCRIPTION_STEP = 25;

export type DescriptionRewardSource = "SPECIAL_ORDER" | "ADVANCED_ORDER" | "LUNCH_RUSH";

export type DescriptionRewardNotice =
  | { source: DescriptionRewardSource; kind: "description"; recipeId: string }
  | { source: DescriptionRewardSource; kind: "points"; points: number };

export interface GrantDescriptionRewardInput {
  shop: ShopProgressState;
  dex: DexState;
  source: DescriptionRewardSource;
  /** Catalog recipes in canonical order (only the shop catalog's recipes; mysteryLock ones are skipped by the picker). */
  recipes: readonly RecipeLike[];
  /** Q5: has the title opened this recipe's stage? */
  isOpen: (recipeId: string) => boolean;
  /** The dish just made, for the kin preference (absent for a recipe-free special order). */
  sourceRecipeId?: string;
}

export function grantDescriptionReward(input: GrantDescriptionRewardInput): {
  shop: ShopProgressState;
  notice: DescriptionRewardNotice;
} {
  const discoveredIds = new Set(input.dex.filter((e) => e.discovered).map((e) => e.recipeId as string));
  const acquired = acquiredDescriptionIdsOf(input.shop);
  const pick = pickDescriptionReward({
    recipes: input.recipes,
    discoveredIds,
    acquiredIds: new Set(acquired),
    isOpen: input.isOpen,
    ...(input.sourceRecipeId ? { sourceRecipeId: input.sourceRecipeId } : {}),
  });
  if (pick.kind === "description") {
    return {
      shop: { ...input.shop, acquiredDescriptionIds: [...acquired, pick.recipeId] },
      notice: { source: input.source, kind: "description", recipeId: pick.recipeId },
    };
  }
  return {
    shop: {
      ...input.shop,
      researchPointsEarned: researchPointsEarnedOf(input.shop) + DESCRIPTION_FALLBACK_RESEARCH_POINTS,
    },
    notice: { source: input.source, kind: "points", points: DESCRIPTION_FALLBACK_RESEARCH_POINTS },
  };
}

/** How many milestones (every `step`) the total crossed going from `before` to `after` (0 when it did not rise). */
export function milestonesCrossed(before: number, after: number, step: number = LUNCH_RUSH_DESCRIPTION_STEP): number {
  if (!Number.isFinite(before) || !Number.isFinite(after) || !Number.isFinite(step) || step <= 0 || before < 0 || after <= before) {
    return 0;
  }
  return Math.floor(after / step) - Math.floor(before / step);
}

/** Undo a grant (a refused save rolls the settlement back): the ledger entry leaves, or the points are taken back. */
export function revokeDescriptionReward(shop: ShopProgressState, notice: DescriptionRewardNotice): ShopProgressState {
  if (notice.kind === "description") {
    const rest = acquiredDescriptionIdsOf(shop).filter((id) => id !== notice.recipeId);
    const { acquiredDescriptionIds: _drop, ...others } = shop;
    return rest.length > 0 ? { ...others, acquiredDescriptionIds: rest } : others;
  }
  if (!Number.isFinite(notice.points) || notice.points <= 0) return shop;
  return { ...shop, researchPointsEarned: Math.max(0, researchPointsEarnedOf(shop) - notice.points) };
}
