import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { bakeToTarget, completeDoughStep, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 49 diavola-pizza): on the Diavola pizza
 * (tomato-sauce x1, mozzarella x3, spicy-salami x2; no CUT), placed spicy-salami renders
 * as a shingled pair of two thin Italian *salame piccante* slices (30% of the dough) with
 * coarse lard marbling, crushed Calabrian red chili flakes, chili seeds and peppercorns
 * instead of the cherry emoji (🍒) — rotated over +/-180 degrees and responsive to bakeHeat
 * in reference views, on the pizza, and on RESULT. Tray chips keep their selection art.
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

async function startDiavolaPizza(page: Page) {
  const discoveredRecipes = ["margherita", "funghi", "marinara", "bismarck", "diavola-pizza"];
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
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "spicy-salami"],
    missionBest: {},
    inventory: {
      "tomato-sauce": 99,
      mozzarella: 99,
      basil: 99,
      "spicy-salami": 99,
    },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    // Diavola sits in stage 5 (reputation 340+).
    shopProgress: { reputation: 400, servedOrders: 50 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /ディアボラ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 49 diavola-pizza): spicy-salami", () => {
  test("reference, placed and RESULT render bake-aware spicy-salami (30%) slices with dispersed rotation; tray keeps selection art", async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await startDiavolaPizza(page);

    const salamiSvg = 'svg[data-ingredient-visual="spicy-salami-slices"][data-spicy-salami-placed="true"]';

    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    await expect(dialog).toBeVisible();
    await shot(page, testInfo, "reference");

    await expect(reference.locator(salamiSvg)).toHaveCount(2);
    await expect(dialog.locator(salamiSvg)).toHaveCount(2);
    await expect(dialog.locator(salamiSvg).first()).toHaveAttribute("data-spicy-salami-bake-state", "raw");

    const refSalamiRatio = await dialog
      .locator(".reference-mini-pizza__topping--spicy-salami")
      .first()
      .evaluate((el) => (el as HTMLElement).offsetWidth / el.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth);
    expect(refSalamiRatio).toBeGreaterThan(0.25);
    expect(refSalamiRatio).toBeLessThan(0.35);

    const refSalamiTransforms = await dialog
      .locator(".reference-mini-pizza__topping--spicy-salami")
      .evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
    expect(new Set(refSalamiTransforms).size).toBe(2);

    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> SAUCE (tomato-sauce) -> CHEESE (mozzarella x3) -> TOPPING
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /トマトソース/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 14, 10);
    await paintSauceRing(page, 28, 18);
    await page.getByRole("button", { name: /次へ/ }).click();

    // DIAVOLA_PIZZA_REFERENCE mozzarella positions.
    await page.getByRole("button", { name: /モッツァレラ/ }).first().click();
    await tapDoughPercent(page, 50, 24);
    await tapDoughPercent(page, 38, 79);
    await tapDoughPercent(page, 76, 63);
    await page.getByRole("button", { name: /次へ/ }).click();

    const tray = page.locator(".ingredient-tray");
    const salamiChip = tray.getByRole("button", { name: /サラミピカンテ/ }).first();
    await expect(salamiChip).toBeVisible();
    await shot(page, testInfo, "select");
    await expect(salamiChip.locator("svg[data-spicy-salami-placed]")).toHaveCount(0);

    // DIAVOLA_PIZZA_REFERENCE spicy-salami positions.
    await salamiChip.click();
    await tapDoughPercent(page, 73, 36);
    await tapDoughPercent(page, 58, 79);
    await page.waitForTimeout(350);
    await shot(page, testInfo, "placed");

    const placedSalami = page.locator(`.pizza-topping--spicy-salami ${salamiSvg}`);
    await expect(placedSalami).toHaveCount(2);
    await expect(placedSalami.first()).toHaveAttribute("data-spicy-salami-bake-state", "raw");
    const salamiTransforms = await placedSalami.evaluateAll((svgs) => svgs.map((svg) => getComputedStyle(svg).transform));
    expect(salamiTransforms.every((t) => t !== "none")).toBe(true);
    expect(new Set(salamiTransforms).size).toBe(2);

    const fontRatio = () =>
      page
        .locator(".pizza-topping--spicy-salami .ingredient-piece-visual__emoji")
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / el.closest(".pizza-dough")!.getBoundingClientRect().width);
    await expect.poll(fontRatio).toBeCloseTo(0.3, 2);

    // Tray chip keeps its selection art.
    await expect(salamiChip.locator("svg[data-spicy-salami-placed]")).toHaveCount(0);

    // BAKE inside the Diavola window (48-88) -> RESULT (no CUT step).
    await bakeToTarget(page, { start: 58, end: 78 });
    await page.waitForSelector(".result-panel");
    await shot(page, testInfo, "result");

    await expect(placedSalami).toHaveCount(2);
    await expect(placedSalami.first()).not.toHaveAttribute("data-spicy-salami-bake-state", "raw");
    await expect.poll(fontRatio).toBeCloseTo(0.3, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
