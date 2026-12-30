import { useState } from "react";
import { UiIcon } from "./UiIcon";
import { IconText } from "./IconText";
import { INGREDIENTS, type Ingredient } from "../data/ingredients";
import {
  familiesPresent,
  filterBySelection,
  majorsPresent,
  resolveSelection,
  SELECTION_ALL,
  type ShelfSelection,
} from "../data/ingredientShelf";
import {
  MARKET_CART_MAX_PACKS_PER_LINE,
  marketOfferView,
  type MarketCart,
  type MarketContext,
  type MarketOfferView,
} from "../logic/marketCart";
import { pantryStockLabelJa } from "../logic/pantry";
import { remainingStock, type InventoryState } from "../state/inventory";
import {
  formatStarterRefillCountdownJa,
  msUntilNextStarterRefill,
  starterPackUnits,
  type StarterStockMap,
} from "../state/starterPantry";
import { FamilyTag } from "./FamilyTag";
import { IngredientGlyph } from "./IngredientGlyph";
import { ShelfTabs } from "./ShelfTabs";
import { t } from "../i18n";

/** 市場タブ（店の規模 ON）: カート式の購入（設計書 §4.7 Q-7）。数量はカートに入れるだけで、買うのは下部バーの「買う」（確定 1 回）。 */

export interface MarketRow {
  ingredient: Ingredient;
  view: MarketOfferView;
}

/** 買える行（NEW → OWNED → スターター。注文に必要な材料は先頭、Q-7b）。 */
export function marketRows(ctx: MarketContext, highlightIds: readonly string[] = []): MarketRow[] {
  const rows: MarketRow[] = [];
  for (const ingredient of INGREDIENTS) {
    const view = marketOfferView(ingredient, ctx);
    if (view) rows.push({ ingredient, view });
  }
  const rank = (r: MarketRow) => (r.view.kind === "STARTER" ? 0 : r.view.kind === "FIRST" ? 1 : 2);
  const ordered = [...rows].sort((a, b) => rank(a) - rank(b));
  if (highlightIds.length === 0) return ordered;
  const hi = new Set(highlightIds);
  const head = highlightIds
    .map((id) => ordered.find((r) => r.ingredient.id === id))
    .filter((r): r is MarketRow => r !== undefined);
  return [...head, ...ordered.filter((r) => !hi.has(r.ingredient.id))];
}

/** 1 パックがピザ何枚分か（`10 × k` の k で割る。パックの定数は `materialShop` が持つので、ここでは数を持たない）。 */
function packPizzas(row: MarketRow): number {
  return Math.round(row.view.offer.packQuantity / Math.max(1, row.view.offer.k));
}

function packLabelJa(row: MarketRow): string {
  return row.ingredient.placement === "scatter"
    ? t("market.pack.scatter", { pizzas: packPizzas(row), packQuantity: row.view.offer.packQuantity })
    : t("market.pack.plain", { pizzas: packPizzas(row), packQuantity: row.view.offer.packQuantity });
}

function cartPreviewLabelJa(row: MarketRow, packs: number): string {
  const pizzas = packs * packPizzas(row);
  const quantity = packs * row.view.offer.packQuantity;
  return row.ingredient.placement === "scatter"
    ? t("market.cartPreview.scatter", { packs, pizzas, quantity })
    : t("market.cartPreview.plain", { packs, pizzas, quantity });
}

export interface MarketPaneProps {
  rows: readonly MarketRow[];
  cart: MarketCart;
  pitzBalance: number;
  inventory: InventoryState;
  starterStock: StarterStockMap;
  nowMs: number;
  highlightIds: readonly string[];
  /** 確定後に「＋◯枚分」を残す行（食材 ID → 買ったパック数）。 */
  boughtPacks: Readonly<Record<string, number>>;
  onSetPacks: (ingredientId: string, packs: number) => void;
}

export function MarketPane({
  rows,
  cart,
  pitzBalance,
  inventory,
  starterStock,
  nowMs,
  highlightIds,
  boughtPacks,
  onSetPacks,
}: MarketPaneProps) {
  const [selection, setSelection] = useState<ShelfSelection>(SELECTION_ALL);
  const listed = rows.map((r) => r.ingredient);
  const active = resolveSelection(selection, listed);
  const shown = new Set(filterBySelection(listed, active).map((i) => i.id));
  const visible = rows.filter((r) => shown.has(r.ingredient.id));
  const highlighted = new Set(highlightIds);
  const cartTotal = rows.reduce((sum, r) => sum + (cart[r.ingredient.id] ?? 0) * r.view.unitPrice, 0);
  const msToRefill = msUntilNextStarterRefill(nowMs);

  return (
    <div className="shop-overlay__shelf market-pane" data-testid="market-pane">
      <ShelfTabs
        majors={majorsPresent(listed)}
        families={familiesPresent(listed)}
        selection={active}
        onChange={setSelection}
      />
      {visible.length === 0 && <p className="shop-overlay__empty">{t("market.empty")}</p>}
      {visible.length > 0 && (
        <div className="shop-overlay__list">
          {visible.map((row) => {
            const { ingredient, view } = row;
            const stock = remainingStock(ingredient, inventory, starterStock);
            const stockNum = stock === "UNLIMITED" ? 0 : stock;
            const packs = cart[ingredient.id] ?? 0;
            const canAddOne = packs < view.maxPacks && cartTotal + view.unitPrice <= pitzBalance;
            const bought = boughtPacks[ingredient.id] ?? 0;
            const orderNeed = highlighted.has(ingredient.id);
            const starterCap = view.kind === "STARTER" ? starterPackUnits(ingredient.id) : 0;
            return (
              <div
                key={ingredient.id}
                className={`shop-item market-row${view.kind === "FIRST" ? " shop-item--new" : ""}${stockNum <= 0 ? " shop-item--empty" : ""}${orderNeed ? " shop-item--order-need" : ""}${packs > 0 ? " market-row--in-cart" : ""}`}
                data-ingredient-id={ingredient.id}
                data-market-kind={view.kind}
                data-in-cart={packs > 0 ? packs : undefined}
                data-order-need={orderNeed ? "true" : undefined}
              >
                <div className="shop-item__row">
                  <div className="shop-item__info">
                    <span className="shop-item__emoji">
                      <IngredientGlyph ingredient={ingredient} />
                    </span>
                    <span className="shop-item__name">{ingredient.nameJa}</span>
                    {orderNeed && <span className="shop-item__badge shop-item__badge--order">{t("market.badge.orderNeed")}</span>}
                    {view.kind === "FIRST" && <span className="shop-item__badge">{t("market.badge.new")}</span>}
                    {view.kind === "STARTER" && <span className="shop-item__badge market-row__badge-starter">{t("market.badge.starter")}</span>}
                  </div>
                  <span className="shop-item__stock" data-testid="market-stock">
                    {view.kind === "FIRST" ? t("market.stock.none") : t("market.stock.count", { stock: pantryStockLabelJa(ingredient, stockNum) })}
                  </span>
                </div>
                <FamilyTag ingredientId={ingredient.id} className="shop-item__family" />
                {view.kind === "STARTER" && (
                  <p className="market-row__refill" data-testid="market-starter-refill">
                    <IconText
                      text={
                        stockNum >= starterCap || msToRefill === null
                          ? t("market.full")
                          : t("market.untilFull", { countdown: formatStarterRefillCountdownJa(msToRefill) })
                      }
                    />
                  </p>
                )}
                <div className="shop-item__row">
                  <span className="shop-item__pack" data-testid="market-pack">
                    <UiIcon name="pizza" size="text" />
                    {packLabelJa(row)}
                  </span>
                  <div className="shop-item__buy">
                    <span className="shop-item__price">
                      {view.kind === "FIRST" ? t("market.first") : t("market.onePack")} <UiIcon name="coin" size="text" /> {view.unitPrice} Pitz
                    </span>
                    <div className="market-stepper" role="group" aria-label={t("market.packsAria", { nameJa: ingredient.nameJa })}>
                      <button
                        type="button"
                        className="market-stepper__btn"
                        aria-label={t("market.decrease", { nameJa: ingredient.nameJa })}
                        disabled={packs <= 0}
                        onClick={() => onSetPacks(ingredient.id, packs - 1)}
                      >
                        −
                      </button>
                      <span className="market-stepper__qty" data-testid="market-qty" aria-live="polite">
                        {packs}
                      </span>
                      <button
                        type="button"
                        className="market-stepper__btn"
                        aria-label={t("market.increase", { nameJa: ingredient.nameJa })}
                        disabled={!canAddOne}
                        onClick={() => onSetPacks(ingredient.id, packs + 1)}
                      >
                        ＋
                      </button>
                    </div>
                  </div>
                </div>
                {packs > 0 && (
                  <p className="market-row__cart-preview" data-testid="market-cart-preview">
                    {cartPreviewLabelJa(row, packs)}
                  </p>
                )}
                {bought > 0 && (
                  <p className="market-row__bought" data-testid="market-bought">
                    <UiIcon name="box" size="text" /> {t("market.bought", { n: bought * packPizzas(row) })}
                  </p>
                )}
                {packs >= view.maxPacks && view.maxPacks > 1 && (
                  <p className="shop-item__shortfall">{t("market.maxPacks", { n: MARKET_CART_MAX_PACKS_PER_LINE })}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
