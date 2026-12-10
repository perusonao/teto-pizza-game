import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 24 pesto-caprese): on Pesto Caprese
 * (pesto x1, mozzarella x2, fresh-tomato x3, basil x2, 6-slice cut), placed fresh-tomato
 * renders as two generous overlapping thick-cut vine/heirloom tomato slices (a broad organic
 * 4-chamber round slice overlapping a plump 3-chamber half-moon slice) scaled to 29% of dough
 * diameter across reference, PREPARE, CUT, and RESULT, with 180-degree deterministic rotation
 * dispersion and 4-stage bake-heat progression (`raw` -> `warming` -> `roasted` -> `charred`).
 * Selection chips in the tray stay untouched (32x32 `TomatoSlice`, no placed attributes).
 */

async function startPestoCaprese(page: Page) {
  const discoveredRecipes = [
    "margherita",
    "funghi",
    "marinara",
    "bismarck",
    "genovese",
    "quattro-formaggi",
    "pesto-caprese",
  ];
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
    ownedIngredientIds: [
      "tomato-sauce",
      "olive-oil",
      "pesto",
      "mozzarella",
      "fresh-tomato",
      "basil",
    ],
    missionBest: {},
    inventory: {
      pesto: 99,
      "fresh-tomato": 99,
    },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    shopProgress: { reputation: 80, servedOrders: 10 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /ペストカプレーゼピザ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 24 pesto-caprese): fresh-tomato placed slice visuals", () => {
  test("reference, placed, baked, cut, and RESULT render 29% bake-aware fresh-tomato slices with 3 distinct rotations; tray keeps selection TomatoSlice", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await startPestoCaprese(page);

    // Reference thumbnail and expanded dialog render 3 placed raw FreshTomatoSlices with 3 distinct rotations.
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    const thumbTomatoes = reference.locator('svg.ingredient-glyph--fresh-tomato-slices[data-ingredient-visual="tomato-slice"][data-fresh-tomato-placed="true"]');
    await expect(thumbTomatoes).toHaveCount(3);

    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    const refTomatoes = dialog.locator('svg.ingredient-glyph--fresh-tomato-slices[data-ingredient-visual="tomato-slice"][data-fresh-tomato-placed="true"]');
    await expect(refTomatoes).toHaveCount(3);
    await expect(refTomatoes.first()).toHaveAttribute("data-fresh-tomato-bake-state", "raw");

    const refTransforms = await dialog
      .locator(".reference-mini-pizza__topping--fresh-tomato")
      .evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
    expect(new Set(refTransforms).size).toBe(3);
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> SAUCE (pesto) -> CHEESE (mozzarella x2) -> TOPPING
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();

    await page.getByRole("button", { name: /ジェノベーゼソース/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 14, 10);
    await paintSauceRing(page, 28, 18);
    await page.getByRole("button", { name: /次へ/ }).click();

    const tray = page.locator(".ingredient-tray");
    await tray.getByRole("button", { name: /モッツァレラ/ }).first().click();
    await tapDoughPercent(page, 50, 24);
    await tapDoughPercent(page, 73, 36);
    await page.getByRole("button", { name: /次へ/ }).click();

    // Selection chip in the tray stays untouched (32x32 TomatoSlice, never placed FreshTomatoSlices).
    const tomatoChip = tray.getByRole("button", { name: /トマト/ }).first();
    await expect(tomatoChip.locator('svg.ingredient-glyph--tomato-slice[data-ingredient-visual="tomato-slice"]')).toHaveCount(1);
    await expect(tomatoChip.locator('svg[data-fresh-tomato-placed="true"]')).toHaveCount(0);

    // Place PESTO_CAPRESE_REFERENCE exact positions: fresh-tomato x3 + basil x2.
    await tomatoChip.click();
    await tapDoughPercent(page, 76, 63);
    await tapDoughPercent(page, 58, 79);
    await tapDoughPercent(page, 38, 79);

    await tray.getByRole("button", { name: /バジル/ }).first().click();
    await tapDoughPercent(page, 22, 63);
    await tapDoughPercent(page, 25, 36);

    // Placed raw state assertions
    const placedTomatoes = page.locator('.pizza-topping--fresh-tomato svg.ingredient-glyph--fresh-tomato-slices[data-fresh-tomato-placed="true"]');
    await expect(placedTomatoes).toHaveCount(3);
    await expect(placedTomatoes.first()).toHaveAttribute("data-fresh-tomato-bake-state", "raw");
    await expect(placedTomatoes.first().locator("g[data-fresh-tomato-slice]")).toHaveCount(2);

    const placedRotations = await placedTomatoes.evaluateAll((svgs) =>
      svgs.map((svg) => getComputedStyle(svg).transform),
    );
    expect(placedRotations.every((t) => t !== "none")).toBe(true);
    expect(new Set(placedRotations).size).toBe(3);

    const fontRatio = () =>
      page
        .locator(".pizza-topping--fresh-tomato .ingredient-piece-visual__emoji")
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / el.closest(".pizza-dough")!.getBoundingClientRect().width);
    await expect.poll(fontRatio).toBeCloseTo(0.29, 2);

    // Tray chip stays untouched after placing.
    await expect(tomatoChip.locator('svg.ingredient-glyph--tomato-slice[data-ingredient-visual="tomato-slice"]')).toHaveCount(1);
    await expect(tomatoChip.locator('svg[data-fresh-tomato-placed="true"]')).toHaveCount(0);

    // BAKE to pesto-caprese target center (40-80 -> 60) -> CUT (6 slices) -> RESULT.
    await bakeToTarget(page, { start: 40, end: 80 });

    const bakedTomatoes = page.locator('.pizza-topping--fresh-tomato svg.ingredient-glyph--fresh-tomato-slices[data-fresh-tomato-placed="true"]');
    await expect(bakedTomatoes).toHaveCount(3);
    await expect(bakedTomatoes.first()).toHaveAttribute("data-fresh-tomato-bake-state", "roasted");
    await expect(bakedTomatoes.first().locator('[data-fresh-tomato-part="skin-wrinkle"]')).toHaveCount(2);
    await expect(bakedTomatoes.first().locator('[data-fresh-tomato-part="roast-edge"]')).toHaveCount(2);
    await expect.poll(fontRatio).toBeCloseTo(0.29, 2);

    await cutThreeLines(page);
    await page.getByRole("button", { name: /切り終わる/ }).click();
    await page.waitForSelector(".result-panel");

    // RESULT preserves roasted visuals cleanly across 6 cut slices with 29% dough ratio and zero overflow.
    const resultTomatoes = page.locator('.pizza-topping--fresh-tomato svg.ingredient-glyph--fresh-tomato-slices[data-fresh-tomato-placed="true"]');
    await expect(resultTomatoes).toHaveCount(3);
    await expect(resultTomatoes.first()).toHaveAttribute("data-fresh-tomato-bake-state", "roasted");
    await expect.poll(fontRatio).toBeCloseTo(0.29, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
