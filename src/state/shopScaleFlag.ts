import { shopScalePreviewOptedIn, shopScalePreviewOptedOut } from "../preview/shopScalePreview";

/**
 * 店の規模＋食材庫・在庫ライン（docs/design/TETO_SHOP-SCALE-AND-PANTRY_DESIGN-DRAFT_2026-12-09.md Q-10b）の
 * 単一の本番機能フラグ。P1〜P4 が揃い、Owner 決定（2026-12-13）で本番 ON。
 *
 * ON: スターターは有限（自動補充あり）・枠あり・食材庫あり。OFF にすると従来どおり（スターター無限・自動補充なし・枠なし・既存セーブに新しいサブキーを書き込まない）。
 * 既存セーブは初回起動で移行する（`startup.ts` / `starterPantry.ts` の初回配布）。ロールバックはこの定数を `false` に戻す。
 * 純関数・reducer はテスト用に `shopScaleEnabled` を引数／状態で注入でき、既定値として `isShopScaleEnabled()` を読む。
 */
export const SHOP_SCALE_ENABLED = true;

/**
 * 実行時の有効判定（Q-10b / Owner 判断 Q-P1-4 B 案）。
 * - 本番ビルド: `shopScalePreviewOptedIn()` がコンパイル時に `false` へ畳み込まれるため、常に `SHOP_SCALE_ENABLED`（`true`）。
 * - Preview／DEV ビルド: `SHOP_SCALE_ENABLED` が ON なので `?shopScale=on` は不要（付けても同じ）。`?shopScale=off` でそのページ読み込みだけ OFF（ロールバック経路の確認用）。
 *   クエリ読み取りは残してある（`SHOP_SCALE_ENABLED` を戻したときの確認用。ゲートテストが Preview バンドルのリテラルを見る）。
 */
export function isShopScaleEnabled(): boolean {
  if (shopScalePreviewOptedOut()) return false;
  return shopScalePreviewOptedIn() || SHOP_SCALE_ENABLED;
}

