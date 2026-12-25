import { expect, test, type Page } from "@playwright/test";
import {
  completeDoughStep,
  cutThreeLines,
  enterBakePaused,
  landNeedleAndTakeOut,
  paintSauceRing,
  startFreshMargherita,
  tapDoughPercent,
} from "./gestures";

/**
 * Issue #886: 焼きで失敗した練習ピザは「もう一度焼く」で焼きだけやり直せる。通常注文の失敗には出ない。
 * 工程ごとの秒数（開発用）は `?debug=1` のときだけ出る。
 */

async function prepareMargherita(page: Page) {
  await completeDoughStep(page);
  await page.getByRole("button", { name: /次へ/ }).click();
  await page.getByRole("button", { name: /トマトソース/ }).click();
  await paintSauceRing(page, 25, 16);
  await page.getByRole("button", { name: /次へ/ }).click();
  await page.getByRole("button", { name: /モッツァレラ/ }).click();
  await tapDoughPercent(page, 40, 50);
  await tapDoughPercent(page, 60, 50);
  await tapDoughPercent(page, 50, 30);
  await page.getByRole("button", { name: /次へ/ }).click();
  await page.getByRole("button", { name: /バジル/ }).click();
  await tapDoughPercent(page, 45, 55);
  await tapDoughPercent(page, 55, 45);
}

/** Takes the pizza out of an already-running clock (`page.clock` is installed once, by the first `enterBakePaused`). */
async function bakeAgainPaused(page: Page) {
  await page.waitForSelector(".bake-gauge__needle");
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 200);
}

const rebake = (page: Page) => page.getByRole("button", { name: "もう一度焼く" });
const RAW = { start: 0, end: 40 };

test("order fail: no rebake; practice fail: rebake the same pizza and serve it", async ({ page }) => {
  test.setTimeout(120_000);
  await startFreshMargherita(page);
  await prepareMargherita(page);
  await enterBakePaused(page);
  await landNeedleAndTakeOut(page, RAW);
  await expect(page.locator(".result-panel--failed")).toBeVisible();
  await expect(rebake(page)).toHaveCount(0);
  await expect(page.getByTestId("step-timing-debug-panel")).toHaveCount(0);

  await page.clock.resume();
  await page.getByRole("button", { name: /同じピザを練習/ }).click();
  await prepareMargherita(page);
  await page.getByRole("button", { name: /焼く/ }).click();
  await bakeAgainPaused(page);
  await landNeedleAndTakeOut(page, RAW);
  await expect(rebake(page)).toBeVisible();
  await expect(page.locator(".result-panel--failed")).toContainText("生焼け");

  await page.clock.resume();
  await rebake(page).click();
  await bakeAgainPaused(page);
  await landNeedleAndTakeOut(page, { start: 70, end: 70 });
  await page.clock.resume();
  await cutThreeLines(page);
  await page.getByRole("button", { name: /切り終わる/ }).click();
  await expect(page.getByTestId("result-practice")).toBeVisible();
  await expect(page.locator(".result-panel--failed")).toHaveCount(0);
  await expect(rebake(page)).toHaveCount(0);
});

test("?debug=1 shows the seconds of each step on the result", async ({ page }) => {
  await startFreshMargherita(page, "?debug=1");
  await prepareMargherita(page);
  await enterBakePaused(page);
  await landNeedleAndTakeOut(page, RAW);
  const panel = page.getByTestId("step-timing-debug-panel");
  await expect(panel).toContainText("焼く前の合計");
  await expect(panel.locator("[data-step]")).toHaveCount(4);
});
