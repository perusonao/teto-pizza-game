import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { bakeToTarget, completeDoughStep, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 29 puttanesca-pizza): on Puttanesca
 * (tomato sauce x1; no cheese step; anchovy x3, black-olive x2, capers x2, garlic x2; 6-slice CUT),
 * placed capers render as a natural hand-scattered pinch of 7 pickled caper buds (24% of the dough),
 * rotated deterministically over +/-180 degrees and following 4-stage bake heat, across reference
 * views, PREPARE, CUT, and RESULT, instead of the small fixed-pixel `CaperCluster` selection icon.
 * Anchovy (Cycle 13), black olive (Cycle 16) and garlic (Cycle 8 / 21) keep their placed drawings
 * (verification only). The tray chip keeps its 32x32 `CaperCluster` selection art.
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

async function startPuttanesca(page: Page) {
  const discoveredRecipes = ["margherita", "funghi", "marinara", "bismarck", "puttanesca-pizza"];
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
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "anchovy", "black-olive", "capers", "garlic"],
    missionBest: {},
    inventory: { "tomato-sauce": 99, anchovy: 99, "black-olive": 99, capers: 99, garlic: 99 },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    shopProgress: { reputation: 150, servedOrders: 20 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /プッタネスカ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 29 puttanesca-pizza): capers placed bud scatter", () => {
  test("reference, placed, baked, cut, and RESULT render 24% bake-aware caper buds with distinct rotations; tray keeps CaperCluster", async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
    await startPuttanesca(page);

    const capersPlaced = 'svg.ingredient-glyph--caper-buds[data-ingredient-visual="caper-cluster"][data-capers-placed="true"]';
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    await expect(reference.locator(capersPlaced)).toHaveCount(2);

    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    await expect(dialog).toBeVisible();
    await shot(page, testInfo, "reference");
    await expect(dialog.locator(capersPlaced)).toHaveCount(2);
    await expect(dialog.locator(capersPlaced).first()).toHaveAttribute("data-capers-bake-state", "raw");
    await expect(dialog.locator(".ingredient-glyph--caper-cluster")).toHaveCount(0);

    const refRatio = await dialog
      .locator(".reference-mini-pizza__topping--capers")
      .first()
      .evaluate((el) => (el as HTMLElement).offsetWidth / el.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth);
    expect(refRatio).toBeGreaterThan(0.2);
    expect(refRatio).toBeLessThan(0.28);

    const refTransforms = await dialog
      .locator(".reference-mini-pizza__topping--capers")
      .evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
    expect(new Set(refTransforms).size).toBe(2);

    // Other toppings keep their placed drawings.
    await expect(dialog.locator('svg[data-ingredient-visual="anchovy-fillets"]')).toHaveCount(3);
    await expect(dialog.locator('svg[data-ingredient-visual="black-olive-rings"]')).toHaveCount(2);
    await expect(dialog.locator('svg[data-ingredient-visual="garlic-slices"]')).toHaveCount(2);
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> SAUCE (tomato-sauce) -> TOPPING (no cheese step on puttanesca-pizza)
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /トマトソース/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 14, 10);
    await paintSauceRing(page, 28, 18);
    await page.getByRole("button", { name: /次へ/ }).click();

    const tray = page.locator(".ingredient-tray");
    const capersChip = tray.getByRole("button", { name: /ケッパー/ }).first();
    await expect(capersChip).toBeVisible();
    await shot(page, testInfo, "select");
    await expect(capersChip.locator('svg.ingredient-glyph--caper-cluster[data-ingredient-visual="caper-cluster"]')).toHaveCount(1);
    await expect(capersChip.locator('svg[data-capers-placed="true"]')).toHaveCount(0);

    // PUTTANESCA_PIZZA_REFERENCE positions.
    const put = async (name: RegExp, at: readonly [number, number][]) => {
      await tray.getByRole("button", { name }).first().click();
      for (const [x, y] of at) await tapDoughPercent(page, x, y);
    };
    await put(/アンチョビ/, [[50, 22], [50, 78], [50, 50]]);
    await put(/ブラックオリーブ/, [[69.8, 30.2], [30.2, 69.8]]);
    await put(/ケッパー/, [[78, 50], [22, 50]]);
    await put(/にんにく/, [[69.8, 69.8], [30.2, 30.2]]);
    await shot(page, testInfo, "placed");

    const placed = page.locator(`.pizza-topping--capers ${capersPlaced}`);
    await expect(placed).toHaveCount(2);
    await expect(placed.first()).toHaveAttribute("data-capers-bake-state", "raw");
    await expect(placed.first().locator("g[data-capers-bud]")).toHaveCount(7);
    await expect(page.locator(".pizza-topping--capers .ingredient-glyph--caper-cluster")).toHaveCount(0);

    const transforms = await placed.evaluateAll((svgs) => svgs.map((svg) => getComputedStyle(svg).transform));
    expect(transforms.every((t) => t !== "none")).toBe(true);
    expect(new Set(transforms).size).toBe(2);

    const fontRatio = () =>
      page
        .locator(".pizza-topping--capers .ingredient-piece-visual__emoji")
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / el.closest(".pizza-dough")!.getBoundingClientRect().width);
    await expect.poll(fontRatio).toBeCloseTo(0.24, 2);

    // Other toppings keep their drawings; tray chip keeps its 32x32 selection icon.
    await expect(page.locator('.pizza-topping--anchovy svg[data-ingredient-visual="anchovy-fillets"]')).toHaveCount(3);
    await expect(page.locator('.pizza-topping--black-olive svg[data-ingredient-visual="black-olive-rings"]')).toHaveCount(2);
    await expect(page.locator('.pizza-topping--garlic svg[data-ingredient-visual="garlic-slices"]')).toHaveCount(2);
    await expect(capersChip.locator('svg.ingredient-glyph--caper-cluster[data-ingredient-visual="caper-cluster"]')).toHaveCount(1);
    await expect(capersChip.locator('svg[data-capers-placed="true"]')).toHaveCount(0);

    // BAKE inside puttanesca window (40-80) -> CUT (6 slices) -> RESULT.
    await bakeToTarget(page, { start: 40, end: 80 });
    await expect(placed).toHaveCount(2);
    await expect(placed.first()).toHaveAttribute("data-capers-bake-state", "roasted");
    await expect(placed.first().locator('[data-capers-part="roast-tip"]')).toHaveCount(7);
    await expect.poll(fontRatio).toBeCloseTo(0.24, 2);

    await cutThreeLines(page);
    await page.getByRole("button", { name: /切り終わる/ }).click();
    await page.waitForSelector(".result-panel");
    await shot(page, testInfo, "result");

    await expect(placed).toHaveCount(2);
    await expect(placed.first()).toHaveAttribute("data-capers-bake-state", "roasted");
    await expect.poll(fontRatio).toBeCloseTo(0.24, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
