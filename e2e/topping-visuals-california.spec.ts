import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { bakeToTarget, completeDoughStep, tapDoughPercent } from "./gestures";

async function shot(page: Page, testInfo: TestInfo, name: string) {
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (!process.env.CI && !dir) return;
  const file = `${name}-${testInfo.project.name}.png`;
  const body = await page.screenshot();
  if (dir) {
    mkdirSync(dir, { recursive: true });
    await page.screenshot({ path: `${dir}/${file}` });
  }
  await testInfo.attach(file, { body, contentType: "image/png" });
}

async function startCalifornia(page: Page) {
  const discoveredRecipes = ["margherita", "funghi", "marinara", "bismarck", "california-style-pizza"];
  const save = {
    schemaVersion: 2,
    dex: discoveredRecipes.map((recipeId) => ({
      recipeId,
      discovered: true,
      bestScore: 95,
      bestStars: 3,
      timesMade: 1,
    })),
    pitzBalance: 1000,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "goat-cheese", "fresh-tomato", "arugula", "avocado"],
    missionBest: {},
    inventory: { "goat-cheese": 99, "fresh-tomato": 99, arugula: 99, avocado: 99 },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    // The recipe sits in the fourth menu stage (reputation 210+).
    shopProgress: { reputation: 300, servedOrders: 30 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /カリフォルニアスタイルピザ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test("Cycle 41 (#824) California reference, tray, placement and bake", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await startCalifornia(page);
  const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
  await reference.click();
  const dialog = page.getByRole("dialog", { name: /の見本/ });
  await expect(dialog).toBeVisible();
  await shot(page, testInfo, "reference");
  for (const id of ["avocado", "arugula"]) {
    const selector = `[data-placed-greens="${id}"]`;
    await expect(dialog.locator(selector)).toHaveCount(2);
    await expect(reference.locator(selector)).toHaveCount(2);
  }
  await dialog.getByRole("button", { name: /閉じる/ }).click();
  await completeDoughStep(page);
  await page.getByRole("button", { name: /次へ/ }).click();
  await page.getByRole("button", { name: /ヤギのチーズ/ }).click();
  await tapDoughPercent(page, 50, 24);
  await tapDoughPercent(page, 38, 79);
  await page.getByRole("button", { name: /次へ/ }).click();

  const tray = page.locator(".ingredient-tray");
  await shot(page, testInfo, "select");
  await expect(tray.locator("[data-placed-greens]")).toHaveCount(0);
  const put = async (name: RegExp, at: readonly [number, number][]) => {
    await tray.getByRole("button", { name }).first().click();
    for (const [x, y] of at) await tapDoughPercent(page, x, y);
  };
  await put(/トマト/, [[73, 36], [22, 63]]);
  await put(/ルッコラ/, [[76, 63], [25, 36]]);
  await put(/アボカド/, [[58, 79], [50, 52]]);
  await shot(page, testInfo, "placed");
  await expect(page.locator('.pizza-topping [data-placed-greens][data-bake-state="raw"]')).toHaveCount(4);
  for (const id of ["avocado", "arugula"]) {
    const rotations = await page.locator(`.pizza-topping [data-placed-greens="${id}"]`)
      .evaluateAll((items) => items.map((el) => getComputedStyle(el).transform));
    expect(new Set(rotations).size).toBe(2);
  }
  await bakeToTarget(page, { start: 56, end: 73 });
  await page.waitForSelector(".result-panel");
  await expect(page.locator('.pizza-topping [data-placed-greens][data-bake-state="roasted"]')).toHaveCount(4);
  await shot(page, testInfo, "result");
});
