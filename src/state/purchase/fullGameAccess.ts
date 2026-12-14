/**
 * 本編購入 1.0 PR-2（docs/design/TETO_PURCHASE_1.0_DESIGN_2026-12-14.md §3・§4）: ゲームが読む「いま本編を遊べるか」と、そこから決まる鍵。
 *
 * - 進行モデル（メニュー・章）と reducer（店の拡張）が毎回ストレージを読まないよう、判定（`hasFullGameAccess()`）を 1 回だけ読んで覚える。
 * - 権利の控えを書き換えたら（購入・復元・返金の反映。PR-4・PR-6）、`refreshFullGameAccess()` で読み直す。
 * - 購入の機能フラグが OFF の間は常に true なので、ここから決まる鍵はどれも開いたまま（今と同じ挙動）。
 * - テストは `setFullGameAccessOverride(true | false)` で差し替え、`null` で戻す（店の昇格の `setShopPromotionOverride` と同じ形）。
 *
 * 鍵は「読むとき」にかける。セーブには何も書かないので、権利が外れたら（返金・家族共有の解除）第2章以降はメニューから外れ、
 * 権利が戻ればそのまま戻る。セーブは消えない（§4）。
 */
import { hasFullGameAccess } from "./entitlement";
import { FREE_CHAPTER_MAX, isRankLevelOpenFor } from "./freeScope";

let cached: boolean | null = null;
let override: boolean | null = null;

/** いま本編（第2章以降のメニュー入り・職人より上への拡張）を遊べるか。 */
export function currentFullGameAccess(): boolean {
  if (override !== null) return override;
  cached ??= hasFullGameAccess();
  return cached;
}

/** 権利の控えを書き換えた後に呼ぶ。判定を読み直して返す。 */
export function refreshFullGameAccess(): boolean {
  cached = null;
  return currentFullGameAccess();
}

/** テスト用の差し替え（`null` で実際の判定に戻す）。 */
export function setFullGameAccessOverride(value: boolean | null): void {
  override = value;
}

/** メニューに入れられる最後の章。本編を持っていれば上限なし（+Infinity）、持っていなければ第1章。 */
export function menuChapterLimit(fullGame: boolean = currentFullGameAccess()): number {
  return fullGame ? Number.POSITIVE_INFINITY : FREE_CHAPTER_MAX;
}

/**
 * その章のレシピがメニュー入りできるか。カタログに無いレシピ（章 `null`）は鍵の対象外（進行モデルが「開いている」と読むのと同じ）。
 * 第2章の材料は未購入でも Pitz で買える（D-4）ので、材料の開き方はここで変えない。
 */
export function isMenuChapterAllowed(chapter: number | null, fullGame: boolean = currentFullGameAccess()): boolean {
  return chapter === null || chapter <= menuChapterLimit(fullGame);
}

/** その段位（`ShopRank.level`）へ拡張できるか。拡張費と条件は別に要る（D-1）。 */
export function canExpandToRankLevel(level: number, fullGame: boolean = currentFullGameAccess()): boolean {
  return isRankLevelOpenFor(level, fullGame);
}
