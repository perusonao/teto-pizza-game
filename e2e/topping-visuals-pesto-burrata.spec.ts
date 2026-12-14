import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { bakeToTarget, completeDoughStep, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 51 pesto-burrata-pizza): on the Pesto Burrata pizza
 * (pesto x1, olive-oil x1, burrata x2, fresh-tomato x2; no CUT), placed burrata renders as a
 * torn-open, slumped ivory shell with its stracciatella cream running out of the tear (28% of the
 * dough), rotated over +/-180 degrees and responsive to bakeHeat in reference views, on the pizza
 * and on RESULT. The tray chip keeps the existing upright-ball selection icon (`burrata-torn-ball`).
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

async function startPestoBurrata(page: Page) {
  const discoveredRecipes = ["margherita", "funghi", "marinara", "bismarck", "pesto-burrata-pizza"];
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
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "pesto", "olive-oil", "burrata", "fresh-tomato"],
    missionBest: {},
    inventory: {
      "tomato-sauce": 99,
      mozzarella: 99,
      basil: 99,
      pesto: 99,
      "olive-oil": 99,
      burrata: 99,
      "fresh-tomato": 99,
    },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    // Pesto Burrata sits in stage 5 (reputation 340+).
    shopProgress: { reputation: 400, servedOrders: 50 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /ペスト・ブッラータピザ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 51 pesto-burrata-pizza): burrata", () => {
  test("reference, placed and RESULT render bake-aware torn burrata (28%) with dispersed rotation; tray keeps selection art", async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await startPestoBurrata(page);

    const burrataSvg = 'svg[data-ingredient-visual="burrata-torn-ball"][data-burrata-placed="true"]';

    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    await expect(dialog).toBeVisible();
    await shot(page, testInfo, "reference");

    await expect(reference.locator(burrataSvg)).toHaveCount(2);
    await expect(dialog.locator(burrataSvg)).toHaveCount(2);
    await expect(dialog.locator(burrataSvg).first()).toHaveAttribute("data-burrata-bake-state", "raw");

    const refRatio = await dialog
      .locator(".reference-mini-pizza__topping--burrata")
      .first()
      .evaluate((el) => (el as HTMLElement).offsetWidth / el.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth);
    expect(refRatio).toBeGreaterThan(0.23);
    expect(refRatio).toBeLessThan(0.33);

    const refTransforms = await dialog
      .locator(".reference-mini-pizza__topping--burrata")
      .evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
    expect(new Set(refTransforms).size).toBe(2);

    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> SAUCE (pesto, then olive-oil) -> CHEESE (burrata) -> TOPPING (fresh-tomato)
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /ジェノベーゼソース/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 14, 10);
    await paintSauceRing(page, 28, 18);
    await page.getByRole("button", { name: /オリーブオイル/ }).click();
    await paintSauceRing(page, 22, 12);
    await page.getByRole("button", { name: /次へ/ }).click();

    const tray = page.locator(".ingredient-tray");
    const burrataChip = tray.getByRole("button", { name: /ブッラータ/ }).first();
    await expect(burrataChip).toBeVisible();
    await shot(page, testInfo, "select");

    // The tray chip keeps its existing selection icon (the upright knotted ball), not the placed drawing.
    await expect(burrataChip.locator("svg[data-burrata-placed]")).toHaveCount(0);
    await expect(burrataChip.locator('svg.ingredient-glyph--burrata-torn-ball[data-ingredient-visual="burrata-torn-ball"]')).toHaveCount(1);

    // PESTO_BURRATA_PIZZA_REFERENCE burrata positions.
    await burrataChip.click();
    await tapDoughPercent(page, 50, 24);
    await tapDoughPercent(page, 58, 79);
    await page.getByRole("button", { name: /次へ/ }).click();

    // PESTO_BURRATA_PIZZA_REFERENCE fresh-tomato positions.
    const tomatoChip = tray.getByRole("button", { name: /トマト/ }).first();
    await tomatoChip.click();
    await tapDoughPercent(page, 73, 36);
    await tapDoughPercent(page, 76, 63);
    await page.waitForTimeout(350);
    await shot(page, testInfo, "placed");

    const placedBurrata = page.locator(`.pizza-topping--burrata ${burrataSvg}`);
    await expect(placedBurrata).toHaveCount(2);
    await expect(placedBurrata.first()).toHaveAttribute("data-burrata-bake-state", "raw");
    const transforms = await placedBurrata.evaluateAll((svgs) => svgs.map((svg) => getComputedStyle(svg).transform));
    expect(transforms.every((t) => t !== "none")).toBe(true);
    expect(new Set(transforms).size).toBe(2);

    const doughRatio = () =>
      page
        .locator(".pizza-topping--burrata .pizza-cheese--glyph")
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / el.closest(".pizza-dough")!.getBoundingClientRect().width);
    await expect.poll(doughRatio).toBeCloseTo(0.28, 2);

    // The tray chip still keeps its selection art.
    await expect(burrataChip.locator("svg[data-burrata-placed]")).toHaveCount(0);

    // BAKE inside the window (48-88) -> RESULT (no CUT step).
    await bakeToTarget(page, { start: 58, end: 78 });
    await page.waitForSelector(".result-panel");
    await shot(page, testInfo, "result");

    await expect(placedBurrata).toHaveCount(2);
    await expect(placedBurrata.first()).not.toHaveAttribute("data-burrata-bake-state", "raw");

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
