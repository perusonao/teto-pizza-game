import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 17 meat-lovers): on Meat Lovers pizza, placed bacon
 * strips scale proportionally to the dough (27%) in harmony with already-revised ham (28%),
 * pepperoni (27.5%), and sausage (24%) across the reference thumbnail, reference dialog, placed
 * stage, baked stage, and RESULT, and transition from raw to crispy roasted strips with
 * caramelized rims & rendered-fat sheen during BAKE -> RESULT. Selection representations
 * (tray chip `bacon-rashers` SVG, `ham` 🍖, `pepperoni` 🔴, `sausage` SVG) stay untouched.
 * Real browser, 390x844 and 360x800; final visual judgement is the Owner's iPhone HV.
 */
const BACON_EMOJI = "\u{1F953}";

async function startMeatLoversPizza(page: Page) {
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
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "bacon", "ham", "pepperoni", "sausage"],
    missionBest: {},
    inventory: { bacon: 99, ham: 99, pepperoni: 99, sausage: 99 },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    shopProgress: { reputation: 80, servedOrders: 10 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /ミートラヴァーズ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 17 meat-lovers): bacon dough-scaled & bake-aware drawing", () => {
  test("tray keeps bacon-rashers icon; placed bacon scales to 27% (raw -> roasted) in balance with ham, pepperoni, and sausage", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await startMeatLoversPizza(page);

    // Reference thumbnail and expanded dialog both use placed bacon-strips (27%) alongside ham/pepperoni/sausage.
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    const refBaconThumb = reference.locator('svg[data-ingredient-visual="bacon-strips"]');
    await expect(refBaconThumb).toHaveCount(2);
    const baconThumbRatio = await refBaconThumb.first().evaluate(
      (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".reference-thumbnail")!.clientWidth,
    );

    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    const refBaconDialog = dialog.locator('svg[data-ingredient-visual="bacon-strips"]');
    await expect(refBaconDialog).toHaveCount(2);
    const baconDialogRatio = await refBaconDialog.first().evaluate(
      (svg) =>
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

    // Selection representation (tray chip) stays untouched: bacon-rashers iconVisual (not bacon-strips).
    const baconChip = page.locator(".ingredient-tray").getByRole("button", { name: /ベーコン/ }).first();
    await expect(baconChip).toBeVisible();
    await expect(baconChip.locator('svg[data-ingredient-visual="bacon-rashers"]')).toHaveCount(1);
    await expect(baconChip.locator('svg[data-ingredient-visual="bacon-strips"]')).toHaveCount(0);
    await expect(baconChip).not.toContainText(BACON_EMOJI);

    // Place MEAT_LOVERS_REFERENCE coordinates: bacon x2, ham x1, pepperoni x1, sausage x2.
    await baconChip.click();
    await tapDoughPercent(page, 76, 63);
    await tapDoughPercent(page, 58, 79);

    await page.locator(".ingredient-tray").getByRole("button", { name: /ハム/ }).first().click();
    await tapDoughPercent(page, 38, 79);

    await page.locator(".ingredient-tray").getByRole("button", { name: /ペパロニ/ }).first().click();
    await tapDoughPercent(page, 22, 63);

    await page.locator(".ingredient-tray").getByRole("button", { name: /ソーセージ/ }).first().click();
    await tapDoughPercent(page, 25, 36);
    await tapDoughPercent(page, 50, 52);

    const placedBacon = page.locator('.pizza-topping--bacon svg[data-ingredient-visual="bacon-strips"]');
    await expect(placedBacon).toHaveCount(2);
    await expect(placedBacon.first()).toBeVisible();
    await expect(placedBacon.first()).toHaveAttribute("data-bacon-bake-state", "raw");
    await expect(page.locator(".pizza-topping--bacon").first()).not.toContainText(BACON_EMOJI);

    const baconDoughRatio = () =>
      placedBacon.first().evaluate(
        (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".pizza-dough")!.getBoundingClientRect().width,
      );

    await expect.poll(baconDoughRatio).toBeCloseTo(0.27, 2);
    expect(baconThumbRatio).toBeCloseTo(0.27, 2);
    expect(baconDialogRatio).toBeCloseTo(0.27, 2);

    // Existing reviewed meats remain intact alongside bacon.
    await expect(page.locator('.pizza-topping--ham svg[data-ingredient-visual="ham-slices"]')).toHaveCount(1);
    await expect(page.locator('.pizza-topping--pepperoni svg[data-ingredient-visual="pepperoni-slices"]')).toHaveCount(1);
    await expect(page.locator('.pizza-topping--sausage svg[data-ingredient-visual="sausage-slices"]')).toHaveCount(2);

    // BAKE to meat-lovers' bakeTarget (50-90 -> center 70) -> CUT -> RESULT.
    await bakeToTarget(page, { start: 50, end: 90 });
    if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
      await cutThreeLines(page);
      await page.getByRole("button", { name: /切り終わる/ }).click();
    }
    await page.waitForSelector(".result-panel");

    const bakedBacon = page.locator('.pizza-topping--bacon svg[data-ingredient-visual="bacon-strips"]');
    await expect(bakedBacon.first()).toBeVisible();
    await expect(bakedBacon.first()).toHaveAttribute("data-bacon-bake-state", "roasted");
    await expect.poll(baconDoughRatio).toBeCloseTo(0.27, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
