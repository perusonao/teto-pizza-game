import { expect, type Page } from "@playwright/test";
import { completeDough2Step, paintSauceRing, tapDoughPercent } from "./gestures";
import { diagLog } from "./support/diag";
// #394: same `test`, plus a `[diag] failure-evidence` block in the job log when a test fails (WebKit artifacts are not always readable).
import { test } from "./support/failureEvidence";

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

/**
 * #394 diagnostic, read-only: why is the needle still at 0%? Printed only when the needle assertion has already failed.
 * `frames1s` = rAF callbacks in one second (0 = WebKit is not rendering), `blurs` / `hidden` / `focus` = the bake clock's pause reasons.
 */
async function logStuckNeedle(page: Page, samples: string[], navigations: number) {
  const state = await Promise.race([
    page
      .evaluate(async () => {
        let frames = 0;
        const count = () => {
          frames += 1;
          requestAnimationFrame(count);
        };
        requestAnimationFrame(count);
        await new Promise((resolve) => setTimeout(resolve, 1000));
        const img = document.querySelector<HTMLImageElement>(".bake-oven__caption-avatar");
        return {
          needle: document.querySelector<HTMLElement>(".bake-gauge__needle")?.style.left ?? null,
          frames1s: frames,
          hidden: document.hidden,
          focus: document.hasFocus(),
          blurs: (window as { __blurs?: number }).__blurs ?? null,
          img: img ? { complete: img.complete, naturalWidth: img.naturalWidth } : null,
          dialogs: document.querySelectorAll('[role="dialog"]').length,
        };
      })
      .catch((error: Error) => ({ error: error.message.split("\n")[0] })),
    new Promise((resolve) => setTimeout(() => resolve({ error: "page gave no answer within 5s" }), 5000)),
  ]);
  diagLog(`#1101 stuck needle: navigations=${navigations} samples=${samples.join(" ") || "-"} state=${JSON.stringify(state)}`);
}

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

  await page.addInitScript(() => {
    window.addEventListener("blur", () => {
      const w = window as { __blurs?: number };
      w.__blurs = (w.__blurs ?? 0) + 1;
    });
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
  let navigations = 0;
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame()) navigations += 1;
  });
  const samples: string[] = [];
  const releasedAt = Date.now();
  releaseImage?.();
  try {
    await expect
      .poll(async () => {
        const left = await page.locator(".bake-gauge__needle").evaluate((el) => parseFloat((el as HTMLElement).style.left));
        samples.push(`${Date.now() - releasedAt}ms:${left}`);
        return left;
      })
      .toBeGreaterThan(0);
  } catch (error) {
    await logStuckNeedle(page, samples, navigations);
    throw error;
  }

  const afterReleasePct = await page
    .locator(".bake-gauge__needle")
    .evaluate((el) => parseFloat((el as HTMLElement).style.left));
  expect(afterReleasePct).toBeLessThan(85);
});
