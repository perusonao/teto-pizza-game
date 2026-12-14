/**
 * 本編購入 1.0 PR-1（docs/design/TETO_PURCHASE_1.0_DESIGN_2026-12-14.md §3）: 無料で遊べる範囲の定義。
 *
 * 決定の出典: `docs/design/PIZZA_GAME_SSOT.md` §4 の改訂（2026-12-12 Owner 承認）。
 * 無料範囲は第1章 12 品・一人前（小さな店）・上級注文・特別注文・常連 3 人まで。第2章以降と職人より上は本編（買い切り）で開く。
 *
 * ここは判定の材料だけで、PR-1 ではどこにも配線しない（鍵をかけるのは PR-2）。配線するときも、本編を持っている人と、購入の機能が
 * OFF のとき（`hasFullGameAccess()` が true）は、今と同じ挙動になる。
 */

/** 無料で遊べる最後の章（第1章 = 屋台の 12 品）。第2章は一人前（小さな店）で開くが、メニュー入りは本編が要る。 */
export const FREE_CHAPTER_MAX = 1;

/** 無料で上がれる最後の段位（`SHOP_RANKS` の level 3 = 一人前・小さな店）。職人（人気店）より上は本編が要る。 */
export const FREE_RANK_LEVEL_MAX = 3;

/** 無料で迎えられる常連の人数。4 人目からは本編が要る。 */
export const FREE_REGULARS_MAX = 3;

/** その章のレシピをメニューに入れられるか。 */
export function isChapterOpenFor(chapter: number, fullGame: boolean): boolean {
  return fullGame || chapter <= FREE_CHAPTER_MAX;
}

/** その段位（`ShopRank.level`）へ上がれるか。拡張費（Pitz）と条件は別に要る（購入後も同じ、Owner 決定 2026-12-14 論点1）。 */
export function isRankLevelOpenFor(level: number, fullGame: boolean): boolean {
  return fullGame || level <= FREE_RANK_LEVEL_MAX;
}

/** 迎えられる常連の上限。本編を持っていれば上限なし（`null`）。 */
export function regularsCapFor(fullGame: boolean): number | null {
  return fullGame ? null : FREE_REGULARS_MAX;
}
