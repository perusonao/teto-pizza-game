import { regularsPreviewOptedIn } from "../preview/regularsPreview";

/**
 * 常連システム 1.0（docs/design/TETO_REGULARS-SYSTEM_1.0_DESIGN_2026-12-06.md §9）の単一の本番機能フラグ。
 *
 * PR-1〜PR-3 はこのフラグを OFF のまま積み、Owner 決定（2026-12-13）で本番 ON。
 * ON: 起動時に `state.regulars`（保存値、無ければ全員 0 の空の状態）を持ち、満足度・節目・リクエスト・断るが動く。
 * OFF にすると現行（常連導入前）の挙動と完全に同一: どこからも呼ばれず、セーブの `regulars` にも何も書かない（保存済みの値は元のまま残る）。
 * ロールバックはこの定数を `false` に戻す。
 *
 * PR-3: 注文ボード・結果画面の表示も、この有効判定（`state.regulars` の有無）に従う。
 */
export const REGULARS_ENABLED = true;


/**
 * 実行時の有効判定。本番ビルドでは `REGULARS_ENABLED`（ON）をそのまま返す。
 * PR-3 から、Preview／DEV ビルド限定の確認スイッチ `?regularsPreview=on`（../preview/regularsPreview.ts）で、そのページ読み込みの間だけ ON にできる
 * （HV・E2E 用。ストレージへは保存しない。本番ビルドではこの分岐ごと除去される）。
 */
export function isRegularsEnabled(): boolean {
  return REGULARS_ENABLED || regularsPreviewOptedIn();
}
