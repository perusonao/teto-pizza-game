import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 23 quattro-formaggi): on Quattro Formaggi
 * (olive-oil x1, mozzarella x2, gorgonzola x2, parmigiano x2, fontina x2, 6-slice cut),
 * placed gorgonzola renders as 3 hand-crumbled blue-veined chunks (raw -> 22% dough width)
 * fusing into an organic rimless melted pool with diffused slate-teal marbling and golden
 * freckles during BAKE -> CUT -> RESULT (~25.5% with --bake-melt-scale), and placed fontina
 * renders as 2 supple hand-cut butter-gold slices (raw -> 24% dough width) melting into a
 * flowing molten golden pool with painterly toasted mottles (~27.8% with --bake-melt-scale),
 * both with 180-degree deterministic rotation dispersion synced across reference views and
 * PizzaStage. Selection chips in the tray stay untouched (CSS shapes, no SVG).
 */

async function startQuattroFormaggi(page: Page) {
  const discoveredRecipes = [
    "margherita",
    "funghi",
    "marinara",
    "bismarck",
    "genovese",
    "quattro-formaggi",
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
      "gorgonzola",
      "parmigiano",
      "fontina",
      "basil",
    ],
    missionBest: {},
    inventory: {
      "olive-oil": 99,
      pesto: 99,
      gorgonzola: 99,
      parmigiano: 99,
      fontina: 99,
    },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    shopProgress: { reputation: 80, servedOrders: 10 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /クアトロ フォルマッジ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 23 quattro-formaggi): gorgonzola & fontina placed melt visuals", () => {
  test("reference, placed, baked, cut, and RESULT render bake-aware gorgonzola and fontina with distinct rotations; tray chips stay untouched", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await startQuattroFormaggi(page);

    // Reference thumbnail and expanded dialog render placed raw gorgonzola chunks & fontina slices with distinct rotations.
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    await expect(reference.locator('svg[data-ingredient-visual="gorgonzola-chunks"]')).toHaveCount(2);
    await expect(reference.locator('svg[data-ingredient-visual="fontina-melts"]')).toHaveCount(2);
    await expect(reference.locator('svg[data-ingredient-visual="parmigiano-shavings"]')).toHaveCount(2);

    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    const refGorg = dialog.locator('svg[data-ingredient-visual="gorgonzola-chunks"]');
    const refFont = dialog.locator('svg[data-ingredient-visual="fontina-melts"]');
    await expect(refGorg).toHaveCount(2);
    await expect(refFont).toHaveCount(2);
    await expect(refGorg.first()).toHaveAttribute("data-gorgonzola-bake-state", "raw");
    await expect(refFont.first()).toHaveAttribute("data-fontina-bake-state", "raw");

    const refGorgTransforms = await dialog
      .locator(".reference-mini-pizza__topping--gorgonzola")
      .evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
    const refFontTransforms = await dialog
      .locator(".reference-mini-pizza__topping--fontina")
      .evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
    expect(refGorgTransforms[0]).not.toBe(refGorgTransforms[1]);
    expect(refFontTransforms[0]).not.toBe(refFontTransforms[1]);
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> SAUCE (olive-oil) -> CHEESE
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();

    await page.getByRole("button", { name: /オリーブオイル/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 14, 10);
    await paintSauceRing(page, 28, 18);
    await page.getByRole("button", { name: /次へ/ }).click();

    const tray = page.locator(".ingredient-tray");
    const mozzChip = tray.getByRole("button", { name: /モッツァレラ/ }).first();
    const gorgChip = tray.getByRole("button", { name: /ゴルゴンゾーラ/ }).first();
    const parmChip = tray.getByRole("button", { name: /パルミジャーノ/ }).first();
    const fontChip = tray.getByRole("button", { name: /フォンティーナ/ }).first();

    // Selection representations in the tray stay untouched (CSS shapes, no placed SVG).
    await expect(gorgChip.locator(".pizza-cheese.pizza-cheese--gorgonzola")).toHaveCount(1);
    await expect(gorgChip.locator(".pizza-cheese--glyph")).toHaveCount(0);
    await expect(gorgChip.locator("svg")).toHaveCount(0);
    await expect(fontChip.locator(".pizza-cheese.pizza-cheese--fontina")).toHaveCount(1);
    await expect(fontChip.locator(".pizza-cheese--glyph")).toHaveCount(0);
    await expect(fontChip.locator("svg")).toHaveCount(0);

    // Place QUATTRO_FORMAGGI_REFERENCE exact positions
    await mozzChip.click();
    await tapDoughPercent(page, 53, 33);
    await tapDoughPercent(page, 47, 67);

    await gorgChip.click();
    await tapDoughPercent(page, 33, 47);
    await tapDoughPercent(page, 67, 53);

    await parmChip.click();
    await tapDoughPercent(page, 72, 35);
    await tapDoughPercent(page, 28, 65);

    await fontChip.click();
    await tapDoughPercent(page, 35, 28);
    await tapDoughPercent(page, 65, 72);

    // Placed raw state assertions
    const placedGorg = page.locator('.pizza-topping--gorgonzola svg[data-ingredient-visual="gorgonzola-chunks"]');
    const placedFont = page.locator('.pizza-topping--fontina svg[data-ingredient-visual="fontina-melts"]');
    await expect(placedGorg).toHaveCount(2);
    await expect(placedFont).toHaveCount(2);
    await expect(placedGorg.first()).toHaveAttribute("data-gorgonzola-bake-state", "raw");
    await expect(placedFont.first()).toHaveAttribute("data-fontina-bake-state", "raw");
    await expect(placedGorg.first().locator("g[data-gorgonzola-chunk]")).toHaveCount(3);
    await expect(placedFont.first().locator("g[data-fontina-slice]")).toHaveCount(2);

    const gorgPlacedRotations = await placedGorg.evaluateAll((svgs) =>
      svgs.map((svg) => getComputedStyle(svg).transform),
    );
    const fontPlacedRotations = await placedFont.evaluateAll((svgs) =>
      svgs.map((svg) => getComputedStyle(svg).transform),
    );
    expect(gorgPlacedRotations[0]).not.toBe("none");
    expect(gorgPlacedRotations[0]).not.toBe(gorgPlacedRotations[1]);
    expect(fontPlacedRotations[0]).not.toBe("none");
    expect(fontPlacedRotations[0]).not.toBe(fontPlacedRotations[1]);

    const wrapperDoughRatio = (selector: string) =>
      page
        .locator(selector)
        .first()
        .evaluate((el) => el.getBoundingClientRect().width / el.closest(".pizza-dough")!.getBoundingClientRect().width);
    await expect.poll(() => wrapperDoughRatio(".pizza-topping--gorgonzola .pizza-cheese--glyph")).toBeCloseTo(0.22, 2);
    await expect.poll(() => wrapperDoughRatio(".pizza-topping--fontina .pizza-cheese--glyph")).toBeCloseTo(0.24, 2);

    // Tray chips stay untouched after placing
    await expect(gorgChip.locator("svg")).toHaveCount(0);
    await expect(fontChip.locator("svg")).toHaveCount(0);

    // BAKE to quattro-formaggi target center (55-95 -> 75) -> CUT (6 slices) -> RESULT
    await bakeToTarget(page, { start: 55, end: 95 });

    // In CUT step (baked pizza on 358px stage): both cheeses are melted and naturally expanded (~25.5% / ~27.8%)
    const bakedGorg = page.locator('.pizza-topping--gorgonzola svg[data-ingredient-visual="gorgonzola-chunks"]');
    const bakedFont = page.locator('.pizza-topping--fontina svg[data-ingredient-visual="fontina-melts"]');
    await expect(bakedGorg).toHaveCount(2);
    await expect(bakedFont).toHaveCount(2);
    await expect(bakedGorg.first()).toHaveAttribute("data-gorgonzola-bake-state", "melted");
    await expect(bakedFont.first()).toHaveAttribute("data-fontina-bake-state", "melted");
    await expect(bakedGorg.first().locator('[data-gorgonzola-pool="melted"]')).toHaveCount(1);
    await expect(bakedFont.first().locator('[data-fontina-pool="melted"]')).toHaveCount(1);
    await expect.poll(() => wrapperDoughRatio(".pizza-topping--gorgonzola .pizza-cheese--glyph")).toBeCloseTo(0.255, 2);
    await expect.poll(() => wrapperDoughRatio(".pizza-topping--fontina .pizza-cheese--glyph")).toBeCloseTo(0.278, 2);

    await cutThreeLines(page);
    await page.getByRole("button", { name: /切り終わる/ }).click();
    await page.waitForSelector(".result-panel");

    // RESULT preserves melted visuals cleanly across cut slices with zero horizontal overflow
    const resultGorg = page.locator('.pizza-topping--gorgonzola svg[data-ingredient-visual="gorgonzola-chunks"]');
    const resultFont = page.locator('.pizza-topping--fontina svg[data-ingredient-visual="fontina-melts"]');
    await expect(resultGorg).toHaveCount(2);
    await expect(resultFont).toHaveCount(2);
    await expect(resultGorg.first()).toHaveAttribute("data-gorgonzola-bake-state", "melted");
    await expect(resultFont.first()).toHaveAttribute("data-fontina-bake-state", "melted");
    await expect.poll(() => wrapperDoughRatio(".pizza-topping--gorgonzola .pizza-cheese--glyph")).toBeCloseTo(0.255, 2);
    await expect.poll(() => wrapperDoughRatio(".pizza-topping--fontina .pizza-cheese--glyph")).toBeCloseTo(0.278, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
