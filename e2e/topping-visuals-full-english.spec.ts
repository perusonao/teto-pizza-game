import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 26 full-english-pizza): on the Full English Pizza
 * (no sauce; mozzarella x2, bacon x1, egg x1, sausage x2, baked-beans x2), placed baked beans render
 * as a spoonful of beans in tomato sauce scaled to 30% of the dough diameter across reference,
 * PREPARE and RESULT. Bacon, egg and sausage keep their earlier placed drawings (verification only).
 * The tray chip keeps the selection emoji.
 */

async function startFullEnglish(page: Page) {
  const discoveredRecipes = ["margherita", "funghi", "marinara", "bismarck", "full-english-pizza"];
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
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "bacon", "egg", "sausage", "baked-beans"],
    missionBest: {},
    inventory: { bacon: 99, egg: 99, sausage: 99, "baked-beans": 99 },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    // The recipe sits in the third menu stage (reputation 110+).
    shopProgress: { reputation: 150, servedOrders: 20 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /フルイングリッシュピザ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 26 full-english-pizza): baked beans placed visual", () => {
  test("reference, placed and RESULT render 30% bake-aware baked beans; tray keeps the selection emoji", async ({ page }) => {
    test.setTimeout(120_000);
    await startFullEnglish(page);

    const beans = 'svg[data-ingredient-visual="baked-beans"]';
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    await expect(reference.locator(beans)).toHaveCount(2);
    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    await expect(dialog.locator(beans)).toHaveCount(2);
    await expect(dialog.locator(beans).first()).toHaveAttribute("data-baked-beans-state", "raw");
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> CHEESE (mozzarella x2) -> TOPPING (no sauce step)
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    const tray = page.locator(".ingredient-tray");
    await tray.getByRole("button", { name: /モッツァレラ/ }).first().click();
    await tapDoughPercent(page, 50, 24);
    await tapDoughPercent(page, 22, 63);
    await page.getByRole("button", { name: /次へ/ }).click();

    const beansChip = tray.getByRole("button", { name: /ベイクドビーンズ/ }).first();
    await expect(beansChip).toContainText("\u{1FAD8}");
    await expect(beansChip.locator(beans)).toHaveCount(0);

    // FULL_ENGLISH_PIZZA_REFERENCE positions.
    const put = async (name: RegExp, at: readonly [number, number][]) => {
      await tray.getByRole("button", { name }).first().click();
      for (const [x, y] of at) await tapDoughPercent(page, x, y);
    };
    await put(/ベーコン/, [[73, 36]]);
    await put(/たまご/, [[76, 63]]);
    await put(/ソーセージ/, [[58, 79], [25, 36]]);
    await put(/ベイクドビーンズ/, [[38, 79], [50, 52]]);

    const placed = page.locator(`.pizza-topping--baked-beans ${beans}`);
    await expect(placed).toHaveCount(2);
    await expect(placed.first()).toHaveAttribute("data-baked-beans-state", "raw");
    const transforms = await placed.evaluateAll((svgs) => svgs.map((svg) => getComputedStyle(svg).transform));
    expect(new Set(transforms).size).toBe(2);

    const fontRatio = () =>
      page
        .locator(".pizza-topping--baked-beans .ingredient-piece-visual__emoji")
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / el.closest(".pizza-dough")!.getBoundingClientRect().width);
    await expect.poll(fontRatio).toBeCloseTo(0.3, 2);

    // The ingredients fixed in earlier cycles keep their placed drawings.
    await expect(page.locator(".pizza-topping--bacon svg[data-bacon-bake-state]")).toHaveCount(1);
    await expect(page.locator(".pizza-topping--egg svg")).toHaveCount(1);
    await expect(page.locator(".pizza-topping--sausage svg")).toHaveCount(2);

    await bakeToTarget(page, { start: 50, end: 90 });
    await page.waitForSelector(".result-panel");

    const result = page.locator(`.pizza-topping--baked-beans ${beans}`);
    await expect(result).toHaveCount(2);
    await expect(result.first()).toHaveAttribute("data-baked-beans-state", "roasted");
    await expect.poll(fontRatio).toBeCloseTo(0.3, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
