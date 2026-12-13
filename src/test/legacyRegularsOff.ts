/**
 * 常連フラグを OFF に固定するテスト用モジュール（vi.mock の差し替え先）。
 * 2026-12-13 の本番 ON 化（Owner 決定）以前の「常連なし」経路を確かめるテスト専用。
 * 使い方: `vi.mock("<相対パス>/state/regularsFlag", () => import("<相対パス>/test/legacyRegularsOff"));`
 */
export const REGULARS_ENABLED = false;
export function isRegularsEnabled(): boolean {
  return false;
}
