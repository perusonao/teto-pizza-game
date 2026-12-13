import { mkdirSync } from "node:fs";
import { test, type Page, type TestInfo } from "@playwright/test";
import { bakeToTarget, completeDoughStep, paintSauceRing, tapDoughPercent } from "./gestures";

// TEMPORARY capture spec (Cycle 40, #824): screenshots only; removed before the PR is final.

async function shot(page: Page, testInfo: TestInfo, name: string) {
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${name}-${testInfo.project.name}.png` });
}

async function startCuban(page: Page) {
  const discoveredRecipes = ["margherita", "funghi", "marinara", "bismarck", "cuban-pizza"];
  const save = {
    schemaVersion: 2,
    dex: discoveredRecipes.map((recipeId) => ({ recipeId, discovered: true, bestScore: 95, bestStars: 3, timesMade: 1 })),
    pitzBalance: 1000,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "mustard", "swiss-cheese", "pork", "ham", "pickles"],
    missionBest: {},
    inventory: { mustard: 99, "swiss-cheese": 99, pork: 99, ham: 99, pickles: 99 },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    shopProgress: { reputation: 250, servedOrders: 30 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /キューバンピザ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("capture cuban-pizza", () => {
  test("reference, select, placed, result", async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await startCuban(page);
    await page.getByRole("button", { name: /の見本を拡大表示/ }).click();
    await shot(page, testInfo, "reference");
    await page.getByRole("dialog", { name: /の見本/ }).getByRole("button", { name: /閉じる/ }).click();

    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /マスタード/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 14, 10);
    await paintSauceRing(page, 28, 18);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /スイスチーズ/ }).click();
    await tapDoughPercent(page, 50, 24);
    await tapDoughPercent(page, 38, 79);
    await page.getByRole("button", { name: /次へ/ }).click();

    const tray = page.locator(".ingredient-tray");
    await shot(page, testInfo, "select");
    const put = async (name: RegExp, at: readonly [number, number][]) => {
      await tray.getByRole("button", { name }).first().click();
      for (const [x, y] of at) await tapDoughPercent(page, x, y);
    };
    // CUBAN_PIZZA_REFERENCE positions.
    await put(/豚肉/, [[73, 36], [22, 63], [50, 52]]);
    await put(/ハム/, [[76, 63], [25, 36]]);
    await put(/ピクルス/, [[58, 79]]);
    await shot(page, testInfo, "placed");

    await bakeToTarget(page, { start: 58, end: 78 });
    await page.waitForSelector(".result-panel");
    await shot(page, testInfo, "result");
  });
});
