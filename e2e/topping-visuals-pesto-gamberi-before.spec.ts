import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
// TEMPORARY capture-only copy (Issue #824 Cycle 28): runs on main to record the BEFORE screenshots.
// Lives only on the claude/cycle28-before-capture branch; never merged.
import { bakeToTarget, completeDoughStep, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 28 pesto-gamberi): on the Pesto Gamberi pizza
 * (pesto sauce; fresh-tomato x2, garlic x2, shrimp x3; no cheese), placed shrimp render as two
 * peeled, tail-on curled shrimp scaled to 30% of the dough diameter across reference, PREPARE and
 * RESULT, turning from raw grey-pink to cooked orange-pink with the bake. Fresh tomato (Cycle 24)
 * and garlic keep their earlier placed drawings (verification only). The tray chip keeps the
 * selection ShrimpCurl icon.
 *
 * Screenshots: attached to the Playwright report on CI; HV_SCREENSHOT_DIR also writes PNGs locally.
 */

async function shot(page: Page, testInfo: TestInfo, name: string) {
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (!process.env.CI && !dir) return;
  const file = `${name}-${testInfo.project.name}.png`;
  const body = await page.screenshot();
  if (dir) {
    mkdirSync(dir, { recursive: true });
    await page.screenshot({ path: `${dir}/${file}` });
  }
  await testInfo.attach(file, { body, contentType: "image/png" });
}

async function startPestoGamberi(page: Page) {
  const discoveredRecipes = ["margherita", "funghi", "marinara", "bismarck", "pesto-gamberi"];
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
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "pesto", "fresh-tomato", "garlic", "shrimp"],
    missionBest: {},
    inventory: { pesto: 99, "fresh-tomato": 99, garlic: 99, shrimp: 99 },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    // The recipe sits in the third menu stage (reputation 110+).
    shopProgress: { reputation: 150, servedOrders: 20 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /ペストガンベリピザ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 28 pesto-gamberi): shrimp placed visual", () => {
  test("reference, placed and RESULT render 30% bake-aware curled shrimp; tray keeps the selection ShrimpCurl", async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await startPestoGamberi(page);

    const shrimp = 'svg[data-ingredient-visual="shrimp-curl"][data-shrimp-placed="true"]';
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    await expect.soft(dialog).toBeVisible();
    await shot(page, testInfo, "reference");
    await expect.soft(reference.locator(shrimp)).toHaveCount(3);
    await expect.soft(dialog.locator(shrimp)).toHaveCount(3);
    await expect.soft(dialog.locator(shrimp).first()).toHaveAttribute("data-shrimp-state", "raw");
    const refTransforms = await dialog
      .locator(".reference-mini-pizza__topping--shrimp")
      .evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
    expect.soft(new Set(refTransforms).size).toBe(3);
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> SAUCE (pesto) -> TOPPING (no cheese step)
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /ジェノベーゼソース/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 14, 10);
    await paintSauceRing(page, 28, 18);
    await page.getByRole("button", { name: /次へ/ }).click();

    const tray = page.locator(".ingredient-tray");
    const shrimpChip = tray.getByRole("button", { name: /エビ/ }).first();
    await expect.soft(shrimpChip).toBeVisible();
    await shot(page, testInfo, "select");
    await expect.soft(shrimpChip.locator('svg[data-ingredient-visual="shrimp-curl"]')).toHaveCount(1);
    await expect.soft(shrimpChip.locator('svg[data-shrimp-placed="true"]')).toHaveCount(0);

    // PESTO_GAMBERI_REFERENCE positions.
    const put = async (name: RegExp, at: readonly [number, number][]) => {
      await tray.getByRole("button", { name }).first().click();
      for (const [x, y] of at) await tapDoughPercent(page, x, y);
    };
    await put(/トマト/, [[50, 24], [38, 79]]);
    await put(/にんにく/, [[73, 36], [22, 63]]);
    await put(/エビ/, [[76, 63], [25, 36], [58, 79]]);
    await shot(page, testInfo, "placed");

    const placed = page.locator(`.pizza-topping--shrimp ${shrimp}`);
    await expect.soft(placed).toHaveCount(3);
    await expect.soft(placed.first()).toHaveAttribute("data-shrimp-state", "raw");
    await expect.soft(placed.first().locator("g[data-shrimp]")).toHaveCount(2);
    const transforms = await placed.evaluateAll((svgs) => svgs.map((svg) => getComputedStyle(svg).transform));
    expect.soft(transforms.every((t) => t !== "none")).toBe(true);
    expect.soft(new Set(transforms).size).toBe(3);

    const fontRatio = () =>
      page
        .locator(".pizza-topping--shrimp .ingredient-piece-visual__emoji")
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / el.closest(".pizza-dough")!.getBoundingClientRect().width);

    // Tray chip stays the selection icon after placing.
    await expect.soft(shrimpChip.locator('svg[data-ingredient-visual="shrimp-curl"]')).toHaveCount(1);
    await expect.soft(shrimpChip.locator('svg[data-shrimp-placed="true"]')).toHaveCount(0);

    // The ingredients fixed in earlier cycles keep their placed drawings.
    await expect.soft(page.locator('.pizza-topping--fresh-tomato svg[data-fresh-tomato-placed="true"]')).toHaveCount(2);
    await expect.soft(page.locator(".pizza-topping--garlic svg g[data-garlic-slice]").first()).toBeVisible();

    // BAKE to the pesto-gamberi window (40-80) -> RESULT (no CUT step).
    await bakeToTarget(page, { start: 42, end: 78 });
    await page.waitForSelector(".result-panel");
    await shot(page, testInfo, "result");

    const result = page.locator(`.pizza-topping--shrimp ${shrimp}`);
    await expect.soft(result).toHaveCount(3);
    await expect.soft(result.first()).toHaveAttribute("data-shrimp-state", "cooked");

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect.soft(overflow).toBeLessThanOrEqual(0);
  });
});
