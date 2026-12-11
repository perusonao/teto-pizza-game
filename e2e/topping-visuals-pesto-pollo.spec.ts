import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 27 pesto-pollo): on the Pesto Pollo (pesto; mozzarella x2, fresh-tomato x2, chicken x3),
 * placed chicken renders as boneless grilled pieces at 34% of the dough diameter and fresh tomato at 32%, across reference,
 * PREPARE and RESULT, on one screen without scrolling. The tray chip keeps the selection emoji.
 *
 * `SHOT_PHASE=after` also writes the Human Verification screenshots.
 */

const OUT = "docs/reports/screenshots/topping-visuals-2/cycle27-pesto-pollo";

async function startPestoPollo(page: Page) {
  const discovered = ["margherita", "funghi", "marinara", "bismarck", "genovese", "pesto-pollo"];
  const save = {
    schemaVersion: 2,
    dex: discovered.map((recipeId) => ({ recipeId, discovered: true, bestScore: 95, bestStars: 3, timesMade: 1 })),
    pitzBalance: 1000,
    ownedIngredientIds: ["tomato-sauce", "pesto", "mozzarella", "fresh-tomato", "chicken", "basil"],
    missionBest: {},
    inventory: { pesto: 99, "fresh-tomato": 99, chicken: 99 },
    starterGrantClaimedRecipeIds: discovered,
    // The recipe sits in the third menu stage (reputation 110+).
    shopProgress: { reputation: 150, servedOrders: 20 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /ペストポッロピザ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 27 pesto-pollo): chicken and fresh tomato placed visuals", () => {
  test("reference, placed and RESULT render boneless chicken and larger tomato; tray keeps the selection art", async ({ page }) => {
    test.setTimeout(300_000);
    const phase = process.env.SHOT_PHASE;
    const viewport = page.viewportSize()!;
    const shot = async (name: string) => {
      if (!phase) return;
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${OUT}/${phase}-${viewport.width}x${viewport.height}-${name}.png` });
    };
    const noScroll = async () => {
      const overflow = await page.evaluate(() => ({
        x: document.documentElement.scrollWidth - window.innerWidth,
        y: document.documentElement.scrollHeight - window.innerHeight,
      }));
      expect(overflow.x).toBeLessThanOrEqual(0);
      expect(overflow.y).toBeLessThanOrEqual(0);
    };
    await startPestoPollo(page);

    const chicken = 'svg[data-ingredient-visual="chicken-chunks"]';
    const tomato = 'svg[data-fresh-tomato-placed="true"]';
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    await expect(reference.locator(chicken)).toHaveCount(3);
    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    await expect(dialog.locator(chicken)).toHaveCount(3);
    await expect(dialog.locator(tomato)).toHaveCount(2);
    await shot("reference");
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /ジェノベーゼソース/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 14, 10);
    await paintSauceRing(page, 28, 18);
    await page.getByRole("button", { name: /次へ/ }).click();
    const tray = page.locator(".ingredient-tray");
    await tray.getByRole("button", { name: /モッツァレラ/ }).first().click();
    await tapDoughPercent(page, 50, 24);
    await tapDoughPercent(page, 38, 79);
    await page.getByRole("button", { name: /次へ/ }).click();
    await shot("select");

    const chickenChip = tray.getByRole("button", { name: /チキン/ }).first();
    await expect(chickenChip).toContainText("\u{1F357}");
    await expect(chickenChip.locator(chicken)).toHaveCount(0);

    await tray.getByRole("button", { name: /トマト/ }).first().click();
    await tapDoughPercent(page, 73, 36);
    await tapDoughPercent(page, 22, 63);
    await chickenChip.click();
    for (const [x, y] of [[76, 63], [25, 36], [58, 79]]) await tapDoughPercent(page, x, y);

    const placed = page.locator(`.pizza-topping--chicken ${chicken}`);
    await expect(placed).toHaveCount(3);
    await expect(placed.first()).toHaveAttribute("data-chicken-bake-state", "raw");
    const transforms = await placed.evaluateAll((svgs) => svgs.map((svg) => getComputedStyle(svg).transform));
    expect(new Set(transforms).size).toBe(3);

    const fontRatio = (id: string) => () =>
      page
        .locator(`.pizza-topping--${id} .ingredient-piece-visual__emoji`)
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / el.closest(".pizza-dough")!.getBoundingClientRect().width);
    await expect.poll(fontRatio("chicken")).toBeCloseTo(0.34, 2);
    await expect.poll(fontRatio("fresh-tomato")).toBeCloseTo(0.32, 2);
    await noScroll();
    await shot("placed");

    await bakeToTarget(page, { start: 40, end: 80 });
    await page.waitForTimeout(800);
    if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
      await cutThreeLines(page);
      await page.getByRole("button", { name: /切り終わる/ }).click();
    }
    await page.waitForSelector(".result-panel");

    const result = page.locator(`.pizza-topping--chicken ${chicken}`);
    await expect(result).toHaveCount(3);
    await expect(result.first()).not.toHaveAttribute("data-chicken-bake-state", "raw");
    await expect.poll(fontRatio("chicken")).toBeCloseTo(0.34, 2);
    await noScroll();
    await shot("result");
  });
});
