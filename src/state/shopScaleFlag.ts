/**
 * 店の規模＋食材庫・在庫ライン（docs/design/TETO_SHOP-SCALE-AND-PANTRY_DESIGN-DRAFT_2026-12-09.md Q-10b）の
 * 単一の機能フラグ。P1〜P4 がすべて揃うまで `false` のまま維持する。
 *
 * OFF の間は現行どおり（スターター無限・自動補充なし・枠なし・既存セーブに新しいサブキーを書き込まない）。
 * 純関数・reducer はテスト用に `shopScaleEnabled` を引数／状態で注入でき、既定値として常にこの定数を読む。
 */
export const SHOP_SCALE_ENABLED = false;
