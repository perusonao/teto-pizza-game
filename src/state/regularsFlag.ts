import { regularsPreviewOptedIn } from "../preview/regularsPreview";

/**
 * 常連システム 1.0（docs/design/TETO_REGULARS-SYSTEM_1.0_DESIGN_2026-12-06.md §9）の単一の本番機能フラグ。
 *
 * PR-1〜PR-3 はこのフラグを OFF のまま積み、PR-4 で ON の判断をする（Owner 判断。初回リリース 2027 年 4 月までに ON）。
 * OFF の間は現行の挙動と完全に同一: 満足度・節目・リクエスト・断るはどこからも呼ばれず、セーブの `regulars` にも何も書かない。
 *
 * PR-3: 注文ボード・結果画面の表示も、この有効判定（`state.regulars` の有無）に従う。OFF の間は何も描かない。
 */
export const REGULARS_ENABLED = false;


/**
 * 実行時の有効判定。本番ビルドでは `REGULARS_ENABLED`（OFF）をそのまま返す。
 * PR-3 から、Preview／DEV ビルド限定の確認スイッチ `?regularsPreview=on`（../preview/regularsPreview.ts）で、そのページ読み込みの間だけ ON にできる
 * （HV・E2E 用。ストレージへは保存しない。本番ビルドではこの分岐ごと除去される）。
 */
export function isRegularsEnabled(): boolean {
  return REGULARS_ENABLED || regularsPreviewOptedIn();
}
