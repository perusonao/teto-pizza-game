import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, cutThreeLines, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 19 aussie): on Aussie pizza (no-sauce: mozzarella x2,
 * bacon x2, egg x1, onion x2), the sunny-side-up egg syncs to EGG_GLYPH_DIAMETER_RATIO (34%)
 * across the reference thumbnail, reference dialog, placed stage, baked stage, and RESULT in
 * harmony with bacon (27%) and onion (34%), while transitioning from raw -> cooked during BAKE.
 * Selection representations (tray egg emoji 🥚, onion emoji 🧅, bacon-rashers SVG) stay untouched.
 * Real browser, 390x844 and 360x800; final visual judgement is the Owner's iPhone HV.
 */
const EGG_EMOJI = "\u{1F95A}";
const ONION_EMOJI = "\u{1F9C5}";

async function startAussiePizza(page: Page) {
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
    "aussie",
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
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "bacon", "egg", "onion"],
    missionBest: {},
    inventory: { bacon: 99, egg: 99, onion: 99 },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    shopProgress: { reputation: 80, servedOrders: 10 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /オージーピザ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 19 aussie): sunny-side-up egg reference sync & balance", () => {
  test("reference thumbnail/dialog and stage sync egg (34%) alongside bacon (27%) and onion (34%); tray icons stay untouched", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await startAussiePizza(page);

    // Reference thumbnail and expanded dialog both sync sunny-side-up egg to 34% alongside bacon (27%) and onion (34%).
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    const refEggThumb = reference.locator('svg[data-ingredient-visual="egg-sunny-side-up"]');
    await expect(refEggThumb).toHaveCount(1);
    const eggThumbRatio = await refEggThumb.first().evaluate(
      (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".reference-thumbnail")!.clientWidth,
    );

    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    const refEggDialog = dialog.locator('svg[data-ingredient-visual="egg-sunny-side-up"]');
    await expect(refEggDialog).toHaveCount(1);
    const eggDialogRatio = await refEggDialog.first().evaluate(
      (svg) =>
        parseFloat(getComputedStyle(svg).width) /
        svg.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth,
    );
    await expect(dialog.locator('svg[data-ingredient-visual="bacon-strips"]')).toHaveCount(2);
    await expect(dialog.locator('svg[data-ingredient-visual="onion-slices"]')).toHaveCount(2);
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    expect(eggThumbRatio).toBeCloseTo(0.34, 2);
    expect(eggDialogRatio).toBeCloseTo(0.34, 2);

    // DOUGH -> CHEESE (no SAUCE step for aussie) -> TOPPING
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /モッツァレラ/ }).click();
    await tapDoughPercent(page, 50, 24);
    await tapDoughPercent(page, 73, 36);
    await page.getByRole("button", { name: /次へ/ }).click();

    // Selection representations in the tray remain untouched.
    const eggChip = page.locator(".ingredient-tray").getByRole("button", { name: /たまご/ }).first();
    await expect(eggChip).toContainText(EGG_EMOJI);
    await expect(eggChip.locator("svg")).toHaveCount(0);

    const onionChip = page.locator(".ingredient-tray").getByRole("button", { name: /たまねぎ/ }).first();
    await expect(onionChip).toContainText(ONION_EMOJI);
    await expect(onionChip.locator("svg")).toHaveCount(0);

    const baconChip = page.locator(".ingredient-tray").getByRole("button", { name: /ベーコン/ }).first();
    await expect(baconChip.locator('svg[data-ingredient-visual="bacon-rashers"]')).toHaveCount(1);

    // Place AUSSIE_REFERENCE coordinates: bacon x2, egg x1, onion x2.
    await baconChip.click();
    await tapDoughPercent(page, 76, 63);
    await tapDoughPercent(page, 58, 79);

    await eggChip.click();
    await tapDoughPercent(page, 38, 79);

    await onionChip.click();
    await tapDoughPercent(page, 22, 63);
    await tapDoughPercent(page, 25, 36);

    const placedEgg = page.locator('.pizza-topping--egg svg[data-ingredient-visual="egg-sunny-side-up"]');
    await expect(placedEgg).toHaveCount(1);
    await expect(placedEgg).toHaveAttribute("data-egg-bake-state", "raw");
    const eggDoughRatio = () =>
      placedEgg.first().evaluate(
        (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".pizza-dough")!.getBoundingClientRect().width,
      );
    await expect.poll(eggDoughRatio).toBeCloseTo(0.34, 2);

    await expect(page.locator('.pizza-topping--bacon svg[data-ingredient-visual="bacon-strips"]')).toHaveCount(2);
    await expect(page.locator('.pizza-topping--onion svg[data-ingredient-visual="onion-slices"]')).toHaveCount(2);

    // BAKE to aussie's bakeTarget (40-80 -> center 60) -> POST_BAKE/CUT (6 slices, Issue #1103) -> RESULT.
    await bakeToTarget(page, { start: 40, end: 80 });
    await expect(page.getByRole("button", { name: /切り終わる/ })).toBeVisible();

    const bakedEggAtCut = page.locator('.pizza-topping--egg svg[data-ingredient-visual="egg-sunny-side-up"]');
    await expect(bakedEggAtCut).toHaveCount(1);
    await expect(bakedEggAtCut).toHaveAttribute("data-egg-bake-state", "cooked");
    await expect.poll(eggDoughRatio).toBeCloseTo(0.34, 2);

    await cutThreeLines(page);
    await page.getByRole("button", { name: /切り終わる/ }).click();
    await page.waitForSelector(".result-panel");

    const bakedEgg = page.locator('.pizza-topping--egg svg[data-ingredient-visual="egg-sunny-side-up"]');
    await expect(bakedEgg).toHaveCount(1);
    await expect(bakedEgg).toHaveAttribute("data-egg-bake-state", "cooked");
    await expect.poll(eggDoughRatio).toBeCloseTo(0.34, 2);

    await expect(page.locator('.pizza-topping--bacon svg[data-ingredient-visual="bacon-strips"]').first()).toHaveAttribute(
      "data-bacon-bake-state",
      "roasted",
    );
    await expect(page.locator('.pizza-topping--onion svg[data-ingredient-visual="onion-slices"]').first()).toHaveAttribute(
      "data-onion-bake-state",
      "toasted",
    );

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
