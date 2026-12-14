import { test, expect, type Page } from "@playwright/test";

/**
 * Issue #1221 P1 (購入画面の1画面の方針): on 375x667 and 390x844 the purchase sheet's price, buy, restore and later buttons stay
 * on screen while the explanation scrolls inside the panel. Same flow as purchase-pr4.spec.ts (Preview switch `?purchasePreview=on`,
 * the mock store). `PURCHASE_SHOTS=<dir>` writes the screenshots (name prefix from `PURCHASE_SHOT_PREFIX`, default "after").
 */
const SHOTS = process.env.PURCHASE_SHOTS;
const PREFIX = process.env.PURCHASE_SHOT_PREFIX ?? "after";
const SIZES = [
  { width: 390, height: 844 },
  { width: 375, height: 667 },
] as const;

async function openAutoSheet(page: Page) {
  await page.goto("./");
  await page.waitForSelector(".app-frame");
  await page.evaluate(async () => {
    localStorage.clear();
    const mod = await import(/* @vite-ignore */ `${location.pathname}src/preview/promotionPreview.ts`);
    if (!mod.applyPromotionPreset("shokunin-ready-short", localStorage)) throw new Error("preset not stored");
  });
  await page.goto("./?purchasePreview=on");
  await page.getByTestId("starter-initial-grant-notice").getByRole("button", { name: "確認した" }).click();
  await expect(page.getByTestId("purchase-sheet")).toBeVisible();
}

for (const size of SIZES) {
  test(`purchase sheet keeps price / buy / restore / later on screen at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize(size);
    await openAutoSheet(page);
    if (SHOTS) {
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${SHOTS}/${PREFIX}-sheet-top-${size.width}x${size.height}.png` });
    }
    for (const id of ["purchase-sheet-price", "purchase-sheet-buy", "purchase-sheet-restore", "purchase-sheet-later"]) {
      const box = await page.getByTestId(id).boundingBox();
      expect(box, id).not.toBeNull();
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.y + box!.height, id).toBeLessThanOrEqual(size.height);
    }
    // The page itself never scrolls sideways or vertically; only the panel does.
    const overflow = await page.evaluate(() => ({ x: document.documentElement.scrollWidth - window.innerWidth, y: document.documentElement.scrollHeight - window.innerHeight }));
    expect(overflow.x).toBeLessThanOrEqual(0);
    expect(overflow.y).toBeLessThanOrEqual(0);
    // Scroll the explanation to its end: the terms are reachable and the buy button is still on screen.
    await page.getByTestId("purchase-sheet-terms").scrollIntoViewIfNeeded();
    await expect(page.getByTestId("purchase-sheet-terms")).toBeVisible();
    await expect(page.getByTestId("purchase-sheet-buy")).toBeInViewport({ ratio: 1 });
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${PREFIX}-sheet-terms-${size.width}x${size.height}.png` });
  });
}
