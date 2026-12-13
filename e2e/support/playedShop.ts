/**
 * 常連・店の規模の本番 ON（Owner 決定 2026-12-13）後の「遊んでいる人」のセーブの形をシードに足す共通ヘルパー。
 *
 * ON 後の初回起動だけ、既存セーブには（1）スターターの初回配布と「開店準備のスターターを届けました」バナー、
 * （2）市場・注文ボードを最初に開くときの仕入れ枠／メニュー枠の選択画面、が出る。旧形式のシード（`shopGrowth` / `shopSetup` なし）を使う
 * 既存の e2e はそれらを前提にしていないので、シードを「配布済み・枠は決め済み」にして、各フローが本来確かめたいことに集中させる。
 * 初回起動のバナー・選択画面そのものは `e2e/shop-scale-p*.spec.ts` が確かめる。
 *
 * 期待値は変えない。足すのは保存値だけ（`shopGrowth` が既にあるシードには何もしない）。
 */

const STARTER_IDS = ["tomato-sauce", "mozzarella", "basil"] as const;
/** 最大の店（伝説の店）の枠。決め済みの選択がこれを超えると、選択画面が出る（`src/logic/progression/shopScale.ts`）。 */
const MAX_SUPPLY_SLOTS = 68;
const MAX_MENU_SLOTS = 52;

/** 3 時間（JST 境界）ごとの補充スロット。`lastSlot` を今にして、起動直後に補充のお知らせを出さない。 */
export const refillSlotNow = () => Math.floor((Date.now() + 9 * 3600e3) / (3 * 3600e3));

export interface PlayedShopOptions {
  /** 店のランク（既定 1）。 */
  rank?: number;
  /** 仕入れ枠で選んだ材料（既定: セーブの `ownedIngredientIds` のうちスターター以外）。 */
  supply?: readonly string[];
  /** メニュー枠で選んだレシピ（既定: セーブの dex の全レシピ）。 */
  menu?: readonly string[];
  /** `false` なら `shopSetup` を足さない（枠が足りている・自動選択で足りるシード用。新しく並ぶ材料を市場に出したいとき）。 */
  setup?: boolean;
}

type SaveLike = {
  dex?: ReadonlyArray<{ recipeId: string }>;
  ownedIngredientIds?: readonly string[];
  shopGrowth?: unknown;
  shopSetup?: unknown;
};

/** 配布済みのスターター台帳。多めに積み、無関係なテストの途中でスターター不足にならないようにする。 */
export const playedShopGrowth = (rank = 1) => ({
  v: 1,
  rank,
  starterLedger: {
    "tomato-sauce": { in: 1000, out: 0 },
    mozzarella: { in: 3000, out: 0 },
    basil: { in: 2000, out: 0 },
  },
  starterRefill: { lastSlot: refillSlotNow() },
  grants: ["starter-initial"],
});

/** `save` に ON 後の既存プレイヤーの保存形（`shopGrowth` と `shopSetup`）を足して返す。元のオブジェクトは変えない。 */
export function withPlayedShop<T extends SaveLike>(save: T, options: PlayedShopOptions = {}): T {
  const owned = save.ownedIngredientIds ?? [];
  // 枠を超える選択は選択画面を呼ぶので、最大の店の枠で切る（先頭ほど優先）。
  const supply = (options.supply ?? owned.filter((id) => !(STARTER_IDS as readonly string[]).includes(id))).slice(0, MAX_SUPPLY_SLOTS);
  const menu = (options.menu ?? (save.dex ?? []).map((d) => d.recipeId)).slice(0, MAX_MENU_SLOTS);
  return {
    ...save,
    shopGrowth: save.shopGrowth ?? playedShopGrowth(options.rank ?? 1),
    ...(options.setup === false
      ? {}
      : {
          shopSetup: save.shopSetup ?? {
            v: 1,
            menu: { rev: 1, recipeIds: [...menu] },
            supply: { rev: 1, ingredientIds: [...supply] },
          },
        }),
  };
}

/** JSON 文字列のセーブ版。 */
export function withPlayedShopJson(json: string, options: PlayedShopOptions = {}): string {
  return JSON.stringify(withPlayedShop(JSON.parse(json) as SaveLike, options));
}
