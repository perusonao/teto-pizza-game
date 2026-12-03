/**
 * 注文ボードのカードに表示する注文客の顔と名前（Issue #980「客の顔 v1」、表示専用）。
 *
 * 客はレシピ固定（../data/orderCustomers.ts の `RECIPE_CUSTOMER`）。ここでは客のキーを PR #948 で追加された
 * 公式 10 人分の顔アセットへ対応付けるだけで、セーブ形式や注文ロジック（`src/state/orderBoard.ts`）には触らない。
 * 同じレシピの注文は、リロード・枠の補充・抽選のやり直しをしても同じ客の顔と名前になる。
 */
import customerAkariImg from "../assets/characters/customer-akari.webp";
import customerFumiImg from "../assets/characters/customer-fumi.webp";
import customerGenImg from "../assets/characters/customer-gen.webp";
import customerKenjiImg from "../assets/characters/customer-kenji.webp";
import customerMarcoImg from "../assets/characters/customer-marco.webp";
import customerMikaImg from "../assets/characters/customer-mika.webp";
import customerRenImg from "../assets/characters/customer-ren.webp";
import customerSotaImg from "../assets/characters/customer-sota.webp";
import customerTakuyaImg from "../assets/characters/customer-takuya.webp";
import customerYuiImg from "../assets/characters/customer-yui.webp";
import { orderCustomerForRecipe, type OrderCustomerKey } from "../data/orderCustomers";

export interface OrderCustomerArt {
  readonly key: OrderCustomerKey;
  readonly nameJa: string;
  readonly src: string;
}

/** 客のキー → 顔アセット（10 人すべて src/assets/characters/ に存在）。 */
export const ORDER_CUSTOMER_PORTRAITS: Readonly<Record<OrderCustomerKey, string>> = Object.freeze({
  fumi: customerFumiImg,
  sota: customerSotaImg,
  kenji: customerKenjiImg,
  takuya: customerTakuyaImg,
  yui: customerYuiImg,
  ren: customerRenImg,
  mika: customerMikaImg,
  akari: customerAkariImg,
  marco: customerMarcoImg,
  gen: customerGenImg,
});

/** レシピ ID から注文客の顔と名前を返す（レシピ固定・決定的。セーブ・ロジック不変）。 */
export function orderCustomerArtFor(recipeId: string): OrderCustomerArt {
  const customer = orderCustomerForRecipe(recipeId);
  return { key: customer.key, nameJa: customer.nameJa, src: ORDER_CUSTOMER_PORTRAITS[customer.key] };
}
