import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { bakeToTarget, completeDoughStep, cutThreeLines, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 31 chilean-napolitana): on the Chilean Napolitana pizza
 * (no sauce; mozzarella x2 on the cheese step, fresh-tomato x3, oregano x1; no CUT), placed oregano
 * renders as a 34% pinch of crumbled dried oregano that turns with a stable per-piece rotation and
 * follows the bake (raw -> warmed -> toasted -> charred), across reference, PREPARE and RESULT.
 * Mozzarella (CheesePoolCanvas) and the fresh tomato slices (Cycle 24, 29%) keep their drawings
 * (verification only). The tray chips keep the selection art (oregano-flakes mound).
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

async function startChileanNapolitana(page: Page) {
  const discoveredRecipes = ["margherita", "funghi", "marinara", "bismarck", "chilean-napolitana"];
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
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "fresh-tomato", "oregano"],
    missionBest: {},
    inventory: { mozzarella: 99, "fresh-tomato": 99, oregano: 99 },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    // The recipe sits in the third menu stage (reputation 110+).
    shopProgress: { reputation: 150, servedOrders: 20 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /チリアン・ナポリターナ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 31 chilean-napolitana): oregano placed visual", () => {
  test("reference, placed and RESULT render a 34% rotated oregano pinch that follows the bake; tray keeps the selection mound", async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await startChileanNapolitana(page);

    const oregano = 'svg[data-ingredient-visual="oregano-scatter"][data-oregano-placed="true"]';
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    await expect.soft(dialog).toBeVisible();
    await shot(page, testInfo, "reference");
    await expect.soft(reference.locator(oregano)).toHaveCount(1);
    await expect.soft(dialog.locator(oregano)).toHaveCount(1);
    await expect.soft(dialog.locator(oregano).first()).toHaveAttribute("data-oregano-state", "raw");
    await expect.soft(dialog.locator('svg[data-ingredient-visual="tomato-slice"]')).toHaveCount(3);
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> CHEESE (no SAUCE step) -> TOPPING
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /モッツァレラ/ }).click();
    await tapDoughPercent(page, 50, 24);
    await tapDoughPercent(page, 38, 79);
    await page.getByRole("button", { name: /次へ/ }).click();

    const tray = page.locator(".ingredient-tray");
    const oreganoChip = tray.getByRole("button", { name: /オレガノ/ }).first();
    await expect.soft(oreganoChip).toBeVisible();
    await shot(page, testInfo, "select");
    await expect.soft(oreganoChip.locator('svg[data-ingredient-visual="oregano-flakes"]')).toHaveCount(1);
    await expect.soft(oreganoChip.locator('svg[data-oregano-placed="true"]')).toHaveCount(0);

    // CHILEAN_NAPOLITANA_REFERENCE positions.
    const put = async (name: RegExp, at: readonly [number, number][]) => {
      await tray.getByRole("button", { name }).first().click();
      for (const [x, y] of at) await tapDoughPercent(page, x, y);
    };
    await put(/トマト/, [[73, 36], [22, 63], [58, 79]]);
    await put(/オレガノ/, [[76, 63]]);
    await shot(page, testInfo, "placed");

    const placedOregano = page.locator(`.pizza-topping--oregano ${oregano}`);
    await expect.soft(placedOregano).toHaveCount(1);
    await expect.soft(placedOregano.first()).toHaveAttribute("data-oregano-state", "raw");
    const transform = await placedOregano.first().evaluate((svg) => getComputedStyle(svg).transform);
    expect.soft(transform).not.toBe("none");

    const fontRatio = (id: string) => () =>
      page
        .locator(`.pizza-topping--${id} .ingredient-piece-visual__emoji`)
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / el.closest(".pizza-dough")!.getBoundingClientRect().width);
    await expect.poll(fontRatio("oregano")).toBeCloseTo(0.34, 2);
    await expect.poll(fontRatio("fresh-tomato")).toBeCloseTo(0.29, 2);

    // Tray chip stays the selection art after placing.
    await expect.soft(oreganoChip.locator('svg[data-ingredient-visual="oregano-flakes"]')).toHaveCount(1);
    await expect.soft(oreganoChip.locator('svg[data-oregano-placed="true"]')).toHaveCount(0);

    // The fresh tomato fixed in Cycle 24 keeps its placed drawing.
    await expect.soft(page.locator('.pizza-topping--fresh-tomato svg[data-ingredient-visual="tomato-slice"]')).toHaveCount(3);

    // BAKE to the chilean-napolitana window (46-86) -> RESULT (no CUT step expected).
    await bakeToTarget(page, { start: 48, end: 84 });
    if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
      await cutThreeLines(page);
      await page.getByRole("button", { name: /切り終わる/ }).click();
    }
    await page.waitForSelector(".result-panel");
    await shot(page, testInfo, "result");

    const resultOregano = page.locator(`.pizza-topping--oregano ${oregano}`);
    await expect.soft(resultOregano).toHaveCount(1);
    await expect.soft(resultOregano.first()).toHaveAttribute("data-oregano-state", "toasted");
    await expect.poll(fontRatio("oregano")).toBeCloseTo(0.34, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect.soft(overflow).toBeLessThanOrEqual(0);
  });
});
