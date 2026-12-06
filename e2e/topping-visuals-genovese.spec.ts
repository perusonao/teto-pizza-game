import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 15 genovese): on Genovese pizza, placed cherry tomato
 * draws as a stemless pair of halved cherry tomatoes (placed-only SVG: cut-face twin-locule half
 * + tilted glossy-dome half) instead of the whole stem-on 🍅 emoji, transitions from raw to
 * slightly shrunken wrinkled-skin roasted halves with caramelized rims during BAKE -> RESULT, and
 * matches dough-relative proportions (24%) across the reference thumbnail, reference dialog,
 * placed stage, and RESULT. Selection representations (tray chip 🍅) stay untouched. Real browser,
 * 390x844 and 360x800; final visual judgement is the Owner's iPhone HV.
 */
const TOMATO_EMOJI = "\u{1F345}";

async function startGenovesePizza(page: Page) {
  const save = {
    schemaVersion: 2,
    dex: [
      { recipeId: "margherita", discovered: true, bestScore: 90, bestStars: 3, timesMade: 1 },
      { recipeId: "bismarck", discovered: true, bestScore: 90, bestStars: 3, timesMade: 1 },
      { recipeId: "genovese", discovered: true, bestScore: 90, bestStars: 3, timesMade: 1 },
    ],
    pitzBalance: 500,
    ownedIngredientIds: ["tomato-sauce", "pesto", "mozzarella", "basil", "cherry-tomato"],
    missionBest: {},
    inventory: { pesto: 99, "cherry-tomato": 99 },
    starterGrantClaimedRecipeIds: ["margherita", "bismarck", "genovese"],
    shopProgress: { reputation: 60, servedOrders: 5 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /ジェノベーゼ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 15 genovese): cherry-tomato placed drawing", () => {
  test("tray keeps 🍅 emoji; placed cherry-tomato draws cherry-tomato-halves SVG (raw -> roasted) synced with reference", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await startGenovesePizza(page);

    // Reference thumbnail and expanded dialog both use placed cherry-tomato-halves (24%).
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    const refTomatoThumb = reference.locator('svg[data-ingredient-visual="cherry-tomato-halves"]');
    await expect(refTomatoThumb).toHaveCount(3);
    const tomatoThumbRatio = await refTomatoThumb.first().evaluate(
      (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".reference-thumbnail")!.clientWidth,
    );

    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    const refTomatoDialog = dialog.locator('svg[data-ingredient-visual="cherry-tomato-halves"]');
    await expect(refTomatoDialog).toHaveCount(3);
    const tomatoDialogRatio = await refTomatoDialog.first().evaluate(
      (svg) =>
        parseFloat(getComputedStyle(svg).width) /
        svg.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth,
    );
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> SAUCE (pesto) -> CHEESE (mozzarella x2) -> TOPPING (cherry-tomato x3)
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /ジェノベーゼソース/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 25, 16);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /モッツァレラ/ }).click();
    await tapDoughPercent(page, 33, 42);
    await tapDoughPercent(page, 59, 65);
    await page.getByRole("button", { name: /次へ/ }).click();

    // Selection representation (tray chip) stays untouched: 🍅 emoji (no SVG).
    const tomatoChip = page.locator(".ingredient-tray").getByRole("button", { name: /チェリートマト/ }).first();
    await expect(tomatoChip).toBeVisible();
    await expect(tomatoChip).toContainText(TOMATO_EMOJI);
    await expect(tomatoChip.locator("svg")).toHaveCount(0);

    // Place GENOVESE_REFERENCE coordinates: cherry-tomato x3.
    await tomatoChip.click();
    await tapDoughPercent(page, 48, 32);
    await tapDoughPercent(page, 40, 70);
    await tapDoughPercent(page, 70, 47);

    const placedTomato = page.locator('.pizza-topping--cherry-tomato svg[data-ingredient-visual="cherry-tomato-halves"]');
    await expect(placedTomato).toHaveCount(3);
    await expect(placedTomato.first()).toBeVisible();
    await expect(placedTomato.first()).toHaveAttribute("data-cherry-tomato-bake-state", "raw");
    await expect(page.locator(".pizza-topping--cherry-tomato").first()).not.toContainText(TOMATO_EMOJI);

    const tomatoDoughRatio = () =>
      placedTomato.first().evaluate(
        (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".pizza-dough")!.getBoundingClientRect().width,
      );

    await expect.poll(tomatoDoughRatio).toBeCloseTo(0.24, 2);
    expect(tomatoThumbRatio).toBeCloseTo(0.24, 2);
    expect(tomatoDialogRatio).toBeCloseTo(0.24, 2);

    // Tray chip still keeps 🍅 emoji after placing.
    await expect(tomatoChip).toContainText(TOMATO_EMOJI);
    await expect(tomatoChip.locator("svg")).toHaveCount(0);

    // BAKE to genovese's own bakeTarget (40-80 -> center 60) -> CUT -> RESULT.
    await bakeToTarget(page, { start: 40, end: 80 });
    if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
      await cutThreeLines(page);
      await page.getByRole("button", { name: /切り終わる/ }).click();
    }
    await page.waitForSelector(".result-panel");

    const bakedTomato = page.locator('.pizza-topping--cherry-tomato svg[data-ingredient-visual="cherry-tomato-halves"]');
    await expect(bakedTomato.first()).toBeVisible();
    await expect(bakedTomato.first()).toHaveAttribute("data-cherry-tomato-bake-state", "roasted");
    await expect.poll(tomatoDoughRatio).toBeCloseTo(0.24, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
