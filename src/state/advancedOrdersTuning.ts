/**
 * 上級注文 1.0 の数値（docs/design/TETO_ADVANCED-ORDERS_1.0_DESIGN_2026-12-11.md §4・§5.2.3・§6.2。Owner 判断 A-1〜A-23 は
 * PR #1137 のコメント 2026-12-11 で「すべて推奨案」と確定）。すべて**仮置き**で、実測（§6.5・PR-5）で調整する前提。
 *
 * 定数だけを置く（関数は ./advancedOrders.ts）。値を変えるときは、ここと設計書の表を同じ PR で直し、
 * ./advancedOrdersTuning.gate.test.ts の期待値も Owner 決定の記録つきで更新する（§6.5-1）。
 */

/** 上級注文の種類（内部名: 記憶注文 = MEMORY、焼き上級 = BAKE。§5）。セーブの `onBoard[].kind`・`stats` のキーと同じ文字列。 */
export const ADVANCED_ORDER_KINDS = Object.freeze(["MEMORY", "BAKE"] as const);
export type AdvancedOrderKind = (typeof ADVANCED_ORDER_KINDS)[number];

// ---------------------------------------------------------------------------------------------
// 解放（§3.1・A-1）
// ---------------------------------------------------------------------------------------------

/**
 * 解放する注文ボードの段階（ボードの `playerStage` = `chapterForReputation` の章。章 2 = 一人前（小さな店、評判 40））。
 * A-1: 一人前から記憶注文・焼き上級の両方。ランクアップ条件 1.0 以降は保存ランクに従う（ボードの段階の決め方そのまま）。
 */
export const ADVANCED_UNLOCK_PLAYER_STAGE = 2;

// ---------------------------------------------------------------------------------------------
// 出現（§4.2・§4.3・A-2〜A-5）
// ---------------------------------------------------------------------------------------------

/** A-2: 新しく引く注文 1 件ごとの上級の確率（解放後・対象外の枠を除く）。 */
export const ADVANCED_CHANCE_PER_NEW_ORDER = 0.25;

/** A-3: ボード上の上級の同時数の上限。 */
export const ADVANCED_MAX_ON_BOARD = 1;

/** A-5: 種類の配分（重み）。0 にした種類は出ない（片方だけを有効にする手段。A-19）。全部 0 なら上級は出ない。 */
export const ADVANCED_KIND_WEIGHTS: Readonly<Record<AdvancedOrderKind, number>> = Object.freeze({ MEMORY: 50, BAKE: 50 });

// ---------------------------------------------------------------------------------------------
// 焼き上級のフェード（§5.2.3・A-9）。焼きの時計（`bakeProgress` の経過秒）で決める。画面への接続は PR-4。
// ---------------------------------------------------------------------------------------------

/** ゾーンが薄くなり始める時刻（秒）。それまでは不透明度 1。 */
export const ADVANCED_BAKE_GUIDE_FADE_START_S = 0.6;
/** ゾーンが消え終わる時刻（秒）。ここから先は不透明度 0（針は残す、A-10）。 */
export const ADVANCED_BAKE_GUIDE_FADE_END_S = 1.2;

// ---------------------------------------------------------------------------------------------
// 達成と報酬（§6.2・A-12・A-13）
// ---------------------------------------------------------------------------------------------

/** A-12: 上級の達成 = この★以上で提供（両方の種類で同じ）。 */
export const ADVANCED_MET_MIN_STARS = 3;

/** A-13: 上級ボーナスの Pitz（添字 = ★ − 1）。注文レシピの段階係数を掛けて四捨五入する。★1・★2 は未達で 0。 */
export const ADVANCED_BONUS_PITZ_BY_STARS: readonly [number, number, number, number, number] = Object.freeze([0, 0, 40, 60, 90]) as readonly [
  number,
  number,
  number,
  number,
  number,
];

/** A-13: 上級ボーナスの評判（添字 = ★ − 1）。評判の入口 `addReputation` へ加算で渡す（評判は下がらない原則は不変）。 */
export const ADVANCED_BONUS_REPUTATION_BY_STARS: readonly [number, number, number, number, number] = Object.freeze([0, 0, 1, 2, 2]) as readonly [
  number,
  number,
  number,
  number,
  number,
];

// 満足度（§7.1・A-16）: 上級達成は常連 1.0 の `SATISFACTION_CONDITION_BONUS`（+1）を共用する（ここに別の値を持たない）。
// 呼び出し側は `satisfactionDelta` / `applyRegularService` の `conditionMet` に上級の達成を渡す。
