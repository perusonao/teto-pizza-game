/**
 * 客の顔 v1（Issue #980）：注文ボードのカードに出す「注文客」のキャストと、レシピ ID → 客 の対応表。
 *
 * - 割り当ては **レシピ固定**（Owner 決定 2026-12-02／2026-12-03 人物設定に合わせて再割り当て）。同じレシピの注文には、いつ・どの枠に出ても同じ客が付く。
 *   セッション・抽選・注文 ID では変わらない（セーブにも保存しない：顔はレシピから決まる）。
 * - 各レシピの客は、そのレシピの段階（./menuCatalog.ts の chapter）までに登場している客（`debutStage` ≦ chapter）から、
 *   好みの傾向が合う 1 人を選んでいる。整合性は ./orderCustomers.test.ts が固定する。
 * - 常連システム 1.0（D-17、Owner 決定 2026-12-07）: この表は表示に加えて**満足度・常連リクエストの入力でもある**（../state/regulars.ts）。
 *   常連用の別リストは作らず、ここを正本とする。割り当ての変更は Owner 承認事項で、../state/regulars.test.ts が客ごとの担当レシピを固定する。
 *   注文ボードの抽選・詰み防止・報酬の式はこの表を読まない。表に無いレシピの保険（`orderCustomerForRecipe`）は表示専用で、常連のロジックは使わない。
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
      { key: "fumi", nameJa: "フミさん", debutStage: 1, tasteJa: "あっさり系（マリナーラ、野菜）" },
      { key: "sota", nameJa: "ソウタ", debutStage: 1, tasteJa: "ペパロニ、コーン系、子ども向け" },
      { key: "kenji", nameJa: "ケンジ", debutStage: 1, tasteJa: "野菜たっぷり、あっさり系（健康志向）" },
      { key: "takuya", nameJa: "タクヤ", debutStage: 2, tasteJa: "ガッツリ系（仕事帰りの肉・ボリューム系）" },
      { key: "yui", nameJa: "ユイ", debutStage: 2, tasteJa: "チーズ系、新作好き" },
      { key: "ren", nameJa: "レン", debutStage: 2, tasteJa: "ボリューム系、肉多め" },
      { key: "mika", nameJa: "ミカ", debutStage: 3, tasteJa: "バランス系、野菜も入るもの" },
      { key: "akari", nameJa: "アカリ", debutStage: 3, tasteJa: "新作・見た目が映えるもの" },
      { key: "marco", nameJa: "マルコ", debutStage: 4, tasteJa: "本場イタリアの王道系" },
      { key: "gen", nameJa: "ゲンさん", debutStage: 5, tasteJa: "シンプルなもので真価を見る" },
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
  funghi: "kenji",
  bismarck: "sota",
  "breakfast-pizza": "sota",
  pepperoni: "sota",
  salsiccia: "sota",
  bambino: "sota",
  hawaiian: "sota",
  "melanzane-pizza": "kenji",
  "parmigiana-pizza": "fumi",
  fugazza: "kenji",
  // 第2段階（小さな店）：＋タクヤ・ユイ・レン
  napoletana: "fumi",
  "tonno-e-cipolla": "kenji",
  genovese: "yui",
  capricciosa: "takuya",
  "meat-lovers": "ren",
  "pizza-portuguesa": "ren",
  aussie: "ren",
  "brazilian-calabresa": "takuya",
  "grandma-pizza": "fumi",
  "pizza-bianca": "fumi",
  "quattro-formaggi": "yui",
  "pesto-caprese": "yui",
  // 第3段階（人気店）：＋ミカ・アカリ
  "spinach-artichoke-pizza": "mika",
  "full-english-pizza": "takuya",
  "pesto-pollo": "mika",
  "pesto-gamberi": "mika",
  "puttanesca-pizza": "fumi",
  vongole: "kenji",
  "chilean-napolitana": "akari",
  "new-haven-apizza": "akari",
  "pesto-vegetariana": "mika",
  "ratatouille-pizza": "kenji",
  "prosciutto-funghi": "mika",
  "veggie-supreme-pizza": "kenji",
  // 第4段階（有名店）：＋マルコ
  flammkuchen: "yui",
  "sichuan-eggplant-pizza": "akari",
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
  "diavola-pizza": "marco",
  "porcini-pizza": "gen",
  "goulash-pizza": "takuya",
  "baingan-bharta-pizza": "mika",
  "pesto-burrata-pizza": "gen",
  "pesto-noci-pizza": "gen",
  "buffalo-chicken": "ren",
  "speck-e-brie": "gen",
  "apple-cinnamon-dessert": "yui",
  "peruvian-aji-amarillo": "akari",
  "south-african-boerewors": "takuya",
  "ikura-salmon-pizza": "akari",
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
