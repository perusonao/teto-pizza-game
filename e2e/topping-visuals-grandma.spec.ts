import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 21 grandma-pizza): on Grandma Pizza
 * (square pan, tomato-sauce x1 + olive-oil x1, mozzarella x3, garlic x2), placed garlic
 * renders as four slim papery-translucent shaved slices per placement scaled to
 * GARLIC_GLYPH_DIAMETER_RATIO (23%) with open fine germ-vein lines, 180deg deterministic
 * rotation dispersion (`--garlic-rotation` / `garlicPlacementRotation`) so side-by-side
 * placements at (38, 70) and (62, 70) never render as identical stamps, and bakeHeat
 * progression (raw -> toasted with selective golden-amber tips) across reference thumbnail,
 * square reference dialog, placed, baked, and RESULT. Selection icons in the tray stay
 * untouched (🧄 emoji for garlic). Real browser, 390x844 and 360x800; final visual
 * judgement is the Owner's iPhone HV.
 */
const GARLIC_EMOJI = "\u{1F9C4}";

async function startGrandmaPizza(page: Page) {
  const discoveredRecipes = [
    "margherita",
    "funghi",
    "marinara",
    "bismarck",
    "genovese",
    "quattro-formaggi",
    "fugazza",
    "salsiccia",
    "pepperoni",
    "napoletana",
    "tonno-e-cipolla",
    "pizza-bianca",
    "breakfast-pizza",
    "capricciosa",
    "meat-lovers",
    "pizza-portuguesa",
    "brazilian-calabresa",
    "aussie",
    "grandma-pizza",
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
    ownedIngredientIds: ["tomato-sauce", "olive-oil", "mozzarella", "garlic", "basil", "oregano"],
    missionBest: {},
    inventory: { "olive-oil": 99, garlic: 99, oregano: 99 },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    shopProgress: { reputation: 80, servedOrders: 10 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /グランマピザ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 21 grandma-pizza): shaved garlic slices & rotation dispersion on square pan", () => {
  test("reference, placed, baked, and RESULT render 23% bake-aware 4-slice garlic with distinct rotation dispersion; tray icons stay untouched", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await startGrandmaPizza(page);

    // Square pan is active for grandma-pizza.
    await expect(page.locator(".pizza-dough--square-pan")).toBeVisible();

    // Reference thumbnail and expanded square dialog render placed 4-slice garlic with distinct rotations.
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    const refGarlicThumb = reference.locator('svg[data-ingredient-visual="garlic-slices"]');
    await expect(refGarlicThumb).toHaveCount(2);
    await expect(refGarlicThumb.first()).toHaveAttribute("data-garlic-bake-state", "raw");

    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    await expect(dialog.locator(".reference-mini-pizza--square")).toBeVisible();
    const refGarlicDialog = dialog.locator('svg[data-ingredient-visual="garlic-slices"]');
    await expect(refGarlicDialog).toHaveCount(2);
    await expect(refGarlicDialog.first()).toHaveAttribute("data-garlic-bake-state", "raw");
    await expect(refGarlicDialog.first().locator("g[data-garlic-slice]")).toHaveCount(4);

    const dialogRotations = await dialog
      .locator(".reference-mini-pizza__topping--garlic")
      .evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
    expect(dialogRotations).toHaveLength(2);
    expect(dialogRotations[0]).not.toBe(dialogRotations[1]);
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH (square pan) -> SAUCE (tomato-sauce + olive-oil) -> CHEESE (mozzarella x3) -> TOPPING (garlic x2)
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();

    await page.getByRole("button", { name: /トマトソース/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 14, 10);
    await paintSauceRing(page, 28, 18);
    await page.getByRole("button", { name: /オリーブオイル/ }).click();
    await paintSauceRing(page, 22, 12);
    await page.getByRole("button", { name: /次へ/ }).click();

    const mozzChip = page.locator(".ingredient-tray").getByRole("button", { name: /モッツァレラ/ }).first();
    await mozzChip.click();
    await tapDoughPercent(page, 30, 30);
    await tapDoughPercent(page, 50, 30);
    await tapDoughPercent(page, 70, 30);
    await page.getByRole("button", { name: /次へ/ }).click();

    // Selection representation in the tray stays untouched (🧄 emoji, no SVG).
    const garlicChip = page.locator(".ingredient-tray").getByRole("button", { name: /にんにく/ }).first();
    await expect(garlicChip).toBeVisible();
    await expect(garlicChip).toContainText(GARLIC_EMOJI);
    await expect(garlicChip.locator("svg")).toHaveCount(0);

    // Place GRANDMA_PIZZA_REFERENCE garlic coordinates: (38, 70) and (62, 70).
    await garlicChip.click();
    await tapDoughPercent(page, 38, 70);
    await tapDoughPercent(page, 62, 70);

    const placedGarlic = page.locator('.pizza-topping--garlic svg[data-ingredient-visual="garlic-slices"]');
    await expect(placedGarlic).toHaveCount(2);
    await expect(placedGarlic.first()).toHaveAttribute("data-garlic-bake-state", "raw");
    await expect(placedGarlic.first().locator("g[data-garlic-slice]")).toHaveCount(4);
    await expect(page.locator(".pizza-topping--garlic").first()).not.toContainText(GARLIC_EMOJI);

    const placedTransforms = await placedGarlic.evaluateAll((svgs) =>
      svgs.map((svg) => getComputedStyle(svg).transform),
    );
    expect(placedTransforms).toHaveLength(2);
    expect(placedTransforms[0]).not.toBe("none");
    expect(placedTransforms[1]).not.toBe("none");
    expect(placedTransforms[0]).not.toBe(placedTransforms[1]);

    const garlicDoughRatio = () =>
      placedGarlic.first().evaluate(
        (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".pizza-dough")!.getBoundingClientRect().width,
      );
    await expect.poll(garlicDoughRatio).toBeCloseTo(0.23, 2);

    // Tray chip still keeps 🧄 emoji after placing.
    await expect(garlicChip).toContainText(GARLIC_EMOJI);
    await expect(garlicChip.locator("svg")).toHaveCount(0);

    // BAKE to grandma-pizza bakeTarget (46-86 -> center 66) -> RESULT (no CUT step on square pan).
    await bakeToTarget(page, { start: 46, end: 86 });
    await page.waitForSelector(".result-panel");

    const bakedGarlic = page.locator('.pizza-topping--garlic svg[data-ingredient-visual="garlic-slices"]');
    await expect(bakedGarlic).toHaveCount(2);
    await expect(bakedGarlic.first()).toHaveAttribute("data-garlic-bake-state", "toasted");
    await expect(bakedGarlic.first().locator("g[data-garlic-slice]")).toHaveCount(4);
    await expect.poll(garlicDoughRatio).toBeCloseTo(0.23, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
