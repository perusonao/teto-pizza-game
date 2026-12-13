import { expect, type Page } from "@playwright/test";

/**
 * 店の規模が本番 ON（Owner 決定 2026-12-13）の市場（カート購入）で、まだ持っていない材料（初回パック = `data-market-kind="FIRST"`）を 1 パック買う。
 * 旧ショップの「行ごとの仕入れるボタン」（`.shop-item__buy-button` / `data-shop-state`）の代わり。確かめる内容は同じ:
 * 買う前は「新しい材料」として並び、買った後はそうでなくなる。
 */
export async function buyFirstPack(page: Page, ingredientId: string): Promise<void> {
  const row = page.locator(`.shop-item[data-ingredient-id="${ingredientId}"]`);
  await expect(row).toHaveAttribute("data-market-kind", "FIRST");
  await row.locator('button[aria-label*="増やす"]').click();
  await page.getByTestId("market-cart-buy").click();
  await expect(row).not.toHaveAttribute("data-market-kind", "FIRST");
}
