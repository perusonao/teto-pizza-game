/**
 * 上級注文 1.0（docs/design/TETO_ADVANCED-ORDERS_1.0_DESIGN_2026-12-11.md §11・A-19）の単一の本番機能フラグ。
 *
 * PR-1〜PR-4 はこのフラグを OFF のまま積み、PR-5 の Owner 実機プレイの後に ON の判断をする（Owner 判断 2026-12-11、PR #1137 のコメント）。
 * OFF の間は現行の挙動と完全に同一: 上級の抽選・「普通に作る」・上級ボーナス・記録はどこからも呼ばれず、セーブの `advancedOrders` にも何も書かない。
 *
 * 種類ごとのフラグは持たない（A-19）。片方だけを有効にするときは ./advancedOrdersTuning.ts の `ADVANCED_KIND_WEIGHTS` の片方を 0 にする。
 *
 * PR-1 時点では、ゲーム（reducer・画面）はまだこのフラグも ./advancedOrders.ts も読まない（接続は PR-2 以降）。
 */
export const ADVANCED_ORDERS_ENABLED = false;

/** 実行時の有効判定。Preview／DEV の確認スイッチ（`?advancedOrder=memory|bake`）は PR-5 で足す（PR-1 では定数をそのまま返す）。 */
export function isAdvancedOrdersEnabled(): boolean {
  return ADVANCED_ORDERS_ENABLED;
}
