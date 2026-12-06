import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 12 hawaiian): on Hawaiian pizza, placed ham draws as a
 * 3-piece cluster of flat knife-cut rosy ham slices (placed-only SVG) instead of the 🍖 bone-in meat
 * emoji, transitions from raw to caramelized roasted edges during BAKE -> RESULT, and matches
 * dough-relative proportions across the reference thumbnail, reference dialog, placed stage, and
 * RESULT. Selection representations (tray chip 🍖 for ham, `pineapple-wedges` for pineapple) stay
 * untouched. Real browser, 390x844 and 360x800; final visual judgement is the Owner's iPhone HV.
 */
const HAM_EMOJI = "\u{1F356}";

async function startHawaiianPizza(page: Page) {
  const save = {
    schemaVersion: 2,
    dex: [
      { recipeId: "margherita", discovered: true, bestScore: 90, bestStars: 3, timesMade: 1 },
      { recipeId: "hawaiian", discovered: true, bestScore: 90, bestStars: 3, timesMade: 1 },
    ],
    pitzBalance: 500,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "ham", "pineapple"],
    missionBest: {},
    inventory: { ham: 99, pineapple: 99 },
    starterGrantClaimedRecipeIds: ["margherita", "hawaiian"],
    shopProgress: { reputation: 20, servedOrders: 1 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /ハワイアンピザ、/ });
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 12 hawaiian): ham placed drawing", () => {
  test("tray keeps 🍖 emoji & pineapple-wedges; placed ham draws ham-slices SVG (raw -> roasted) synced with reference", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await startHawaiianPizza(page);

    // Reference thumbnail and expanded dialog both use placed ham-slices (28% dough width) and pineapple-wedges.
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    const refHamThumb = reference.locator('svg[data-ingredient-visual="ham-slices"]');
    await expect(refHamThumb).toHaveCount(2);
    const hamThumbRatio = await refHamThumb.first().evaluate(
      (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".reference-thumbnail")!.clientWidth,
    );

    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    const refHamDialog = dialog.locator('svg[data-ingredient-visual="ham-slices"]');
    await expect(refHamDialog).toHaveCount(2);
    const hamDialogRatio = await refHamDialog.first().evaluate(
      (svg) =>
        parseFloat(getComputedStyle(svg).width) /
        svg.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth,
    );
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> SAUCE (tomato-sauce) -> CHEESE (mozzarella x2) -> TOPPING (ham x2, pineapple x3)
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

    // Selection representations (tray chips) stay untouched: 🍖 emoji (no SVG) for ham, pineapple-wedges for pineapple.
    const hamChip = page.locator(".ingredient-tray").getByRole("button", { name: /ハム/ }).first();
    const pineappleChip = page.locator(".ingredient-tray").getByRole("button", { name: /パイナップル/ }).first();
    await expect(hamChip).toBeVisible();
    await expect(hamChip).toContainText(HAM_EMOJI);
    await expect(hamChip.locator("svg")).toHaveCount(0);
    await expect(pineappleChip).toBeVisible();
    await expect(pineappleChip.locator('svg[data-ingredient-visual="pineapple-wedges"]')).toHaveCount(1);

    // Place HAWAIIAN_REFERENCE coordinates: ham x2, pineapple x3.
    await hamChip.click();
    await tapDoughPercent(page, 76, 63);
    await tapDoughPercent(page, 58, 79);

    await pineappleChip.click();
    await tapDoughPercent(page, 38, 79);
    await tapDoughPercent(page, 22, 63);
    await tapDoughPercent(page, 25, 36);

    const placedHam = page.locator('.pizza-topping--ham svg[data-ingredient-visual="ham-slices"]');
    const placedPineapple = page.locator('.pizza-topping--pineapple svg[data-ingredient-visual="pineapple-wedges"]');
    await expect(placedHam).toHaveCount(2);
    await expect(placedHam.first()).toBeVisible();
    await expect(placedHam.first()).toHaveAttribute("data-ham-bake-state", "raw");
    await expect(page.locator(".pizza-topping--ham").first()).not.toContainText(HAM_EMOJI);
    await expect(placedPineapple).toHaveCount(3);

    const hamDoughRatio = () =>
      placedHam.first().evaluate(
        (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".pizza-dough")!.getBoundingClientRect().width,
      );

    await expect.poll(hamDoughRatio).toBeCloseTo(0.28, 2);
    expect(hamThumbRatio).toBeCloseTo(0.28, 2);
    expect(hamDialogRatio).toBeCloseTo(0.28, 2);

    // Tray chip still keeps 🍖 emoji after placing.
    await expect(hamChip).toContainText(HAM_EMOJI);
    await expect(hamChip.locator("svg")).toHaveCount(0);

    // BAKE to hawaiian's own bakeTarget (50-90 -> center 70) -> CUT -> RESULT.
    await bakeToTarget(page, { start: 50, end: 90 });
    if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
      await cutThreeLines(page);
      await page.getByRole("button", { name: /切り終わる/ }).click();
    }
    await page.waitForSelector(".result-panel");

    const bakedHam = page.locator('.pizza-topping--ham svg[data-ingredient-visual="ham-slices"]');
    await expect(bakedHam.first()).toBeVisible();
    await expect(bakedHam.first()).toHaveAttribute("data-ham-bake-state", "roasted");
    await expect.poll(hamDoughRatio).toBeCloseTo(0.28, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
