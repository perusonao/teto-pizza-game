import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { bakeToTarget, completeDoughStep, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 33 pesto-vegetariana): on the Pesto Vegetariana pizza
 * (pesto sauce; mozzarella x2 on the cheese step, eggplant x2, zucchini x2, bell-pepper x2; no CUT),
 * placed zucchini renders as a shingle of three thin coins (30% of the dough) and placed bell pepper as
 * a pile of four curved red strips (30% of the dough), across reference, PREPARE and RESULT, both
 * following the bake. The eggplant slices (PR-P0) and the mozzarella keep their drawings (verification
 * only). The tray chips keep the selection art (the zucchini emoji, the bell-pepper-quarter icon).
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

async function startPestoVegetariana(page: Page) {
  const discoveredRecipes = ["margherita", "funghi", "marinara", "bismarck", "pesto-vegetariana"];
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
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "pesto", "eggplant", "zucchini", "bell-pepper"],
    missionBest: {},
    inventory: { pesto: 99, mozzarella: 99, eggplant: 99, zucchini: 99, "bell-pepper": 99 },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    // The recipe sits in the third menu stage (reputation 110+).
    shopProgress: { reputation: 150, servedOrders: 20 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /ペストベジタリアーナピザ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 33 pesto-vegetariana): zucchini coins and bell pepper strips", () => {
  test("reference, placed and RESULT render 30% bake-aware zucchini coins and bell pepper strips; tray keeps the selection art", async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await startPestoVegetariana(page);

    const zucchini = 'svg[data-ingredient-visual="zucchini-coins"][data-zucchini-placed="true"]';
    const pepper = 'svg[data-ingredient-visual="bell-pepper-quarter"][data-bell-pepper-placed="true"]';
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    await expect(dialog).toBeVisible();
    await shot(page, testInfo, "reference");
    await expect(reference.locator(zucchini)).toHaveCount(2);
    await expect(reference.locator(pepper)).toHaveCount(2);
    await expect(dialog.locator(zucchini)).toHaveCount(2);
    await expect(dialog.locator(pepper)).toHaveCount(2);
    await expect(dialog.locator(zucchini).first()).toHaveAttribute("data-zucchini-bake-state", "raw");
    await expect(dialog.locator(pepper).first()).toHaveAttribute("data-bell-pepper-bake-state", "raw");
    for (const id of ["zucchini", "bell-pepper"]) {
      const transforms = await dialog.locator(`.reference-mini-pizza__topping--${id}`).evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));
      expect(new Set(transforms).size).toBe(2);
    }
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> SAUCE (pesto) -> CHEESE (mozzarella) -> TOPPING
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /ジェノベーゼソース/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 14, 10);
    await paintSauceRing(page, 28, 18);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /モッツァレラ/ }).click();
    await tapDoughPercent(page, 50, 24);
    await tapDoughPercent(page, 38, 79);
    await page.getByRole("button", { name: /次へ/ }).click();

    const tray = page.locator(".ingredient-tray");
    const zucchiniChip = tray.getByRole("button", { name: /ズッキーニ/ }).first();
    const pepperChip = tray.getByRole("button", { name: /パプリカ/ }).first();
    await expect(zucchiniChip).toBeVisible();
    await shot(page, testInfo, "select");
    await expect(pepperChip.locator('svg[data-ingredient-visual="bell-pepper-quarter"]')).toHaveCount(1);
    await expect(pepperChip.locator("svg[data-bell-pepper-placed]")).toHaveCount(0);
    await expect(zucchiniChip.locator("svg[data-zucchini-placed]")).toHaveCount(0);
    await expect(zucchiniChip.locator(".ingredient-chip__emoji")).toContainText("\u{1F952}");

    // PESTO_VEGETARIANA_REFERENCE positions.
    const put = async (name: RegExp, at: readonly [number, number][]) => {
      await tray.getByRole("button", { name }).first().click();
      for (const [x, y] of at) await tapDoughPercent(page, x, y);
    };
    await put(/ナス/, [[73, 36], [22, 63]]);
    await put(/ズッキーニ/, [[76, 63], [25, 36]]);
    await put(/パプリカ/, [[58, 79], [50, 52]]);
    await shot(page, testInfo, "placed");

    for (const [id, sel, bakeAttr] of [
      ["zucchini", zucchini, "data-zucchini-bake-state"],
      ["bell-pepper", pepper, "data-bell-pepper-bake-state"],
    ] as const) {
      const placed = page.locator(`.pizza-topping--${id} ${sel}`);
      await expect(placed).toHaveCount(2);
      await expect(placed.first()).toHaveAttribute(bakeAttr, "raw");
      const transforms = await placed.evaluateAll((svgs) => svgs.map((svg) => getComputedStyle(svg).transform));
      expect(transforms.every((t) => t !== "none")).toBe(true);
      expect(new Set(transforms).size).toBe(2);
    }
    await expect(page.locator(".pizza-topping--zucchini .ingredient-piece-visual__emoji", { hasText: "\u{1F952}" })).toHaveCount(0);

    const fontRatio = (id: string) => () =>
      page
        .locator(`.pizza-topping--${id} .ingredient-piece-visual__emoji`)
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / el.closest(".pizza-dough")!.getBoundingClientRect().width);
    await expect.poll(fontRatio("zucchini")).toBeCloseTo(0.3, 2);
    await expect.poll(fontRatio("bell-pepper")).toBeCloseTo(0.3, 2);

    // Tray chips stay the selection art after placing.
    await expect(pepperChip.locator('svg[data-ingredient-visual="bell-pepper-quarter"]')).toHaveCount(1);
    await expect(pepperChip.locator("svg[data-bell-pepper-placed]")).toHaveCount(0);

    // The eggplant slices placed in an earlier cycle keep their drawing.
    await expect(page.locator(".pizza-topping--eggplant svg").first()).toBeVisible();

    // BAKE to the pesto-vegetariana window (40-80) -> RESULT (no CUT step).
    await bakeToTarget(page, { start: 42, end: 78 });
    await page.waitForSelector(".result-panel");
    await shot(page, testInfo, "result");

    await expect(page.locator(`.pizza-topping--zucchini ${zucchini}`)).toHaveCount(2);
    await expect(page.locator(`.pizza-topping--bell-pepper ${pepper}`)).toHaveCount(2);
    await expect(page.locator(`.pizza-topping--zucchini ${zucchini}`).first()).not.toHaveAttribute("data-zucchini-bake-state", "raw");
    await expect(page.locator(`.pizza-topping--bell-pepper ${pepper}`).first()).not.toHaveAttribute("data-bell-pepper-bake-state", "raw");
    await expect.poll(fontRatio("zucchini")).toBeCloseTo(0.3, 2);
    await expect.poll(fontRatio("bell-pepper")).toBeCloseTo(0.3, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
