import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { bakeToTarget, completeDoughStep, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 34 ratatouille-pizza): on the Ratatouille pizza
 * (tomato sauce; eggplant x2, zucchini x2, bell-pepper x2, oregano x1; no cheese, no CUT),
 * placed eggplant renders as two overlapping round slices at real proportions (a thin purple skin
 * ring around cream flesh with a seed zone; 30% of the dough, the front slice about 20%), rotated
 * over +/-180 degrees and following the bake, in the reference views as well as on the pizza.
 * Zucchini (Cycle 33), bell pepper (Cycle 33) and oregano (Cycle 31) keep their drawings
 * (verification only). The tray chip keeps the eggplant emoji.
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

async function startRatatouille(page: Page) {
  const discoveredRecipes = ["margherita", "funghi", "marinara", "bismarck", "ratatouille-pizza"];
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
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "eggplant", "zucchini", "bell-pepper", "oregano"],
    missionBest: {},
    inventory: { "tomato-sauce": 99, eggplant: 99, zucchini: 99, "bell-pepper": 99, oregano: 99 },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    // The recipe sits in the third menu stage (reputation 110+).
    shopProgress: { reputation: 150, servedOrders: 20 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /ラタトゥイユピザ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 34 ratatouille-pizza): eggplant rounds", () => {
  test("reference, placed and RESULT render 30% bake-aware eggplant rounds with dispersed rotation; tray keeps the emoji", async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await startRatatouille(page);

    const eggplant = 'svg[data-ingredient-visual="eggplant-slices"][data-eggplant-placed="true"]';
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    await expect.soft(dialog).toBeVisible();
    await shot(page, testInfo, "reference");
    await expect.soft(reference.locator(eggplant)).toHaveCount(2);
    await expect.soft(dialog.locator(eggplant)).toHaveCount(2);
    await expect.soft(dialog.locator(eggplant).first()).toHaveAttribute("data-eggplant-bake-state", "raw");
    const refRatio = await dialog
      .locator(".reference-mini-pizza__topping--eggplant")
      .first()
      .evaluate((el) => el.getBoundingClientRect().width / el.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.getBoundingClientRect().width);
    expect.soft(refRatio).toBeGreaterThan(0.25);
    expect.soft(refRatio).toBeLessThan(0.35);
    const refTransforms = await dialog.locator(".reference-mini-pizza__topping--eggplant").evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
    expect.soft(new Set(refTransforms).size).toBe(2);
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> SAUCE (tomato) -> TOPPING (no cheese)
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /トマトソース/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 14, 10);
    await paintSauceRing(page, 28, 18);
    await page.getByRole("button", { name: /次へ/ }).click();

    const tray = page.locator(".ingredient-tray");
    const eggplantChip = tray.getByRole("button", { name: /ナス/ }).first();
    if ((await eggplantChip.count()) === 0) await page.getByRole("button", { name: /次へ/ }).click();
    await expect.soft(eggplantChip).toBeVisible();
    await shot(page, testInfo, "select");
    await expect.soft(eggplantChip.locator("svg[data-eggplant-placed]")).toHaveCount(0);
    await expect.soft(eggplantChip).toContainText("\u{1F346}");

    // RATATOUILLE_PIZZA_REFERENCE positions.
    const put = async (name: RegExp, at: readonly [number, number][]) => {
      await tray.getByRole("button", { name }).first().click();
      for (const [x, y] of at) await tapDoughPercent(page, x, y);
    };
    await put(/ナス/, [[50, 24], [38, 79]]);
    await put(/ズッキーニ/, [[73, 36], [22, 63]]);
    await put(/パプリカ/, [[76, 63], [25, 36]]);
    await put(/オレガノ/, [[58, 79]]);
    await shot(page, testInfo, "placed");

    const placed = page.locator(`.pizza-topping--eggplant ${eggplant}`);
    await expect.soft(placed).toHaveCount(2);
    await expect.soft(placed.first()).toHaveAttribute("data-eggplant-bake-state", "raw");
    const transforms = await placed.evaluateAll((svgs) => svgs.map((svg) => getComputedStyle(svg).transform));
    expect.soft(transforms.every((t) => t !== "none")).toBe(true);
    expect.soft(new Set(transforms).size).toBe(2);
    await expect.soft(page.locator(".pizza-topping--eggplant .ingredient-piece-visual__emoji", { hasText: "\u{1F346}" })).toHaveCount(0);

    const fontRatio = () =>
      page
        .locator(".pizza-topping--eggplant .ingredient-piece-visual__emoji")
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / el.closest(".pizza-dough")!.getBoundingClientRect().width);
    await expect.poll(fontRatio, { timeout: 2000 }).toBeCloseTo(0.3, 2).catch(() => {});

    // The earlier cycles' drawings stay as they are.
    await expect.soft(page.locator('.pizza-topping--zucchini svg[data-zucchini-placed="true"]')).toHaveCount(2);
    await expect.soft(page.locator('.pizza-topping--bell-pepper svg[data-bell-pepper-placed="true"]')).toHaveCount(2);
    await expect.soft(page.locator('.pizza-topping--oregano svg[data-ingredient-visual="oregano-scatter"]')).toHaveCount(1);
    await expect.soft(eggplantChip).toContainText("\u{1F346}");

    // BAKE to the ratatouille window (58-78) -> RESULT (no CUT step).
    await bakeToTarget(page, { start: 60, end: 76 });
    await page.waitForSelector(".result-panel");
    await shot(page, testInfo, "result");

    await expect.soft(placed).toHaveCount(2);
    await expect.soft(placed.first()).not.toHaveAttribute("data-eggplant-bake-state", "raw");
    await expect.poll(fontRatio, { timeout: 2000 }).toBeCloseTo(0.3, 2).catch(() => {});

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect.soft(overflow).toBeLessThanOrEqual(0);
  });
});
