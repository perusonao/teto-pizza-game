/**
 * 店の規模フラグを OFF に固定するテスト用モジュール（vi.mock の差し替え先）。
 * 2026-12-13 の本番 ON 化（Owner 決定）以前の「スターター無限・自動補充なし」経路を確かめるテスト専用。
 * 使い方: `vi.mock("<相対パス>/state/shopScaleFlag", () => import("<相対パス>/test/legacyShopScaleOff"));`
 * ON 側の既定は `src/state/flagsOnMigration.test.ts` などの別テストで確かめる。
 */
export const SHOP_SCALE_ENABLED = false;
export function isShopScaleEnabled(): boolean {
  return false;
}
