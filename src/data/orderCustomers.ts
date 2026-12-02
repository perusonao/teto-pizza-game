/**
 * 客の顔 v1（Issue #980）：注文ボードのカードに出す「注文客」のキャストと、レシピ ID → 客 の対応表。
 *
 * - 割り当ては **レシピ固定**（Owner 決定 2026-12-02）。同じレシピの注文には、いつ・どの枠に出ても同じ客が付く。
 *   セッション・抽選・注文 ID では変わらない（セーブにも保存しない：顔はレシピから決まる）。
 * - 各レシピの客は、そのレシピの段階（./menuCatalog.ts の chapter）までに登場している客（`debutStage` ≦ chapter）から、
 *   好みの傾向が合う 1 人を選んでいる。整合性は ./orderCustomers.test.ts が固定する。
 * - 表示専用のデータ。進行・報酬・抽選・詰み防止・満足度のロジックはこの表を読まない。
 * - 顔画像は src/assets/characters/customer-<key>.webp（PR #948）。画像の対応付けは ../screens/orderCustomerArt.ts。
 */
import type { RecipeId } from "./recipes";

export type OrderCustomerKey =
  | "fumi"
  | "sota"
  | "kenji"
  | "takuya"
  | "yui"
  | "ren"
  | "mika"
  | "akari"
  | "marco"
  | "gen";

export interface OrderCustomer {
  readonly key: OrderCustomerKey;
  /** カードに出す名前。 */
  readonly nameJa: string;
  /** 登場する段階（1 屋台 / 2 小さな店 / 3 人気店 / 4 有名店 / 5 伝説の店）。 */
  readonly debutStage: 1 | 2 | 3 | 4 | 5;
  /** 好みの傾向（割り当ての根拠。画面には出さない）。 */
  readonly tasteJa: string;
}

/** キャスト 10 人（登場段階順）。 */
export const ORDER_CUSTOMERS: readonly OrderCustomer[] = Object.freeze(
  (
    [
      { key: "fumi", nameJa: "フミさん", debutStage: 1, tasteJa: "昔ながらのシンプルな味・野菜" },
      { key: "sota", nameJa: "ソウタ", debutStage: 1, tasteJa: "子どもが好きな食べやすい味・甘め" },
      { key: "kenji", nameJa: "ケンジ", debutStage: 1, tasteJa: "ボリューム・肉・たまご" },
      { key: "takuya", nameJa: "タクヤ", debutStage: 2, tasteJa: "本場イタリアの定番・魚介の塩味" },
      { key: "yui", nameJa: "ユイ", debutStage: 2, tasteJa: "チーズ・バジル・さわやかな味" },
      { key: "ren", nameJa: "レン", debutStage: 2, tasteJa: "世界のボリュームピザ・ピリ辛" },
      { key: "mika", nameJa: "ミカ", debutStage: 3, tasteJa: "野菜たっぷり・彩り・ヘルシー" },
      { key: "akari", nameJa: "アカリ", debutStage: 3, tasteJa: "各国のご当地ピザ・見た目が楽しい" },
      { key: "marco", nameJa: "マルコ", debutStage: 4, tasteJa: "地中海の魚介・イタリアの本格派" },
      { key: "gen", nameJa: "ゲンさん", debutStage: 5, tasteJa: "素材の味・通好みの逸品" },
    ] satisfies OrderCustomer[]
  ).map((c) => Object.freeze(c)),
);

/**
 * レシピ ID → 客（段階順、./menuCatalog.ts の MENU_CATALOG と同じ並び）。採用 60 レシピすべてを網羅する。
 * 採用外のレシピ（このリストに無いもの）は shop モードの注文ボードに出ないため載せない。
 */
export const RECIPE_CUSTOMER: Readonly<Partial<Record<RecipeId, OrderCustomerKey>>> = Object.freeze({
  // 第1段階（屋台）：フミさん・ソウタ・ケンジ
  margherita: "fumi",
  marinara: "fumi",
  funghi: "fumi",
  bismarck: "kenji",
  "breakfast-pizza": "sota",
  pepperoni: "sota",
  salsiccia: "kenji",
  bambino: "sota",
  hawaiian: "sota",
  "melanzane-pizza": "fumi",
  "parmigiana-pizza": "fumi",
  fugazza: "kenji",
  // 第2段階（小さな店）：＋タクヤ・ユイ・レン
  napoletana: "takuya",
  "tonno-e-cipolla": "takuya",
  genovese: "yui",
  capricciosa: "takuya",
  "meat-lovers": "kenji",
  "pizza-portuguesa": "ren",
  aussie: "ren",
  "brazilian-calabresa": "ren",
  "grandma-pizza": "fumi",
  "pizza-bianca": "yui",
  "quattro-formaggi": "yui",
  "pesto-caprese": "yui",
  // 第3段階（人気店）：＋ミカ・アカリ
  "spinach-artichoke-pizza": "mika",
  "full-english-pizza": "akari",
  "pesto-pollo": "kenji",
  "pesto-gamberi": "mika",
  "puttanesca-pizza": "takuya",
  vongole: "takuya",
  "chilean-napolitana": "akari",
  "new-haven-apizza": "akari",
  "pesto-vegetariana": "mika",
  "ratatouille-pizza": "mika",
  "prosciutto-funghi": "yui",
  "veggie-supreme-pizza": "mika",
  // 第4段階（有名店）：＋マルコ
  flammkuchen: "akari",
  "sichuan-eggplant-pizza": "ren",
  "curry-pizza-japan": "sota",
  "cuban-pizza": "ren",
  "california-style-pizza": "mika",
  "shirasu-pizza": "fumi",
  "yuzu-shrimp-pizza": "yui",
  boscaiola: "marco",
  pescatore: "marco",
  "frutti-di-mare": "marco",
  "peking-duck-pizza": "akari",
  "thai-chicken-pizza": "akari",
  // 第5段階（伝説の店）：＋ゲンさん
  "diavola-pizza": "ren",
  "porcini-pizza": "gen",
  "goulash-pizza": "gen",
  "baingan-bharta-pizza": "akari",
  "pesto-burrata-pizza": "marco",
  "pesto-noci-pizza": "mika",
  "buffalo-chicken": "ren",
  "speck-e-brie": "gen",
  "apple-cinnamon-dessert": "sota",
  "peruvian-aji-amarillo": "akari",
  "south-african-boerewors": "kenji",
  "ikura-salmon-pizza": "gen",
});

const CUSTOMER_BY_KEY: ReadonlyMap<OrderCustomerKey, OrderCustomer> = new Map(ORDER_CUSTOMERS.map((c) => [c.key, c]));

export function orderCustomerByKey(key: OrderCustomerKey): OrderCustomer {
  return CUSTOMER_BY_KEY.get(key)!;
}

/**
 * レシピの注文客。対応表に無いレシピ（採用外・開発用カタログ）は表に頼らず、レシピ ID から決定的に第1段階の客を返す
 * （表示が欠けないための保険。採用 60 レシピは表で必ず決まる）。
 */
export function orderCustomerForRecipe(recipeId: string): OrderCustomer {
  const key = RECIPE_CUSTOMER[recipeId as RecipeId];
  if (key) return orderCustomerByKey(key);
  const fallback = ORDER_CUSTOMERS.filter((c) => c.debutStage === 1);
  let hash = 0;
  for (let i = 0; i < recipeId.length; i++) hash = (hash * 31 + recipeId.charCodeAt(i)) >>> 0;
  return fallback[hash % fallback.length];
}
