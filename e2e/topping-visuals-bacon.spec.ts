import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";
import { legacyProgressionUrl } from "./support/legacyProgression";

/**
 * Topping Visuals 2.0 (Issue #824, breakfast-pizza / bacon): on breakfast-pizza, the bacon pieces the player places
 * are drawn as cut tanzaku bacon strips (placed-only SVG) instead of the thin 🥓 emoji, alongside the already-migrated
 * sunny-side-up egg SVG (PR #999), and stay those drawings through bake -> RESULT. The tray chip -- the selection
 * representation -- stays the existing `bacon-rashers` iconVisual.
 * Real browser, 390x844 and 360x800; final visual judgement is the Owner's iPhone HV.
 */
const BACON_EMOJI = "\u{1F953}";
const EGG_EMOJI = "\u{1F95A}";

async function startBreakfastPizza(page: Page) {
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
    "napoletana",
    "tonno-e-cipolla",
    "pizza-bianca",
    "breakfast-pizza",
  ];
  const save = {
    schemaVersion: 2,
    dex: chain.map((recipeId) => ({ recipeId, discovered: true, bestScore: 75, bestStars: 3, timesMade: 1 })),
    pitzBalance: 500,
    ownedIngredientIds: ["egg", "bacon"],
    missionBest: {},
    inventory: { egg: 99, bacon: 99 },
    starterGrantClaimedRecipeIds: chain,
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto(legacyProgressionUrl("/"));
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザを作る/ }).click();
  const card = page.getByRole("button", { name: /ブレックファストピザ、/ });
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 breakfast-pizza): bacon placed drawing", () => {
  test("chip keeps bacon-rashers icon; placed bacon draws bacon-strips SVG alongside egg and survives bake -> RESULT", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await startBreakfastPizza(page);
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /トマトソース/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 25, 16);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /モッツァレラ/ }).click();
    await tapDoughPercent(page, 35, 40);
    await tapDoughPercent(page, 65, 40);
    await page.getByRole("button", { name: /次へ/ }).click();

    // Selection representations in the tray are unchanged: bacon keeps `bacon-rashers`, egg keeps emoji.
    const baconChip = page.getByRole("button", { name: /ベーコン/ }).first();
    await expect(baconChip).toBeVisible();
    await expect(baconChip.locator('svg[data-ingredient-visual="bacon-rashers"]')).toHaveCount(1);
    await expect(baconChip.locator('svg[data-ingredient-visual="bacon-strips"]')).toHaveCount(0);
    await expect(baconChip).not.toContainText(BACON_EMOJI);

    const eggChip = page.getByRole("button", { name: /たまご/ }).first();
    await expect(eggChip).toBeVisible();
    await expect(eggChip).toContainText(EGG_EMOJI);
    await expect(eggChip.locator("svg")).toHaveCount(0);

    // Place egg (verify PR #999 coexistence) and 3 bacon pieces.
    await eggChip.click();
    await tapDoughPercent(page, 50, 58);

    await baconChip.click();
    await tapDoughPercent(page, 50, 26);
    await tapDoughPercent(page, 30, 66);
    await tapDoughPercent(page, 70, 66);

    const placedBacon = page.locator('.pizza-topping--bacon svg[data-ingredient-visual="bacon-strips"]');
    await expect(placedBacon).toHaveCount(3);
    await expect(placedBacon.first()).toBeVisible();
    await expect(page.locator(".pizza-topping--bacon").first()).not.toContainText(BACON_EMOJI);
    const baconBox = await placedBacon.first().boundingBox();
    expect(baconBox!.width).toBeGreaterThanOrEqual(18);
    expect(baconBox!.height).toBeGreaterThanOrEqual(18);

    const placedEgg = page.locator('.pizza-topping--egg svg[data-ingredient-visual="egg-sunny-side-up"]');
    await expect(placedEgg).toHaveCount(1);
    await expect(placedEgg).toBeVisible();

    // Tray chip still shows `bacon-rashers` after placing.
    await expect(
      page.getByRole("button", { name: /ベーコン/ }).first().locator('svg[data-ingredient-visual="bacon-rashers"]'),
    ).toHaveCount(1);

    await bakeToTarget(page, { start: 46, end: 86 }); // breakfast-pizza's own bakeTarget (src/data/recipes.ts)
    if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
      await cutThreeLines(page);
      await page.getByRole("button", { name: /切り終わる/ }).click();
    }
    await page.waitForSelector(".result-panel");

    const bakedBacon = page.locator('.pizza-topping--bacon svg[data-ingredient-visual="bacon-strips"]');
    await expect(bakedBacon.first()).toBeVisible();
    const bakedBaconBox = await bakedBacon.first().boundingBox();
    expect(bakedBaconBox!.width).toBeGreaterThanOrEqual(16);
    expect(bakedBaconBox!.height).toBeGreaterThanOrEqual(16);

    const bakedEgg = page.locator('.pizza-topping--egg svg[data-ingredient-visual="egg-sunny-side-up"]');
    await expect(bakedEgg.first()).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
