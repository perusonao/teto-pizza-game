import { useState } from "react";
import { cartForShortages, marketCartTotal, marketOfferView, normalizeMarketCart, type MarketCart, type MarketCartLine, type MarketContext } from "../logic/marketCart";
import { getIngredient } from "../data/ingredients";
import { isOutsideSupply } from "../state/shopSlots";
import type { DexState } from "../state/dex";
import { remainingStock, type InventoryState } from "../state/inventory";
import type { StarterStockMap } from "../state/starterPantry";
import type { ShopReputationStatus } from "../logic/progression/shopStatus";
import { MarketPane, marketRows } from "./MarketPane";
import { ShopLockedSection } from "./ShopLockedSection";
import { PantryPane } from "./PantryPane";
import { UiIcon } from "./UiIcon";
import { IconText } from "./IconText";
import { t } from "../i18n";

/**
 * 市場｜食材庫（店の規模 ON、設計書 F-2・§4.5・§4.7）。`ShopOverlay` の本文の差し替え先で、OFF のときは使われない。
 * カートの状態はここに置き、2 つのタブをまたいで保つ（食材庫の「市場で買う」はカートへ入れて市場へ切り替える）。
 */

export type ShopScalePane = "MARKET" | "PANTRY";

export interface ShopScaleBodyProps {
  dex: DexState;
  ownedIngredientIds: readonly string[];
  unlockedForShopIngredientIds: readonly string[];
  pitzBalance: number;
  inventory: InventoryState;
  starterStock: StarterStockMap;
  nowMs: number;
  /** 注文ボードの「市場で買う」から来たとき、足りない材料（Q-7b: カートに入れて開く）。 */
  highlightIngredientIds: readonly string[];
  /** カートの確定（`PURCHASE_CART`）。 */
  onPurchaseCart: (lines: readonly MarketCartLine[]) => void;
  /** 従来の市場と同じ「次の入荷」の行（評判）。 */
  shopStatus?: ShopReputationStatus | null;
  /** 従来の市場と同じ未入荷スロットの数（名前は出さない、#422）。 */
  lockedCount?: number;
  /** 店の規模 P3: 仕入れ枠（M-7: 市場に並ぶのはここの材料だけ）と、市場タブの見出しの入れ替え入口（Q-9d）。 */
  supply?: { restrictionIds: readonly string[] | null; selected: number; slots: number; onEdit: (cart: MarketCart) => void } | null;
  /** #1221: 仕入れ枠の編集画面へ行くとこの本文はいったん外れるので、戻ったときに引き継ぐカート（最初の描画でだけ読む）。 */
  resumeCart?: MarketCart | null;
}

interface PendingPurchase {
  pitzBefore: number;
  total: number;
  lines: readonly MarketCartLine[];
}

export function ShopScaleBody({
  dex,
  ownedIngredientIds,
  unlockedForShopIngredientIds,
  pitzBalance,
  inventory,
  starterStock,
  nowMs,
  highlightIngredientIds,
  onPurchaseCart,
  shopStatus = null,
  lockedCount = 0,
  supply = null,
  resumeCart = null,
}: ShopScaleBodyProps) {
  const ctx: MarketContext = {
    ownedIngredientIds,
    unlockedForShopIngredientIds,
    starterForSale: true,
    ...(supply?.restrictionIds ? { supplyIngredientIds: supply.restrictionIds } : {}),
  };
  const [pane, setPane] = useState<ShopScalePane>("MARKET");
  const [cart, setCart] = useState<MarketCart>(() => resumeCart ?? cartForShortages(highlightIngredientIds, ctx));
  const [pending, setPending] = useState<PendingPurchase | null>(null);

  // 確定が反映されたか（Pitz が減った）は描画中に導く。反映されなければ（拒否）カートはそのまま残る。
  const landed = pending !== null && pitzBalance < pending.pitzBefore;
  const activeCart: MarketCart = landed ? {} : cart;
  const rows = marketRows(ctx, highlightIngredientIds);
  const lines = normalizeMarketCart(activeCart, ctx);
  const total = marketCartTotal(activeCart, ctx);
  const packCount = lines.reduce((n, l) => n + l.packs, 0);
  // 「カートに入れてあります」と言うので、いまカートに入っている材料だけ（外した・空にした・買った後は出さない）。
  const highlightedNames = rows
    .filter((r) => highlightIngredientIds.includes(r.ingredient.id) && (activeCart[r.ingredient.id] ?? 0) > 0)
    .map((r) => r.ingredient.nameJa);
  // 注文に要るのに仕入れ枠の外（市場の行が無い）の材料は、理由を一言添える。
  const restriction = supply?.restrictionIds ?? null;
  const highlightSet = new Set(highlightIngredientIds);
  const outsideNames = highlightIngredientIds
    .filter((id) => isOutsideSupply(id, restriction))
    .map((id) => getIngredient(id)?.nameJa ?? id);
  // Issue #1455: 所持済みで在庫0だが仕入れ枠の外にある材料は、市場タブに並ばず補充手段が見えなくなるため案内する。
  const outsideEmptyNames =
    restriction === null
      ? []
      : [...new Set(ownedIngredientIds)]
          .filter((id) => !highlightSet.has(id) && isOutsideSupply(id, restriction))
          .filter((id) => {
            const ing = getIngredient(id);
            if (!ing) return false;
            const stock = remainingStock(ing, inventory, starterStock);
            return stock !== "UNLIMITED" && stock <= 0;
          })
          .map((id) => getIngredient(id)?.nameJa ?? id);
  const outsideEmptySummary =
    outsideEmptyNames.length <= 5
      ? outsideEmptyNames.join(t("shopScale.separator"))
      : t("shopScale.outsideEmptyMore", {
          names: outsideEmptyNames.slice(0, 5).join(t("shopScale.separator")),
          count: outsideEmptyNames.length - 5,
        });
  const afterBalance = pitzBalance - total;
  const affordable = afterBalance >= 0;
  const boughtPacks = landed
    ? Object.fromEntries(pending.lines.map((l) => [l.ingredientId, l.packs]))
    : {};

  function setPacks(ingredientId: string, packs: number) {
    setPending(null);
    setCart({ ...activeCart, [ingredientId]: Math.max(0, packs) });
  }

  function confirm() {
    if (lines.length === 0 || !affordable) return;
    setPending({ pitzBefore: pitzBalance, total, lines });
    onPurchaseCart(lines);
  }

  function editSupply() {
    supply?.onEdit(activeCart);
  }

  function buyInMarket(ingredientId: string) {
    const ingredient = getIngredient(ingredientId);
    if (ingredient && marketOfferView(ingredient, ctx)) {
      setPending(null);
      setCart({ ...activeCart, [ingredientId]: Math.max(1, activeCart[ingredientId] ?? 0) });
    }
    setPane("MARKET");
  }

  return (
    <>
      <div className="shop-overlay__top-row">
        <p className="shop-overlay__balance">
          <UiIcon name="coin" size="text" /> {pitzBalance} Pitz
        </p>
      </div>

      <div className="shop-scale-tabs" role="tablist" aria-label={t("shopScale.tabsAria")}>
        {(
          [
            ["MARKET", t("shopScale.tabMarket")],
            ["PANTRY", t("shopScale.tabPantry")],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={pane === id}
            className={`shop-scale-tabs__tab${pane === id ? " shop-scale-tabs__tab--active" : ""}`}
            data-testid={`shop-pane-tab-${id === "MARKET" ? "market" : "pantry"}`}
            onClick={() => setPane(id)}
          >
            <IconText text={label} />
          </button>
        ))}
      </div>

      {pane === "MARKET" && supply && (
        <button type="button" className="slot-edit-button" data-testid="market-edit-supply" onClick={editSupply}>
          <UiIcon name="truck" size="text" /> {t("shopScale.supplyEdit", { selected: supply.selected, slots: supply.slots })}
        </button>
      )}

      {pane === "MARKET" && highlightedNames.length > 0 && (
        <p className="shop-overlay__order-need" data-testid="shop-order-need">
          <UiIcon name="receipt" size="text" /> {t("shopScale.orderNeedInCart", { names: highlightedNames.join(t("shopScale.separator")) })}
        </p>
      )}

      {pane === "MARKET" && outsideNames.length > 0 && (
        <p className="shop-overlay__order-need" data-testid="shop-outside-supply">
          {t("shopScale.outsideSupply", { names: outsideNames.join(t("shopScale.separator")) })}
        </p>
      )}

      {pane === "MARKET" && supply && outsideEmptyNames.length > 0 && (
        <div className="shop-overlay__order-need shop-overlay__outside-empty" data-testid="shop-outside-empty-supply">
          <p className="shop-overlay__outside-empty-text">
            <UiIcon name="box" size="text" /> {t("shopScale.outsideEmptySupply", { names: outsideEmptySummary })}
          </p>
          <button
            type="button"
            className="slot-edit-button shop-overlay__outside-empty-btn"
            data-testid="shop-outside-empty-edit-supply"
            onClick={editSupply}
          >
            <UiIcon name="truck" size="text" /> {t("shopScale.outsideEmptyEditButton")}
          </button>
        </div>
      )}

      {pane === "MARKET" && shopStatus && shopStatus.nextFloor !== null && shopStatus.nextMaterialRank !== null && (
        <p className="shop-overlay__progress" data-shop-reputation-progress="true">
          <UiIcon name="soon" size="text" /> {t("shop.reputationProgress", { remaining: shopStatus.nextFloor - shopStatus.reputation, title: shopStatus.nextMaterialRank.title })}
        </p>
      )}

      {pane === "MARKET" && landed && pending && (
        <p className="shop-overlay__feedback market-toast" role="status" aria-live="polite" data-testid="market-toast">
          <UiIcon name="box" size="text" /> {t("shopScale.purchased", { n: pending.lines.length, total: pending.total, balance: pitzBalance })}
        </p>
      )}

      {pane === "MARKET" ? (
        <MarketPane
          rows={rows}
          cart={activeCart}
          pitzBalance={pitzBalance}
          inventory={inventory}
          starterStock={starterStock}
          nowMs={nowMs}
          highlightIds={highlightIngredientIds}
          boughtPacks={boughtPacks}
          onSetPacks={setPacks}
        />
      ) : (
        <PantryPane
          dex={dex}
          ownedIngredientIds={ownedIngredientIds}
          inventory={inventory}
          starterStock={starterStock}
          nowMs={nowMs}
          isBuyable={(id) => {
            const ing = getIngredient(id);
            return !!ing && marketOfferView(ing, ctx) !== null;
          }}
          onBuyInMarket={buyInMarket}
          {...(supply
            ? { isOutsideSupply: (id: string) => isOutsideSupply(id, restriction), onEditSupply: editSupply }
            : {})}
        />
      )}

      {pane === "MARKET" && <ShopLockedSection count={lockedCount} />}

      {pane === "MARKET" && packCount > 0 && (
        <div className="market-cart-bar" data-testid="market-cart-bar" role="region" aria-label={t("shopScale.cartAria")}>
          <div className="market-cart-bar__sum">
            <span className="market-cart-bar__count"><UiIcon name="cart" size="text" /> {t("shopScale.packs", { n: packCount })}</span>
            <span className="market-cart-bar__total" data-testid="market-cart-total">
              {t("shopScale.total", { total, rest: affordable ? t("shopScale.afterBalance", { afterBalance }) : "" })}
            </span>
            {!affordable && (
              <span className="market-cart-bar__short" data-testid="market-cart-short">
                {t("shop.shortfall", { n: -afterBalance })}
              </span>
            )}
          </div>
          <div className="market-cart-bar__actions">
            <button type="button" className="market-cart-bar__clear" onClick={() => { setPending(null); setCart({}); }}>
              {t("shopScale.clear")}
            </button>
            <button
              type="button"
              className="market-cart-bar__buy"
              data-testid="market-cart-buy"
              disabled={!affordable}
              onClick={confirm}
            >
              {t("shopScale.buy")}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
