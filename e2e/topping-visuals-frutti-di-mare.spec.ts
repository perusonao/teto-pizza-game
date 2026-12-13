import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { bakeToTarget, completeDoughStep, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 46 frutti-di-mare): on Frutti di Mare (tomato sauce; no cheese;
 * clam x2, mussel x2, shrimp x2, squid x2; no CUT), placed squid renders as two overlapping plump hollow
 * calamari rings in a box 28% of the dough -- rotated over +/-180 degrees and following the bake, in the
 * reference views as well as on the pizza, instead of the pink octopus emoji. Clam (Cycle 30) and shrimp
 * (Cycle 28) keep their placed drawings; mussel is untouched (Cycle 45 #1195). The tray chip keeps its
 * selection art (the emoji).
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

async function startFruttiDiMare(page: Page) {
  const discoveredRecipes = ["margherita", "funghi", "marinara", "bismarck", "frutti-di-mare"];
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
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "clam", "mussel", "shrimp", "squid"],
    missionBest: {},
    inventory: { clam: 99, mussel: 99, shrimp: 99, squid: 99 },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    // The recipe sits in the fourth menu stage (reputation 210+).
    shopProgress: { reputation: 250, servedOrders: 30 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /フルッティディマーレ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 46 frutti-di-mare): squid", () => {
  test("reference, placed and RESULT render 28% bake-aware squid rings with dispersed rotation; tray keeps its selection art", async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await startFruttiDiMare(page);

    const squid = 'svg[data-ingredient-visual="squid-rings"][data-squid-placed="true"]';
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    await expect(dialog).toBeVisible();
    await shot(page, testInfo, "reference");
    await expect(reference.locator(squid)).toHaveCount(2);
    await expect(dialog.locator(squid)).toHaveCount(2);
    await expect(dialog.locator(squid).first()).toHaveAttribute("data-squid-bake-state", "raw");
    const refRatio = await dialog
      .locator(".reference-mini-pizza__topping--squid")
      .first()
      .evaluate((el) => (el as HTMLElement).offsetWidth / el.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth);
    expect(refRatio).toBeGreaterThan(0.24);
    expect(refRatio).toBeLessThan(0.32);
    const refTransforms = await dialog.locator(".reference-mini-pizza__topping--squid").evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
    expect(new Set(refTransforms).size).toBe(2);
    // Other seafood toppings keep their placed drawings.
    await expect(dialog.locator('svg[data-clam-placed="true"]')).toHaveCount(2);
    await expect(dialog.locator('svg[data-shrimp-placed="true"]')).toHaveCount(2);
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> SAUCE (tomato-sauce) -> TOPPING (no cheese step)
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /トマトソース/ }).first().click();
    await paintSauceRing(page, 25, 16);
    await page.getByRole("button", { name: /次へ/ }).click();

    const tray = page.locator(".ingredient-tray");
    const squidChip = tray.getByRole("button", { name: /イカ/ }).first();
    await expect(squidChip).toBeVisible();
    await shot(page, testInfo, "select");
    await expect(squidChip.locator("svg[data-squid-placed]")).toHaveCount(0);

    // FRUTTI_DI_MARE_REFERENCE positions.
    const put = async (name: RegExp, at: readonly [number, number][]) => {
      await tray.getByRole("button", { name }).first().click();
      for (const [x, y] of at) await tapDoughPercent(page, x, y);
    };
    await put(/あさり/, [[50, 24], [38, 79]]);
    await put(/ムール貝/, [[73, 36], [22, 63]]);
    await put(/エビ/, [[76, 63], [25, 36]]);
    await put(/イカ/, [[58, 79], [50, 52]]);
    await page.waitForTimeout(450);
    await shot(page, testInfo, "placed");

    const placed = page.locator(`.pizza-topping--squid ${squid}`);
    await expect(placed).toHaveCount(2);
    await expect(placed.first()).toHaveAttribute("data-squid-bake-state", "raw");
    const transforms = await placed.evaluateAll((svgs) => svgs.map((svg) => getComputedStyle(svg).transform));
    expect(transforms.every((t) => t !== "none")).toBe(true);
    expect(new Set(transforms).size).toBe(2);

    const fontRatio = () =>
      page
        .locator(".pizza-topping--squid .ingredient-piece-visual__emoji")
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / el.closest(".pizza-dough")!.getBoundingClientRect().width);
    await expect.poll(fontRatio).toBeCloseTo(0.28, 2);

    // The tray chip keeps its selection art.
    await expect(squidChip.locator("svg[data-squid-placed]")).toHaveCount(0);

    // BAKE inside the Frutti di Mare window (48-88) -> RESULT (no CUT step).
    await bakeToTarget(page, { start: 58, end: 78 });
    await page.waitForSelector(".result-panel");
    await shot(page, testInfo, "result");

    await expect(placed).toHaveCount(2);
    await expect(placed.first()).not.toHaveAttribute("data-squid-bake-state", "raw");
    await expect.poll(fontRatio).toBeCloseTo(0.28, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
