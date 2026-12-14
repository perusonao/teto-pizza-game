/**
 * 上級注文 1.0 PR-3（HV・E2E 用。PR-5 で種類を選ぶ形 `?advancedOrder=memory|bake` へ広げる想定）:
 * Preview／DEV ビルド限定の確認スイッチ。
 *
 *   ?advancedOrdersPreview=on    そのページ読み込みの間だけ `isAdvancedOrdersEnabled()` を ON にする
 *                    （有効範囲: Preview ビルド `VITE_PREVIEW_MODE` およびローカル DEV ビルド `import.meta.env.DEV` のみ。
 *                      他の値・重複指定・未指定はすべて OFF。ストレージへは一切保存しない）
 *   ?advancedOrdersPreview=off   そのページ読み込みの間だけ `isAdvancedOrdersEnabled()` を OFF にする
 *                    （`ADVANCED_ORDERS_ENABLED` を本番 ON にした後も、「フラグ OFF なら何も出ない」を確かめる e2e が
 *                      期待値を変えずに OFF の経路で動くための、Preview／DEV 限定の切り戻し経路の確認用。`?shopScale=off` と同じ形。本番ビルドでは無効）
 *
 * 本番ビルド（production `vite build`）では `import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE` が
 * 静的に `false` へ折り畳まれるため、この分岐とクエリ名 `"advancedOrdersPreview"` 自体がバンドルから完全に除去される
 * （`./advancedOrdersPreview.gate.test.ts` が実際の production / Preview ビルドを検査する）。
 */

export const ADVANCED_ORDERS_PREVIEW_PARAM = "advancedOrdersPreview";
export const ADVANCED_ORDERS_PREVIEW_ON_VALUE = "on";
export const ADVANCED_ORDERS_PREVIEW_OFF_VALUE = "off";

/** True when the query string asks for `?advancedOrdersPreview=on` exactly once. */
export function resolveAdvancedOrdersPreviewOptIn(search: unknown): boolean {
  if (typeof search !== "string") return false;
  const all = new URLSearchParams(search).getAll(ADVANCED_ORDERS_PREVIEW_PARAM);
  return all.length === 1 && all[0] === ADVANCED_ORDERS_PREVIEW_ON_VALUE;
}

/** True when the query string asks for `?advancedOrdersPreview=off` exactly once. */
export function resolveAdvancedOrdersPreviewOptOut(search: unknown): boolean {
  if (typeof search !== "string") return false;
  const all = new URLSearchParams(search).getAll(ADVANCED_ORDERS_PREVIEW_PARAM);
  return all.length === 1 && all[0] === ADVANCED_ORDERS_PREVIEW_OFF_VALUE;
}

let cachedOptIn: boolean | undefined;
let cachedOptOut: boolean | undefined;

/** Test seam: forget the cached page-load value. */
export function resetAdvancedOrdersPreviewForTest(): void {
  cachedOptIn = undefined;
  cachedOptOut = undefined;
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

/** Whether the Preview / DEV query forced the advanced orders OFF (`?advancedOrdersPreview=off`). Read once per page load; statically false in production. */
export function advancedOrdersPreviewOptedOut(): boolean {
  if (import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE) {
    if (cachedOptOut === undefined) {
      cachedOptOut = resolveAdvancedOrdersPreviewOptOut(typeof window === "undefined" ? "" : window.location.search);
    }
    return cachedOptOut;
  }
  return false;
}

// ---------------------------------------------------------------------------------------------
// 上級注文 1.0 PR-5（設計書 §6.5-6）: 検証用プリセット「次の注文を記憶注文／焼き上級にする」
// ---------------------------------------------------------------------------------------------

/**
 *   ?advancedOrdersPreview=on&advancedOrder=memory|bake   注文ボードを開いたとき、そのページ読み込みの間に 1 回だけ、
 *                                                        ボードの注文 1 枚をその種類の上級にする
 *
 * `advancedOrdersPreview=on` が前提（Preview／DEV ビルドのみ）。値が `memory`／`bake` 以外・重複指定は何もしない。
 * 解放の段階（一人前）に関係なく付く（HV と実機プレイで短時間に体験するため）。本番ビルドでは `advancedOrdersPreviewOptedIn()` が静的に false なので、
 * この分岐とクエリ名ごとバンドルから除去される（`./advancedOrdersPreview.gate.test.ts`）。
 */
export const ADVANCED_ORDER_PRESET_PARAM = "advancedOrder";

export type AdvancedOrderPresetKind = "MEMORY" | "BAKE";

/** クエリ文字列から、ちょうど 1 回指定されたプリセットの種類を返す（無ければ null）。 */
export function resolveAdvancedOrderPresetKind(search: unknown): AdvancedOrderPresetKind | null {
  if (typeof search !== "string") return null;
  const all = new URLSearchParams(search).getAll(ADVANCED_ORDER_PRESET_PARAM);
  if (all.length !== 1) return null;
  return all[0] === "memory" ? "MEMORY" : all[0] === "bake" ? "BAKE" : null;
}

/** Preview／DEV で `?advancedOrdersPreview=on&advancedOrder=memory|bake` が指定されていればその種類、でなければ null（本番ビルドでは静的に null）。 */
export function advancedOrderPresetKindFromLocation(): AdvancedOrderPresetKind | null {
  if (import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE) {
    if (!advancedOrdersPreviewOptedIn()) return null;
    return resolveAdvancedOrderPresetKind(typeof window === "undefined" ? "" : window.location.search);
  }
  return null;
}
