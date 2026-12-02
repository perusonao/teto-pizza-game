/**
 * 注文ボードのカードに表示するお客さんの顔アセット（PR #948 で追加された公式 10 人分、表示専用）。
 *
 * セーブ形式や注文ロジック（`src/state/orderBoard.ts`）には触らず、`order.id`（`board-<seq>`）から
 * 決定的に 1 人を選ぶ。連番 mod 10 で割り当てるため、並んだ 3 枚のお客さんが重なりにくく、
 * リロードや他枠の補充でも同じ注文の顔は変わらない。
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

export interface OrderCustomerArt {
  readonly key: "akari" | "yui" | "sota" | "marco" | "mika" | "kenji" | "fumi" | "ren" | "takuya" | "gen";
  readonly src: string;
}

export const ORDER_CUSTOMER_ARTS: readonly OrderCustomerArt[] = Object.freeze([
  Object.freeze({ key: "akari", src: customerAkariImg }),
  Object.freeze({ key: "yui", src: customerYuiImg }),
  Object.freeze({ key: "sota", src: customerSotaImg }),
  Object.freeze({ key: "marco", src: customerMarcoImg }),
  Object.freeze({ key: "mika", src: customerMikaImg }),
  Object.freeze({ key: "kenji", src: customerKenjiImg }),
  Object.freeze({ key: "fumi", src: customerFumiImg }),
  Object.freeze({ key: "ren", src: customerRenImg }),
  Object.freeze({ key: "takuya", src: customerTakuyaImg }),
  Object.freeze({ key: "gen", src: customerGenImg }),
]);

const BOARD_SEQ_PATTERN = /^board-(\d+)$/;

/** `order.id` から表示用のお客さんアセットを決定的に返す（セーブ・ロジック不変）。 */
export function orderCustomerArtFor(orderId: string): OrderCustomerArt {
  const match = BOARD_SEQ_PATTERN.exec(orderId);
  if (match) {
    const seq = Number(match[1]);
    const index = ((seq - 1) % ORDER_CUSTOMER_ARTS.length + ORDER_CUSTOMER_ARTS.length) % ORDER_CUSTOMER_ARTS.length;
    return ORDER_CUSTOMER_ARTS[index];
  }
  let hash = 0;
  for (let i = 0; i < orderId.length; i++) {
    hash = (hash * 31 + orderId.charCodeAt(i)) >>> 0;
  }
  return ORDER_CUSTOMER_ARTS[hash % ORDER_CUSTOMER_ARTS.length];
}
