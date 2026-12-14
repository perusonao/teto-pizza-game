import { purchasePreviewOptedIn } from "../preview/purchasePreview";

/**
 * 本編購入 1.0（docs/design/TETO_PURCHASE_1.0_DESIGN_2026-12-14.md）の単一の本番機能フラグ。
 *
 * PR-1〜PR-6 はこのフラグを OFF のまま積み、ON にするのはアプリ公開の PR-7 だけ（Owner 決定 2026-12-14: アプリを出すまでは
 * Web 版も今のまま全 60 品を遊べる）。OFF の間は現行の挙動と完全に同一: 「本編を持っているか」は常に「持っている」と同じ扱いで、
 * 鍵・購入画面・権利の控えの書き込みはどこからも起きない。
 *
 * ロールバックはこの定数を `false` に戻す。
 */
export const PURCHASE_ENABLED = false;

/**
 * 実行時の有効判定。本番ビルドでは `PURCHASE_ENABLED`（OFF）をそのまま返す。
 * Preview／DEV ビルド限定の確認スイッチ `?purchasePreview=on`（../preview/purchasePreview.ts）で、そのページ読み込みの間だけ ON にできる
 * （HV・E2E 用。ストレージへは保存しない。本番ビルドではこの分岐ごと除去される）。
 */
export function isPurchaseEnabled(): boolean {
  return PURCHASE_ENABLED || purchasePreviewOptedIn();
}
