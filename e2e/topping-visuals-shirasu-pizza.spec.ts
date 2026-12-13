import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { bakeToTarget, completeDoughStep, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 42 shirasu-pizza): on the Shirasu pizza (no sauce; mozzarella x2 on the
 * cheese step, lemon x2, shiso x1, whitebait x3; no CUT), placed lemon renders as two thin slices -- a whole wheel and
 * a half wheel, in a box 30% of the dough -- rotated over +/-180 degrees and following the bake, in the reference views
 * as well as on the pizza, instead of the whole-lemon emoji. Shiso and whitebait keep their drawings (verification
 * only). The tray chip keeps its selection art (the emoji).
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

async function startShirasu(page: Page) {
  const discoveredRecipes = ["margherita", "funghi", "marinara", "bismarck", "shirasu-pizza"];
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
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "lemon", "shiso", "whitebait"],
    missionBest: {},
    inventory: { lemon: 99, shiso: 99, whitebait: 99 },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    // The recipe sits in the fourth menu stage (reputation 210+).
    shopProgress: { reputation: 250, servedOrders: 30 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /しらすピザ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 42 shirasu-pizza): lemon", () => {
  test("reference, placed and RESULT render 30% bake-aware lemon slices with dispersed rotation; tray keeps its selection art", async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await startShirasu(page);

    const lemon = 'svg[data-ingredient-visual="lemon-slices"][data-lemon-placed="true"]';
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    await expect(dialog).toBeVisible();
    await shot(page, testInfo, "reference");
    await expect(reference.locator(lemon)).toHaveCount(2);
    await expect(dialog.locator(lemon)).toHaveCount(2);
    await expect(dialog.locator(lemon).first()).toHaveAttribute("data-lemon-bake-state", "raw");
    const refRatio = await dialog
      .locator(".reference-mini-pizza__topping--lemon")
      .first()
      .evaluate((el) => (el as HTMLElement).offsetWidth / el.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth);
    expect(refRatio).toBeGreaterThan(0.25);
    expect(refRatio).toBeLessThan(0.35);
    const refTransforms = await dialog.locator(".reference-mini-pizza__topping--lemon").evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
    expect(new Set(refTransforms).size).toBe(2);
    // the other toppings keep their drawings
    await expect(dialog.locator('svg[data-ingredient-visual="whitebait-school"]')).not.toHaveCount(0);
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> CHEESE (mozzarella x2; no sauce) -> TOPPING
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /モッツァレラ/ }).first().click();
    await tapDoughPercent(page, 50, 24);
    await tapDoughPercent(page, 38, 79);
    await page.getByRole("button", { name: /次へ/ }).click();

    const tray = page.locator(".ingredient-tray");
    const lemonChip = tray.getByRole("button", { name: /レモン/ }).first();
    await expect(lemonChip).toBeVisible();
    await shot(page, testInfo, "select");
    await expect(lemonChip.locator("svg[data-lemon-placed]")).toHaveCount(0);

    // SHIRASU_PIZZA_REFERENCE positions.
    const put = async (name: RegExp, at: readonly [number, number][]) => {
      await tray.getByRole("button", { name }).first().click();
      for (const [x, y] of at) await tapDoughPercent(page, x, y);
    };
    await put(/レモン/, [[73, 36], [22, 63]]);
    await put(/大葉/, [[76, 63]]);
    await put(/しらす/, [[58, 79], [25, 36], [50, 52]]);
    await shot(page, testInfo, "placed");

    const placed = page.locator(`.pizza-topping--lemon ${lemon}`);
    await expect(placed).toHaveCount(2);
    await expect(placed.first()).toHaveAttribute("data-lemon-bake-state", "raw");
    const transforms = await placed.evaluateAll((svgs) => svgs.map((svg) => getComputedStyle(svg).transform));
    expect(transforms.every((t) => t !== "none")).toBe(true);
    expect(new Set(transforms).size).toBe(2);

    const fontRatio = () =>
      page
        .locator(".pizza-topping--lemon .ingredient-piece-visual__emoji")
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / el.closest(".pizza-dough")!.getBoundingClientRect().width);
    await expect.poll(fontRatio).toBeCloseTo(0.3, 2);

    // The tray chip keeps its selection art.
    await expect(lemonChip.locator("svg[data-lemon-placed]")).toHaveCount(0);

    // BAKE inside the Shirasu window (48-88) -> RESULT (no CUT step).
    await bakeToTarget(page, { start: 58, end: 78 });
    await page.waitForSelector(".result-panel");
    await shot(page, testInfo, "result");

    await expect(placed).toHaveCount(2);
    await expect(placed.first()).not.toHaveAttribute("data-lemon-bake-state", "raw");
    await expect.poll(fontRatio).toBeCloseTo(0.3, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
