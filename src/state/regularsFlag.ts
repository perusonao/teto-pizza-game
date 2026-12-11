/**
 * 常連システム 1.0（docs/design/TETO_REGULARS-SYSTEM_1.0_DESIGN_2026-12-06.md §9）の単一の本番機能フラグ。
 *
 * PR-1〜PR-3 はこのフラグを OFF のまま積み、PR-4 で ON の判断をする（Owner 判断。初回リリース 2027 年 4 月までに ON）。
 * OFF の間は現行の挙動と完全に同一: 満足度・節目・リクエスト・断るはどこからも呼ばれず、セーブの `regulars` にも何も書かない。
 *
 * PR-1 時点では、ゲーム（reducer・画面）はまだこのフラグも ./regulars.ts も読まない（接続は PR-2 以降）。
 */
export const REGULARS_ENABLED = false;

/** 実行時の有効判定。Preview／DEV の確認スイッチは未作成（PR-1 では定数をそのまま返す）。 */
export function isRegularsEnabled(): boolean {
  return REGULARS_ENABLED;
}
