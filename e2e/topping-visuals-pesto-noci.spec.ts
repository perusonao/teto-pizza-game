import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { bakeToTarget, completeDoughStep, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 52 pesto-noci-pizza): on the Pesto Noci pizza
 * (pesto x1, honey x1, gorgonzola x2, walnut x3; no CUT), placed walnut renders as a loose pinch of
 * hand-broken walnut pieces (half / quarter / chunk, 28% of the dough), rotated over +/-180 degrees and
 * responsive to bakeHeat in reference views, on the pizza and on RESULT. The tray chip keeps the
 * existing selection icon (`walnut-kernel`).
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

async function startPestoNoci(page: Page) {
  const discoveredRecipes = ["margherita", "funghi", "marinara", "bismarck", "pesto-noci-pizza"];
  const owned = ["tomato-sauce", "mozzarella", "basil", "pesto", "honey", "gorgonzola", "walnut"];
  const save = {
    schemaVersion: 2,
    dex: discoveredRecipes.map((recipeId) => ({ recipeId, discovered: true, bestScore: 95, bestStars: 3, timesMade: 1 })),
    pitzBalance: 1000,
    ownedIngredientIds: owned,
    missionBest: {},
    inventory: Object.fromEntries(owned.map((id) => [id, 99])),
    starterGrantClaimedRecipeIds: discoveredRecipes,
    // Pesto Noci sits in stage 5 (reputation 340+).
    shopProgress: { reputation: 400, servedOrders: 50 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /ペスト・ノーチピザ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 52 pesto-noci-pizza): walnut", () => {
  test("reference, placed and RESULT render bake-aware walnut pieces (28%) with dispersed rotation; tray keeps selection art", async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await startPestoNoci(page);

    const walnutSvg = 'svg[data-ingredient-visual="walnut-kernel"][data-walnut-placed="true"]';

    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    await expect(dialog).toBeVisible();
    await shot(page, testInfo, "reference");

    await expect(reference.locator(walnutSvg)).toHaveCount(3);
    await expect(dialog.locator(walnutSvg)).toHaveCount(3);
    await expect(dialog.locator(walnutSvg).first()).toHaveAttribute("data-walnut-bake-state", "raw");

    const refRatio = await dialog
      .locator(".reference-mini-pizza__topping--walnut")
      .first()
      .evaluate((el) => (el as HTMLElement).offsetWidth / el.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth);
    expect(refRatio).toBeGreaterThan(0.23);
    expect(refRatio).toBeLessThan(0.33);

    const refTransforms = await dialog
      .locator(".reference-mini-pizza__topping--walnut")
      .evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
    expect(new Set(refTransforms).size).toBe(3);

    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> SAUCE (pesto, then honey) -> CHEESE (gorgonzola) -> TOPPING (walnut)
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /ジェノベーゼソース/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 14, 10);
    await paintSauceRing(page, 28, 18);
    await page.getByRole("button", { name: /はちみつ/ }).click();
    await paintSauceRing(page, 22, 12);
    await page.getByRole("button", { name: /次へ/ }).click();

    // PESTO_NOCI_PIZZA_REFERENCE gorgonzola positions.
    const tray = page.locator(".ingredient-tray");
    await tray.getByRole("button", { name: /ゴルゴンゾーラ/ }).first().click();
    await tapDoughPercent(page, 50, 24);
    await tapDoughPercent(page, 38, 79);
    await page.getByRole("button", { name: /次へ/ }).click();

    const walnutChip = tray.getByRole("button", { name: /くるみ/ }).first();
    await expect(walnutChip).toBeVisible();
    await shot(page, testInfo, "select");

    // The tray chip keeps its existing selection icon, not the placed drawing.
    await expect(walnutChip.locator("svg[data-walnut-placed]")).toHaveCount(0);
    await expect(walnutChip.locator('svg.ingredient-glyph--walnut-kernel[data-ingredient-visual="walnut-kernel"]')).toHaveCount(1);

    // PESTO_NOCI_PIZZA_REFERENCE walnut positions.
    await walnutChip.click();
    await tapDoughPercent(page, 73, 36);
    await tapDoughPercent(page, 58, 79);
    await tapDoughPercent(page, 76, 63);
    await page.waitForTimeout(350);
    await shot(page, testInfo, "placed");

    const placedWalnut = page.locator(`.pizza-topping--walnut ${walnutSvg}`);
    await expect(placedWalnut).toHaveCount(3);
    await expect(placedWalnut.first()).toHaveAttribute("data-walnut-bake-state", "raw");
    const transforms = await placedWalnut.evaluateAll((svgs) => svgs.map((svg) => getComputedStyle(svg).transform));
    expect(transforms.every((t) => t !== "none")).toBe(true);
    expect(new Set(transforms).size).toBe(3);

    const doughRatio = () =>
      page
        .locator(".pizza-topping--walnut .ingredient-piece-visual__emoji")
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / el.closest(".pizza-dough")!.getBoundingClientRect().width);
    await expect.poll(doughRatio).toBeCloseTo(0.28, 2);

    await expect(walnutChip.locator("svg[data-walnut-placed]")).toHaveCount(0);

    // BAKE inside the window (48-88) -> RESULT (no CUT step).
    await bakeToTarget(page, { start: 58, end: 78 });
    await page.waitForSelector(".result-panel");
    await shot(page, testInfo, "result");

    await expect(placedWalnut).toHaveCount(3);
    await expect(placedWalnut.first()).not.toHaveAttribute("data-walnut-bake-state", "raw");

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
