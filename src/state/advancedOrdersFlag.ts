import { advancedOrdersPreviewOptedIn, advancedOrdersPreviewOptedOut } from "../preview/advancedOrdersPreview";

/**
 * 上級注文 1.0（docs/design/TETO_ADVANCED-ORDERS_1.0_DESIGN_2026-12-11.md §11・A-19）の単一の本番機能フラグ。
 *
 * PR-1〜PR-5 はこのフラグを OFF のまま積み、Owner 決定（2026-12-14）で本番 ON。ロールバックはこの定数を `false` に戻す。
 * ON: 一人前（評判 40）以降、新しく引く注文の 25% が上級（記憶注文／焼き上級）になり、記録は保存の `advancedOrders` に載る。
 * OFF にすると現行（上級導入前）の挙動と完全に同一（保存済みの `advancedOrders` は元のまま残る）: 上級の抽選・「普通に作る」・上級ボーナス・記録はどこからも呼ばれず、セーブの `advancedOrders` にも何も書かない。
 *
 * 種類ごとのフラグは持たない（A-19）。片方だけを有効にするときは ./advancedOrdersTuning.ts の `ADVANCED_KIND_WEIGHTS` の片方を 0 にする。
 *
 * PR-2 でボードの補充・精算の配線、PR-3 で記憶注文の画面（`state.advancedOrders` があるときだけ描く）まで入った。
 */
export const ADVANCED_ORDERS_ENABLED = true;

/**
 * 実行時の有効判定。本番ビルドでは `ADVANCED_ORDERS_ENABLED`（ON）をそのまま返す。
 * PR-3 から、Preview／DEV ビルド限定の確認スイッチ `?advancedOrdersPreview=on`（../preview/advancedOrdersPreview.ts）で、そのページ読み込みの間だけ
 * ON にできる（記憶注文の画面の HV・E2E 用。ストレージへは保存しない。本番ビルドではこの分岐ごと除去される）。種類を選ぶ形（`?advancedOrder=memory|bake`）は PR-5。
 * 逆に `?advancedOrdersPreview=off` はそのページ読み込みの間だけ OFF にする（Preview／DEV 限定）。本番 ON にしたので、
 * 「フラグ OFF なら何も出ない」を確かめる e2e を OFF の経路で動かすため（`isShopScaleEnabled()` の `?shopScale=off` と同じ形）。
 */
export function isAdvancedOrdersEnabled(): boolean {
  if (advancedOrdersPreviewOptedOut()) return false;
  return ADVANCED_ORDERS_ENABLED || advancedOrdersPreviewOptedIn();
}
