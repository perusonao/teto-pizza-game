import { expect, test, type Page } from "@playwright/test";
import { completeDough2Step, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Issue #1101: BAKE screen image (`teto.webp`) loading delay must never interrupt baking or burn
 * the order.
 *   1. `teto.webp` is preloaded before entering BAKE (on HOME / PREPARE) so entering BAKE sees
 *      an already-loaded image (`complete === true`, `naturalWidth > 0`).
 *   2. Defense-in-depth: if `teto.webp` is still loading when BAKE mounts (simulated via a held
 *      route), the bake needle stays at 0% until the image finishes loading, then advances smoothly
 *      without jumping to burnt.
 */

const TETO_BAKE_IMAGE_PATTERN = /characters\/teto\.webp|\/assets\/teto-[^/.]+\.webp/;

async function prepareFirstShopOrderToBake(page: Page) {
  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await page.getByRole("button", { name: /ピザを作る/ }).click();
  await expect(page.getByTestId("order-card-hint")).toBeVisible();

  await completeDough2Step(page);
  await page.getByRole("button", { name: /^次へ/ }).click();

  await page.getByRole("button", { name: /トマトソース/ }).click();
  await paintSauceRing(page, 25, 16);
  await page.getByRole("button", { name: /^次へ/ }).click();

  await page.getByRole("button", { name: /モッツァレラ/ }).click();
  await tapDoughPercent(page, 40, 50);
  await tapDoughPercent(page, 60, 50);
  await tapDoughPercent(page, 50, 30);
  await page.getByRole("button", { name: /^次へ/ }).click();

  await page.getByRole("button", { name: /バジル/ }).click();
  await tapDoughPercent(page, 45, 55);
  await tapDoughPercent(page, 55, 45);
}

test("#1101: teto.webp is preloaded before BAKE begins in shop mode", async ({ page }) => {
  test.setTimeout(90_000);
  let tetoRequestsBeforeBake = 0;
  page.on("request", (req) => {
    if (req.resourceType() === "image" && TETO_BAKE_IMAGE_PATTERN.test(req.url())) {
      tetoRequestsBeforeBake += 1;
    }
  });

  await page.goto("icons/icon-16.png");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/");
  await page.waitForSelector(".app-frame");

  // Preload runs on HOME mount before the player even takes an order.
  await expect.poll(() => tetoRequestsBeforeBake).toBeGreaterThanOrEqual(1);

  await prepareFirstShopOrderToBake(page);
  await page.getByRole("button", { name: /焼く/ }).click();
  await expect(page.locator(".bake-gauge__needle")).toBeVisible();

  const avatarReady = await page.locator(".bake-oven__caption-avatar").evaluate((el) => {
    const img = el as HTMLImageElement;
    return { complete: img.complete, naturalWidth: img.naturalWidth };
  });
  expect(avatarReady.complete).toBe(true);
  expect(avatarReady.naturalWidth).toBeGreaterThan(0);
});

test("#1101: if teto.webp is still loading on BAKE mount, the needle holds at 0% and resumes cleanly", async ({ page }) => {
  test.setTimeout(90_000);
  let releaseImage: (() => void) | null = null;
  const imageReleased = new Promise<void>((resolve) => {
    releaseImage = resolve;
  });

  await page.goto("icons/icon-16.png");
  await page.evaluate(() => localStorage.clear());

  await page.route(TETO_BAKE_IMAGE_PATTERN, async (route) => {
    if (route.request().resourceType() !== "image") {
      await route.continue();
      return;
    }
    await imageReleased;
    await route.continue();
  });

  // `domcontentloaded` avoids waiting on the intentionally held preload image's `load` event.
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".app-frame");

  await prepareFirstShopOrderToBake(page);
  await page.getByRole("button", { name: /焼く/ }).click();
  await expect(page.locator(".bake-gauge__needle")).toBeVisible();

  // While teto.webp is still pending, the bake clock must stay paused at 0%.
  await page.waitForTimeout(600);
  const heldPct = await page.locator(".bake-gauge__needle").evaluate((el) => parseFloat((el as HTMLElement).style.left));
  expect(heldPct).toBe(0);

  // Release teto.webp: the needle starts moving from 0% without jumping straight to burnt (100%).
  releaseImage?.();
  await expect
    .poll(() => page.locator(".bake-gauge__needle").evaluate((el) => parseFloat((el as HTMLElement).style.left)))
    .toBeGreaterThan(0);

  const afterReleasePct = await page
    .locator(".bake-gauge__needle")
    .evaluate((el) => parseFloat((el as HTMLElement).style.left));
  expect(afterReleasePct).toBeLessThan(85);
});
