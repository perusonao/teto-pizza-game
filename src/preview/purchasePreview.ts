/**
 * 本編購入 1.0 PR-1（docs/design/TETO_PURCHASE_1.0_DESIGN_2026-12-14.md §6）: Preview／DEV ビルド限定の確認スイッチ。
 *
 *   ?purchasePreview=on                     そのページ読み込みの間だけ `isPurchaseEnabled()` を ON にする
 *   ?purchaseEntitlement=owned|none         そのページ読み込みの間だけ「本編を持っているか」を上書きする（購入の機能が ON のときだけ効く）
 *
 * 有効範囲は Preview ビルド（`VITE_PREVIEW_MODE`）とローカル DEV ビルド（`import.meta.env.DEV`）だけ。他の値・重複指定・未指定は
 * すべて無効で、ストレージへは一切保存しない。本番ビルド（Web とアプリの `vite build`）では `import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE`
 * が静的に `false` へ畳み込まれるため、この分岐とクエリ名ごとバンドルから除去される（`./purchasePreview.gate.test.ts` が実際のビルドを検査する）。
 * 本番で購入せずに本編を開ける経路を作らないためのゲート。
 */

export const PURCHASE_PREVIEW_PARAM = "purchasePreview";
export const PURCHASE_PREVIEW_ON_VALUE = "on";
export const PURCHASE_ENTITLEMENT_PARAM = "purchaseEntitlement";

/** 開発用の上書き: `owned` = 本編を持っている、`none` = 持っていない。 */
export type PurchaseEntitlementOverride = "owned" | "none";

/** True when the query string asks for `?purchasePreview=on` exactly once. */
export function resolvePurchasePreviewOptIn(search: unknown): boolean {
  if (typeof search !== "string") return false;
  const all = new URLSearchParams(search).getAll(PURCHASE_PREVIEW_PARAM);
  return all.length === 1 && all[0] === PURCHASE_PREVIEW_ON_VALUE;
}

/** `?purchaseEntitlement=owned|none` exactly once → that value; anything else → null. */
export function resolvePurchaseEntitlementOverride(search: unknown): PurchaseEntitlementOverride | null {
  if (typeof search !== "string") return null;
  const all = new URLSearchParams(search).getAll(PURCHASE_ENTITLEMENT_PARAM);
  if (all.length !== 1) return null;
  return all[0] === "owned" ? "owned" : all[0] === "none" ? "none" : null;
}

let cachedOptIn: boolean | undefined;
let cachedOverride: PurchaseEntitlementOverride | null | undefined;

/** Test seam: forget the cached page-load values. */
export function resetPurchasePreviewForTest(): void {
  cachedOptIn = undefined;
  cachedOverride = undefined;
}

/** Whether the Preview / DEV query turned the purchase feature on. Read once per page load; statically false in production. */
export function purchasePreviewOptedIn(): boolean {
  if (import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE) {
    if (cachedOptIn === undefined) {
      cachedOptIn = resolvePurchasePreviewOptIn(typeof window === "undefined" ? "" : window.location.search);
    }
    return cachedOptIn;
  }
  return false;
}

/** The Preview / DEV entitlement override for this page load, or null. Statically null in production builds. */
export function purchaseEntitlementOverrideFromLocation(): PurchaseEntitlementOverride | null {
  if (import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE) {
    if (cachedOverride === undefined) {
      cachedOverride = resolvePurchaseEntitlementOverride(typeof window === "undefined" ? "" : window.location.search);
    }
    return cachedOverride;
  }
  return null;
}
