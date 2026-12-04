import { test, expect, type Locator, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";
import { legacyProgressionUrl } from "./support/legacyProgression";

/**
 * Topping Visuals 2.0 PR-P0-Egg (Issue #824, audit §3): on bismarck, the egg the player places is drawn as ONE sunny-side-up egg (placed-only SVG) instead of
 * the shell-on 🥚 emoji, and it stays that drawing through bake -> RESULT. The tray chip -- the selection representation -- stays exactly the emoji. Real browser,
 * 390x844 and 360x800; the visual judgement (does it read as a fried-style egg at RESULT size, distinct from melted mozzarella) is the Owner's iPhone HV.
 */
const EGG_EMOJI = "\u{1F95A}";

async function expectWhiteProportion(egg: Locator, minimum: number, maximum: number) {
  const ratio = await egg.locator('[data-egg-part="white"]').evaluate((element) => {
    const white = element as SVGPathElement;
    const glyphWidth = parseFloat(getComputedStyle(white.ownerSVGElement!).width);
    const doughWidth = white.closest(".pizza-dough")!.getBoundingClientRect().width;
    const outerWidth = white.getBBox().width + Number(white.getAttribute("stroke-width"));
    return (glyphWidth * outerWidth) / (64 * doughWidth);
  });
  expect(ratio).toBeGreaterThanOrEqual(minimum);
  expect(ratio).toBeLessThanOrEqual(maximum);
}

async function startBismarck(page: Page) {
  const chain = ["margherita", "funghi", "marinara", "bismarck"];
  const save = {
    schemaVersion: 2,
    dex: chain.map((recipeId) => ({ recipeId, discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 })),
    pitzBalance: 500,
    ownedIngredientIds: ["egg"],
    missionBest: {},
    inventory: { egg: 99 },
    starterGrantClaimedRecipeIds: chain,
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto(legacyProgressionUrl("/"));
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザを作る/ }).click();
  await page.getByRole("button", { name: /ビスマルク、/ }).click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 PR-P0-Egg: egg placed drawing (bismarck)", () => {
  test("chip stays the emoji; the placed egg is one sunny-side-up SVG and survives bake -> RESULT", async ({ page }) => {
    test.setTimeout(90_000);
    await startBismarck(page);
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /トマトソース/ }).click();
    await paintSauceRing(page, 25, 16);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /モッツァレラ/ }).click();
    await tapDoughPercent(page, 27, 32);
    await tapDoughPercent(page, 73, 32);
    await tapDoughPercent(page, 50, 82);
    await page.getByRole("button", { name: /次へ/ }).click();

    // Selection representation (tray chip) is unchanged: the emoji, no SVG.
    const chip = page.getByRole("button", { name: /たまご/ }).first();
    await expect(chip).toBeVisible();
    await expect(chip).toContainText(EGG_EMOJI);
    await expect(chip.locator("svg")).toHaveCount(0);

    await chip.click();
    await tapDoughPercent(page, 50, 50);

    const placed = page.locator('.pizza-topping--egg svg[data-ingredient-visual="egg-sunny-side-up"]');
    await expect(placed).toHaveCount(1);
    await expect(placed).toBeVisible();
    await expect(placed).toHaveAttribute("data-egg-bake-state", "raw");
    await expect(page.locator(".pizza-topping--egg")).not.toContainText(EGG_EMOJI);
    await expectWhiteProportion(placed, 0.25, 0.30);
    await expect(page.getByRole("button", { name: /たまご/ }).first().locator("svg")).toHaveCount(0);

    await bakeToTarget(page, { start: 45, end: 85 }); // bismarck's own bakeTarget (src/data/recipes.ts)
    if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
      await expect(placed.first()).toHaveAttribute("data-egg-bake-state", "cooked");
      await expectWhiteProportion(placed.first(), 0.40, 0.45);
      await cutThreeLines(page);
      await page.getByRole("button", { name: /切り終わる/ }).click();
    }
    await page.waitForSelector(".result-panel");

    const baked = page.locator('.pizza-topping--egg svg[data-ingredient-visual="egg-sunny-side-up"]');
    await expect(baked.first()).toBeVisible();
    await expect(baked.first()).toHaveAttribute("data-egg-bake-state", "cooked");
    await expectWhiteProportion(baked.first(), 0.40, 0.45);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
