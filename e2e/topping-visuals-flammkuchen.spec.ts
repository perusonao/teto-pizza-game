import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { bakeToTarget, completeDoughStep, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 37 flammkuchen): on the tarte flambée (fromage-blanc
 * sauce; onion x3, bacon x3; no cheese, no CUT), the bacon follows the Alsatian tart as it is made:
 * short batons of smoked bacon (lardons), not the wavy tanzaku strips the other recipes use. Placed
 * bacon renders as a loose scatter of lardons in the bacon's 27% box, rotated over +/-180 degrees and
 * following the bake, across reference, PREPARE and RESULT. The onion (Cycle 9) and the sauce keep
 * their drawings (verification only). The tray chip keeps the selection art. Other recipes keep the
 * bacon strips.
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

async function startFlammkuchen(page: Page) {
  const discoveredRecipes = ["margherita", "funghi", "marinara", "bismarck", "flammkuchen"];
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
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "fromage-blanc-sauce", "onion", "bacon"],
    missionBest: {},
    inventory: { "fromage-blanc-sauce": 99, onion: 99, bacon: 99 },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    // The recipe sits in the fourth menu stage (reputation 210+).
    shopProgress: { reputation: 250, servedOrders: 30 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /タルトフランベ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 37 flammkuchen): bacon lardons", () => {
  test("reference, placed and RESULT render 27% bake-aware lardons with dispersed rotation; tray keeps its selection art", async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await startFlammkuchen(page);

    const lardons = 'svg[data-ingredient-visual="bacon-strips"][data-bacon-lardons="true"]';
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    await expect(dialog).toBeVisible();
    await shot(page, testInfo, "reference");
    await expect(reference.locator(lardons)).toHaveCount(3);
    await expect(dialog.locator(lardons)).toHaveCount(3);
    await expect(dialog.locator(lardons).first()).toHaveAttribute("data-bacon-bake-state", "raw");
    await expect(dialog.locator("[data-bacon-strip]")).toHaveCount(0);
    const refRatio = await dialog
      .locator(".reference-mini-pizza__topping--bacon")
      .first()
      .evaluate((el) => (el as HTMLElement).offsetWidth / el.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth);
    expect(refRatio).toBeGreaterThan(0.22);
    expect(refRatio).toBeLessThan(0.32);
    const refTransforms = await dialog.locator(".reference-mini-pizza__topping--bacon").evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
    expect(new Set(refTransforms).size).toBe(3);
    // The onion keeps its drawing.
    await expect(dialog.locator('svg[data-ingredient-visual="onion-slices"]')).toHaveCount(3);
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> SAUCE (fromage blanc) -> TOPPING (no cheese)
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /フロマージュブランソース/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 14, 10);
    await paintSauceRing(page, 28, 18);
    await page.getByRole("button", { name: /次へ/ }).click();

    const tray = page.locator(".ingredient-tray");
    const baconChip = tray.getByRole("button", { name: /ベーコン/ }).first();
    if ((await baconChip.count()) === 0) await page.getByRole("button", { name: /次へ/ }).click();
    await expect(baconChip).toBeVisible();
    await shot(page, testInfo, "select");
    await expect(baconChip.locator("svg[data-bacon-lardons]")).toHaveCount(0);

    // FLAMMKUCHEN_REFERENCE positions.
    const put = async (name: RegExp, at: readonly [number, number][]) => {
      await tray.getByRole("button", { name }).first().click();
      for (const [x, y] of at) await tapDoughPercent(page, x, y);
    };
    await put(/たまねぎ/, [[50, 24], [38, 79], [76, 63]]);
    await put(/ベーコン/, [[73, 36], [22, 63], [58, 79]]);
    await shot(page, testInfo, "placed");

    const placed = page.locator(`.pizza-topping--bacon ${lardons}`);
    await expect(placed).toHaveCount(3);
    await expect(placed.first()).toHaveAttribute("data-bacon-bake-state", "raw");
    const transforms = await placed.evaluateAll((svgs) => svgs.map((svg) => getComputedStyle(svg).transform));
    expect(transforms.every((t) => t !== "none")).toBe(true);
    expect(new Set(transforms).size).toBe(3);
    await expect(page.locator(".pizza-topping--bacon [data-bacon-strip]")).toHaveCount(0);

    const fontRatio = () =>
      page
        .locator(".pizza-topping--bacon .ingredient-piece-visual__emoji")
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / el.closest(".pizza-dough")!.getBoundingClientRect().width);
    await expect.poll(fontRatio).toBeCloseTo(0.27, 2);

    // The onion keeps its drawing; the tray chip keeps its selection art.
    await expect(page.locator('.pizza-topping--onion svg[data-ingredient-visual="onion-slices"]')).toHaveCount(3);
    await expect(baconChip.locator("svg[data-bacon-lardons]")).toHaveCount(0);

    // BAKE inside the flammkuchen window (48-88) -> RESULT (no CUT step).
    await bakeToTarget(page, { start: 54, end: 82 });
    await page.waitForSelector(".result-panel");
    await shot(page, testInfo, "result");

    await expect(placed).toHaveCount(3);
    await expect(placed.first()).not.toHaveAttribute("data-bacon-bake-state", "raw");
    await expect.poll(fontRatio).toBeCloseTo(0.27, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
