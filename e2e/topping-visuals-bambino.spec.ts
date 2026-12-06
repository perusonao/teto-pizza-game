import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";
import { legacyProgressionUrl } from "./support/legacyProgression";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 11 bambino): on bambino pizza, placed ham renders as
 * flat quarter-cut rosy-pink cooked ham slices (placed-only SVG) that transition raw -> roasted
 * during BAKE -> RESULT instead of the bone-in 🍖 meat emoji, and placed corn renders as a loose
 * cluster of golden sweetcorn kernels (placed-only SVG) that pick up warm roasted tip spots during
 * BAKE -> RESULT instead of the husk-on 🌽 cob emoji. Both match dough-relative proportions across
 * the reference thumbnail, reference dialog, placed stage, and RESULT. The tray chips -- the
 * selection representations -- stay untouched (🍖 for ham, 🌽 for corn, no SVGs).
 * Real browser, 390x844 and 360x800; final visual judgement is the Owner's iPhone HV.
 */
const HAM_EMOJI = "\u{1F356}";
const CORN_EMOJI = "\u{1F33D}";

async function startBambinoPizza(page: Page) {
  const chain = [
    "margherita",
    "funghi",
    "marinara",
    "bismarck",
    "genovese",
    "quattro-formaggi",
    "fugazza",
    "salsiccia",
    "pepperoni",
    "bambino",
  ];
  const save = {
    schemaVersion: 2,
    dex: chain.map((recipeId) => ({ recipeId, discovered: true, bestScore: 80, bestStars: 3, timesMade: 1 })),
    pitzBalance: 500,
    ownedIngredientIds: ["ham", "corn"],
    missionBest: {},
    inventory: { ham: 99, corn: 99 },
    starterGrantClaimedRecipeIds: chain,
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto(legacyProgressionUrl("/"));
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザを作る/ }).click();
  const card = page.getByRole("button", { name: /バンビーノ、/ });
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 11 bambino): ham and corn placed drawings", () => {
  test("tray keeps 🍖 & 🌽; placed bambino draws ham-slices and corn-kernels (raw -> roasted) synced with reference", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await startBambinoPizza(page);

    // Reference thumbnail and expanded dialog both use placed ham-slices (28%) and corn-kernels (27%).
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    const refHamThumb = reference.locator('svg[data-ingredient-visual="ham-slices"]');
    const refCornThumb = reference.locator('svg[data-ingredient-visual="corn-kernels"]');
    await expect(refHamThumb).toHaveCount(2);
    await expect(refCornThumb).toHaveCount(3);
    const hamThumbRatio = await refHamThumb.first().evaluate(
      (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".reference-thumbnail")!.clientWidth,
    );
    const cornThumbRatio = await refCornThumb.first().evaluate(
      (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".reference-thumbnail")!.clientWidth,
    );

    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    const refHamDialog = dialog.locator('svg[data-ingredient-visual="ham-slices"]');
    const refCornDialog = dialog.locator('svg[data-ingredient-visual="corn-kernels"]');
    await expect(refHamDialog).toHaveCount(2);
    await expect(refCornDialog).toHaveCount(3);
    const hamDialogRatio = await refHamDialog.first().evaluate((svg) =>
      parseFloat(getComputedStyle(svg).width) /
      svg.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth,
    );
    const cornDialogRatio = await refCornDialog.first().evaluate((svg) =>
      parseFloat(getComputedStyle(svg).width) /
      svg.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth,
    );
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> SAUCE (tomato-sauce) -> CHEESE (mozzarella x2) -> TOPPING
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /トマトソース/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 25, 16);
    await page.getByRole("button", { name: /次へ/ }).click();

    await page.getByRole("button", { name: /モッツァレラ/ }).click();
    await tapDoughPercent(page, 50, 24);
    await tapDoughPercent(page, 73, 36);
    await page.getByRole("button", { name: /次へ/ }).click();

    const hamChip = page.locator(".ingredient-tray").getByRole("button", { name: /ハム/ }).first();
    const cornChip = page.locator(".ingredient-tray").getByRole("button", { name: /コーン/ }).first();

    // Selection representations (tray chips) stay untouched: 🍖 emoji for ham, 🌽 emoji for corn.
    await expect(hamChip).toBeVisible();
    await expect(hamChip).toContainText(HAM_EMOJI);
    await expect(hamChip.locator("svg")).toHaveCount(0);
    await expect(cornChip).toBeVisible();
    await expect(cornChip).toContainText(CORN_EMOJI);
    await expect(cornChip.locator("svg")).toHaveCount(0);

    // Place BAMBINO_REFERENCE coordinates: ham x2, corn x3.
    await hamChip.click();
    await tapDoughPercent(page, 76, 63);
    await tapDoughPercent(page, 58, 79);

    await cornChip.click();
    await tapDoughPercent(page, 38, 79);
    await tapDoughPercent(page, 22, 63);
    await tapDoughPercent(page, 25, 36);

    const placedHam = page.locator('.pizza-topping--ham svg[data-ingredient-visual="ham-slices"]');
    const placedCorn = page.locator('.pizza-topping--corn svg[data-ingredient-visual="corn-kernels"]');
    await expect(placedHam).toHaveCount(2);
    await expect(placedHam.first()).toHaveAttribute("data-ham-bake-state", "raw");
    await expect(page.locator(".pizza-topping--ham").first()).not.toContainText(HAM_EMOJI);

    await expect(placedCorn).toHaveCount(3);
    await expect(placedCorn.first()).toHaveAttribute("data-corn-bake-state", "raw");
    await expect(page.locator(".pizza-topping--corn").first()).not.toContainText(CORN_EMOJI);

    const hamDoughRatio = () =>
      placedHam.first().evaluate(
        (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".pizza-dough")!.getBoundingClientRect().width,
      );
    const cornDoughRatio = () =>
      placedCorn.first().evaluate(
        (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".pizza-dough")!.getBoundingClientRect().width,
      );

    await expect.poll(hamDoughRatio).toBeCloseTo(0.28, 2);
    await expect.poll(cornDoughRatio).toBeCloseTo(0.27, 2);
    expect(hamThumbRatio).toBeCloseTo(0.28, 2);
    expect(hamDialogRatio).toBeCloseTo(0.28, 2);
    expect(cornThumbRatio).toBeCloseTo(0.27, 2);
    expect(cornDialogRatio).toBeCloseTo(0.27, 2);

    // Tray chips still keep their untouched selection visuals after placing.
    await expect(hamChip).toContainText(HAM_EMOJI);
    await expect(hamChip.locator("svg")).toHaveCount(0);
    await expect(cornChip).toContainText(CORN_EMOJI);
    await expect(cornChip.locator("svg")).toHaveCount(0);

    // BAKE to bambino's own bakeTarget (46-86 -> center 66) -> CUT -> RESULT.
    await bakeToTarget(page, { start: 46, end: 86 });
    if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
      await cutThreeLines(page);
      await page.getByRole("button", { name: /切り終わる/ }).click();
    }
    await page.waitForSelector(".result-panel");

    const bakedHam = page.locator('.pizza-topping--ham svg[data-ingredient-visual="ham-slices"]');
    const bakedCorn = page.locator('.pizza-topping--corn svg[data-ingredient-visual="corn-kernels"]');
    await expect(bakedHam.first()).toBeVisible();
    await expect(bakedHam.first()).toHaveAttribute("data-ham-bake-state", "roasted");
    await expect(bakedCorn.first()).toBeVisible();
    await expect(bakedCorn.first()).toHaveAttribute("data-corn-bake-state", "roasted");
    await expect.poll(hamDoughRatio).toBeCloseTo(0.28, 2);
    await expect.poll(cornDoughRatio).toBeCloseTo(0.27, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
