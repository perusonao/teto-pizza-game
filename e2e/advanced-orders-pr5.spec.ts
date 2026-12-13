import { test, expect, type Page } from "@playwright/test";
import { completeDoughStep, enterBakePaused, landNeedleAndTakeOut, paintSauceRing, tapDoughPercent } from "./gestures";
import { startBoardOrder } from "./support/orderBoard";

/**
 * 上級注文 1.0 PR-5 準備（docs/design/TETO_ADVANCED-ORDERS_1.0_DESIGN_2026-12-11.md §6.5・§9.5）: Preview／DEV の検証用プリセット
 * `?advancedOrder=memory|bake`、`?debug=1` の stats 表示、てっちゃんの一言の配線。`ADVANCED_ORDERS_ENABLED` は OFF のまま
 * （`?advancedOrdersPreview=on` がなければ何も出ない）。
 */

const entry = (recipeId: string) => ({ recipeId, discovered: true, bestScore: 60, bestStars: 2, timesMade: 1 });

/** 印の無いボード（プリセットがボードの 1 枚を上級にする）。 */
const SAVE = {
  schemaVersion: 2,
  dex: [entry("margherita"), entry("funghi"), entry("bismarck")],
  pitzBalance: 200,
  ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
  missionBest: {},
  shopProgress: { reputation: 40, grantedMenuRecipeIds: [] },
  orderBoard: {
    v: 1,
    orders: [
      { id: "board-1", recipeId: "margherita", condition: null },
      { id: "board-2", recipeId: "funghi", condition: { kind: "QUALITY", minStars: 3 } },
      { id: "board-3", recipeId: "bismarck", condition: null },
    ],
    nextSeq: 4,
  },
};

async function openBoard(page: Page, query: string) {
  await page.addInitScript((text) => localStorage.setItem("teto-pizza-save-v1", text), JSON.stringify(SAVE));
  await page.goto(`/${query}`);
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await expect(page.getByTestId("order-board")).toBeVisible();
}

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

const ribbons = (page: Page) => page.getByTestId("order-card-advanced-ribbon");

test.describe("上級注文 1.0 PR-5 準備: プリセット・stats・てっちゃんの一言", () => {
  test("?advancedOrder=memory marks exactly one board card as 記憶注文, and the board still fits one screen", async ({ page }) => {
    await openBoard(page, "?advancedOrdersPreview=on&advancedOrder=memory");
    await expect(ribbons(page)).toHaveCount(1);
    await expect(ribbons(page).first()).toHaveText("上級・見本なし");
    const vp = page.viewportSize()!;
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    const box = (await page.getByTestId("order-board").boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 1);
  });

  test("?advancedOrder=bake marks one card as 焼き上級", async ({ page }) => {
    await openBoard(page, "?advancedOrdersPreview=on&advancedOrder=bake");
    await expect(ribbons(page)).toHaveCount(1);
    await expect(ribbons(page).first()).toHaveText("上級・目安なし");
  });

  test("no opt-in / unknown value: nothing is marked (flag OFF is today's behaviour)", async ({ page }) => {
    await openBoard(page, "?advancedOrder=bake");
    await expect(ribbons(page)).toHaveCount(0);
    await page.goto("/?advancedOrdersPreview=on&advancedOrder=both");
    await page.waitForSelector(".app-frame");
    await page.getByRole("button", { name: /注文を受ける/ }).click();
    await expect(page.getByTestId("order-board")).toBeVisible();
    await expect(ribbons(page)).toHaveCount(0);
  });

  test("?debug=1 lists the stats (the preset counts one 出た); without it no panel", async ({ page }) => {
    await openBoard(page, "?advancedOrdersPreview=on&advancedOrder=bake&debug=1");
    const panel = page.getByTestId("advanced-debug-panel");
    await expect(panel).toBeVisible();
    await expect(panel.locator('tr[data-kind="BAKE"] td').first()).toHaveText("1");
    await expect(panel.locator('tr[data-kind="MEMORY"] td').first()).toHaveText("0");
    await page.goto("/?advancedOrdersPreview=on&advancedOrder=bake");
    await page.waitForSelector(".app-frame");
    await expect(page.getByTestId("advanced-debug-panel")).toHaveCount(0);
  });

  test("記憶注文: the Teto start line shows in the memorize screen and the start button stays in the viewport", async ({ page }) => {
    await openBoard(page, "?advancedOrdersPreview=on&advancedOrder=memory");
    await startBoardOrder(page, "margherita");
    const teto = page.getByTestId("memorize-teto");
    await expect(teto).toHaveText("見本はいったんしまっておくね。いまのうちに、よく見て覚えておこう");
    const vp = page.viewportSize()!;
    const start = (await page.getByTestId("memorize-start").boundingBox())!;
    expect(start.y + start.height).toBeLessThanOrEqual(vp.height);
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
  });

  test("焼き上級 failed (raw take-out): the failure card carries the gentle Teto line; a normal round's failure card does not", async ({ page }) => {
    await openBoard(page, "?advancedOrdersPreview=on&advancedOrder=bake&debug=1");
    await startBoardOrder(page, "margherita");
    await page.waitForSelector(".pizza-stage");
    await prepareMargherita(page);
    await enterBakePaused(page);
    await landNeedleAndTakeOut(page, { start: 0, end: 40 });
    const failed = page.locator(".result-panel--failed");
    await expect(failed).toBeVisible();
    await expect(page.getByTestId("advanced-failed-teto")).toHaveText("焼き加減、むずかしかったね。色が変わるところを見ながら、もう一回やってみよう");
    const vp = page.viewportSize()!;
    const box = (await page.getByTestId("advanced-failed-teto").boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
    // 失敗は stats に載る（挑戦 1・失敗 1）。
    await expect(page.getByTestId("advanced-debug-panel").locator('tr[data-kind="BAKE"] td').nth(1)).toHaveText("1");
    await expect(page.getByTestId("advanced-debug-panel").locator('tr[data-kind="BAKE"] td').nth(5)).toHaveText("1");
  });

  test("普通に作る then a raw take-out: the plain failure card has no advanced Teto line", async ({ page }) => {
    await openBoard(page, "?advancedOrdersPreview=on&advancedOrder=bake");
    await page.getByTestId("order-card-downgrade").click();
    await startBoardOrder(page, "margherita");
    await page.waitForSelector(".pizza-stage");
    await prepareMargherita(page);
    await enterBakePaused(page);
    await landNeedleAndTakeOut(page, { start: 0, end: 40 });
    await expect(page.locator(".result-panel--failed")).toBeVisible();
    await expect(page.getByTestId("advanced-failed-teto")).toHaveCount(0);
  });
});
