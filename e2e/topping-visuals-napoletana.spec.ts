import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 13 napoletana): on Napoli pizza, placed anchovy draws as
 * a natural pair of slender oil-cured anchovy fillets (placed-only SVG) instead of the whole blue
 * fish emoji (🐟), transitions from raw to tightened oil-glazed roasted fillets during BAKE -> RESULT,
 * and matches dough-relative proportions across the reference thumbnail, reference dialog, placed
 * stage, and RESULT. Oregano stays on Cycle 8's oregano-scatter (34%), and selection representations
 * (tray chip 🐟 for anchovy, `oregano-flakes` mound for oregano) stay untouched. Real browser,
 * 390x844 and 360x800; final visual judgement is the Owner's iPhone HV.
 */
const ANCHOVY_EMOJI = "\u{1F41F}";

async function startNapoletanaPizza(page: Page) {
  const save = {
    schemaVersion: 2,
    dex: [
      { recipeId: "margherita", discovered: true, bestScore: 90, bestStars: 3, timesMade: 1 },
      { recipeId: "napoletana", discovered: true, bestScore: 90, bestStars: 3, timesMade: 1 },
    ],
    pitzBalance: 500,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "anchovy", "oregano"],
    missionBest: {},
    inventory: { anchovy: 99, oregano: 99 },
    starterGrantClaimedRecipeIds: ["margherita", "napoletana"],
    shopProgress: { reputation: 60, servedOrders: 5 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /ナポリ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 13 napoletana): anchovy placed drawing", () => {
  test("tray keeps 🐟 emoji & oregano-flakes; placed anchovy draws anchovy-fillets SVG (raw -> roasted) synced with reference", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await startNapoletanaPizza(page);

    // Reference thumbnail and expanded dialog both use placed anchovy-fillets (28%) and oregano-scatter (34%).
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    const refAnchovyThumb = reference.locator('svg[data-ingredient-visual="anchovy-fillets"]');
    const refOreganoThumb = reference.locator('svg[data-ingredient-visual="oregano-scatter"]');
    await expect(refAnchovyThumb).toHaveCount(3);
    await expect(refOreganoThumb).toHaveCount(1);
    const anchovyThumbRatio = await refAnchovyThumb.first().evaluate(
      (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".reference-thumbnail")!.clientWidth,
    );
    const oreganoThumbRatio = await refOreganoThumb.first().evaluate(
      (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".reference-thumbnail")!.clientWidth,
    );

    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    const refAnchovyDialog = dialog.locator('svg[data-ingredient-visual="anchovy-fillets"]');
    const refOreganoDialog = dialog.locator('svg[data-ingredient-visual="oregano-scatter"]');
    await expect(refAnchovyDialog).toHaveCount(3);
    await expect(refOreganoDialog).toHaveCount(1);
    const anchovyDialogRatio = await refAnchovyDialog.first().evaluate(
      (svg) =>
        parseFloat(getComputedStyle(svg).width) /
        svg.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth,
    );
    const oreganoDialogRatio = await refOreganoDialog.first().evaluate(
      (svg) =>
        parseFloat(getComputedStyle(svg).width) /
        svg.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth,
    );
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> SAUCE (tomato-sauce) -> CHEESE (mozzarella x2) -> TOPPING (anchovy x3, oregano x1)
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /トマトソース/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 25, 16);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /モッツァレラ/ }).click();
    await tapDoughPercent(page, 36, 38);
    await tapDoughPercent(page, 66, 40);
    await page.getByRole("button", { name: /次へ/ }).click();

    // Selection representations (tray chips) stay untouched: 🐟 emoji (no SVG) for anchovy, oregano-flakes for oregano.
    const anchovyChip = page.locator(".ingredient-tray").getByRole("button", { name: /アンチョビ/ }).first();
    const oreganoChip = page.locator(".ingredient-tray").getByRole("button", { name: /オレガノ/ }).first();
    await expect(anchovyChip).toBeVisible();
    await expect(anchovyChip).toContainText(ANCHOVY_EMOJI);
    await expect(anchovyChip.locator("svg")).toHaveCount(0);
    await expect(oreganoChip).toBeVisible();
    await expect(oreganoChip.locator('svg[data-ingredient-visual="oregano-flakes"]')).toHaveCount(1);

    // Place NAPOLETANA_REFERENCE coordinates: anchovy x3, oregano x1.
    await anchovyChip.click();
    await tapDoughPercent(page, 50, 30);
    await tapDoughPercent(page, 32, 62);
    await tapDoughPercent(page, 68, 64);

    await oreganoChip.click();
    await tapDoughPercent(page, 50, 50);

    const placedAnchovy = page.locator('.pizza-topping--anchovy svg[data-ingredient-visual="anchovy-fillets"]');
    const placedOregano = page.locator('.pizza-topping--oregano svg[data-ingredient-visual="oregano-scatter"]');
    await expect(placedAnchovy).toHaveCount(3);
    await expect(placedAnchovy.first()).toBeVisible();
    await expect(placedAnchovy.first()).toHaveAttribute("data-anchovy-bake-state", "raw");
    await expect(page.locator(".pizza-topping--anchovy").first()).not.toContainText(ANCHOVY_EMOJI);
    await expect(placedOregano).toHaveCount(1);

    const anchovyDoughRatio = () =>
      placedAnchovy.first().evaluate(
        (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".pizza-dough")!.getBoundingClientRect().width,
      );
    const oreganoDoughRatio = () =>
      placedOregano.first().evaluate(
        (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".pizza-dough")!.getBoundingClientRect().width,
      );

    await expect.poll(anchovyDoughRatio).toBeCloseTo(0.28, 2);
    await expect.poll(oreganoDoughRatio).toBeCloseTo(0.34, 2);
    expect(anchovyThumbRatio).toBeCloseTo(0.28, 2);
    expect(anchovyDialogRatio).toBeCloseTo(0.28, 2);
    expect(oreganoThumbRatio).toBeCloseTo(0.34, 2);
    expect(oreganoDialogRatio).toBeCloseTo(0.34, 2);

    // Tray chip still keeps 🐟 emoji after placing.
    await expect(anchovyChip).toContainText(ANCHOVY_EMOJI);
    await expect(anchovyChip.locator("svg")).toHaveCount(0);

    // BAKE to napoletana's own bakeTarget (38-78 -> center 58) -> CUT -> RESULT.
    await bakeToTarget(page, { start: 38, end: 78 });
    if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
      await cutThreeLines(page);
      await page.getByRole("button", { name: /切り終わる/ }).click();
    }
    await page.waitForSelector(".result-panel");

    const bakedAnchovy = page.locator('.pizza-topping--anchovy svg[data-ingredient-visual="anchovy-fillets"]');
    await expect(bakedAnchovy.first()).toBeVisible();
    await expect(bakedAnchovy.first()).toHaveAttribute("data-anchovy-bake-state", "roasted");
    await expect.poll(anchovyDoughRatio).toBeCloseTo(0.28, 2);
    await expect.poll(oreganoDoughRatio).toBeCloseTo(0.34, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
