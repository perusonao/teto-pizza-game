import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { bakeToTarget, completeDoughStep, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 55 california-style-pizza): on the California Style pizza
 * (goat-cheese x2, fresh-tomato x2, arugula x2, avocado x2; no sauce, no CUT), placed goat cheese
 * renders as a loose hand-crumbled pile of chalk-white lumps and fine crumbs (24% of the dough),
 * rotated over +/-180 degrees and responsive to bakeHeat in reference views, on the pizza and on
 * RESULT. The tray chip keeps the existing generic cheese selection representation.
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

async function startCalifornia(page: Page) {
  const discoveredRecipes = ["margherita", "funghi", "marinara", "bismarck", "california-style-pizza"];
  const save = {
    schemaVersion: 2,
    dex: discoveredRecipes.map((recipeId) => ({ recipeId, discovered: true, bestScore: 95, bestStars: 3, timesMade: 1 })),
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

test.describe("Topping Visuals 2.0 (#824 Cycle 55 california-style-pizza): goat cheese", () => {
  test("reference, placed and RESULT render bake-aware crumbled goat cheese (24%) with dispersed rotation; tray keeps selection art", async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await startCalifornia(page);

    const goatSvg = 'svg[data-ingredient-visual="goat-cheese-crumbles"][data-goat-cheese-placed="true"]';

    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    await expect(dialog).toBeVisible();
    await shot(page, testInfo, "reference");

    await expect(reference.locator(goatSvg)).toHaveCount(2);
    await expect(dialog.locator(goatSvg)).toHaveCount(2);
    await expect(dialog.locator(goatSvg).first()).toHaveAttribute("data-goat-cheese-bake-state", "raw");

    const refRatio = await dialog
      .locator(".reference-mini-pizza__topping--goat-cheese")
      .first()
      .evaluate((el) => (el as HTMLElement).offsetWidth / el.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth);
    expect(refRatio).toBeGreaterThan(0.19);
    expect(refRatio).toBeLessThan(0.29);

    const refTransforms = await dialog
      .locator(".reference-mini-pizza__topping--goat-cheese")
      .evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
    expect(new Set(refTransforms).size).toBe(2);

    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> CHEESE (goat-cheese; no sauce step) -> TOPPING
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();

    const tray = page.locator(".ingredient-tray");
    const goatChip = page.getByRole("button", { name: /ヤギのチーズ/ }).first();
    await expect(goatChip).toBeVisible();
    await shot(page, testInfo, "select");

    // The tray chip keeps its existing selection representation, not the placed drawing.
    await expect(goatChip.locator("svg[data-goat-cheese-placed]")).toHaveCount(0);

    // CALIFORNIA_STYLE_PIZZA_REFERENCE goat-cheese positions.
    await goatChip.click();
    await tapDoughPercent(page, 50, 24);
    await tapDoughPercent(page, 38, 79);
    await page.waitForTimeout(350);

    const placedGoat = page.locator(`.pizza-topping--goat-cheese ${goatSvg}`);
    await expect(placedGoat).toHaveCount(2);
    await expect(placedGoat.first()).toHaveAttribute("data-goat-cheese-bake-state", "raw");
    const transforms = await placedGoat.evaluateAll((svgs) => svgs.map((svg) => getComputedStyle(svg).transform));
    expect(transforms.every((t) => t !== "none")).toBe(true);
    expect(new Set(transforms).size).toBe(2);

    const doughRatio = () =>
      page
        .locator(".pizza-topping--goat-cheese .pizza-cheese--glyph")
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / el.closest(".pizza-dough")!.getBoundingClientRect().width);
    await expect.poll(doughRatio).toBeCloseTo(0.24, 2);

    await page.getByRole("button", { name: /次へ/ }).click();
    const put = async (name: RegExp, at: readonly [number, number][]) => {
      await tray.getByRole("button", { name }).first().click();
      for (const [x, y] of at) await tapDoughPercent(page, x, y);
    };
    await put(/トマト/, [[73, 36], [22, 63]]);
    await put(/ルッコラ/, [[76, 63], [25, 36]]);
    await put(/アボカド/, [[58, 79], [50, 52]]);
    await page.waitForTimeout(350);
    await shot(page, testInfo, "placed");
    await expect(goatChip.locator("svg[data-goat-cheese-placed]")).toHaveCount(0);

    // BAKE inside the window (46-86) -> RESULT (no CUT step).
    await bakeToTarget(page, { start: 56, end: 76 });
    await page.waitForSelector(".result-panel");
    await shot(page, testInfo, "result");

    await expect(placedGoat).toHaveCount(2);
    await expect(placedGoat.first()).not.toHaveAttribute("data-goat-cheese-bake-state", "raw");

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
