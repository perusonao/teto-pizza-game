import { useState, type ReactNode } from "react";
import type { ShopReputationStatus } from "../logic/progression/shopStatus";
import { INGREDIENTS, type Ingredient } from "../data/ingredients";
import {
  familiesPresent,
  filterBySelection,
  majorsPresent,
  resolveSelection,
  SELECTION_ALL,
  type ShelfSelection,
} from "../data/ingredientShelf";
import type { DexState } from "../state/dex";
import { remainingStock, type InventoryState } from "../state/inventory";
import type { StarterStockMap } from "../state/starterPantry";
import type { MarketCartLine } from "../logic/marketCart";
import { ShopScaleBody, type ShopScaleBodyProps } from "./ShopScaleBody";
import {
  MATERIAL_PACK_PIZZAS,
  materialOffer,
  materialShopState,
  type MaterialOffer,
} from "../logic/materialShop";
import { IngredientGlyph } from "./IngredientGlyph";
import { FamilyTag } from "./FamilyTag";
import { isBackdropTap, useModalEscape } from "./modalDismiss";
import { ModalCloseButton } from "./ModalSheet";
import { ShelfTabs } from "./ShelfTabs";
import { ShopLockedSection } from "./ShopLockedSection";
import { UiIcon } from "./UiIcon";
import { IconText } from "./IconText";
import { t } from "../i18n";

interface ShopOverlayProps {
  dex: DexState;
  ownedIngredientIds: readonly string[];
  /** Progression 2.0 I4b-4: the Discovery Ladder Shop entitlement (`GameState.
   *  unlockedForShopIngredientIds`). A material listed here but not owned is a NEW row. */
  unlockedForShopIngredientIds: readonly string[];
  pitzBalance: number;
  /** Read-only, for the OWNED-row stock display -- ShopOverlay never mutates this itself. */
  inventory: InventoryState;
  /** PURCHASE_INGREDIENT: the first pack of a NEW material. */
  onPurchase: (ingredientId: string) => void;
  /** RESTOCK_INGREDIENT: one refill pack of an OWNED material -- a *separate* transaction from
   *  `onPurchase` (see gameReducer.ts's RESTOCK_INGREDIENT case). */
  onRestock: (ingredientId: string) => void;
  onClose: () => void;
  /** B案 Phase 2a (shop model only): materials come from the reputation's chapters, so the progress line names the next
   *  chapter's reputation instead of a discovery count, and the star-gate line is not shown (R2: absorbed into the
   *  reputation). Absent / `null` (legacy): both lines are as before. */
  shopStatus?: ShopReputationStatus | null;
  /** 注文ボード（shop）の「お店で買う」から開いたとき: その注文に足りない材料。該当行を先頭に並べて目立たせる。 */
  highlightIngredientIds?: readonly string[];
  /** Phase 4 UI P5 (Q5(a)): 仕入れ＝ショップ＋材料. Opens the owned-materials list; closing it returns here. Absent: no button. */
  onOpenInventory?: () => void;
  /** Issue #1038: `"screen"` renders a full tabbed screen with `tabBar`; `"modal"` (default) keeps the legacy overlay sheet. */
  variant?: "modal" | "screen";
  /** Issue #1038: bottom tab bar shown when `variant="screen"`. */
  tabBar?: ReactNode;
  /** Issue #1038: explicit return CTA in the header when opened from a sub-screen (e.g. Order Board or Dex). */
  backAction?: { label: string; onBack: () => void } | null;
  /** Issue #1038: hides the background screen from the accessibility tree while a modal overlay is open above it. */
  ariaHidden?: boolean;
  /** 店の規模＋食材庫（P2、`SHOP_SCALE_ENABLED` 配下）: 渡されたときだけ「市場｜食材庫」＋カート購入の本文に差し替える。
   *  省略（OFF）のときは従来の本文のまま。 */
  scale?: {
    starterStock: StarterStockMap;
    nowMs: number;
    onPurchaseCart: (lines: readonly MarketCartLine[]) => void;
    /** 店の規模 P3: 仕入れ枠。 */
    supply?: ShopScaleBodyProps["supply"];
    /** 仕入れ枠の編集から戻ったときのカート。 */
    resumeCart?: ShopScaleBodyProps["resumeCart"];
  };
}

/**
 * Progression 2.0 W1 Integration I4b-4: the material Shop under REC-04 (docs/reports/
 * TETO_PROGRESS2_W1_I4B_Fresh-Audit.md §3 G, implementation default "LOCKED rows are not listed").
 *
 * - NEW: unlocked by the Discovery Ladder, not bought yet, stock 0 -- offers the first pack.
 * - OWNED: bought (or granted by the retired EP4) -- shows stock and offers a refill.
 * - LOCKED materials are never listed by name (#970 shows only an anonymous count, see
 *   ShopLockedSection); one progress line says how many more discoveries bring
 *   the next material, without naming it. The onboarding starters are never listed.
 *
 * Every price and quantity comes from ../logic/materialShop.ts's `materialOffer`, the same pure
 * function the reducer's purchase/refill transactions use -- nothing is hard-coded here.
 */
interface ShopRow {
  ingredient: Ingredient;
  state: "NEW" | "OWNED";
  offer: MaterialOffer;
}

function shopRows(
  ownedIngredientIds: readonly string[],
  unlockedForShopIngredientIds: readonly string[],
): ShopRow[] {
  const rows: ShopRow[] = [];
  for (const ingredient of INGREDIENTS) {
    const state = materialShopState(ingredient, ownedIngredientIds, unlockedForShopIngredientIds);
    if (state !== "NEW" && state !== "OWNED") continue;
    const offer = materialOffer(ingredient);
    if (!offer) continue;
    rows.push({ ingredient, state, offer });
  }
  // NEW first (the next thing to do), then OWNED; catalog order within each group.
  return [...rows.filter((r) => r.state === "NEW"), ...rows.filter((r) => r.state === "OWNED")];
}

/** #422 PR-B: how many materials are LOCKED -- `materialShopState` is the only judge. Starters
 *  (UNLIMITED) are never LOCKED, and a material with no `materialOffer` still counts: this is a
 *  count of locked materials, never a list of materials, so nothing about any one of them can leak. */
function lockedMaterialCount(
  ownedIngredientIds: readonly string[],
  unlockedForShopIngredientIds: readonly string[],
): number {
  return INGREDIENTS.filter(
    (i) => materialShopState(i, ownedIngredientIds, unlockedForShopIngredientIds) === "LOCKED",
  ).length;
}

/** "10ピザ分（30個）" -- a scatter pack also names its piece count; a spread (sauce) pack is
 *  simply 10 pizzas' worth (1 use per pizza). */
function packLabelJa(ingredient: Ingredient, offer: MaterialOffer): string {
  return ingredient.placement === "scatter"
    ? t("shop.pack.scatter", { pizzas: MATERIAL_PACK_PIZZAS, quantity: offer.packQuantity })
    : t("shop.pack.plain", { pizzas: MATERIAL_PACK_PIZZAS });
}

/** Progression 2.0 W1 Discovery 2.0 (W1-b, OD-DISC-3): a NEW material's row never names the
 *  recipe it completes -- a recipe's name is revealed only at the moment it is discovered. The row
 *  says only that the material may lead somewhere new (L1). `recipesUnlockedByIngredient`
 *  (../state/progression.ts) is no longer read by the Shop. */
export const SHOP_NEW_MATERIAL_HINT_JA = t("shop.newHint");

/** Local, presentational purchase/refill feedback. Captured when the button is tapped and shown
 *  only once the reducer's result has actually landed (owned / stock increased), so a rejected
 *  tap never shows a false success message. */
interface ShopFeedback {
  kind: "PURCHASE" | "REFILL";
  ingredientId: string;
  ingredientNameJa: string;
  quantityLabelJa: string;
  stockBefore: number;
}

export function ShopOverlay({
  dex,
  ownedIngredientIds,
  unlockedForShopIngredientIds,
  pitzBalance,
  inventory,
  onPurchase,
  onRestock,
  onClose,
  shopStatus = null,
  highlightIngredientIds = [],
  onOpenInventory,
  variant = "modal",
  tabBar = null,
  backAction = null,
  ariaHidden = false,
  scale,
}: ShopOverlayProps) {
  useModalEscape(onClose, variant === "modal");
  const highlighted = new Set(highlightIngredientIds);
  const baseRows = shopRows(ownedIngredientIds, unlockedForShopIngredientIds);
  // 注文ボード: the order's missing materials first (in the order the order lists them), then everything else as before.
  const rows =
    highlighted.size === 0
      ? baseRows
      : [
          ...highlightIngredientIds
            .map((id) => baseRows.find((r) => r.ingredient.id === id))
            .filter((r): r is ShopRow => r !== undefined),
          ...baseRows.filter((r) => !highlighted.has(r.ingredient.id)),
        ];
  const highlightedNames = rows.filter((r) => highlighted.has(r.ingredient.id)).map((r) => r.ingredient.nameJa);
  const lockedCount = lockedMaterialCount(ownedIngredientIds, unlockedForShopIngredientIds);
  const [feedback, setFeedback] = useState<ShopFeedback | null>(null);
  // Ingredient Pantry / Category Tabs: a display-only two-tier shelf filter (./ingredientShelf.ts is the authority
  // for ids, order, labels and membership). The tabs are derived from the rows this Shop already lists (NEW /
  // OWNED), never from the catalog, so a shelf that only holds LOCKED materials has no tab, no DOM node and no text.
  // No counts. A tab that is no longer listed (rows changed) safely reads as 「すべて」, derived while rendering.
  const listedIngredients = rows.map((r) => r.ingredient);
  const [selection, setSelection] = useState<ShelfSelection>(SELECTION_ALL);
  const activeSelection = resolveSelection(selection, listedIngredients);
  const shownIds = new Set(filterBySelection(listedIngredients, activeSelection).map((i) => i.id));
  const visibleRows = rows.filter((r) => shownIds.has(r.ingredient.id));

  function handleBuy(row: ShopRow) {
    const { ingredient, offer } = row;
    setFeedback({
      kind: "PURCHASE",
      ingredientId: ingredient.id,
      ingredientNameJa: ingredient.nameJa,
      quantityLabelJa: packLabelJa(ingredient, offer),
      stockBefore: inventory[ingredient.id] ?? 0,
    });
    onPurchase(ingredient.id);
  }

  function handleRefill(row: ShopRow) {
    const { ingredient, offer } = row;
    setFeedback({
      kind: "REFILL",
      ingredientId: ingredient.id,
      ingredientNameJa: ingredient.nameJa,
      quantityLabelJa: packLabelJa(ingredient, offer),
      stockBefore: inventory[ingredient.id] ?? 0,
    });
    onRestock(ingredient.id);
  }

  const feedbackLanded =
    feedback !== null &&
    (feedback.kind === "PURCHASE"
      ? ownedIngredientIds.includes(feedback.ingredientId)
      : (inventory[feedback.ingredientId] ?? 0) > feedback.stockBefore);

  const scaleBody = scale ? (
    <ShopScaleBody
      dex={dex}
      ownedIngredientIds={ownedIngredientIds}
      unlockedForShopIngredientIds={unlockedForShopIngredientIds}
      pitzBalance={pitzBalance}
      inventory={inventory}
      starterStock={scale.starterStock}
      nowMs={scale.nowMs}
      highlightIngredientIds={highlightIngredientIds}
      onPurchaseCart={scale.onPurchaseCart}
      shopStatus={shopStatus}
      lockedCount={lockedCount}
      supply={scale.supply}
      resumeCart={scale.resumeCart}
    />
  ) : null;

  const bodyContent = scaleBody ?? (
    <>
      <div className="shop-overlay__top-row">
            <p className="shop-overlay__balance">
              <UiIcon name="coin" size="text" /> {pitzBalance} Pitz
            </p>
            {onOpenInventory && (
              <button type="button" className="shop-overlay__inventory-button" onClick={onOpenInventory}>
                <UiIcon name="basket" size="status" /> {t("shop.owned")}
              </button>
            )}
          </div>

          {feedback && feedbackLanded && (
            <p className="shop-overlay__feedback" aria-live="polite">
              {feedback.kind === "PURCHASE" ? (
                <>
                  <UiIcon name="box" size="text" /> {t("shop.bought", { name: feedback.ingredientNameJa, quantity: feedback.quantityLabelJa })}
                  <br />
                  <UiIcon name="pan" size="text" /> {t("shop.tryInMenuDev")}
                </>
              ) : (
                <>
                  <UiIcon name="box" size="text" /> {t("shop.restocked", { name: feedback.ingredientNameJa, quantity: feedback.quantityLabelJa })}
                </>
              )}
            </p>
          )}

          {highlightedNames.length > 0 && (
            <p className="shop-overlay__order-need" data-testid="shop-order-need">
              <UiIcon name="receipt" size="text" /> {t("shop.orderNeed", { names: highlightedNames.join(t("shop.separator")) })}
            </p>
          )}

          {shopStatus && shopStatus.nextFloor !== null && shopStatus.nextMaterialRank !== null && (
            // B案 Phase 2b: named by the title the next materials open with (駆け出し opens none, so it is skipped).
            <p className="shop-overlay__progress" data-shop-reputation-progress="true">
              <UiIcon name="soon" size="text" /> {t("shop.reputationProgress", { remaining: shopStatus.nextFloor - shopStatus.reputation, title: shopStatus.nextMaterialRank.title })}
            </p>
          )}

          {rows.length === 0 && (
            <p className="shop-overlay__empty">
              {t("shop.reputationHint")}
            </p>
          )}

          {/* #455: the tabs and the list share one wrapper so the tabs stay pinned (CSS `sticky`) while the
              list scrolls and release before the LOCKED section, which the tabs never filter. Shop only: ShelfTabs
              and the Inventory are untouched. */}
          {rows.length > 0 && (
            <div className="shop-overlay__shelf">
              <ShelfTabs
                majors={majorsPresent(listedIngredients)}
                families={familiesPresent(listedIngredients)}
                selection={activeSelection}
                onChange={setSelection}
              />

              {visibleRows.length === 0 && (
                <p className="shop-overlay__empty">{t("shop.emptyCategory")}</p>
              )}

              {visibleRows.length > 0 && (
                <div className="shop-overlay__list">
                  {visibleRows.map((row) => {
                    const { ingredient, state, offer } = row;
                    const price = state === "NEW" ? offer.packPrice : offer.refillPrice;
                    const shortfall = Math.max(0, price - pitzBalance);
                    // #378 Option 1 (OD-378-2): the same zero-stock mark for EVERY owned material -- never filtered,
                    // sorted or highlighted by what any Research Entry needs.
                    const outOfStock = state === "OWNED" && (inventory[ingredient.id] ?? 0) <= 0;
                    // 注文ボードの「お店で買う」: the order's missing materials only (never a Research Entry's, #378).
                    const orderNeed = highlighted.has(ingredient.id);
                    return (
                      <div
                        key={ingredient.id}
                        className={`shop-item${state === "NEW" ? " shop-item--new" : ""}${outOfStock ? " shop-item--empty" : ""}${orderNeed ? " shop-item--order-need" : ""}`}
                        data-ingredient-id={ingredient.id}
                        data-shop-state={state}
                        data-stock-state={outOfStock ? "EMPTY" : undefined}
                        data-order-need={orderNeed ? "true" : undefined}
                      >
                        <div className="shop-item__row">
                          <div className="shop-item__info">
                            <span className="shop-item__emoji">
                              <IngredientGlyph ingredient={ingredient} />
                            </span>
                            <span className="shop-item__name">{ingredient.nameJa}</span>
                            {orderNeed && <span className="shop-item__badge shop-item__badge--order">{t("shop.badge.orderNeed")}</span>}
                            {state === "NEW" && <span className="shop-item__badge">{t("shop.badge.new")}</span>}
                            {outOfStock && <span className="shop-item__badge shop-item__badge--empty">{t("shop.badge.outOfStock")}</span>}
                          </div>
                          <span className="shop-item__stock">{t("shop.stock")} {remainingStock(ingredient, inventory)}</span>
                        </div>
                        <FamilyTag ingredientId={ingredient.id} className="shop-item__family" />
                        <div className="shop-item__row">
                          <span className="shop-item__pack">
                            {state === "NEW" ? "" : "+"}
                            <UiIcon name="pizza" size="text" />
                            {packLabelJa(ingredient, offer)}
                          </span>
                          <div className="shop-item__buy">
                            <span className="shop-item__price">
                              {state === "NEW" ? t("shop.first") : t("shop.restock")} <UiIcon name="coin" size="text" /> {price} Pitz
                            </span>
                            {state === "NEW" ? (
                              <button
                                type="button"
                                className="shop-item__buy-button"
                                disabled={shortfall > 0}
                                onClick={() => handleBuy(row)}
                              >
                                {t("shop.buy")}
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="shop-item__restock-button"
                                disabled={shortfall > 0}
                                onClick={() => handleRefill(row)}
                              >
                                {t("shop.restockButton")}
                              </button>
                            )}
                          </div>
                        </div>
                        {shortfall > 0 && (
                          <p className="shop-item__shortfall">{t("shop.shortfall", { n: shortfall })}</p>
                        )}
                        {state === "NEW" && <p className="shop-item__unlocks"><IconText text={SHOP_NEW_MATERIAL_HINT_JA} /></p>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <ShopLockedSection count={lockedCount} />
    </>
  );

  if (variant === "screen") {
    return (
      <div
        className="tab-screen shop-screen shop-overlay__panel"
        data-testid="shop-screen"
        aria-hidden={ariaHidden || undefined}
      >
        <header className={`tab-screen__header dex-overlay__header${backAction ? " tab-screen__header--with-back" : ""}`}>
          {backAction && (
            <button
              type="button"
              className="tab-screen__back"
              data-testid="shop-return-button"
              onClick={backAction.onBack}
            >
              <UiIcon name="arrowLeft" size="text" /> {backAction.label}
            </button>
          )}
          <h1 className="tab-screen__title"><UiIcon name="cart" size="status" /> {t("shop.title")}</h1>
        </header>
        <div className="tab-screen__body dex-overlay__body shop-overlay__body">{bodyContent}</div>
        {tabBar}
      </div>
    );
  }

  return (
    <div
      className="dex-overlay"
      data-modal-kind="info"
      onClick={(event) => {
        if (isBackdropTap(event)) onClose();
      }}
    >
      <div className="dex-overlay__panel shop-overlay__panel" role="dialog" aria-modal="true" aria-label={t("shop.title")}>
        <div className="dex-overlay__header">
          <h2><UiIcon name="cart" size="status" /> {t("shop.title")}</h2>
          <ModalCloseButton className="dex-overlay__close dex-overlay__close--tap44" onClick={onClose} />
        </div>
        <div className="dex-overlay__body shop-overlay__body">{bodyContent}</div>
      </div>
    </div>
  );
}
