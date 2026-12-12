import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { bakeToTarget, completeDoughStep, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 36 veggie-supreme-pizza): on the Veggie Supreme pizza
 * (tomato sauce; mozzarella x2 on the cheese step, black-olive x1, fresh-tomato x1, mushroom x1,
 * onion x1, green-pepper x2; no CUT), placed green pepper renders as three thin hollow ring slices
 * of a Japanese green pepper (30% of the dough), rotated over +/-180 degrees and following the bake,
 * in the reference views as well as on the pizza, instead of the thick-walled selection rings at the
 * default glyph size. Black olive (Cycle 16), fresh tomato (Cycle 24), mushroom (PR #1000) and onion
 * (Cycle 9) keep their drawings (verification only). The tray chip keeps its selection art.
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

async function startVeggieSupreme(page: Page) {
  const discoveredRecipes = ["margherita", "funghi", "marinara", "bismarck", "veggie-supreme-pizza"];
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
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "mushroom", "black-olive", "fresh-tomato", "onion", "green-pepper"],
    missionBest: {},
    inventory: { "tomato-sauce": 99, mozzarella: 99, mushroom: 99, "black-olive": 99, "fresh-tomato": 99, onion: 99, "green-pepper": 99 },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    // The recipe sits in the third menu stage (reputation 110+).
    shopProgress: { reputation: 150, servedOrders: 20 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /ベジースプリームピザ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 36 veggie-supreme-pizza): green pepper", () => {
  test("reference, placed and RESULT render 30% bake-aware green pepper rings with dispersed rotation; tray keeps its selection art", async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await startVeggieSupreme(page);

    const pepper = 'svg[data-ingredient-visual="green-pepper-strips"][data-green-pepper-placed="true"]';
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    await expect(dialog).toBeVisible();
    await shot(page, testInfo, "reference");
    await expect(reference.locator(pepper)).toHaveCount(2);
    await expect(dialog.locator(pepper)).toHaveCount(2);
    await expect(dialog.locator(pepper).first()).toHaveAttribute("data-green-pepper-bake-state", "raw");
    await expect(dialog.locator(".ingredient-glyph--green-pepper-strips")).toHaveCount(0);
    const refRatio = await dialog
      .locator(".reference-mini-pizza__topping--green-pepper")
      .first()
      .evaluate((el) => (el as HTMLElement).offsetWidth / el.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth);
    expect(refRatio).toBeGreaterThan(0.25);
    expect(refRatio).toBeLessThan(0.35);
    const refTransforms = await dialog.locator(".reference-mini-pizza__topping--green-pepper").evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
    expect(new Set(refTransforms).size).toBe(2);
    // the other vegetables keep their drawings
    await expect(dialog.locator('svg[data-ingredient-visual="black-olive-rings"]')).toHaveCount(1);
    await expect(dialog.locator('svg[data-ingredient-visual="tomato-slice"]')).toHaveCount(1);
    await expect(dialog.locator('svg[data-ingredient-visual="mushroom-slices"]')).toHaveCount(1);
    await expect(dialog.locator('svg[data-ingredient-visual="onion-slices"]')).toHaveCount(1);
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
    await tapDoughPercent(page, 50, 52);
    await page.getByRole("button", { name: /次へ/ }).click();

    const tray = page.locator(".ingredient-tray");
    const pepperChip = tray.getByRole("button", { name: /ピーマン/ }).first();
    await expect(pepperChip).toBeVisible();
    await shot(page, testInfo, "select");
    await expect(pepperChip.locator("svg[data-green-pepper-placed]")).toHaveCount(0);
    await expect(pepperChip.locator(".ingredient-glyph--green-pepper-strips")).toHaveCount(1);

    // VEGGIE_SUPREME_PIZZA_REFERENCE positions.
    const put = async (name: RegExp, at: readonly [number, number][]) => {
      await tray.getByRole("button", { name }).first().click();
      for (const [x, y] of at) await tapDoughPercent(page, x, y);
    };
    await put(/ブラックオリーブ/, [[73, 36]]);
    await put(/トマト/, [[76, 63]]);
    await put(/マッシュルーム/, [[58, 79]]);
    await put(/たまねぎ/, [[38, 79]]);
    await put(/ピーマン/, [[22, 63], [25, 36]]);
    await shot(page, testInfo, "placed");

    const placed = page.locator(`.pizza-topping--green-pepper ${pepper}`);
    await expect(placed).toHaveCount(2);
    await expect(placed.first()).toHaveAttribute("data-green-pepper-bake-state", "raw");
    const transforms = await placed.evaluateAll((svgs) => svgs.map((svg) => getComputedStyle(svg).transform));
    expect(transforms.every((t) => t !== "none")).toBe(true);
    expect(new Set(transforms).size).toBe(2);
    await expect(page.locator(".pizza-topping--green-pepper .ingredient-glyph--green-pepper-strips")).toHaveCount(0);

    const fontRatio = () =>
      page
        .locator(".pizza-topping--green-pepper .ingredient-piece-visual__emoji")
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / el.closest(".pizza-dough")!.getBoundingClientRect().width);
    await expect.poll(fontRatio).toBeCloseTo(0.3, 2);

    // The other vegetables keep their drawings; the tray chip keeps its selection art.
    await expect(page.locator('.pizza-topping--black-olive svg[data-ingredient-visual="black-olive-rings"]')).toHaveCount(1);
    await expect(page.locator('.pizza-topping--fresh-tomato svg[data-ingredient-visual="tomato-slice"]')).toHaveCount(1);
    await expect(page.locator('.pizza-topping--mushroom svg[data-ingredient-visual="mushroom-slices"]')).toHaveCount(1);
    await expect(page.locator('.pizza-topping--onion svg[data-ingredient-visual="onion-slices"]')).toHaveCount(1);
    await expect(pepperChip.locator("svg[data-green-pepper-placed]")).toHaveCount(0);

    // BAKE inside the veggie-supreme window (40-80) -> RESULT (no CUT step).
    await bakeToTarget(page, { start: 52, end: 68 });
    await page.waitForSelector(".result-panel");
    await page.waitForTimeout(600);
    await shot(page, testInfo, "result");
    console.log("RESULT-TEXT " + JSON.stringify(await page.locator(".result-panel").innerText()));

    await expect(placed).toHaveCount(2);
    await expect(placed.first()).not.toHaveAttribute("data-green-pepper-bake-state", "raw");
    await expect.poll(fontRatio).toBeCloseTo(0.3, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
