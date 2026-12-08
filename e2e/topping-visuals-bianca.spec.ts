import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 22 pizza-bianca): on Pizza Bianca
 * (round dough, olive-oil x1, rosemary x3, no cheese, 6-slice CUT), placed rosemary
 * renders as flat-lying leafy sprig tips + 11 scattered pine-like needles per placement
 * scaled to ROSEMARY_GLYPH_DIAMETER_RATIO (34%) with 180deg deterministic rotation
 * dispersion (`--rosemary-rotation` / `rosemaryPlacementRotation`) so all three placements
 * at (50, 28), (30, 62), and (70, 62) render at distinct organic angles, and bakeHeat
 * progression (raw -> roasted with oil-glossed olive-pine green and delicate crisp tips)
 * across reference thumbnail, expanded reference dialog, placed, baked (CUT), and RESULT.
 * Selection icon in the tray stays untouched (`rosemary-sprigs`). Real browser, 390x844
 * and 360x800; final visual judgement is the Owner's iPhone HV.
 */
async function startPizzaBianca(page: Page) {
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
    ownedIngredientIds: ["tomato-sauce", "olive-oil", "mozzarella", "basil", "rosemary", "oregano", "garlic"],
    missionBest: {},
    inventory: { "olive-oil": 99, rosemary: 99 },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    shopProgress: { reputation: 80, servedOrders: 10 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /ピッツァ・ビアンカ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 22 pizza-bianca): scattered rosemary sprigs & needles with rotation dispersion and bake progression", () => {
  test("reference, placed, baked (CUT), and RESULT render 34% bake-aware rosemary-scatter with 3 distinct rotations; tray keeps rosemary-sprigs", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await startPizzaBianca(page);

    // Reference thumbnail and expanded dialog render 34% placed rosemary-scatter with 3 distinct angles.
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    const refRosemaryThumb = reference.locator('svg[data-ingredient-visual="rosemary-scatter"]');
    await expect(refRosemaryThumb).toHaveCount(3);
    await expect(refRosemaryThumb.first()).toHaveAttribute("data-rosemary-bake-state", "raw");
    const thumbRatio = await refRosemaryThumb.first().evaluate(
      (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".reference-thumbnail")!.clientWidth,
    );
    expect(thumbRatio).toBeCloseTo(0.34, 2);

    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    const refRosemaryDialog = dialog.locator('svg[data-ingredient-visual="rosemary-scatter"]');
    await expect(refRosemaryDialog).toHaveCount(3);
    await expect(refRosemaryDialog.first()).toHaveAttribute("data-rosemary-bake-state", "raw");
    await expect(refRosemaryDialog.first().locator("g[data-rosemary-sprig]")).toHaveCount(2);
    await expect(refRosemaryDialog.first().locator("g[data-rosemary-needle]")).toHaveCount(11);

    const dialogRatio = await refRosemaryDialog.first().evaluate(
      (svg) =>
        parseFloat(getComputedStyle(svg).width) /
        svg.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth,
    );
    expect(dialogRatio).toBeCloseTo(0.34, 2);

    const dialogRotations = await dialog
      .locator(".reference-mini-pizza__topping--rosemary")
      .evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
    expect(dialogRotations).toHaveLength(3);
    expect(new Set(dialogRotations).size).toBe(3);
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH (round) -> SAUCE (olive-oil) -> TOPPING (rosemary x3, no cheese step)
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();

    await page.getByRole("button", { name: /オリーブオイル/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 14, 10);
    await paintSauceRing(page, 28, 18);
    await page.getByRole("button", { name: /次へ/ }).click();

    // Selection representation in the tray stays untouched (`rosemary-sprigs`, never `rosemary-scatter`).
    const rosemaryChip = page.locator(".ingredient-tray").getByRole("button", { name: /ローズマリー/ }).first();
    await expect(rosemaryChip).toBeVisible();
    await expect(rosemaryChip.locator('svg[data-ingredient-visual="rosemary-sprigs"]')).toHaveCount(1);
    await expect(rosemaryChip.locator('svg[data-ingredient-visual="rosemary-scatter"]')).toHaveCount(0);

    // Place PIZZA_BIANCA_REFERENCE rosemary coordinates: (50, 28), (30, 62), (70, 62).
    await rosemaryChip.click();
    await tapDoughPercent(page, 50, 28);
    await tapDoughPercent(page, 30, 62);
    await tapDoughPercent(page, 70, 62);

    const placedRosemary = page.locator('.pizza-topping--rosemary svg[data-ingredient-visual="rosemary-scatter"]');
    await expect(placedRosemary).toHaveCount(3);
    await expect(placedRosemary.first()).toHaveAttribute("data-rosemary-bake-state", "raw");
    await expect(placedRosemary.first().locator("g[data-rosemary-sprig]")).toHaveCount(2);
    await expect(placedRosemary.first().locator("g[data-rosemary-needle]")).toHaveCount(11);
    await expect(page.locator('.pizza-topping--rosemary svg[data-ingredient-visual="rosemary-sprigs"]')).toHaveCount(0);

    const placedTransforms = await placedRosemary.evaluateAll((svgs) =>
      svgs.map((svg) => getComputedStyle(svg).transform),
    );
    expect(placedTransforms).toHaveLength(3);
    for (const t of placedTransforms) expect(t).not.toBe("none");
    expect(new Set(placedTransforms).size).toBe(3);

    const rosemaryDoughRatio = () =>
      placedRosemary.first().evaluate(
        (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".pizza-dough")!.getBoundingClientRect().width,
      );
    await expect.poll(rosemaryDoughRatio).toBeCloseTo(0.34, 2);

    // Tray chip still keeps `rosemary-sprigs` selection icon after placing.
    await expect(rosemaryChip.locator('svg[data-ingredient-visual="rosemary-sprigs"]')).toHaveCount(1);
    await expect(rosemaryChip.locator('svg[data-ingredient-visual="rosemary-scatter"]')).toHaveCount(0);

    // BAKE to pizza-bianca bakeTarget (40-80 -> center 60) -> CUT (pre-cut baked) -> 6-slice cut -> RESULT.
    await bakeToTarget(page, { start: 40, end: 80 });
    await expect(page.getByRole("button", { name: /切り終わる/ })).toBeVisible();

    const preCutRosemary = page.locator('.pizza-topping--rosemary svg[data-ingredient-visual="rosemary-scatter"]');
    await expect(preCutRosemary).toHaveCount(3);
    await expect(preCutRosemary.first()).toHaveAttribute("data-rosemary-bake-state", "roasted");
    await expect.poll(rosemaryDoughRatio).toBeCloseTo(0.34, 2);

    await cutThreeLines(page);
    await page.getByRole("button", { name: /切り終わる/ }).click();
    await page.waitForSelector(".result-panel");

    const resultRosemary = page.locator('.pizza-topping--rosemary svg[data-ingredient-visual="rosemary-scatter"]');
    await expect(resultRosemary).toHaveCount(3);
    await expect(resultRosemary.first()).toHaveAttribute("data-rosemary-bake-state", "roasted");
    await expect.poll(rosemaryDoughRatio).toBeCloseTo(0.34, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
