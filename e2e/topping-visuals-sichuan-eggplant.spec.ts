import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { bakeToTarget, completeDoughStep, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 38 sichuan-eggplant-pizza): on the Sichuan eggplant pizza
 * (doubanjiang sauce; mozzarella x2 on the cheese step, eggplant x3, garlic x1, green-onion x2; no CUT),
 * placed green onion renders as a loose pinch of thinly sliced green onion -- small hollow slices about
 * 6-9 mm across on a 30 cm pizza, in a box 32% of the dough -- rotated over +/-180 degrees and following
 * the bake, in the reference views as well as on the pizza, instead of the selection icon's three big
 * thick-walled rings. Eggplant (Cycle 34) and garlic (Cycle 21) keep their drawings (verification only).
 * The tray chip keeps its selection art.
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

async function startSichuanEggplant(page: Page) {
  const discoveredRecipes = ["margherita", "funghi", "marinara", "bismarck", "sichuan-eggplant-pizza"];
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
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "doubanjiang", "eggplant", "garlic", "green-onion"],
    missionBest: {},
    inventory: { doubanjiang: 99, mozzarella: 99, eggplant: 99, garlic: 99, "green-onion": 99 },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    // The recipe sits in the fourth menu stage (reputation 210+).
    shopProgress: { reputation: 250, servedOrders: 30 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /四川風ナスピザ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 38 sichuan-eggplant-pizza): green onion", () => {
  test("reference, placed and RESULT render 32% bake-aware green onion slices with dispersed rotation; tray keeps its selection art", async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await startSichuanEggplant(page);

    const onion = 'svg[data-ingredient-visual="green-onion-slices"][data-green-onion-placed="true"]';
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    await expect(dialog).toBeVisible();
    await shot(page, testInfo, "reference");
    await expect(reference.locator(onion)).toHaveCount(2);
    await expect(dialog.locator(onion)).toHaveCount(2);
    await expect(dialog.locator(onion).first()).toHaveAttribute("data-green-onion-bake-state", "raw");
    await expect(dialog.locator(".ingredient-glyph--green-onion-slices")).toHaveCount(0);
    const refRatio = await dialog
      .locator(".reference-mini-pizza__topping--green-onion")
      .first()
      .evaluate((el) => (el as HTMLElement).offsetWidth / el.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth);
    expect(refRatio).toBeGreaterThan(0.27);
    expect(refRatio).toBeLessThan(0.37);
    const refTransforms = await dialog.locator(".reference-mini-pizza__topping--green-onion").evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
    expect(new Set(refTransforms).size).toBe(2);
    // the other toppings keep their drawings
    await expect(dialog.locator('svg[data-ingredient-visual="eggplant-slices"]')).toHaveCount(3);
    await expect(dialog.locator('svg[data-ingredient-visual="garlic-slices"]')).toHaveCount(1);
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> SAUCE (doubanjiang) -> CHEESE (mozzarella x2) -> TOPPING
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /豆板醤/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 14, 10);
    await paintSauceRing(page, 28, 18);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /モッツァレラ/ }).click();
    await tapDoughPercent(page, 50, 24);
    await tapDoughPercent(page, 38, 79);
    await page.getByRole("button", { name: /次へ/ }).click();

    const tray = page.locator(".ingredient-tray");
    const onionChip = tray.getByRole("button", { name: /青ねぎ/ }).first();
    await expect(onionChip).toBeVisible();
    await shot(page, testInfo, "select");
    await expect(onionChip.locator("svg[data-green-onion-placed]")).toHaveCount(0);
    await expect(onionChip.locator(".ingredient-glyph--green-onion-slices")).toHaveCount(1);

    // SICHUAN_EGGPLANT_PIZZA_REFERENCE positions.
    const put = async (name: RegExp, at: readonly [number, number][]) => {
      await tray.getByRole("button", { name }).first().click();
      for (const [x, y] of at) await tapDoughPercent(page, x, y);
    };
    await put(/(?:^|[^ぁ-んァ-ヶー一-龠])ナス(?![ァ-ヶー一-龠])/, [[73, 36], [22, 63], [50, 52]]);
    await put(/にんにく/, [[76, 63]]);
    await put(/青ねぎ/, [[58, 79], [25, 36]]);
    await shot(page, testInfo, "placed");

    const placed = page.locator(`.pizza-topping--green-onion ${onion}`);
    await expect(placed).toHaveCount(2);
    await expect(placed.first()).toHaveAttribute("data-green-onion-bake-state", "raw");
    const transforms = await placed.evaluateAll((svgs) => svgs.map((svg) => getComputedStyle(svg).transform));
    expect(transforms.every((t) => t !== "none")).toBe(true);
    expect(new Set(transforms).size).toBe(2);
    await expect(page.locator(".pizza-topping--green-onion .ingredient-glyph--green-onion-slices")).toHaveCount(0);

    const fontRatio = () =>
      page
        .locator(".pizza-topping--green-onion .ingredient-piece-visual__emoji")
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / el.closest(".pizza-dough")!.getBoundingClientRect().width);
    await expect.poll(fontRatio).toBeCloseTo(0.32, 2);

    // The other toppings keep their drawings; the tray chip keeps its selection art.
    await expect(page.locator('.pizza-topping--eggplant svg[data-ingredient-visual="eggplant-slices"]')).toHaveCount(3);
    await expect(page.locator('.pizza-topping--garlic svg[data-ingredient-visual="garlic-slices"]')).toHaveCount(1);
    await expect(onionChip.locator("svg[data-green-onion-placed]")).toHaveCount(0);

    // BAKE inside the sichuan-eggplant window (48-88) -> RESULT (no CUT step).
    await bakeToTarget(page, { start: 56, end: 78 });
    await page.waitForSelector(".result-panel");
    await shot(page, testInfo, "result");
    console.log("RESULT-TEXT " + JSON.stringify(await page.locator(".result-panel").innerText()));

    await expect(placed).toHaveCount(2);
    await expect(placed.first()).not.toHaveAttribute("data-green-onion-bake-state", "raw");
    await expect.poll(fontRatio).toBeCloseTo(0.32, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
