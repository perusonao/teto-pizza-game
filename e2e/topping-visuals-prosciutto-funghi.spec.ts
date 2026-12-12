import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { bakeToTarget, completeDoughStep, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 35 prosciutto-funghi): on the Prosciutto e Funghi pizza
 * (tomato sauce; mozzarella x2 on the cheese step, mushroom x2, prosciutto-crudo x3; no CUT),
 * placed prosciutto crudo renders as a loosely folded, paper-thin slice of cured ham (deep rose
 * lean with a creamy fat ribbon; 32% of the dough), rotated over +/-180 degrees and following the
 * bake, in the reference views as well as on the pizza, instead of the pink-swirl fish-cake emoji.
 * Mushroom (PR #1000) keeps its drawing (verification only). The tray chip keeps its selection art.
 *
 * Screenshots: attached to the Playwright report on CI; HV_SCREENSHOT_DIR also writes PNGs locally.
 */

const SWIRL_EMOJI = "\u{1F365}";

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

async function startProsciuttoFunghi(page: Page) {
  const discoveredRecipes = ["margherita", "funghi", "marinara", "bismarck", "prosciutto-funghi"];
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
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "mushroom", "prosciutto-crudo"],
    missionBest: {},
    inventory: { "tomato-sauce": 99, mozzarella: 99, mushroom: 99, "prosciutto-crudo": 99 },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    // The recipe sits in the third menu stage (reputation 110+).
    shopProgress: { reputation: 150, servedOrders: 20 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /プロシュットフンギ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 35 prosciutto-funghi): prosciutto crudo", () => {
  test("reference, placed and RESULT render a 32% bake-aware folded prosciutto slice with dispersed rotation; tray keeps its selection art", async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await startProsciuttoFunghi(page);

    const prosciutto = 'svg[data-ingredient-visual="prosciutto-folds"][data-prosciutto-placed="true"]';
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    await expect(dialog).toBeVisible();
    await shot(page, testInfo, "reference");
    await expect(reference.locator(prosciutto)).toHaveCount(3);
    await expect(dialog.locator(prosciutto)).toHaveCount(3);
    await expect(dialog.locator(prosciutto).first()).toHaveAttribute("data-prosciutto-bake-state", "raw");
    await expect(dialog).not.toContainText(SWIRL_EMOJI);
    const refRatio = await dialog
      .locator(".reference-mini-pizza__topping--prosciutto-crudo")
      .first()
      .evaluate((el) => (el as HTMLElement).offsetWidth / el.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth);
    expect(refRatio).toBeGreaterThan(0.27);
    expect(refRatio).toBeLessThan(0.37);
    const refTransforms = await dialog.locator(".reference-mini-pizza__topping--prosciutto-crudo").evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
    expect(new Set(refTransforms).size).toBe(3);
    await expect(dialog.locator('svg[data-ingredient-visual="mushroom-slices"]')).toHaveCount(2);
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> SAUCE (tomato) -> CHEESE (mozzarella x2) -> TOPPING
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /トマトソース/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 14, 10);
    await paintSauceRing(page, 28, 18);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /モッツァレラ/ }).click();
    await tapDoughPercent(page, 50, 24);
    await tapDoughPercent(page, 38, 79);
    await page.getByRole("button", { name: /次へ/ }).click();

    const tray = page.locator(".ingredient-tray");
    const prosciuttoChip = tray.getByRole("button", { name: /生ハム/ }).first();
    await expect(prosciuttoChip).toBeVisible();
    await shot(page, testInfo, "select");
    await expect(prosciuttoChip.locator("svg[data-prosciutto-placed]")).toHaveCount(0);

    // PROSCIUTTO_FUNGHI_REFERENCE positions.
    const put = async (name: RegExp, at: readonly [number, number][]) => {
      await tray.getByRole("button", { name }).first().click();
      for (const [x, y] of at) await tapDoughPercent(page, x, y);
    };
    await put(/マッシュルーム/, [[73, 36], [22, 63]]);
    await put(/生ハム/, [[76, 63], [25, 36], [58, 79]]);
    await shot(page, testInfo, "placed");

    const placed = page.locator(`.pizza-topping--prosciutto-crudo ${prosciutto}`);
    await expect(placed).toHaveCount(3);
    await expect(placed.first()).toHaveAttribute("data-prosciutto-bake-state", "raw");
    const transforms = await placed.evaluateAll((svgs) => svgs.map((svg) => getComputedStyle(svg).transform));
    expect(transforms.every((t) => t !== "none")).toBe(true);
    expect(new Set(transforms).size).toBe(3);
    await expect(page.locator(".pizza-topping--prosciutto-crudo .ingredient-piece-visual__emoji", { hasText: SWIRL_EMOJI })).toHaveCount(0);

    const fontRatio = () =>
      page
        .locator(".pizza-topping--prosciutto-crudo .ingredient-piece-visual__emoji")
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / el.closest(".pizza-dough")!.getBoundingClientRect().width);
    await expect.poll(fontRatio).toBeCloseTo(0.32, 2);

    // The mushroom drawing (PR #1000) stays as it is; the tray chip keeps its selection art.
    await expect(page.locator('.pizza-topping--mushroom svg[data-ingredient-visual="mushroom-slices"]')).toHaveCount(2);
    await expect(prosciuttoChip.locator("svg[data-prosciutto-placed]")).toHaveCount(0);

    // BAKE inside the prosciutto-funghi window (48-88) -> RESULT (no CUT step).
    await bakeToTarget(page, { start: 60, end: 76 });
    await page.waitForSelector(".result-panel");
    await page.waitForTimeout(600);
    await shot(page, testInfo, "result");
    console.log("RESULT-TEXT " + JSON.stringify(await page.locator(".result-panel").innerText()));

    await expect(placed).toHaveCount(3);
    await expect(placed.first()).not.toHaveAttribute("data-prosciutto-bake-state", "raw");
    await expect.poll(fontRatio).toBeCloseTo(0.32, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
