import { useState } from "react";
import { UiIcon } from "./UiIcon";
import { IconText } from "./IconText";
import { useModalEscape } from "./modalDismiss";
import { INGREDIENTS } from "../data/ingredients";
import {
  familiesPresent,
  filterBySelection,
  majorsPresent,
  resolveSelection,
  SELECTION_ALL,
  type ShelfSelection,
} from "../data/ingredientShelf";
import {
  PANTRY_SORT_LABELS_JA,
  pantryItems,
  pantryStockLabelJa,
  recipesUsingIngredient,
  sortPantryItems,
  type PantryItem,
  type PantrySortMode,
} from "../logic/pantry";
import type { DexState } from "../state/dex";
import type { InventoryState } from "../state/inventory";
import {
  formatStarterRefillCountdownJa,
  msUntilNextStarterRefill,
  starterPackUnits,
  type StarterStockMap,
} from "../state/starterPantry";
import { InventoryCardGlyph } from "./InventoryOverlay";
import { ShelfTabs } from "./ShelfTabs";
import { t } from "../i18n";

/**
 * 食材庫タブ（店の規模 ON、設計書 §4.5 案 B）: 所持食材のグリッド（アイコン＋名前＋個数、0 個はグレー）・並び替え 2 種・
 * タップで使えるメニュー（逆引きは発見済みレシピだけ）・市場への導線。読み取り専用で、買うのは市場タブ。
 */

export interface PantryPaneProps {
  dex: DexState;
  ownedIngredientIds: readonly string[];
  inventory: InventoryState;
  starterStock: StarterStockMap;
  nowMs: number;
  /** その食材を市場で買えるか（買えない食材のメニューには「市場で買う」を出さない）。 */
  isBuyable: (ingredientId: string) => boolean;
  /** 「市場で買う」: その食材をカートに入れて市場タブへ切り替える。 */
  onBuyInMarket: (ingredientId: string) => void;
  /** 店の規模 P3（M-7）: 仕入れ枠の外の食材（在庫は使える・市場では買えない）。省略 = 印を出さない。 */
  isOutsideSupply?: (ingredientId: string) => boolean;
  /** 仕入れ枠の外の食材のメニューから、仕入れ枠の入れ替えを開く。 */
  onEditSupply?: () => void;
}

export function PantryPane({
  dex,
  ownedIngredientIds,
  inventory,
  starterStock,
  nowMs,
  isBuyable,
  onBuyInMarket,
  isOutsideSupply,
  onEditSupply,
}: PantryPaneProps) {
  const [sort, setSort] = useState<PantrySortMode>("SHELF");
  const [selection, setSelection] = useState<ShelfSelection>(SELECTION_ALL);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [showRecipes, setShowRecipes] = useState(false);

  const items = pantryItems({ ownedIngredientIds, inventory, starterStock });
  const ingredients = items.map((i) => i.ingredient);
  const active = resolveSelection(selection, ingredients);
  const shown = new Set(filterBySelection(ingredients, active).map((i) => i.id));
  const visible = sortPantryItems(
    items.filter((i) => shown.has(i.ingredient.id)),
    sort,
  );
  const menuItem: PantryItem | undefined = menuId ? items.find((i) => i.ingredient.id === menuId) : undefined;

  const starterBelowCap = INGREDIENTS.some((i) => {
    if (i.unlockCondition) return false;
    const stock = starterStock[i.id] ?? 0;
    return stock < starterPackUnits(i.id);
  });
  const msToRefill = msUntilNextStarterRefill(nowMs);

  function closeMenu() {
    setMenuId(null);
    setShowRecipes(false);
  }
  useModalEscape(closeMenu, menuItem !== undefined);

  return (
    <div className="pantry-pane" data-testid="pantry-pane">
      <p className="pantry-pane__summary" data-testid="pantry-refill-line">
        <IconText
          text={
            starterBelowCap && msToRefill !== null
              ? t("pantry.refillCountdown", { countdown: formatStarterRefillCountdownJa(msToRefill) })
              : t("pantry.starterFull")
          }
        />
      </p>

      <div className="pantry-pane__sort" role="group" aria-label={t("pantry.sortAria")}>
        {(Object.keys(PANTRY_SORT_LABELS_JA) as PantrySortMode[]).map((mode) => (
          <button
            key={mode}
            type="button"
            className={`pantry-pane__sort-btn${sort === mode ? " pantry-pane__sort-btn--active" : ""}`}
            aria-pressed={sort === mode}
            data-sort-mode={mode}
            onClick={() => setSort(mode)}
          >
            {PANTRY_SORT_LABELS_JA[mode]}
          </button>
        ))}
      </div>

      <ShelfTabs
        majors={majorsPresent(ingredients)}
        families={familiesPresent(ingredients)}
        selection={active}
        onChange={setSelection}
      />

      {visible.length === 0 ? (
        <p className="inventory-overlay__empty">{t("pantry.empty")}</p>
      ) : (
        <div className="inventory-grid pantry-grid" data-testid="pantry-grid">
          {visible.map((item) => {
            const { ingredient, stock } = item;
            const stockNum = stock === "UNLIMITED" ? 0 : stock;
            const outside = isOutsideSupply?.(ingredient.id) ?? false;
            return (
              <button
                key={ingredient.id}
                type="button"
                className={`inventory-card pantry-card${item.empty ? " pantry-card--zero" : ""}${item.low ? " pantry-card--low" : ""}`}
                data-ingredient-id={ingredient.id}
                data-stock-state={item.empty ? "EMPTY" : item.low ? "LOW" : "OK"}
                data-outside-supply={outside ? "true" : undefined}
                aria-label={t("pantry.cardAria", { name: ingredient.nameJa, stock: stock === "UNLIMITED" ? t("pantry.unlimited") : pantryStockLabelJa(ingredient, stockNum), outside: outside ? t("pantry.outsideSuffix") : "" })}
                onClick={() => {
                  setMenuId(ingredient.id);
                  setShowRecipes(false);
                }}
              >
                <InventoryCardGlyph ingredient={ingredient} />
                <span className="inventory-card__name">{ingredient.nameJa}</span>
                <span className={`inventory-card__stock${item.empty ? " inventory-card__stock--zero" : ""}`} data-testid="pantry-count">
                  {stock === "UNLIMITED" ? "∞" : ingredient.placement === "scatter" ? t("pantry.stockCount", { stock }) : t("pantry.stockUses", { stock })}
                </span>
                {stock !== "UNLIMITED" && (
                  <span className="pantry-card__pizzas">{t("pantry.pizzasLeft", { n: item.pizzas ?? "" })}</span>
                )}
                {(item.empty || item.low) && (
                  <span className="pantry-card__hint">{item.empty ? t("pantry.outOfStock") : t("pantry.low")}</span>
                )}
                {outside && <span className="pantry-card__outside">{t("pantry.outside")}</span>}
              </button>
            );
          })}
        </div>
      )}

      {menuItem && (
        <div
          className="pantry-menu__backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeMenu();
          }}
        >
          <div className="pantry-menu" role="dialog" aria-modal="true" aria-label={t("pantry.menuOf", { nameJa: menuItem.ingredient.nameJa })} data-testid="pantry-menu">
            <div className="pantry-menu__head">
              <InventoryCardGlyph ingredient={menuItem.ingredient} />
              <div>
                <p className="pantry-menu__name">{menuItem.ingredient.nameJa}</p>
                <p className="pantry-menu__stock" data-testid="pantry-menu-stock">
                  {menuItem.stock === "UNLIMITED"
                    ? t("pantry.unlimited")
                    : pantryStockLabelJa(menuItem.ingredient, menuItem.stock)}
                </p>
              </div>
            </div>
            {!showRecipes && (
              <div className="pantry-menu__actions">
                {isOutsideSupply?.(menuItem.ingredient.id) && (
                  <>
                    <p className="pantry-menu__empty" data-testid="pantry-menu-outside">
                      {t("pantry.outsideNote")}
                    </p>
                    {onEditSupply && (
                      <button
                        type="button"
                        className="pantry-menu__btn pantry-menu__btn--primary"
                        data-testid="pantry-menu-edit-supply"
                        onClick={onEditSupply}
                      >
                        <UiIcon name="truck" size="text" /> {t("pantry.swapSlots")}
                      </button>
                    )}
                  </>
                )}
                <button
                  type="button"
                  className="pantry-menu__btn"
                  data-testid="pantry-menu-recipes"
                  onClick={() => setShowRecipes(true)}
                >
                  <UiIcon name="menu" size="text" /> {t("pantry.viewMenus")}
                </button>
                {isBuyable(menuItem.ingredient.id) && (
                  <button
                    type="button"
                    className="pantry-menu__btn pantry-menu__btn--primary"
                    data-testid="pantry-menu-buy"
                    onClick={() => {
                      const id = menuItem.ingredient.id;
                      closeMenu();
                      onBuyInMarket(id);
                    }}
                  >
                    <UiIcon name="cart" size="text" /> {t("pantry.buy")}
                  </button>
                )}
                <button type="button" className="pantry-menu__btn" onClick={closeMenu}>
                  {t("pantry.close")}
                </button>
              </div>
            )}
            {showRecipes && (
              <RecipeUses
                ingredientId={menuItem.ingredient.id}
                dex={dex}
                inventory={inventory}
                starterStock={starterStock}
                onBack={() => setShowRecipes(false)}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function RecipeUses({
  ingredientId,
  dex,
  inventory,
  starterStock,
  onBack,
}: {
  ingredientId: string;
  dex: DexState;
  inventory: InventoryState;
  starterStock: StarterStockMap;
  onBack: () => void;
}) {
  const uses = recipesUsingIngredient(ingredientId, { dex, inventory, starterStock });
  return (
    <div className="pantry-menu__recipes" data-testid="pantry-recipe-list">
      {uses.length === 0 ? (
        <p className="pantry-menu__empty">{t("pantry.noMenus")}</p>
      ) : (
        <ul className="pantry-menu__list">
          {uses.map((u) => (
            <li key={u.recipe.id} className="pantry-menu__recipe" data-recipe-id={u.recipe.id}>
              <span className="pantry-menu__recipe-name">{u.recipe.nameJa}</span>
              <span className={`pantry-menu__recipe-left${u.pizzasLeft <= 0 ? " pantry-menu__recipe-left--zero" : ""}`}>
                {u.pizzasLeft <= 0 ? t("pantry.notEnough") : t("pantry.pizzasRemaining", { pizzasLeft: u.pizzasLeft })}
              </span>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="pantry-menu__btn" onClick={onBack}>
        {t("pantry.back")}
      </button>
    </div>
  );
}
