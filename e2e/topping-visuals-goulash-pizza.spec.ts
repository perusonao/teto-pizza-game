import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { bakeToTarget, completeDoughStep, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 50 goulash-pizza): on the Goulash pizza
 * (sour-cream x1, beef x3, onion x3, paprika-powder x2; no cheese, no CUT), placed beef renders
 * as three bite-sized knife-cut beef chunks (30% of the dough) and placed paprika-powder
 * renders as subtle dispersed dusting wisps and a feathered pinch of 84 Hungarian paprika spice grains (34% of
 * the dough) — both rotated over +/-180 degrees and responsive to bakeHeat in reference views, on
 * the pizza, and on RESULT. Tray chips keep their existing selection icons (`beef-slices` and
 * `paprika-powder-pile`).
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

async function startGoulashPizza(page: Page) {
  const discoveredRecipes = ["margherita", "funghi", "marinara", "bismarck", "goulash-pizza"];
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
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "sour-cream", "beef", "onion", "paprika-powder"],
    missionBest: {},
    inventory: {
      "tomato-sauce": 99,
      mozzarella: 99,
      basil: 99,
      "sour-cream": 99,
      beef: 99,
      onion: 99,
      "paprika-powder": 99,
    },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    // Goulash pizza sits in stage 5 (reputation 340+).
    shopProgress: { reputation: 400, servedOrders: 50 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /グヤーシュピザ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 50 goulash-pizza): beef & paprika-powder", () => {
  test("reference, placed and RESULT render bake-aware beef (30%) and paprika-powder (34%) with dispersed rotation; tray keeps selection art", async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await startGoulashPizza(page);

    const beefSvg = 'svg[data-ingredient-visual="beef-slices"][data-beef-placed="true"]';
    const paprikaSvg = 'svg[data-ingredient-visual="paprika-powder-pile"][data-paprika-powder-placed="true"]';

    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    await expect(dialog).toBeVisible();
    await shot(page, testInfo, "reference");

    await expect(reference.locator(beefSvg)).toHaveCount(3);
    await expect(dialog.locator(beefSvg)).toHaveCount(3);
    await expect(dialog.locator(beefSvg).first()).toHaveAttribute("data-beef-bake-state", "raw");

    await expect(reference.locator(paprikaSvg)).toHaveCount(2);
    await expect(dialog.locator(paprikaSvg)).toHaveCount(2);
    await expect(dialog.locator(paprikaSvg).first()).toHaveAttribute("data-paprika-powder-bake-state", "raw");

    const refBeefRatio = await dialog
      .locator(".reference-mini-pizza__topping--beef")
      .first()
      .evaluate((el) => (el as HTMLElement).offsetWidth / el.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth);
    expect(refBeefRatio).toBeGreaterThan(0.25);
    expect(refBeefRatio).toBeLessThan(0.35);

    const refPaprikaRatio = await dialog
      .locator(".reference-mini-pizza__topping--paprika-powder")
      .first()
      .evaluate((el) => (el as HTMLElement).offsetWidth / el.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth);
    expect(refPaprikaRatio).toBeGreaterThan(0.29);
    expect(refPaprikaRatio).toBeLessThan(0.39);

    const refBeefTransforms = await dialog
      .locator(".reference-mini-pizza__topping--beef")
      .evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
    expect(new Set(refBeefTransforms).size).toBe(3);

    const refPaprikaTransforms = await dialog
      .locator(".reference-mini-pizza__topping--paprika-powder")
      .evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
    expect(new Set(refPaprikaTransforms).size).toBe(2);

    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> SAUCE (sour-cream) -> TOPPING (no cheese step)
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /サワークリーム/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 14, 10);
    await paintSauceRing(page, 28, 18);
    await page.getByRole("button", { name: /次へ/ }).click();

    const tray = page.locator(".ingredient-tray");
    const beefChip = tray.getByRole("button", { name: /牛肉/ }).first();
    const onionChip = tray.getByRole("button", { name: /たまねぎ/ }).first();
    const paprikaChip = tray.getByRole("button", { name: /パプリカパウダー/ }).first();
    await expect(beefChip).toBeVisible();
    await expect(paprikaChip).toBeVisible();
    await shot(page, testInfo, "select");

    // Tray chips keep their existing selection icons.
    await expect(beefChip.locator("svg[data-beef-placed]")).toHaveCount(0);
    await expect(beefChip.locator('svg.ingredient-glyph--beef-slices[data-ingredient-visual="beef-slices"]')).toHaveCount(1);
    await expect(paprikaChip.locator("svg[data-paprika-powder-placed]")).toHaveCount(0);
    await expect(paprikaChip.locator('svg.ingredient-glyph--paprika-powder-pile[data-ingredient-visual="paprika-powder-pile"]')).toHaveCount(1);

    // GOULASH_PIZZA_REFERENCE beef positions.
    await beefChip.click();
    await tapDoughPercent(page, 50, 24);
    await tapDoughPercent(page, 38, 79);
    await tapDoughPercent(page, 50, 52);

    // GOULASH_PIZZA_REFERENCE onion positions.
    await onionChip.click();
    await tapDoughPercent(page, 73, 36);
    await tapDoughPercent(page, 22, 63);
    await tapDoughPercent(page, 58, 79);

    // GOULASH_PIZZA_REFERENCE paprika-powder positions.
    await paprikaChip.click();
    await tapDoughPercent(page, 76, 63);
    await tapDoughPercent(page, 25, 36);
    await page.waitForTimeout(350);
    await shot(page, testInfo, "placed");

    const placedBeef = page.locator(`.pizza-topping--beef ${beefSvg}`);
    await expect(placedBeef).toHaveCount(3);
    await expect(placedBeef.first()).toHaveAttribute("data-beef-bake-state", "raw");
    const beefTransforms = await placedBeef.evaluateAll((svgs) => svgs.map((svg) => getComputedStyle(svg).transform));
    expect(beefTransforms.every((t) => t !== "none")).toBe(true);
    expect(new Set(beefTransforms).size).toBe(3);

    const placedPaprika = page.locator(`.pizza-topping--paprika-powder ${paprikaSvg}`);
    await expect(placedPaprika).toHaveCount(2);
    await expect(placedPaprika.first()).toHaveAttribute("data-paprika-powder-bake-state", "raw");
    const paprikaTransforms = await placedPaprika.evaluateAll((svgs) => svgs.map((svg) => getComputedStyle(svg).transform));
    expect(paprikaTransforms.every((t) => t !== "none")).toBe(true);
    expect(new Set(paprikaTransforms).size).toBe(2);

    const beefFontRatio = () =>
      page
        .locator(".pizza-topping--beef .ingredient-piece-visual__emoji")
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / el.closest(".pizza-dough")!.getBoundingClientRect().width);
    await expect.poll(beefFontRatio).toBeCloseTo(0.3, 2);

    const paprikaFontRatio = () =>
      page
        .locator(".pizza-topping--paprika-powder .ingredient-piece-visual__emoji")
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / el.closest(".pizza-dough")!.getBoundingClientRect().width);
    await expect.poll(paprikaFontRatio).toBeCloseTo(0.34, 2);

    // Tray chips still keep their selection art.
    await expect(beefChip.locator("svg[data-beef-placed]")).toHaveCount(0);
    await expect(paprikaChip.locator("svg[data-paprika-powder-placed]")).toHaveCount(0);

    // BAKE inside the Goulash window (48-88) -> RESULT (no CUT step).
    await bakeToTarget(page, { start: 58, end: 78 });
    await page.waitForSelector(".result-panel");
    await shot(page, testInfo, "result");

    await expect(placedBeef).toHaveCount(3);
    await expect(placedBeef.first()).not.toHaveAttribute("data-beef-bake-state", "raw");
    await expect.poll(beefFontRatio).toBeCloseTo(0.3, 2);

    await expect(placedPaprika).toHaveCount(2);
    await expect(placedPaprika.first()).not.toHaveAttribute("data-paprika-powder-bake-state", "raw");
    await expect.poll(paprikaFontRatio).toBeCloseTo(0.34, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
