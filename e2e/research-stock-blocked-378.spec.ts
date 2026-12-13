import { test, expect, type Page } from "@playwright/test";
import { shopResearchScene } from "../src/logic/testSupport/shopResearchScene";
import { openShopScene } from "./support/shopResearchSave";
import { pinLegacyShop } from "./support/legacyShop";

// 店の規模が本番 ON になった後も、旧ショップ画面・無限スターターを前提にしたこの spec は旧経路（?shopScale=off）で動かす。期待値は変えない。
test.beforeEach(async ({ page }) => {
  await pinLegacyShop(page);
});

/**
 * #378 Option 1: a registered Research Entry blocked only by stock shows the fixed notice + Shop CTA; the Shop marks
 * every owned stock-0 material 「在庫なし」; refilling and closing the Shop brings the research CTA back.
 * Production data: ladder step 25 with brazilian-calabresa and aussie (TQ-1D) found -> pesto-pollo is the single entry (chicken stock 0).
 *
 * Phase 5 (Q11 wave 2, E5): the shop model. The save is the Vitest scene `shopResearchScene("pesto-pollo")` with chicken at
 * stock 0 (every other material stocked).
 */

const SCENE = shopResearchScene("pesto-pollo");

async function shot(page: Page, testInfo: { project: { name: string } }, name: string) {
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (dir) await page.screenshot({ path: `${dir}/${name}-${testInfo.project.name}.png` });
}

test("stock-blocked research card -> Shop (在庫なし) -> refill -> close -> research CTA is back", async ({ page }, testInfo) => {
  await openShopScene(page, SCENE, { stock: (id) => (id === "chicken" ? 0 : 10) });

  await page.getByRole("button", { name: /ピザ図鑑/ }).click();
  const section = page.locator(".dex-overlay__research");
  await section.scrollIntoViewIfNeeded();
  await expect(section.locator(".dex-card__research-stock-notice")).toHaveText("研究を続けるには材料の補充が必要");
  await expect(section.getByRole("button", { name: /研究する/ })).toHaveCount(0);
  const text = (await section.textContent()) ?? "";
  expect(text).not.toMatch(/ペスト|ポッロ|No\.|あと|残り|不足|種類|\d/);
  await shot(page, testInfo, "before-01-dex-stock-blocked");

  await section.getByRole("button", { name: /市場で買う/ }).click();
  const shop = page.locator(".shop-overlay__panel");
  await expect(shop).toBeVisible();
  const chicken = shop.locator('[data-ingredient-id="chicken"]');
  await chicken.scrollIntoViewIfNeeded();
  await expect(chicken).toContainText("在庫なし");
  await expect(shop.locator('[data-ingredient-id="pesto"]')).not.toContainText("在庫なし");
  await expect(shop.locator('[data-stock-state="EMPTY"]')).toHaveCount(1);
  await shot(page, testInfo, "after-02-shop-zero-stock");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  await chicken.getByRole("button", { name: "補充する" }).click();
  await expect(chicken).not.toContainText("在庫なし");
  await shop.getByRole("button", { name: /図鑑へ戻る/ }).click(); // the market's way back to the Dex
  await expect(shop).toHaveCount(0);
  await expect(page.locator(".dex-overlay")).toBeVisible();
  await section.scrollIntoViewIfNeeded();
  await expect(section.getByRole("button", { name: /を研究する/ })).toBeVisible();
  await expect(section.locator(".dex-card__research-stock-notice")).toHaveCount(0);
  await shot(page, testInfo, "after-03-research-cta-back");
});
