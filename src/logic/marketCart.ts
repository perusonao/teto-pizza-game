/**
 * 店の規模＋食材庫・在庫ライン P2（設計書 §4.7、Q-7・Q-7b）: 市場のカート購入の純関数。
 *
 * - カートは「食材 ID → パック数」。行で数量を入れ、下部バーの「買う」で 1 回の取引として確定する。
 *   確定は**全部か無しか**（1 行でも払えない・買えないなら何も変えない）。
 * - 価格・数量は既存の純関数（`purchaseFirstPack` / `refillPack` / `purchaseStarterPack`）だけが決める。ここは足し合わせるだけ。
 * - 行の種類: 初回パック（NEW。1 回だけ）・補充（OWNED）・スターター（30 Pitz、`starterLedger.in` に入る。フラグ ON のみ）。
 */
import { getIngredient, type Ingredient } from "../data/ingredients";
import type { InventoryState } from "../state/inventory";
import type { ShopGrowthSaveState } from "../state/save/shopGrowthSave";
import { isStarterIngredient, purchaseStarterPack } from "../state/starterPantry";
import {
  materialOffer,
  materialShopState,
  purchaseFirstPack,
  refillPack,
  starterMaterialOffer,
  type MaterialOffer,
} from "./materialShop";

/** 1 行で一度に入れられるパック数の上限（誤操作の予防。初回パックは常に 1）。 */
export const MARKET_CART_MAX_PACKS_PER_LINE = 5;

export type MarketLineKind = "FIRST" | "REFILL" | "STARTER";

export type MarketCart = Readonly<Record<string, number>>;

export interface MarketCartLine {
  ingredientId: string;
  packs: number;
}

export interface MarketOfferView {
  kind: MarketLineKind;
  offer: MaterialOffer;
  unitPrice: number;
  /** その行に入れられるパック数の上限（初回パックは 1）。 */
  maxPacks: number;
}

export interface MarketContext {
  ownedIngredientIds: readonly string[];
  unlockedForShopIngredientIds: readonly string[];
  /** `true` のときだけスターター行を買える（`SHOP_SCALE_ENABLED`）。 */
  starterForSale: boolean;
  /** 店の規模 P3（M-7）: 仕入れ枠。指定されたとき、ここに無い非スターター食材は買えない。省略 = 絞らない。 */
  supplyIngredientIds?: readonly string[];
}

/** その食材を市場で今買えるか。買えない（LOCKED・無限のスターター・未使用）なら `null`。 */
export function marketOfferView(ingredient: Ingredient, ctx: MarketContext): MarketOfferView | null {
  if (isStarterIngredient(ingredient)) {
    if (!ctx.starterForSale) return null;
    const offer = starterMaterialOffer(ingredient);
    return offer
      ? { kind: "STARTER", offer, unitPrice: offer.refillPrice, maxPacks: MARKET_CART_MAX_PACKS_PER_LINE }
      : null;
  }
  if (ctx.supplyIngredientIds && !ctx.supplyIngredientIds.includes(ingredient.id)) return null;
  const state = materialShopState(ingredient, ctx.ownedIngredientIds, ctx.unlockedForShopIngredientIds);
  if (state !== "NEW" && state !== "OWNED") return null;
  const offer = materialOffer(ingredient);
  if (!offer) return null;
  return state === "NEW"
    ? { kind: "FIRST", offer, unitPrice: offer.packPrice, maxPacks: 1 }
    : { kind: "REFILL", offer, unitPrice: offer.refillPrice, maxPacks: MARKET_CART_MAX_PACKS_PER_LINE };
}

/** カートを「買える行だけ・上限内・1 以上」に整える（未知の食材・買えない行・不正な数は落とす）。 */
export function normalizeMarketCart(cart: MarketCart, ctx: MarketContext): MarketCartLine[] {
  const lines: MarketCartLine[] = [];
  for (const [ingredientId, raw] of Object.entries(cart)) {
    const ingredient = getIngredient(ingredientId);
    if (!ingredient || !Number.isFinite(raw)) continue;
    const view = marketOfferView(ingredient, ctx);
    if (!view) continue;
    const packs = Math.min(view.maxPacks, Math.floor(raw));
    if (packs >= 1) lines.push({ ingredientId, packs });
  }
  return lines;
}

/** カートの合計（Pitz）。整えたあとの行だけを数える。 */
export function marketCartTotal(cart: MarketCart, ctx: MarketContext): number {
  let total = 0;
  for (const line of normalizeMarketCart(cart, ctx)) {
    const ingredient = getIngredient(line.ingredientId);
    const view = ingredient ? marketOfferView(ingredient, ctx) : null;
    if (view) total += view.unitPrice * line.packs;
  }
  return total;
}

/** 注文ボードから来たとき（Q-7b）: 足りない材料を 1 パックずつ入れたカート。買えない食材は入れない。 */
export function cartForShortages(ingredientIds: readonly string[], ctx: MarketContext): Record<string, number> {
  const cart: Record<string, number> = {};
  for (const id of ingredientIds) {
    const ingredient = getIngredient(id);
    if (ingredient && marketOfferView(ingredient, ctx)) cart[id] = 1;
  }
  return cart;
}

export type MarketCartFailureReason = "EMPTY" | "INSUFFICIENT_FUNDS" | "REJECTED";

export type MarketCartResult =
  | {
      success: true;
      nextOwnedIngredientIds: string[];
      nextInventory: InventoryState;
      nextShopGrowth: ShopGrowthSaveState | undefined;
      nextPitzBalance: number;
      spent: number;
      lines: MarketCartLine[];
    }
  | { success: false; reason: MarketCartFailureReason };

export interface MarketCartInput extends MarketContext {
  lines: readonly MarketCartLine[];
  inventory: InventoryState;
  shopGrowth: ShopGrowthSaveState | undefined;
  pitzBalance: number;
}

/**
 * カートの確定。行を順に既存の取引へ流し、**途中で 1 件でも失敗したら何も返さない**（呼び出し側は state を変えない）。
 * 成功時は Pitz・在庫・所持・スターター台帳を 1 回で返す（Pitz だけ・在庫だけが変わる状態を作らない）。
 */
export function applyMarketCart(input: MarketCartInput): MarketCartResult {
  const cart: Record<string, number> = Object.create(null);
  for (const line of input.lines) {
    if (!Number.isFinite(line.packs)) continue;
    const packs = Math.floor(line.packs);
    if (packs < 1) continue;
    cart[line.ingredientId] = (cart[line.ingredientId] ?? 0) + packs;
  }
  const lines = normalizeMarketCart(cart, input);
  if (lines.length === 0) return { success: false, reason: "EMPTY" };

  let owned: readonly string[] = input.ownedIngredientIds;
  let inventory = input.inventory;
  let shopGrowth = input.shopGrowth;
  let pitz = input.pitzBalance;
  let spent = 0;

  for (const line of lines) {
    const ingredient = getIngredient(line.ingredientId);
    if (!ingredient) return { success: false, reason: "REJECTED" };
    for (let i = 0; i < line.packs; i += 1) {
      if (isStarterIngredient(ingredient)) {
        const bought = purchaseStarterPack({ ingredient, shopGrowth, pitzBalance: pitz });
        if (!bought.success) return { success: false, reason: bought.reason === "INSUFFICIENT_FUNDS" ? "INSUFFICIENT_FUNDS" : "REJECTED" };
        shopGrowth = bought.nextShopGrowth;
        spent += bought.price;
        pitz = bought.nextPitzBalance;
        continue;
      }
      const state = materialShopState(ingredient, owned, input.unlockedForShopIngredientIds);
      const result =
        state === "NEW"
          ? purchaseFirstPack({
              ingredient,
              ownedIngredientIds: owned,
              unlockedForShopIngredientIds: input.unlockedForShopIngredientIds,
              inventory,
              pitzBalance: pitz,
            })
          : refillPack({ ingredient, ownedIngredientIds: owned, inventory, pitzBalance: pitz });
      if (!result.success) return { success: false, reason: result.reason === "INSUFFICIENT_FUNDS" ? "INSUFFICIENT_FUNDS" : "REJECTED" };
      owned = result.nextOwnedIngredientIds;
      inventory = result.nextInventory;
      spent += result.price;
      pitz = result.nextPitzBalance;
    }
  }
  return {
    success: true,
    nextOwnedIngredientIds: [...owned],
    nextInventory: inventory,
    nextShopGrowth: shopGrowth,
    nextPitzBalance: pitz,
    spent,
    lines,
  };
}
