import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";
import { legacyProgressionUrl } from "./support/legacyProgression";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 7 pepperoni): on pepperoni pizza, the pepperoni pieces the player
 * places are drawn as overlapping marbled pepperoni slices (placed-only SVG) instead of the 🔴 emoji,
 * transition into cupped/curled charred slices during BAKE -> RESULT, and match dough-relative proportions
 * across the reference thumbnail, reference dialog, placed stage, and RESULT. The tray chip -- the selection
 * representation -- stays the existing 🔴 emoji with no SVG.
 * Real browser, 390x844 and 360x800; final visual judgement is the Owner's iPhone HV.
 */
const PEPPERONI_EMOJI = "\u{1F534}";

async function startPepperoniPizza(page: Page) {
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
  ];
  const save = {
    schemaVersion: 2,
    dex: chain.map((recipeId) => ({ recipeId, discovered: true, bestScore: 80, bestStars: 3, timesMade: 1 })),
    pitzBalance: 500,
    ownedIngredientIds: ["pepperoni"],
    missionBest: {},
    inventory: { pepperoni: 99 },
    starterGrantClaimedRecipeIds: chain,
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto(legacyProgressionUrl("/"));
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザを作る/ }).click();
  const card = page.getByRole("button", { name: /ペパロニ、/ });
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 7 pepperoni): pepperoni placed drawing", () => {
  test("chip keeps 🔴 emoji; placed pepperoni draws pepperoni-slices SVG, cups during bake -> RESULT, and matches reference scale", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await startPepperoniPizza(page);

    // Reference thumbnail and expanded dialog both use the placed pepperoni-slices SVG at 27.5% dough width.
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    const referenceGlyph = reference.locator('svg[data-ingredient-visual="pepperoni-slices"]');
    await expect(referenceGlyph).toHaveCount(4);
    const thumbnailRatio = await referenceGlyph.first().evaluate(
      (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".reference-thumbnail")!.clientWidth,
    );
    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    const dialogGlyph = dialog.locator('svg[data-ingredient-visual="pepperoni-slices"]');
    await expect(dialogGlyph).toHaveCount(4);
    const dialogRatio = await dialogGlyph.first().evaluate((svg) =>
      parseFloat(getComputedStyle(svg).width) /
      svg.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth,
    );
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /トマトソース/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 25, 16);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /モッツァレラ/ }).click();
    await tapDoughPercent(page, 50, 35);
    await tapDoughPercent(page, 50, 65);
    await page.getByRole("button", { name: /次へ/ }).click();

    // Selection representation (tray chip) is unchanged: 🔴 emoji, no SVG.
    const chip = page.locator(".ingredient-tray").getByRole("button", { name: /ペパロニ/ }).first();
    await expect(chip).toBeVisible();
    await expect(chip).toContainText(PEPPERONI_EMOJI);
    await expect(chip.locator("svg")).toHaveCount(0);

    // Place 4 pepperoni pieces at PEPPERONI_REFERENCE coordinates.
    await chip.click();
    await tapDoughPercent(page, 30, 32);
    await tapDoughPercent(page, 70, 32);
    await tapDoughPercent(page, 30, 68);
    await tapDoughPercent(page, 70, 68);

    const placed = page.locator('.pizza-topping--pepperoni svg[data-ingredient-visual="pepperoni-slices"]');
    await expect(placed).toHaveCount(4);
    await expect(placed.first()).toBeVisible();
    await expect(placed.first()).toHaveAttribute("data-pepperoni-bake-state", "raw");
    await expect(page.locator(".pizza-topping--pepperoni").first()).not.toContainText(PEPPERONI_EMOJI);

    const doughRatio = () =>
      placed.first().evaluate(
        (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".pizza-dough")!.getBoundingClientRect().width,
      );
    await expect.poll(doughRatio).toBeCloseTo(0.275, 2);
    expect(thumbnailRatio).toBeCloseTo(0.275, 2);
    expect(dialogRatio).toBeCloseTo(0.275, 2);

    // Tray chip still shows 🔴 after placing.
    await expect(chip).toContainText(PEPPERONI_EMOJI);
    await expect(chip.locator("svg")).toHaveCount(0);

    await bakeToTarget(page, { start: 50, end: 90 }); // pepperoni's own bakeTarget (src/data/recipes.ts)
    if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
      await cutThreeLines(page);
      await page.getByRole("button", { name: /切り終わる/ }).click();
    }
    await page.waitForSelector(".result-panel");

    const baked = page.locator('.pizza-topping--pepperoni svg[data-ingredient-visual="pepperoni-slices"]');
    await expect(baked.first()).toBeVisible();
    await expect(baked.first()).toHaveAttribute("data-pepperoni-bake-state", "cupped");
    await expect.poll(doughRatio).toBeCloseTo(0.275, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
