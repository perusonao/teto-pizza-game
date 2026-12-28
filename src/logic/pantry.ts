/**
 * 店の規模＋食材庫・在庫ライン P2（docs/design/TETO_SHOP-SCALE-AND-PANTRY_DESIGN-DRAFT_2026-12-09.md §4.3 / §4.5、Q-3a・Q-5・Q-6b）:
 * 食材庫（所持食材のグリッド）の表示用の純関数。
 *
 * - 在庫の見せ方は「ピザ◯枚分（◯個）」の併記（Q-3a）。ソース類は「ピザ◯枚分」、振りかける食材も「個」で統一（Q-6b）。
 * - 並び替えは 2 種だけ: 棚の順（既定）／残りが少ない順（Q-5）。検索・お気に入りは入れない。
 * - 逆引き（食材 → 使えるメニュー）は**発見済みレシピだけ**（OD-DISC-3。未発見のレシピ名は出さない）。
 *   研究（Research）の対象を並びや強調でにおわせない（#378）ので、並び・強調は在庫の数だけで決める。
 * - UI 側に数式を持たない。表示の単位・「残り少ない」のしきい値はここだけ。
 */
import { INGREDIENTS, type Ingredient } from "../data/ingredients";
import { RECIPES, type Recipe } from "../data/recipes";
import { isDiscovered, type DexState } from "../state/dex";
import { remainingStock, type InventoryState } from "../state/inventory";
import type { StarterStockMap } from "../state/starterPantry";
import { materialK } from "./materialShop";
import { t } from "../i18n";

/** ピザ何枚分以下を「残り少ない」とみなすか（仮置き。P5 の実機調整で変えられる）。 */
export const PANTRY_LOW_STOCK_PIZZAS = 3;

export type PantrySortMode = "SHELF" | "LOW_STOCK";

export const PANTRY_SORT_LABELS_JA: Readonly<Record<PantrySortMode, string>> = {
  SHELF: t("logicLabels.pantry.sortShelf"),
  LOW_STOCK: t("logicLabels.pantry.sortLowStock"),
};

export interface PantryItem {
  ingredient: Ingredient;
  /** 在庫数（散らす食材は個数、ソース類は回数）。`"UNLIMITED"` は食材庫の対象外（フラグ ON 時は出ない）。 */
  stock: number | "UNLIMITED";
  /** ピザ何枚分か（`stock` が `"UNLIMITED"` のときは `null`）。 */
  pizzas: number | null;
  isStarter: boolean;
  empty: boolean;
  low: boolean;
}

/** 1 枚のピザが使う在庫の数（散らす食材は k 個、ソース類は 1 回）。k は全レシピの最大 `minCount`。 */
export function unitsPerPizza(ingredient: Ingredient, recipes: readonly Recipe[] = RECIPES): number {
  if (ingredient.placement !== "scatter") return 1;
  return Math.max(1, materialK(ingredient.id, recipes));
}

function sanitizeStock(stock: number): number {
  return Number.isFinite(stock) && stock > 0 ? stock : 0;
}

/** 在庫がピザ何枚分か（切り捨て）。 */
export function stockInPizzas(
  ingredient: Ingredient,
  stock: number,
  recipes: readonly Recipe[] = RECIPES,
): number {
  const safeStock = sanitizeStock(stock);
  if (safeStock <= 0) return 0;
  return Math.floor(safeStock / unitsPerPizza(ingredient, recipes));
}

/** Q-3a: 「ピザ◯枚分（◯個）」。ソース類は「ピザ◯枚分」だけ。 */
export function pantryStockLabelJa(ingredient: Ingredient, stock: number, recipes: readonly Recipe[] = RECIPES): string {
  const safeStock = sanitizeStock(stock);
  const pizzas = stockInPizzas(ingredient, safeStock, recipes);
  return ingredient.placement === "scatter"
    ? t("logicLabels.pantry.stockWithCount", { pizzas, stock: safeStock })
    : t("logicLabels.pantry.stock", { pizzas });
}

export interface PantryInput {
  ownedIngredientIds: readonly string[];
  inventory: InventoryState;
  /** 有限のスターター在庫（`SHOP_SCALE_ENABLED` ON のとき）。省略時はスターターを「無限」として食材庫に出さない。 */
  starterStock?: StarterStockMap;
  recipes?: readonly Recipe[];
  catalog?: readonly Ingredient[];
}

/** 食材庫に並べる食材（所持している食材。棚＝カタログの順）。 */
export function pantryItems({
  ownedIngredientIds,
  inventory,
  starterStock,
  recipes = RECIPES,
  catalog = INGREDIENTS,
}: PantryInput): PantryItem[] {
  const owned = new Set(ownedIngredientIds);
  const items: PantryItem[] = [];
  for (const ingredient of catalog) {
    if (!owned.has(ingredient.id)) continue;
    const rawStock = remainingStock(ingredient, inventory, starterStock);
    const isStarter = !ingredient.unlockCondition;
    if (rawStock === "UNLIMITED") {
      items.push({ ingredient, stock: rawStock, pizzas: null, isStarter, empty: false, low: false });
      continue;
    }
    const stock = sanitizeStock(rawStock);
    const pizzas = stockInPizzas(ingredient, stock, recipes);
    items.push({
      ingredient,
      stock,
      pizzas,
      isStarter,
      empty: stock <= 0,
      low: stock > 0 && pizzas <= PANTRY_LOW_STOCK_PIZZAS,
    });
  }
  return items;
}

/** 並び替え（安定）。「残りが少ない順」は、ピザ枚数 → 個数 → 棚の順。0 個が先頭。 */
export function sortPantryItems(items: readonly PantryItem[], mode: PantrySortMode): PantryItem[] {
  if (mode === "SHELF") return [...items];
  const rank = (item: PantryItem): number => (item.pizzas === null ? Number.POSITIVE_INFINITY : sanitizeStock(item.pizzas));
  const units = (item: PantryItem): number =>
    item.stock === "UNLIMITED" ? Number.POSITIVE_INFINITY : sanitizeStock(item.stock);
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => rank(a.item) - rank(b.item) || units(a.item) - units(b.item) || a.index - b.index)
    .map(({ item }) => item);
}

export interface PantryRecipeUse {
  recipe: Recipe;
  /** このピザをあと何枚作れるか（必要な材料すべての在庫から。0 なら材料が足りない）。 */
  pizzasLeft: number;
}

/**
 * 逆引き: この食材を使う**発見済み**のレシピ。未発見のレシピは名前も件数も出さない。
 * 「あと◯枚」はそのレシピに要る全材料の在庫の最小値（スターターが有限のときはその在庫も含む）。
 */
export function recipesUsingIngredient(
  ingredientId: string,
  input: {
    dex: DexState;
    inventory: InventoryState;
    starterStock?: StarterStockMap;
    recipes?: readonly Recipe[];
    catalog?: readonly Ingredient[];
  },
): PantryRecipeUse[] {
  const { dex, inventory, starterStock, recipes = RECIPES, catalog = INGREDIENTS } = input;
  const byId = new Map(catalog.map((i) => [i.id, i]));
  const uses: PantryRecipeUse[] = [];
  for (const recipe of recipes) {
    if (!recipe.requiredIngredients.some((r) => r.ingredientId === ingredientId)) continue;
    if (!isDiscovered(dex, recipe.id)) continue;
    let left = Number.POSITIVE_INFINITY;
    for (const req of recipe.requiredIngredients) {
      const ingredient = byId.get(req.ingredientId);
      if (!ingredient) {
        left = 0;
        break;
      }
      const stock = remainingStock(ingredient, inventory, starterStock);
      if (stock === "UNLIMITED") continue;
      const safeStock = sanitizeStock(stock);
      const perPizza =
        ingredient.placement === "scatter" && Number.isFinite(req.minCount) ? Math.max(1, req.minCount) : 1;
      left = Math.min(left, Math.floor(safeStock / perPizza));
    }
    uses.push({ recipe, pizzasLeft: Number.isFinite(left) ? left : 0 });
  }
  return uses;
}
