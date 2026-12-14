import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { bakeToTarget, completeDoughStep, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 53 apple-cinnamon-dessert): on the Apple Cinnamon Dessert pizza
 * (no sauce; cream-cheese x3, apple x2, cinnamon x2, walnut x2; no CUT), placed apple renders as two thin
 * crescent slices (red skin band, cream flesh, core notch; 30% of the dough), rotated over +/-180 degrees
 * and responsive to bakeHeat in reference views, on the pizza and on RESULT. The tray chip keeps the
 * existing selection icon (`apple-dessert`).
 *
 * Screenshots: attached to the Playwright report on CI; HV_SCREENSHOT_DIR also writes PNGs locally.
 */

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

async function startAppleCinnamon(page: Page) {
  const discoveredRecipes = ["margherita", "funghi", "marinara", "bismarck", "apple-cinnamon-dessert"];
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
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "cream-cheese", "apple", "cinnamon", "walnut"],
    missionBest: {},
    inventory: { "cream-cheese": 99, apple: 99, cinnamon: 99, walnut: 99 },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    // The recipe sits in the fifth menu stage (reputation 340+).
    shopProgress: { reputation: 400, servedOrders: 50 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /アップルシナモンデザートピザ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 53 apple-cinnamon-dessert): apple", () => {
  test("reference, placed and RESULT render bake-aware apple crescents (30%) with dispersed rotation; tray keeps selection art", async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await startAppleCinnamon(page);

    const appleSvg = 'svg[data-ingredient-visual="apple-dessert"][data-apple-placed="true"]';

    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    await expect(dialog).toBeVisible();
    await shot(page, testInfo, "reference");

    await expect(reference.locator(appleSvg)).toHaveCount(2);
    await expect(dialog.locator(appleSvg)).toHaveCount(2);
    await expect(dialog.locator(appleSvg).first()).toHaveAttribute("data-apple-bake-state", "raw");

    const refRatio = await dialog
      .locator(".reference-mini-pizza__topping--apple")
      .first()
      .evaluate((el) => (el as HTMLElement).offsetWidth / el.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth);
    expect(refRatio).toBeGreaterThan(0.25);
    expect(refRatio).toBeLessThan(0.35);

    const refTransforms = await dialog
      .locator(".reference-mini-pizza__topping--apple")
      .evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
    expect(new Set(refTransforms).size).toBe(2);

    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> CHEESE (cream-cheese x3; no sauce) -> TOPPING
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /クリームチーズ/ }).first().click();
    await tapDoughPercent(page, 78, 50);
    await tapDoughPercent(page, 22, 50);
    await tapDoughPercent(page, 50, 50);
    await page.getByRole("button", { name: /次へ/ }).click();

    const tray = page.locator(".ingredient-tray");
    const appleChip = tray.getByRole("button", { name: /りんご/ }).first();
    await expect(appleChip).toBeVisible();
    await shot(page, testInfo, "select");

    // The tray chip keeps its existing selection icon, not the placed drawing.
    await expect(appleChip.locator("svg[data-apple-placed]")).toHaveCount(0);
    await expect(appleChip.locator('svg[data-ingredient-visual="apple-dessert"]')).toHaveCount(1);

    // APPLE_CINNAMON_DESSERT_REFERENCE positions.
    const put = async (name: RegExp, at: readonly [number, number][]) => {
      await tray.getByRole("button", { name }).first().click();
      for (const [x, y] of at) await tapDoughPercent(page, x, y);
    };
    await put(/りんご/, [[50, 22], [50, 78]]);
    await put(/シナモン/, [[69.8, 30.2], [30.2, 69.8]]);
    await put(/くるみ/, [[69.8, 69.8], [30.2, 30.2]]);
    await page.waitForTimeout(350);
    await shot(page, testInfo, "placed");

    const placedApple = page.locator(`.pizza-topping--apple ${appleSvg}`);
    await expect(placedApple).toHaveCount(2);
    await expect(placedApple.first()).toHaveAttribute("data-apple-bake-state", "raw");
    const transforms = await placedApple.evaluateAll((svgs) => svgs.map((svg) => getComputedStyle(svg).transform));
    expect(transforms.every((t) => t !== "none")).toBe(true);
    expect(new Set(transforms).size).toBe(2);

    const doughRatio = () =>
      page
        .locator(".pizza-topping--apple .ingredient-piece-visual__emoji")
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / el.closest(".pizza-dough")!.getBoundingClientRect().width);
    await expect.poll(doughRatio).toBeCloseTo(0.3, 2);

    await expect(appleChip.locator("svg[data-apple-placed]")).toHaveCount(0);

    // BAKE inside the window (48-88) -> RESULT (no CUT step).
    await bakeToTarget(page, { start: 58, end: 78 });
    await page.waitForSelector(".result-panel");
    await shot(page, testInfo, "result");

    await expect(placedApple).toHaveCount(2);
    await expect(placedApple.first()).not.toHaveAttribute("data-apple-bake-state", "raw");

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
