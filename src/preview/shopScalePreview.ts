/**
 * 店の規模＋食材庫・在庫ライン P1-b（Owner 判断 Q-P1-4 B 案、2026-12-10）:
 * Preview／DEV ビルド限定の確認スイッチ。
 *
 *   ?shopScale=on    そのページ読み込みの間だけ `isShopScaleEnabled()` を ON にする
 *                    （有効範囲: Preview ビルド `VITE_PREVIEW_MODE` およびローカル DEV ビルド `import.meta.env.DEV` のみ。
 *                      他の値・重複指定・未指定はすべて OFF。ストレージへは一切保存しない）
 *
 * 本番ビルド（production `vite build`）では `import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE` が
 * 静的に `false` へ折り畳まれるため、この分岐とクエリ名 `"shopScale"` 自体がバンドルから完全に除去される
 * （`./shopScalePreview.gate.test.ts` が実際の production / Preview ビルドを検査する）。
 */

export const SHOP_SCALE_PREVIEW_PARAM = "shopScale";
export const SHOP_SCALE_PREVIEW_ON_VALUE = "on";

/** True when the query string asks for `?shopScale=on` exactly once. */
export function resolveShopScalePreviewOptIn(search: unknown): boolean {
  if (typeof search !== "string") return false;
  const all = new URLSearchParams(search).getAll(SHOP_SCALE_PREVIEW_PARAM);
  return all.length === 1 && all[0] === SHOP_SCALE_PREVIEW_ON_VALUE;
}

let cachedOptIn: boolean | undefined;

/** Test seam: forget the cached page-load value. */
export function resetShopScalePreviewForTest(): void {
  cachedOptIn = undefined;
}

/** Whether the Preview / DEV query opted in to Shop Scale & Pantry. Read once per page load; statically false in production. */
export function shopScalePreviewOptedIn(): boolean {
  if (import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE) {
    if (cachedOptIn === undefined) {
      cachedOptIn = resolveShopScalePreviewOptIn(typeof window === "undefined" ? "" : window.location.search);
    }
    return cachedOptIn;
  }
  return false;
}
