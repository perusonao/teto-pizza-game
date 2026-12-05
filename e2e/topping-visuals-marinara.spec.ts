import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";
import { legacyProgressionUrl } from "./support/legacyProgression";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 8 marinara): on marinara pizza, placed garlic renders as
 * thinly sliced cloves (placed-only SVG) that toast to golden-brown edges during BAKE -> RESULT
 * instead of the whole 🧄 bulb emoji, and placed oregano renders as loosely scattered dried herb
 * flakes (placed-only SVG) instead of the compact triangular OreganoPile mound. Both match
 * dough-relative proportions across the reference thumbnail, reference dialog, placed stage, and
 * RESULT. The tray chips -- the selection representations -- stay untouched (🧄 emoji for garlic,
 * `oregano-flakes` mound SVG for oregano).
 * Real browser, 390x844 and 360x800; final visual judgement is the Owner's iPhone HV.
 */
const GARLIC_EMOJI = "\u{1F9C4}";

async function startMarinaraPizza(page: Page) {
  const chain = ["margherita", "funghi", "marinara"];
  const save = {
    schemaVersion: 2,
    dex: chain.map((recipeId) => ({ recipeId, discovered: true, bestScore: 80, bestStars: 3, timesMade: 1 })),
    pitzBalance: 500,
    ownedIngredientIds: ["garlic", "oregano"],
    missionBest: {},
    inventory: { garlic: 99, oregano: 99 },
    starterGrantClaimedRecipeIds: chain,
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto(legacyProgressionUrl("/"));
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザを作る/ }).click();
  const card = page.getByRole("button", { name: /マリナーラ、/ });
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 8 marinara): garlic and oregano placed drawings", () => {
  test("tray keeps 🧄 & oregano-flakes; placed marinara draws garlic-slices (raw -> toasted) and oregano-scatter synced with reference", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await startMarinaraPizza(page);

    // Reference thumbnail and expanded dialog both use placed garlic-slices (23%) and oregano-scatter (34%).
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    const refGarlicThumb = reference.locator('svg[data-ingredient-visual="garlic-slices"]');
    const refOreganoThumb = reference.locator('svg[data-ingredient-visual="oregano-scatter"]');
    await expect(refGarlicThumb).toHaveCount(3);
    await expect(refOreganoThumb).toHaveCount(2);
    const garlicThumbRatio = await refGarlicThumb.first().evaluate(
      (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".reference-thumbnail")!.clientWidth,
    );
    const oreganoThumbRatio = await refOreganoThumb.first().evaluate(
      (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".reference-thumbnail")!.clientWidth,
    );

    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    const refGarlicDialog = dialog.locator('svg[data-ingredient-visual="garlic-slices"]');
    const refOreganoDialog = dialog.locator('svg[data-ingredient-visual="oregano-scatter"]');
    await expect(refGarlicDialog).toHaveCount(3);
    await expect(refOreganoDialog).toHaveCount(2);
    const garlicDialogRatio = await refGarlicDialog.first().evaluate((svg) =>
      parseFloat(getComputedStyle(svg).width) /
      svg.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth,
    );
    const oreganoDialogRatio = await refOreganoDialog.first().evaluate((svg) =>
      parseFloat(getComputedStyle(svg).width) /
      svg.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth,
    );
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> SAUCE (tomato-sauce) -> TOPPING (marinara has no cheese)
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /トマトソース/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 25, 16);
    await page.getByRole("button", { name: /次へ/ }).click();

    const garlicChip = page.locator(".ingredient-tray").getByRole("button", { name: /にんにく/ }).first();
    if ((await garlicChip.count()) === 0) {
      await page.getByRole("button", { name: /次へ/ }).click();
    }
    const oreganoChip = page.locator(".ingredient-tray").getByRole("button", { name: /オレガノ/ }).first();

    // Selection representations (tray chips) stay untouched: 🧄 emoji for garlic, oregano-flakes mound SVG for oregano.
    await expect(garlicChip).toBeVisible();
    await expect(garlicChip).toContainText(GARLIC_EMOJI);
    await expect(garlicChip.locator("svg")).toHaveCount(0);
    await expect(oreganoChip).toBeVisible();
    await expect(oreganoChip.locator('svg[data-ingredient-visual="oregano-flakes"]')).toHaveCount(1);
    await expect(oreganoChip.locator('svg[data-ingredient-visual="oregano-scatter"]')).toHaveCount(0);

    // Place MARINARA_REFERENCE coordinates: garlic x3, oregano x2.
    await garlicChip.click();
    await tapDoughPercent(page, 33, 41);
    await tapDoughPercent(page, 69, 43);
    await tapDoughPercent(page, 50, 68);

    await oreganoChip.click();
    await tapDoughPercent(page, 38, 63);
    await tapDoughPercent(page, 64, 60);

    const placedGarlic = page.locator('.pizza-topping--garlic svg[data-ingredient-visual="garlic-slices"]');
    const placedOregano = page.locator('.pizza-topping--oregano svg[data-ingredient-visual="oregano-scatter"]');
    await expect(placedGarlic).toHaveCount(3);
    await expect(placedGarlic.first()).toHaveAttribute("data-garlic-bake-state", "raw");
    await expect(page.locator(".pizza-topping--garlic").first()).not.toContainText(GARLIC_EMOJI);

    await expect(placedOregano).toHaveCount(2);
    await expect(page.locator('.pizza-topping--oregano svg[data-ingredient-visual="oregano-flakes"]')).toHaveCount(0);

    const garlicDoughRatio = () =>
      placedGarlic.first().evaluate(
        (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".pizza-dough")!.getBoundingClientRect().width,
      );
    const oreganoDoughRatio = () =>
      placedOregano.first().evaluate(
        (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".pizza-dough")!.getBoundingClientRect().width,
      );

    await expect.poll(garlicDoughRatio).toBeCloseTo(0.23, 2);
    await expect.poll(oreganoDoughRatio).toBeCloseTo(0.34, 2);
    expect(garlicThumbRatio).toBeCloseTo(0.23, 2);
    expect(garlicDialogRatio).toBeCloseTo(0.23, 2);
    expect(oreganoThumbRatio).toBeCloseTo(0.34, 2);
    expect(oreganoDialogRatio).toBeCloseTo(0.34, 2);

    // Tray chips still keep their untouched selection visuals after placing.
    await expect(garlicChip).toContainText(GARLIC_EMOJI);
    await expect(garlicChip.locator("svg")).toHaveCount(0);
    await expect(oreganoChip.locator('svg[data-ingredient-visual="oregano-flakes"]')).toHaveCount(1);

    // BAKE to marinara's own bakeTarget (35-75 -> center 55) -> CUT -> RESULT.
    await bakeToTarget(page, { start: 35, end: 75 });
    if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
      await cutThreeLines(page);
      await page.getByRole("button", { name: /切り終わる/ }).click();
    }
    await page.waitForSelector(".result-panel");

    const bakedGarlic = page.locator('.pizza-topping--garlic svg[data-ingredient-visual="garlic-slices"]');
    const bakedOregano = page.locator('.pizza-topping--oregano svg[data-ingredient-visual="oregano-scatter"]');
    await expect(bakedGarlic.first()).toBeVisible();
    await expect(bakedGarlic.first()).toHaveAttribute("data-garlic-bake-state", "toasted");
    await expect(bakedOregano.first()).toBeVisible();
    await expect.poll(garlicDoughRatio).toBeCloseTo(0.23, 2);
    await expect.poll(oreganoDoughRatio).toBeCloseTo(0.34, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
