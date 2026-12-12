import { mkdirSync } from "node:fs";
import { test, expect as baseExpect, type Page, type TestInfo } from "@playwright/test";

// Temporary before-capture copy: soft assertions so every screenshot is still taken on main.
const expect = baseExpect.configure({ soft: true, timeout: 3000 });
import { bakeToTarget, completeDoughStep, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 30 vongole): on the Vongole pizza (olive-oil sauce; clam x3,
 * garlic x2, parsley x2; no cheese, no CUT), placed clams render as two asari opened in the half shell
 * scaled to 28% of the dough diameter, and placed parsley as a 34% pinch of chopped flat-leaf parsley,
 * across reference, PREPARE and RESULT, both following the bake. Garlic keeps its earlier placed
 * drawing (verification only). The tray chips keep the selection art (closed clam-valve icon, parsley
 * emoji).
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

async function startVongole(page: Page) {
  const discoveredRecipes = ["margherita", "funghi", "marinara", "bismarck", "vongole"];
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
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "olive-oil", "clam", "garlic", "parsley"],
    missionBest: {},
    inventory: { "olive-oil": 99, clam: 99, garlic: 99, parsley: 99 },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    // The recipe sits in the third menu stage (reputation 110+).
    shopProgress: { reputation: 150, servedOrders: 20 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /ヴォンゴレピザ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 30 vongole): clam and parsley placed visuals", () => {
  test("reference, placed and RESULT render 28% half-shell clams and a 34% parsley pinch; tray keeps the selection art", async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await startVongole(page);

    const clam = 'svg[data-ingredient-visual="clam-valve"][data-clam-placed="true"]';
    const parsley = 'svg[data-ingredient-visual="parsley-scatter"][data-parsley-placed="true"]';
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    await expect(dialog).toBeVisible();
    await shot(page, testInfo, "reference");
    await expect(reference.locator(clam)).toHaveCount(3);
    await expect(reference.locator(parsley)).toHaveCount(2);
    await expect(dialog.locator(clam)).toHaveCount(3);
    await expect(dialog.locator(parsley)).toHaveCount(2);
    await expect(dialog.locator(clam).first()).toHaveAttribute("data-clam-state", "raw");
    const refTransforms = await dialog
      .locator(".reference-mini-pizza__topping--clam")
      .evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
    expect(new Set(refTransforms).size).toBe(3);
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> SAUCE (olive-oil) -> TOPPING (no cheese step)
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /オリーブオイル/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 14, 10);
    await paintSauceRing(page, 28, 18);
    await page.getByRole("button", { name: /次へ/ }).click();

    const tray = page.locator(".ingredient-tray");
    const clamChip = tray.getByRole("button", { name: /あさり/ }).first();
    const parsleyChip = tray.getByRole("button", { name: /パセリ/ }).first();
    await expect(clamChip).toBeVisible();
    await shot(page, testInfo, "select");
    await expect(clamChip.locator('svg[data-ingredient-visual="clam-valve"]')).toHaveCount(1);
    await expect(clamChip.locator('svg[data-clam-placed="true"]')).toHaveCount(0);
    await expect(parsleyChip.locator('svg[data-parsley-placed="true"]')).toHaveCount(0);

    // VONGOLE_REFERENCE positions.
    const put = async (name: RegExp, at: readonly [number, number][]) => {
      await tray.getByRole("button", { name }).first().click();
      for (const [x, y] of at) await tapDoughPercent(page, x, y);
    };
    await put(/あさり/, [[50, 24], [38, 79], [58, 79]]);
    await put(/にんにく/, [[73, 36], [22, 63]]);
    await put(/パセリ/, [[76, 63], [25, 36]]);
    await shot(page, testInfo, "placed");

    const placedClams = page.locator(`.pizza-topping--clam ${clam}`);
    await expect(placedClams).toHaveCount(3);
    await expect(placedClams.first()).toHaveAttribute("data-clam-state", "raw");
    await expect(placedClams.first().locator("g[data-clam]")).toHaveCount(2);
    const clamTransforms = await placedClams.evaluateAll((svgs) => svgs.map((svg) => getComputedStyle(svg).transform));
    expect(clamTransforms.every((t) => t !== "none")).toBe(true);
    expect(new Set(clamTransforms).size).toBe(3);

    const placedParsley = page.locator(`.pizza-topping--parsley ${parsley}`);
    await expect(placedParsley).toHaveCount(2);
    await expect(placedParsley.first()).toHaveAttribute("data-parsley-state", "raw");
    await expect(page.locator(".pizza-topping--parsley")).not.toContainText("☘");
    const parsleyTransforms = await placedParsley.evaluateAll((svgs) => svgs.map((svg) => getComputedStyle(svg).transform));
    expect(new Set(parsleyTransforms).size).toBe(2);

    const fontRatio = (id: string) => () =>
      page
        .locator(`.pizza-topping--${id} .ingredient-piece-visual__emoji`)
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / el.closest(".pizza-dough")!.getBoundingClientRect().width);
    await expect.poll(fontRatio("clam")).toBeCloseTo(0.28, 2);
    await expect.poll(fontRatio("parsley")).toBeCloseTo(0.34, 2);

    // Tray chips stay the selection art after placing.
    await expect(clamChip.locator('svg[data-ingredient-visual="clam-valve"]')).toHaveCount(1);
    await expect(clamChip.locator('svg[data-clam-placed="true"]')).toHaveCount(0);
    await expect(parsleyChip.locator('svg[data-parsley-placed="true"]')).toHaveCount(0);

    // The garlic fixed in earlier cycles keeps its placed drawing.
    await expect(page.locator(".pizza-topping--garlic svg g[data-garlic-slice]").first()).toBeVisible();

    // BAKE to the vongole window (52-92) -> RESULT (no CUT step).
    await bakeToTarget(page, { start: 54, end: 90 });
    await page.waitForSelector(".result-panel");
    await shot(page, testInfo, "result");

    const resultClams = page.locator(`.pizza-topping--clam ${clam}`);
    await expect(resultClams).toHaveCount(3);
    await expect(resultClams.first()).toHaveAttribute("data-clam-state", "cooked");
    const resultParsley = page.locator(`.pizza-topping--parsley ${parsley}`);
    await expect(resultParsley).toHaveCount(2);
    await expect(resultParsley.first()).toHaveAttribute("data-parsley-state", "cooked");
    await expect.poll(fontRatio("clam")).toBeCloseTo(0.28, 2);
    await expect.poll(fontRatio("parsley")).toBeCloseTo(0.34, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
