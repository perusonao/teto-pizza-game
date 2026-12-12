/**
 * 店の規模 P4（docs/design/TETO_SHOP-SCALE-AND-PANTRY_DESIGN-DRAFT_2026-12-09.md §4.2 (a)・§6.2・C-5）:
 * 拡張（昇格）で開いた材料と、評判 275 の途中入荷分への「開店祝い」の支給。純関数だけ。
 *
 * - Q-2a: 材料 1 種につきピザ N 枚分（N=3 は仮置き）。具材は「その材料を使うレシピの最大必要数 k × N」個、ソース類は N 回分。
 *   市場のパック（ピザ 10 枚分 = 10 × k）の 3/10。
 * - 一度きり: 台帳 `shopGrowth.grants` の key（`rank-<N>`＝N 段目への拡張、`mid-275`＝評判 275 の途中入荷）。
 *   key が台帳にあれば何も渡さない（再読み込み・ロールバック・同じ遷移の再実行で二重に渡さない）。
 * - 渡した材料は「持っている材料」（`ownedIngredientIds`）に入れる。使える在庫は `inventory`（スターターのキーは入れない）。
 * - 呼び出し側（`EXPAND_SHOP`・`withMidStageGrant`）は `shopScaleEnabled` のときだけ使う。OFF では何も渡さない（現行どおり）。
 */
import { MATERIAL_MID_STAGE_ARRIVALS } from "../data/menuCatalog";
import { getIngredient } from "../data/ingredients";
import { RECIPES } from "../data/recipes";
import { MATERIAL_PACK_PIZZAS, packQuantity, type MaterialRecipeRequirements } from "../logic/materialShop";
import type { InventoryState } from "./inventory";
import type { ShopGrowthSaveState } from "./save/shopGrowthSave";

/** Q-2a: 1 種につき渡すピザの枚数（仮置き。P5 の実機調整で変える）。 */
export const OPENING_GRANT_PIZZAS = 3;
/** C-5: 評判 275 の途中入荷分の台帳 key。 */
export const MID_STAGE_GRANT_ID = "mid-275";
/** N 段目（保存したランク）への拡張の開店祝いの台帳 key。 */
export function rankGrantId(targetRank: number): string {
  return `rank-${targetRank}`;
}

/** 途中入荷（評判 275）の材料 id 全部。 */
export function midStageArrivalIds(): ReadonlySet<string> {
  return new Set(MATERIAL_MID_STAGE_ARRIVALS.flatMap((a) => a.ingredientIds));
}

/** 材料 1 種の支給量（個／回）。使うレシピが無い材料は 0。 */
export function openingGrantUnits(
  ingredientId: string,
  recipes: readonly MaterialRecipeRequirements[] = RECIPES,
): number {
  return Math.floor((packQuantity(ingredientId, recipes) * OPENING_GRANT_PIZZAS) / MATERIAL_PACK_PIZZAS);
}

export interface OpeningGrantItem {
  ingredientId: string;
  units: number;
}

/** 画面に出す支給の記録（セッションのみ・保存しない）。 */
export interface OpeningGrantNotice {
  pizzas: number;
  items: readonly OpeningGrantItem[];
}

export interface OpeningGrantInput {
  /** 台帳に載せる key（複数可。1 つでも既に載っていれば、その key の分は新しく渡さない）。 */
  grantIds: readonly string[];
  materialIds: readonly string[];
  inventory: InventoryState;
  ownedIngredientIds: readonly string[];
  shopGrowth: ShopGrowthSaveState;
}

export interface OpeningGrantResult {
  inventory: InventoryState;
  ownedIngredientIds: readonly string[];
  shopGrowth: ShopGrowthSaveState;
  items: readonly OpeningGrantItem[];
}

/**
 * 台帳に無い key があるときだけ、`materialIds` のうち有限の材料（スターターを除く）を支給する。
 * 何も変わらないときは入力と同じ参照を返す。台帳の key は、渡した材料が 0 種でも載せる（その段階の分は済み）。
 */
export function applyOpeningGrant(input: OpeningGrantInput, recipes: readonly MaterialRecipeRequirements[] = RECIPES): OpeningGrantResult {
  const { shopGrowth, inventory, ownedIngredientIds } = input;
  const have = new Set(shopGrowth.grants ?? []);
  const fresh = input.grantIds.filter((id) => !have.has(id));
  if (fresh.length === 0) return { inventory, ownedIngredientIds, shopGrowth, items: [] };

  const items: OpeningGrantItem[] = [];
  const nextInventory: Record<string, number> = { ...inventory };
  const seen = new Set<string>();
  for (const id of input.materialIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    // スターター（`unlockCondition` が無い）は `inventory` に入れない不変条件（M-1）。
    if (!getIngredient(id)?.unlockCondition) continue;
    const units = openingGrantUnits(id, recipes);
    if (units <= 0) continue;
    nextInventory[id] = (nextInventory[id] ?? 0) + units;
    items.push({ ingredientId: id, units });
  }
  return {
    inventory: items.length > 0 ? nextInventory : inventory,
    ownedIngredientIds: items.length > 0 ? [...ownedIngredientIds, ...items.map((i) => i.ingredientId).filter((id) => !ownedIngredientIds.includes(id))] : ownedIngredientIds,
    shopGrowth: { ...shopGrowth, grants: [...(shopGrowth.grants ?? []), ...fresh] },
    items,
  };
}
