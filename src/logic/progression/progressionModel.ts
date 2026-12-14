/**
 * B案再構成 Phase 1a (Issue #901): the progression port. Design:
 * docs/design/TETO_SHOP-GROWTH-RESTRUCTURE_PHASE0-1_DESIGN_2026-11-25.md §3.2.2.
 *
 * Every progression derivation (material entitlement, chapters, the menu, the technique affordance's "material reached")
 * goes through one `ProgressionModel`, so the reducer branches nowhere.
 *
 * Phase 5 PR-2b (Owner K3 = (a)): the legacy model and the runtime switch are gone; `activeProgressionModel()` returns
 * `SHOP_PROGRESSION` (the interface stays as the single seam, so HOT files are not rewritten to a direct reference).
 *
 * - `SHOP_PROGRESSION` (Phase 2a) is the shop model: chapters from the reputation, materials from the chapters, the menu
 *   from the first menu / grants / Dex (./shopProgression.ts). Phase 5 PR-2a: bound to the production table with no fallback.
 *
 * Phase 1b (Issue #901) adds `ProgressionInputs.shop` (./shopProgress.ts).  the reducer passes it automatically (`{ ...state, dex }`), startup passes `save.shopProgress`.
 *
 * #1002 PR-B (docs/design/TETO_RANK-UP-CONDITIONS_1.0_DESIGN_2026-12-09.md §3.3 / §8.1, R-6): every input may also carry the saved
 * `shopGrowth`. Once the promotion is active, the model reads the shop through `stageShopView` -- the stages follow the SAVED rank
 * (the reputation clipped below the next rank's floor). While it is off, or without a `shopGrowth`, the view is the shop itself (N-5).
 */
import { RECIPES, type Recipe, type RecipeId } from "../../data/recipes";
import type { DexState } from "../../state/dex";
import type { InventoryState } from "../../state/inventory";
import { isShopPromotionActive } from "../../state/save/shopGrowthRecords";
import type { ShopGrowthSaveState } from "../../state/save/shopGrowthSave";
import type { ShopEntitlementResult } from "../../state/materialEntitlement";
import { currentFullGameAccess, isMenuChapterAllowed } from "../../state/purchase/fullGameAccess";
import { ladderTierChapter } from "../../state/recipeChapters";
import { REPUTATION_TABLE, isReputationTableComplete, type CompleteReputationTable } from "./reputationTable";
import { EMPTY_SHOP_PROGRESS, type ShopProgressState } from "./shopProgress";
import { stageShopView } from "./stageReputation";
import {
  activeShopCatalog,
  catalogChapterOf,
  catalogRecipes,
  chapterForReputation,
  isMaterialOpenAt,
  isOnShopMenu,
  isRecipeStageOpenAt,
  resolveShopModelEntitlement,
  shopMenuRecipeIds,
} from "./shopProgression";

export interface ProgressionInputs {
  dex: DexState;
  ownedIngredientIds: readonly string[];
  unlockedForShopIngredientIds: readonly string[];
  inventory: InventoryState;
  /** Phase 1b: the shop model's state (reputation, granted menu recipes, seed). */
  shop: ShopProgressState;
  /** #1002: the saved rank the stages follow once the promotion is active (absent: the reputation, as before). */
  shopGrowth?: ShopGrowthSaveState;
}

/**
 * What the technique affordance can supply: the Dex, plus (Phase 2a) the shop state. The shop rule reads the reputation (a material is reached once its chapter is open). `shop` is optional so a caller that holds
 * only the Dex keeps compiling; without it the shop rule reads the default state (reputation 0).
 */
export interface MaterialReachInputs {
  dex: DexState;
  shop?: ShopProgressState;
  shopGrowth?: ShopGrowthSaveState;
}

/** What the menu is derived from (a `GameState` satisfies it). `shop` is optional like in `MaterialReachInputs`. */
export interface MenuInputs {
  dex: DexState;
  shop?: ShopProgressState;
  shopGrowth?: ShopGrowthSaveState;
}

export interface ProgressionModel {
  /** The material Shop entitlement (a union: never re-locks). */
  resolveEntitlement(inputs: ProgressionInputs): ShopEntitlementResult;
  /** A recipe's chapter number (1-based). */
  chapterOf(recipe: Recipe): number;
  /** Whether a chapter is open. */
  isChapterOpen(chapter: number, inputs: ProgressionInputs): boolean;
  /** The recipes orders / guided rounds / Lunch Rush may use (the "menu"), in `RECIPES` order. */
  menuRecipeIds(inputs: MenuInputs): readonly RecipeId[];
  /** Whether one recipe is on the menu (the same rule as `menuRecipeIds`). */
  isOnMenu(recipeId: string, inputs: MenuInputs): boolean;
  /** For the technique affordance: whether this material has been reached. */
  isMaterialReached(ingredientId: string, inputs: MaterialReachInputs): boolean;
  /**
   * Phase 3a: the recipes the Dex, HOME's Dex pill and Pizza Select list and count, in `RECIPES` order. The adopted recipes (`MENU_CATALOG`).
   */
  catalogRecipes(): readonly Recipe[];
  /**
   * Phase 3b: whether a recipe's stage is open (menu development, research and hint candidates read this). An adopted recipe's stage has opened by the reputation; a recipe the catalog does not adopt reads as open.
   */
  isRecipeStageOpen(recipeId: string, inputs: MenuInputs): boolean;
}

/** The shop model bound to a complete table and the active catalog (./shopProgression.ts). */
export function shopProgressionFor(table: CompleteReputationTable): ProgressionModel {
  // #1002: the stage view (the shop itself while the promotion is off).
  const shopOf = (inputs: { shop?: ShopProgressState; shopGrowth?: ShopGrowthSaveState }) =>
    stageShopView(inputs.shop ?? EMPTY_SHOP_PROGRESS, inputs.shopGrowth, isShopPromotionActive());
  let adopted: readonly Recipe[] | null = null;
  // 本編を持っていれば（購入の機能 OFF の本番も）章を引かずに素通り。
  const purchaseAllows = (recipeId: string) =>
    currentFullGameAccess() || isMenuChapterAllowed(catalogChapterOf(recipeId, activeShopCatalog()), false);
  return {
    resolveEntitlement: (inputs) => resolveShopModelEntitlement({ ...inputs, shop: shopOf(inputs) }, table, activeShopCatalog()),
    chapterOf: (recipe) => catalogChapterOf(recipe.id, activeShopCatalog()) ?? ladderTierChapter(recipe),
    isChapterOpen: (chapter, inputs) => chapter <= chapterForReputation(shopOf(inputs).reputation, table.chapterFloors),
    // Phase 3b: the menu waits for each recipe's stage (Owner 2026-11-27).
    // 本編購入 1.0 PR-2: 未購入なら第2章以降はメニューに入らない（`purchaseAllows`）。
    menuRecipeIds: (inputs) => {
      const menu = shopMenuRecipeIds({ dex: inputs.dex, shop: shopOf(inputs) }, activeShopCatalog(), RECIPES, table.chapterFloors);
      return currentFullGameAccess() ? menu : menu.filter(purchaseAllows);
    },
    isOnMenu: (recipeId, inputs) =>
      purchaseAllows(recipeId) &&
      isOnShopMenu(recipeId, { dex: inputs.dex, shop: shopOf(inputs) }, activeShopCatalog(), table.chapterFloors),
    isMaterialReached: (ingredientId, inputs) =>
      isMaterialOpenAt(ingredientId, shopOf(inputs).reputation, table, activeShopCatalog()),
    catalogRecipes: () => (adopted ??= Object.freeze([...catalogRecipes(activeShopCatalog())])),
    // 本編購入 1.0 PR-2: 未購入の第2章以降は「段階がまだ開いていない」のと同じに読む。フリー調理で作れば判明として待ち、
    // 研究・ヒントの候補にもならない。材料（`resolveEntitlement`・`isMaterialReached`）は段階どおり開く（D-4）。
    isRecipeStageOpen: (recipeId, inputs) =>
      purchaseAllows(recipeId) &&
      isRecipeStageOpenAt(recipeId, shopOf(inputs).reputation, table.chapterFloors, activeShopCatalog()),
  };
}

/**
 * Phase 5 PR-2a (Owner K1 = (a)): the production table, with no runtime fallback. Its completeness is a CI guarantee
 * (./reputationTable.gate.test.ts); an incomplete table is a build error that fails loudly here, never a silent switch to legacy.
 */
function productionReputationTable(): CompleteReputationTable {
  if (!isReputationTableComplete(REPUTATION_TABLE)) {
    throw new Error("REPUTATION_TABLE is incomplete (see src/logic/progression/reputationTable.gate.test.ts)");
  }
  return REPUTATION_TABLE;
}

const PRODUCTION_REPUTATION_TABLE: CompleteReputationTable = productionReputationTable();

/** The shop model bound to the real table and catalog. */
export const SHOP_PROGRESSION: ProgressionModel = shopProgressionFor(PRODUCTION_REPUTATION_TABLE);

/** The production table (the reducer reads the reputation gains through it). Always complete (K1). */
export function completeReputationTable(): CompleteReputationTable {
  return PRODUCTION_REPUTATION_TABLE;
}

/** The model this page load uses. */
export function activeProgressionModel(): ProgressionModel {
  return SHOP_PROGRESSION;
}
