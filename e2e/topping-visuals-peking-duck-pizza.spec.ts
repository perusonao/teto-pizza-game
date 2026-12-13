import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { bakeToTarget, completeDoughStep, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 47 peking-duck-pizza): on the Peking Duck pizza
 * (sweet-bean-sauce x1, mozzarella x3, cucumber x2, green-onion x2, peking-duck x2; no CUT),
 * placed cucumber renders as two overlapping crisp green slices (28% of the dough) instead of
 * the kiwi emoji, and placed peking-duck renders as a fanned shingle of three carved lacquered-skin
 * slices (30% of the dough) instead of the live-duck emoji — both rotated over +/-180 degrees and
 * responsive to bakeHeat in reference views, on the pizza, and on RESULT. Green onion keeps its
 * Cycle 38 placed drawing; tray chips keep their selection art.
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

async function startPekingDuckPizza(page: Page) {
  const discoveredRecipes = ["margherita", "funghi", "marinara", "bismarck", "peking-duck-pizza"];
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
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "sweet-bean-sauce", "cucumber", "green-onion", "peking-duck"],
    missionBest: {},
    inventory: {
      "tomato-sauce": 99,
      mozzarella: 99,
      basil: 99,
      "sweet-bean-sauce": 99,
      cucumber: 99,
      "green-onion": 99,
      "peking-duck": 99,
    },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    // The recipe sits in the second half of stage 4 (reputation 275+).
    shopProgress: { reputation: 300, servedOrders: 40 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /北京ダックピザ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 47 peking-duck-pizza): cucumber & peking-duck", () => {
  test("reference, placed and RESULT render bake-aware cucumber (28%) and peking-duck (30%) slices with dispersed rotation; tray keeps selection art", async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await startPekingDuckPizza(page);

    const cucumberSvg = 'svg[data-ingredient-visual="cucumber-slices"][data-cucumber-placed="true"]';
    const duckSvg = 'svg[data-ingredient-visual="peking-duck-slices"][data-peking-duck-placed="true"]';
    const greenOnionSvg = 'svg[data-ingredient-visual="green-onion-slices"][data-green-onion-placed="true"]';

    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    await expect(dialog).toBeVisible();
    await shot(page, testInfo, "reference");

    await expect(reference.locator(cucumberSvg)).toHaveCount(2);
    await expect(dialog.locator(cucumberSvg)).toHaveCount(2);
    await expect(dialog.locator(cucumberSvg).first()).toHaveAttribute("data-cucumber-bake-state", "raw");

    await expect(reference.locator(duckSvg)).toHaveCount(2);
    await expect(dialog.locator(duckSvg)).toHaveCount(2);
    await expect(dialog.locator(duckSvg).first()).toHaveAttribute("data-peking-duck-bake-state", "raw");

    await expect(dialog.locator(greenOnionSvg)).toHaveCount(2);

    const refCucumberRatio = await dialog
      .locator(".reference-mini-pizza__topping--cucumber")
      .first()
      .evaluate((el) => (el as HTMLElement).offsetWidth / el.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth);
    expect(refCucumberRatio).toBeGreaterThan(0.23);
    expect(refCucumberRatio).toBeLessThan(0.33);

    const refDuckRatio = await dialog
      .locator(".reference-mini-pizza__topping--peking-duck")
      .first()
      .evaluate((el) => (el as HTMLElement).offsetWidth / el.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth);
    expect(refDuckRatio).toBeGreaterThan(0.25);
    expect(refDuckRatio).toBeLessThan(0.35);

    const refCucumberTransforms = await dialog
      .locator(".reference-mini-pizza__topping--cucumber")
      .evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
    expect(new Set(refCucumberTransforms).size).toBe(2);

    const refDuckTransforms = await dialog
      .locator(".reference-mini-pizza__topping--peking-duck")
      .evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
    expect(new Set(refDuckTransforms).size).toBe(2);

    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> SAUCE (sweet-bean-sauce) -> CHEESE (mozzarella x3) -> TOPPING
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /甜麺醤/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 14, 10);
    await paintSauceRing(page, 28, 18);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /モッツァレラ/ }).first().click();
    await tapDoughPercent(page, 50, 22);
    await tapDoughPercent(page, 50, 78);
    await tapDoughPercent(page, 50, 50);
    await page.getByRole("button", { name: /次へ/ }).click();

    const tray = page.locator(".ingredient-tray");
    const cucumberChip = tray.getByRole("button", { name: /きゅうり/ }).first();
    const duckChip = tray.getByRole("button", { name: /北京ダック/ }).first();
    await expect(cucumberChip).toBeVisible();
    await expect(duckChip).toBeVisible();
    await shot(page, testInfo, "select");
    await expect(cucumberChip.locator("svg[data-cucumber-placed]")).toHaveCount(0);
    await expect(duckChip.locator("svg[data-peking-duck-placed]")).toHaveCount(0);

    // PEKING_DUCK_PIZZA_REFERENCE positions.
    const put = async (name: RegExp, at: readonly [number, number][]) => {
      await tray.getByRole("button", { name }).first().click();
      for (const [x, y] of at) await tapDoughPercent(page, x, y);
    };
    await put(/きゅうり/, [[69.8, 30.2], [30.2, 69.8]]);
    await put(/青ねぎ/, [[78, 50], [22, 50]]);
    await put(/北京ダック/, [[69.8, 69.8], [30.2, 30.2]]);
    await shot(page, testInfo, "placed");

    const placedCucumber = page.locator(`.pizza-topping--cucumber ${cucumberSvg}`);
    await expect(placedCucumber).toHaveCount(2);
    await expect(placedCucumber.first()).toHaveAttribute("data-cucumber-bake-state", "raw");
    const cucumberTransforms = await placedCucumber.evaluateAll((svgs) => svgs.map((svg) => getComputedStyle(svg).transform));
    expect(cucumberTransforms.every((t) => t !== "none")).toBe(true);
    expect(new Set(cucumberTransforms).size).toBe(2);

    const placedDuck = page.locator(`.pizza-topping--peking-duck ${duckSvg}`);
    await expect(placedDuck).toHaveCount(2);
    await expect(placedDuck.first()).toHaveAttribute("data-peking-duck-bake-state", "raw");
    const duckTransforms = await placedDuck.evaluateAll((svgs) => svgs.map((svg) => getComputedStyle(svg).transform));
    expect(duckTransforms.every((t) => t !== "none")).toBe(true);
    expect(new Set(duckTransforms).size).toBe(2);

    await expect(page.locator(`.pizza-topping--green-onion ${greenOnionSvg}`)).toHaveCount(2);

    const fontRatio = (selector: string) => () =>
      page
        .locator(`${selector} .ingredient-piece-visual__emoji`)
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / el.closest(".pizza-dough")!.getBoundingClientRect().width);
    await expect.poll(fontRatio(".pizza-topping--cucumber")).toBeCloseTo(0.28, 2);
    await expect.poll(fontRatio(".pizza-topping--peking-duck")).toBeCloseTo(0.3, 2);

    // Tray chips keep their selection art.
    await expect(cucumberChip.locator("svg[data-cucumber-placed]")).toHaveCount(0);
    await expect(duckChip.locator("svg[data-peking-duck-placed]")).toHaveCount(0);

    // BAKE inside the Peking Duck Pizza window (48-88) -> RESULT (no CUT step).
    await bakeToTarget(page, { start: 58, end: 78 });
    await page.waitForSelector(".result-panel");
    await shot(page, testInfo, "result");

    await expect(placedCucumber).toHaveCount(2);
    await expect(placedCucumber.first()).not.toHaveAttribute("data-cucumber-bake-state", "raw");
    await expect.poll(fontRatio(".pizza-topping--cucumber")).toBeCloseTo(0.28, 2);

    await expect(placedDuck).toHaveCount(2);
    await expect(placedDuck.first()).not.toHaveAttribute("data-peking-duck-bake-state", "raw");
    await expect.poll(fontRatio(".pizza-topping--peking-duck")).toBeCloseTo(0.3, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
