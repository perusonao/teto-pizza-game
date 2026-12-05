import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";
import { legacyProgressionUrl } from "./support/legacyProgression";

/**
 * Topping Visuals 2.0 (Issue #824, funghi / mushroom): on funghi, the mushrooms the player places are drawn as
 * sliced champignons (placed-only SVG) instead of the red polka-dot toadstool emoji, and stay that drawing through
 * bake -> RESULT. The tray chip -- the selection representation -- stays the existing `button-mushrooms` iconVisual.
 * Real browser, 390x844 and 360x800; final visual judgement is the Owner's iPhone HV.
 */
const MUSHROOM_EMOJI = "\u{1F344}";

async function startFunghi(page: Page) {
  const chain = ["margherita", "funghi"];
  const save = {
    schemaVersion: 2,
    dex: chain.map((recipeId) => ({ recipeId, discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 })),
    pitzBalance: 500,
    ownedIngredientIds: ["mushroom"],
    missionBest: {},
    inventory: { mushroom: 99 },
    starterGrantClaimedRecipeIds: chain,
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto(legacyProgressionUrl("/"));
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザを作る/ }).click();
  await page.getByRole("button", { name: /フンギ、/ }).click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 funghi): mushroom placed drawing", () => {
  test("chip keeps button-mushrooms icon; placed mushrooms draw mushroom-slices SVG and survive bake -> RESULT", async ({ page }) => {
    test.setTimeout(90_000);
    await startFunghi(page);
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    const referenceGlyph = reference.locator('svg[data-ingredient-visual="mushroom-slices"]');
    await expect(referenceGlyph).toHaveCount(3);
    const thumbnailRatio = await referenceGlyph.first().evaluate(
      (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".reference-thumbnail")!.clientWidth,
    );
    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    const dialogGlyph = dialog.locator('svg[data-ingredient-visual="mushroom-slices"]');
    await expect(dialogGlyph).toHaveCount(3);
    const dialogRatio = await dialogGlyph.first().evaluate((svg) =>
      parseFloat(getComputedStyle(svg).width)
      / svg.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth
    );
    await dialog.getByRole("button", { name: /閉じる/ }).click();
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /トマトソース/ }).click();
    await paintSauceRing(page, 25, 16);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /モッツァレラ/ }).click();
    await tapDoughPercent(page, 34, 42);
    await tapDoughPercent(page, 66, 58);
    await page.getByRole("button", { name: /次へ/ }).click();

    // Selection representation (tray chip) is unchanged: `button-mushrooms` iconVisual, not `mushroom-slices` and not emoji.
    const chip = page.getByRole("button", { name: /マッシュルーム/ }).first();
    await expect(chip).toBeVisible();
    await expect(chip.locator('svg[data-ingredient-visual="button-mushrooms"]')).toHaveCount(1);
    await expect(chip.locator('svg[data-ingredient-visual="mushroom-slices"]')).toHaveCount(0);
    await expect(chip).not.toContainText(MUSHROOM_EMOJI);

    await chip.click();
    await tapDoughPercent(page, 32, 65);
    await tapDoughPercent(page, 50, 32);
    await tapDoughPercent(page, 68, 42);

    const placed = page.locator('.pizza-topping--mushroom svg[data-ingredient-visual="mushroom-slices"]');
    await expect(placed).toHaveCount(3);
    await expect(placed.first()).toBeVisible();
    await expect(page.locator(".pizza-topping--mushroom").first()).not.toContainText(MUSHROOM_EMOJI);
    const doughRatio = () => placed.first().evaluate((svg) =>
      parseFloat(getComputedStyle(svg).width) / svg.closest(".pizza-dough")!.getBoundingClientRect().width
    );
    await expect.poll(doughRatio).toBeCloseTo(0.265, 2);
    expect(thumbnailRatio).toBeCloseTo(0.265, 2);
    expect(dialogRatio).toBeCloseTo(0.265, 2);

    // Tray chip still shows `button-mushrooms` after placing.
    await expect(page.getByRole("button", { name: /マッシュルーム/ }).first().locator('svg[data-ingredient-visual="button-mushrooms"]')).toHaveCount(1);

    await bakeToTarget(page, { start: 48, end: 88 }); // funghi's own bakeTarget (src/data/recipes.ts)
    if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
      await cutThreeLines(page);
      await page.getByRole("button", { name: /切り終わる/ }).click();
    }
    await page.waitForSelector(".result-panel");

    const baked = page.locator('.pizza-topping--mushroom svg[data-ingredient-visual="mushroom-slices"]');
    await expect(baked.first()).toBeVisible();
    await expect.poll(doughRatio).toBeCloseTo(0.265, 2);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
