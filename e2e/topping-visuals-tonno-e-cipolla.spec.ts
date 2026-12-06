import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 14 tonno-e-cipolla): on Tonno e Cipolla pizza, placed
 * tuna draws as organic clusters of flaked oil-packed tuna chunks (placed-only SVG) instead of
 * the tropical angelfish emoji (🐠), transitions from raw to oven-toasted crispy fiber tips with
 * oil sheen during BAKE -> RESULT, and matches dough-relative proportions across the reference
 * thumbnail, reference dialog, placed stage, and RESULT. Onion stays on Cycle 9's onion-slices
 * (34%), and selection representations (tray chips 🐠 for tuna, 🧅 for onion) stay untouched.
 * Real browser, 390x844 and 360x800; final visual judgement is the Owner's iPhone HV.
 */
const TUNA_EMOJI = "\u{1F420}";
const ONION_EMOJI = "\u{1F9C5}";

async function startTonnoPizza(page: Page) {
  const save = {
    schemaVersion: 2,
    dex: [
      { recipeId: "margherita", discovered: true, bestScore: 90, bestStars: 3, timesMade: 1 },
      { recipeId: "tonno-e-cipolla", discovered: true, bestScore: 90, bestStars: 3, timesMade: 1 },
    ],
    pitzBalance: 500,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "onion", "tuna"],
    missionBest: {},
    inventory: { onion: 99, tuna: 99 },
    starterGrantClaimedRecipeIds: ["margherita", "tonno-e-cipolla"],
    shopProgress: { reputation: 60, servedOrders: 5 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /トンノ・エ・チポッラ/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 14 tonno-e-cipolla): tuna placed drawing", () => {
  test("tray keeps 🐠 & 🧅 emoji; placed tuna draws tuna-flakes SVG (raw -> roasted) alongside onion-slices synced with reference", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await startTonnoPizza(page);

    // Reference thumbnail and expanded dialog both use placed tuna-flakes (27%) and onion-slices (34%).
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    const refTunaThumb = reference.locator('svg[data-ingredient-visual="tuna-flakes"]');
    const refOnionThumb = reference.locator('svg[data-ingredient-visual="onion-slices"]');
    await expect(refTunaThumb).toHaveCount(3);
    await expect(refOnionThumb).toHaveCount(2);
    const tunaThumbRatio = await refTunaThumb.first().evaluate(
      (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".reference-thumbnail")!.clientWidth,
    );
    const onionThumbRatio = await refOnionThumb.first().evaluate(
      (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".reference-thumbnail")!.clientWidth,
    );

    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    const refTunaDialog = dialog.locator('svg[data-ingredient-visual="tuna-flakes"]');
    const refOnionDialog = dialog.locator('svg[data-ingredient-visual="onion-slices"]');
    await expect(refTunaDialog).toHaveCount(3);
    await expect(refOnionDialog).toHaveCount(2);
    const tunaDialogRatio = await refTunaDialog.first().evaluate(
      (svg) =>
        parseFloat(getComputedStyle(svg).width) /
        svg.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth,
    );
    const onionDialogRatio = await refOnionDialog.first().evaluate(
      (svg) =>
        parseFloat(getComputedStyle(svg).width) /
        svg.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth,
    );
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> SAUCE (tomato-sauce) -> CHEESE (mozzarella x2) -> TOPPING (onion x2, tuna x3)
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /トマトソース/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 25, 16);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /モッツァレラ/ }).click();
    await tapDoughPercent(page, 33, 40);
    await tapDoughPercent(page, 63, 38);
    await page.getByRole("button", { name: /次へ/ }).click();

    // Selection representations (tray chips) stay untouched: 🐠 emoji for tuna, 🧅 emoji for onion.
    const onionChip = page.locator(".ingredient-tray").getByRole("button", { name: /たまねぎ/ }).first();
    const tunaChip = page.locator(".ingredient-tray").getByRole("button", { name: /ツナ/ }).first();
    await expect(onionChip).toBeVisible();
    await expect(onionChip).toContainText(ONION_EMOJI);
    await expect(onionChip.locator("svg")).toHaveCount(0);
    await expect(tunaChip).toBeVisible();
    await expect(tunaChip).toContainText(TUNA_EMOJI);
    await expect(tunaChip.locator("svg")).toHaveCount(0);

    // Place TONNO_E_CIPOLLA_REFERENCE coordinates: onion x2, tuna x3.
    await onionChip.click();
    await tapDoughPercent(page, 38, 66);
    await tapDoughPercent(page, 62, 66);

    await tunaChip.click();
    await tapDoughPercent(page, 50, 26);
    await tapDoughPercent(page, 30, 52);
    await tapDoughPercent(page, 70, 52);

    const placedTuna = page.locator('.pizza-topping--tuna svg[data-ingredient-visual="tuna-flakes"]');
    const placedOnion = page.locator('.pizza-topping--onion svg[data-ingredient-visual="onion-slices"]');
    await expect(placedTuna).toHaveCount(3);
    await expect(placedTuna.first()).toBeVisible();
    await expect(placedTuna.first()).toHaveAttribute("data-tuna-bake-state", "raw");
    await expect(page.locator(".pizza-topping--tuna").first()).not.toContainText(TUNA_EMOJI);
    await expect(placedOnion).toHaveCount(2);
    await expect(placedOnion.first()).toHaveAttribute("data-onion-bake-state", "fresh");

    const tunaDoughRatio = () =>
      placedTuna.first().evaluate(
        (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".pizza-dough")!.getBoundingClientRect().width,
      );
    const onionDoughRatio = () =>
      placedOnion.first().evaluate(
        (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".pizza-dough")!.getBoundingClientRect().width,
      );

    await expect.poll(tunaDoughRatio).toBeCloseTo(0.27, 2);
    await expect.poll(onionDoughRatio).toBeCloseTo(0.34, 2);
    expect(tunaThumbRatio).toBeCloseTo(0.27, 2);
    expect(tunaDialogRatio).toBeCloseTo(0.27, 2);
    expect(onionThumbRatio).toBeCloseTo(0.34, 2);
    expect(onionDialogRatio).toBeCloseTo(0.34, 2);

    // Tray chip still keeps 🐠 emoji after placing.
    await expect(tunaChip).toContainText(TUNA_EMOJI);
    await expect(tunaChip.locator("svg")).toHaveCount(0);

    // BAKE to tonno-e-cipolla's own bakeTarget (45-85 -> center 65) -> CUT -> RESULT.
    await bakeToTarget(page, { start: 45, end: 85 });
    if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
      await cutThreeLines(page);
      await page.getByRole("button", { name: /切り終わる/ }).click();
    }
    await page.waitForSelector(".result-panel");

    const bakedTuna = page.locator('.pizza-topping--tuna svg[data-ingredient-visual="tuna-flakes"]');
    const bakedOnion = page.locator('.pizza-topping--onion svg[data-ingredient-visual="onion-slices"]');
    await expect(bakedTuna.first()).toBeVisible();
    await expect(bakedTuna.first()).toHaveAttribute("data-tuna-bake-state", "roasted");
    await expect(bakedOnion.first()).toHaveAttribute("data-onion-bake-state", "toasted");
    await expect.poll(tunaDoughRatio).toBeCloseTo(0.27, 2);
    await expect.poll(onionDoughRatio).toBeCloseTo(0.34, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
