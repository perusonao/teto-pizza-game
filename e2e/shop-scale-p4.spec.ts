import { mkdirSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";

/**
 * 店の規模 P4（docs/design/TETO_SHOP-SCALE-AND-PANTRY_DESIGN-DRAFT_2026-12-09.md §3.1・§4.2 (a)・§4.9 (3)・C-5）:
 * 拡張（昇格）の開店祝いと枠の増加の知らせ、「見直す」から選択画面。`?shopScale=on`（Preview/DEV 限定）でだけ有効。OFF は現行どおり。
 *
 * セーブは #1002 のプリセット `ichininmae-ready`（駆け出し・一人前の条件そろい・Pitz 1,000）。
 * Env: `HV_SCREENSHOT_DIR=<dir>` で PNG を保存、`HV_VIDEO=1` で 390x844 の動画（人が読める間を置く）。
 */

const SAVE_KEY = "teto-pizza-save-v1";
if (process.env.HV_VIDEO) {
  test.use({ video: { mode: "on", size: { width: 390, height: 844 } } });
}
const hold = (page: Page, ms = 1800) => page.waitForTimeout(process.env.HV_VIDEO ? ms : 0);

async function capture(page: Page, name: string) {
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${dir}/${name}.png` });
}

async function seed(page: Page) {
  await page.goto("./");
  await page.waitForSelector(".app-frame");
  await page.evaluate(async () => {
    localStorage.clear();
    const mod = await import(/* @vite-ignore */ `${location.pathname}src/preview/promotionPreview.ts`);
    if (!mod.applyPromotionPreset("ichininmae-ready", localStorage)) throw new Error("preset not stored");
  });
}

const saved = (page: Page) =>
  page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) ?? "{}");
    return { rank: s.shopGrowth?.rank, grants: s.shopGrowth?.grants ?? null, inventory: s.inventory ?? {}, pitz: s.pitzBalance };
  }, SAVE_KEY);

async function expandFromHome(page: Page) {
  await page.waitForSelector('[data-testid="home-rank-up-button"]');
  await hold(page);
  await page.getByTestId("home-rank-up-button").click();
  await expect(page.getByTestId("shop-promotion-confirm")).toBeVisible();
  await hold(page, 1200);
  await page.getByTestId("shop-promotion-confirm-ok").click();
  await expect(page.getByTestId("shop-promotion-dialog")).toBeVisible();
}

test.describe("店の規模 P4: 拡張", () => {
  test("ON: 昇格の知らせに枠の増加と開店祝い → 見直すでメニュー選択 → 再読み込みでも残る", async ({ page }) => {
    test.setTimeout(120_000);
    await seed(page);
    await page.goto("./?shopScale=on");
    await expandFromHome(page);

    await expect(page.getByTestId("shop-promotion-slots")).toContainText("8品 → 16品");
    await expect(page.getByTestId("shop-promotion-slots")).toContainText("10種 → 20種");
    await expect(page.getByTestId("shop-promotion-grant")).toContainText("ピザ3枚分");
    await capture(page, "02-on-promotion");
    await hold(page, 3200);

    const after = await saved(page);
    expect(after.rank).toBe(3);
    expect(after.grants).toContain("rank-3");
    expect(Object.keys(after.inventory).length).toBeGreaterThan(0);
    const inventoryAfter = JSON.stringify(after.inventory);

    // 見直す → 注文ボードでメニューの選択画面（いつでもの編集）。
    await page.getByTestId("shop-promotion-review-menu").click();
    await expect(page.getByText("メニューを選ぼう")).toBeVisible();
    await capture(page, "03-on-menu-picker");
    await hold(page, 2400);

    // 再読み込み: 台帳で一度きり。もう一度渡らない。
    await page.goto("./?shopScale=on");
    await page.waitForSelector(".app-frame");
    const reloaded = await saved(page);
    expect(reloaded.rank).toBe(3);
    expect(JSON.stringify(reloaded.inventory)).toBe(inventoryAfter);
    expect(reloaded.grants?.filter((g: string) => g === "rank-3")).toHaveLength(1);
  });

  test("OFF（現行）: 昇格の知らせに枠も開店祝いも出ず、台帳・在庫も増えない", async ({ page }) => {
    test.setTimeout(120_000);
    await seed(page);
    await page.goto("./");
    await expandFromHome(page);
    await expect(page.getByTestId("shop-promotion-scale")).toHaveCount(0);
    await capture(page, "01-off-promotion");
    await hold(page, 2400);
    const after = await saved(page);
    expect(after.rank).toBe(3);
    expect(after.grants).toBeNull();
    expect(Object.keys(after.inventory)).toEqual([]);
  });
});
