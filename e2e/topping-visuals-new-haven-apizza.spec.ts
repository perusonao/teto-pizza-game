import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { bakeToTarget, completeDoughStep, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 32 new-haven-apizza): on the New Haven apizza (olive-oil
 * sauce; parmigiano x2 on the cheese step, clam x3, garlic x2; no CUT), the clams and garlic follow
 * the white clam pie as it is made in New Haven: freshly shucked littleneck clams (no shell) and
 * minced garlic. Placed clams render as shucked clam meats (28% of the dough, like the half-shell
 * clams of Cycle 30) and placed garlic as a 23% pinch of minced garlic, across reference, PREPARE
 * and RESULT, both following the bake. Parmigiano (#825 sprinkle) and the olive oil keep their
 * drawings (verification only). The tray chips keep the selection art (closed clam-valve icon, garlic
 * emoji). Other recipes keep the half-shell clams and the garlic slices.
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

async function startNewHaven(page: Page) {
  const discoveredRecipes = ["margherita", "funghi", "marinara", "bismarck", "new-haven-apizza"];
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
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "olive-oil", "parmigiano", "clam", "garlic"],
    missionBest: {},
    inventory: { "olive-oil": 99, parmigiano: 99, clam: 99, garlic: 99 },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    // The recipe sits in the third menu stage (reputation 110+).
    shopProgress: { reputation: 150, servedOrders: 20 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /ニューヘイブンアピッツァ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 32 new-haven-apizza): shucked clams and minced garlic", () => {
  test("reference, placed and RESULT render 28% shucked clams and a 23% minced garlic pinch; tray keeps the selection art", async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await startNewHaven(page);

    const clam = 'svg[data-ingredient-visual="clam-valve"][data-clam-shucked="true"]';
    const garlic = 'svg[data-ingredient-visual="garlic-minced"]';
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    await expect(dialog).toBeVisible();
    await shot(page, testInfo, "reference");
    await expect.soft(reference.locator(clam)).toHaveCount(3);
    await expect.soft(reference.locator(garlic)).toHaveCount(2);
    await expect.soft(dialog.locator(clam)).toHaveCount(3);
    await expect.soft(dialog.locator(garlic)).toHaveCount(2);
    await expect.soft(dialog.locator(clam).first()).toHaveAttribute("data-clam-state", "raw");
    await expect.soft(dialog.locator('svg[data-clam-placed="true"]')).toHaveCount(0);
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> SAUCE (olive-oil) -> CHEESE (parmigiano) -> TOPPING
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /オリーブオイル/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 14, 10);
    await paintSauceRing(page, 28, 18);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /パルミジャーノ/ }).click();
    await tapDoughPercent(page, 50, 24);
    await tapDoughPercent(page, 38, 79);
    await page.getByRole("button", { name: /次へ/ }).click();

    const tray = page.locator(".ingredient-tray");
    const clamChip = tray.getByRole("button", { name: /あさり/ }).first();
    const garlicChip = tray.getByRole("button", { name: /にんにく/ }).first();
    await expect(clamChip).toBeVisible();
    await shot(page, testInfo, "select");
    await expect.soft(clamChip.locator('svg[data-ingredient-visual="clam-valve"]')).toHaveCount(1);
    await expect.soft(clamChip.locator('svg[data-clam-shucked="true"]')).toHaveCount(0);
    await expect.soft(garlicChip.locator(garlic)).toHaveCount(0);

    // NEW_HAVEN_APIZZA_REFERENCE positions.
    const put = async (name: RegExp, at: readonly [number, number][]) => {
      await tray.getByRole("button", { name }).first().click();
      for (const [x, y] of at) await tapDoughPercent(page, x, y);
    };
    await put(/あさり/, [[73, 36], [22, 63], [58, 79]]);
    await put(/にんにく/, [[76, 63], [25, 36]]);
    await shot(page, testInfo, "placed");

    const placedClams = page.locator(`.pizza-topping--clam ${clam}`);
    await expect.soft(placedClams).toHaveCount(3);
    await expect.soft(placedClams.first()).toHaveAttribute("data-clam-state", "raw");
    await expect.soft(page.locator('.pizza-topping--clam svg[data-clam-placed="true"]')).toHaveCount(0);
    const clamTransforms = await placedClams.evaluateAll((svgs) => svgs.map((svg) => getComputedStyle(svg).transform));
    expect.soft(clamTransforms.every((t) => t !== "none")).toBe(true);
    expect.soft(new Set(clamTransforms).size).toBe(3);

    const placedGarlic = page.locator(`.pizza-topping--garlic ${garlic}`);
    await expect.soft(placedGarlic).toHaveCount(2);
    await expect.soft(placedGarlic.first()).toHaveAttribute("data-garlic-bake-state", "raw");
    await expect.soft(page.locator(".pizza-topping--garlic svg g[data-garlic-slice]")).toHaveCount(0);

    const fontRatio = (id: string) => () =>
      page
        .locator(`.pizza-topping--${id} .ingredient-piece-visual__emoji`)
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / el.closest(".pizza-dough")!.getBoundingClientRect().width);
    await expect.poll(fontRatio("clam")).toBeCloseTo(0.28, 2);
    await expect.poll(fontRatio("garlic")).toBeCloseTo(0.23, 2);

    // Tray chips stay the selection art after placing.
    await expect.soft(clamChip.locator('svg[data-ingredient-visual="clam-valve"]')).toHaveCount(1);
    await expect.soft(clamChip.locator('svg[data-clam-shucked="true"]')).toHaveCount(0);

    // BAKE to the new-haven window (52-92) -> RESULT (no CUT step expected).
    await bakeToTarget(page, { start: 54, end: 90 });
    if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
      await cutThreeLines(page);
      await page.getByRole("button", { name: /切り終わる/ }).click();
    }
    await page.waitForSelector(".result-panel");
    await shot(page, testInfo, "result");

    const resultClams = page.locator(`.pizza-topping--clam ${clam}`);
    await expect.soft(resultClams).toHaveCount(3);
    await expect.soft(resultClams.first()).toHaveAttribute("data-clam-state", "cooked");
    const resultGarlic = page.locator(`.pizza-topping--garlic ${garlic}`);
    await expect.soft(resultGarlic).toHaveCount(2);
    await expect.soft(resultGarlic.first()).toHaveAttribute("data-garlic-bake-state", "toasted");
    await expect.poll(fontRatio("clam")).toBeCloseTo(0.28, 2);
    await expect.poll(fontRatio("garlic")).toBeCloseTo(0.23, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect.soft(overflow).toBeLessThanOrEqual(0);
  });
});
