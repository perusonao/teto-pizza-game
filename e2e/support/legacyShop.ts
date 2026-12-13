import type { Page } from "@playwright/test";

/**
 * 店の規模が本番 ON（Owner 決定 2026-12-13）になった後も、旧ショップ画面（棚タブ・行ごとの仕入れるボタン・「持っている材料」）や
 * 無限スターターを前提にした e2e を、期待値を変えずに動かすための固定。そのページ読み込みの間だけ `?shopScale=off`
 * （Preview／DEV 限定のロールバック経路の確認用スイッチ。`src/preview/shopScalePreview.ts`）を付ける。
 *
 * `addInitScript` はアプリのコードより先に、`goto` のたびに走るので、テスト内で何度 `page.goto("/")` しても効く。
 * ON 側の画面（カート市場・食材庫）は `e2e/shop-scale-p*.spec.ts` と Layout Contract が確かめる。
 */
export async function pinLegacyShop(page: Page): Promise<void> {
  await page.addInitScript(() => {
    try {
      if (location.protocol.startsWith("http") && !location.search.includes("shopScale=")) {
        const q = location.search ? `${location.search}&shopScale=off` : "?shopScale=off";
        history.replaceState(history.state, "", location.pathname + q + location.hash);
      }
    } catch {
      /* a non-app document (e.g. the favicon probe page): nothing to pin */
    }
  });
}
