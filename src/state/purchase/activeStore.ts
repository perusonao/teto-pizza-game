/**
 * 本編購入 1.0 PR-4: いま使うストアの窓口。
 *
 * - 本番（Web・アプリ）: いまは Web 用の実装（買えない）。iOS・Android の課金ライブラリをつなぐのは PR-6。
 * - Preview／DEV ビルドで `?purchasePreview=on` のとき: 模擬ストア（本物のストアには一切つながない。購入はいつも成功し、
 *   ページを読み込み直すと忘れる）。HV・E2E で購入画面を確かめるためのもの。本番ビルドでは
 *   `import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE` が `false` に畳まれ、この分岐ごと除去される。
 */
import { purchasePreviewOptedIn } from "../../preview/purchasePreview";
import { createMockStore } from "./mockStore";
import { createWebStore, type PurchaseStore } from "./store";

let active: PurchaseStore | null = null;

export function activePurchaseStore(): PurchaseStore {
  if (active) return active;
  if ((import.meta.env.DEV || import.meta.env.VITE_PREVIEW_MODE) && purchasePreviewOptedIn()) {
    active = createMockStore();
    return active;
  }
  active = createWebStore();
  return active;
}

/** Test seam: 使うストアを差し替える（null で次の呼び出しで選び直す）。 */
export function setActivePurchaseStoreForTest(store: PurchaseStore | null): void {
  active = store;
}
