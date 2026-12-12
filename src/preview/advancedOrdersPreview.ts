/**
 * 上級注文 1.0 PR-3（HV・E2E 用。PR-5 で種類を選ぶ形 `?advancedOrder=memory|bake` へ広げる想定）:
 * Preview／DEV ビルド限定の確認スイッチ。
 *
 *   ?advancedOrdersPreview=on    そのページ読み込みの間だけ `isAdvancedOrdersEnabled()` を ON にする
 *                    （有効範囲: Preview ビルド `VITE_PREVIEW_MODE` およびローカル DEV ビルド `import.meta.env.DEV` のみ。
 *                      他の値・重複指定・未指定はすべて OFF。ストレージへは一切保存しない）
 *
 * 本番ビルド（production `vite build`）では `import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE` が
 * 静的に `false` へ折り畳まれるため、この分岐とクエリ名 `"advancedOrdersPreview"` 自体がバンドルから完全に除去される
 * （`./advancedOrdersPreview.gate.test.ts` が実際の production / Preview ビルドを検査する）。
 */

export const ADVANCED_ORDERS_PREVIEW_PARAM = "advancedOrdersPreview";
export const ADVANCED_ORDERS_PREVIEW_ON_VALUE = "on";

/** True when the query string asks for `?advancedOrdersPreview=on` exactly once. */
export function resolveAdvancedOrdersPreviewOptIn(search: unknown): boolean {
  if (typeof search !== "string") return false;
  const all = new URLSearchParams(search).getAll(ADVANCED_ORDERS_PREVIEW_PARAM);
  return all.length === 1 && all[0] === ADVANCED_ORDERS_PREVIEW_ON_VALUE;
}

let cachedOptIn: boolean | undefined;

/** Test seam: forget the cached page-load value. */
export function resetAdvancedOrdersPreviewForTest(): void {
  cachedOptIn = undefined;
}

/** Whether the Preview / DEV query opted in to the advanced orders (上級注文 1.0). Read once per page load; statically false in production. */
export function advancedOrdersPreviewOptedIn(): boolean {
  if (import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE) {
    if (cachedOptIn === undefined) {
      cachedOptIn = resolveAdvancedOrdersPreviewOptIn(typeof window === "undefined" ? "" : window.location.search);
    }
    return cachedOptIn;
  }
  return false;
}
