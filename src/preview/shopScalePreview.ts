/**
 * 店の規模＋食材庫・在庫ライン P1-b（Owner 判断 Q-P1-4 B 案、2026-12-10）:
 * Preview／DEV ビルド限定の確認スイッチ。
 *
 *   ?shopScale=on    そのページ読み込みの間だけ `isShopScaleEnabled()` を ON にする
 *                    （有効範囲: Preview ビルド `VITE_PREVIEW_MODE` およびローカル DEV ビルド `import.meta.env.DEV` のみ。
 *                      他の値・重複指定・未指定はすべて OFF。ストレージへは一切保存しない）
 *   ?shopScale=off   そのページ読み込みの間だけ `isShopScaleEnabled()` を OFF にする（本番 ON 化後の、Preview／DEV 限定のロールバック経路の確認用。
 *                    旧ショップ画面・無限スターターを前提にした e2e が、期待値を変えずに旧経路で動くために使う。本番ビルドでは無効）
 *
 * 本番ビルド（production `vite build`）では `import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE` が
 * 静的に `false` へ折り畳まれるため、この分岐とクエリ名 `"shopScale"` 自体がバンドルから完全に除去される
 * （`./shopScalePreview.gate.test.ts` が実際の production / Preview ビルドを検査する）。
 */

export const SHOP_SCALE_PREVIEW_PARAM = "shopScale";
export const SHOP_SCALE_PREVIEW_ON_VALUE = "on";
export const SHOP_SCALE_PREVIEW_OFF_VALUE = "off";

/** True when the query string asks for `?shopScale=on` exactly once. */
export function resolveShopScalePreviewOptIn(search: unknown): boolean {
  if (typeof search !== "string") return false;
  const all = new URLSearchParams(search).getAll(SHOP_SCALE_PREVIEW_PARAM);
  return all.length === 1 && all[0] === SHOP_SCALE_PREVIEW_ON_VALUE;
}

/** True when the query string asks for `?shopScale=off` exactly once. */
export function resolveShopScalePreviewOptOut(search: unknown): boolean {
  if (typeof search !== "string") return false;
  const all = new URLSearchParams(search).getAll(SHOP_SCALE_PREVIEW_PARAM);
  return all.length === 1 && all[0] === SHOP_SCALE_PREVIEW_OFF_VALUE;
}

let cachedOptIn: boolean | undefined;
let cachedOptOut: boolean | undefined;

/** Test seam: forget the cached page-load value. */
export function resetShopScalePreviewForTest(): void {
  cachedOptIn = undefined;
  cachedOptOut = undefined;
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

/** Whether the Preview / DEV query forced Shop Scale & Pantry OFF (the rollback path). Read once per page load; statically false in production. */
export function shopScalePreviewOptedOut(): boolean {
  if (import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE) {
    if (cachedOptOut === undefined) {
      cachedOptOut = resolveShopScalePreviewOptOut(typeof window === "undefined" ? "" : window.location.search);
    }
    return cachedOptOut;
  }
  return false;
}
