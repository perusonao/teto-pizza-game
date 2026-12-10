import { shopScalePreviewOptedIn } from "../preview/shopScalePreview";

/**
 * 店の規模＋食材庫・在庫ライン（docs/design/TETO_SHOP-SCALE-AND-PANTRY_DESIGN-DRAFT_2026-12-09.md Q-10b）の
 * 単一の本番機能フラグ。P1〜P4 がすべて揃うまで `false` のまま維持する。
 *
 * OFF の間は現行どおり（スターター無限・自動補充なし・枠なし・既存セーブに新しいサブキーを書き込まない）。
 * 純関数・reducer はテスト用に `shopScaleEnabled` を引数／状態で注入でき、既定値として `isShopScaleEnabled()` を読む。
 */
export const SHOP_SCALE_ENABLED = false;

/**
 * 実行時の有効判定（Q-10b / Owner 判断 Q-P1-4 B 案）。
 * - 本番ビルド: `shopScalePreviewOptedIn()` がコンパイル時に `false` へ畳み込まれるため、常に `SHOP_SCALE_ENABLED`（`false`）。
 * - Preview／DEV ビルド限定: `?shopScale=on` を付けたページ読み込みのみ ON（未指定や他の値は OFF）。
 */
export function isShopScaleEnabled(): boolean {
  return SHOP_SCALE_ENABLED || shopScalePreviewOptedIn();
}

