import { test, expect, type Page } from "@playwright/test";
import { startBoardOrder } from "./support/orderBoard";
import { bakeToTarget, completeDoughStep, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Phase 4 UI P4: the shop-model HOME hero shows the current stage's shop picture (屋台 / 小さな店 / 人気店 / 有名店 / 伝説の店),
 * picked from the reputation's title-ladder stage (0 / 40 / 110 / 210 / 340, src/screens/shopHeroArt.ts). Checked on seeded
 * saves, and through the real loop: a round that crosses 40 brings the player back to a HOME that already shows the 小さな店.
 */

const MARGHERITA_BAKE = { start: 60, end: 80 }; // src/data/recipes.ts

async function open(page: Page, save: object | null) {
  await page.goto("/");
  await page.evaluate((text) => {
    localStorage.clear();
    if (text) localStorage.setItem("teto-pizza-save-v1", text);
  }, save ? JSON.stringify(save) : null);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
}

function saveAt(reputation: number): object {
  return {
    schemaVersion: 2,
    dex: [{ recipeId: "margherita", discovered: true, bestScore: 60, bestStars: 1, timesMade: 1 }],
    pitzBalance: 0,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
    missionBest: {},
    shopProgress: { reputation, grantedMenuRecipeIds: [] },
  };
}

/** DOUGH -> SAUCE -> CHEESE (3 mozzarella) -> TOPPING (2 basil) -> BAKE -> CUT, from PREPARE (as e2e/shop-service-orders-2a). */
async function cookMargherita(page: Page) {
  await completeDoughStep(page);
  await page.getByRole("button", { name: /次へ/ }).click();
  await page.getByRole("button", { name: /トマトソース/ }).click();
  await paintSauceRing(page, 25, 16);
  await page.getByRole("button", { name: /次へ/ }).click();
  await page.getByRole("button", { name: /モッツァレラ/ }).click();
  for (const [x, y] of [
    [40, 50],
    [60, 50],
    [50, 30],
  ] as const)
    await tapDoughPercent(page, x, y);
  await page.getByRole("button", { name: /次へ/ }).click();
  await page.getByRole("button", { name: /バジル/ }).click();
  await tapDoughPercent(page, 45, 60);
  await tapDoughPercent(page, 58, 42);
  await bakeToTarget(page, MARGHERITA_BAKE);
  if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
    await cutThreeLines(page);
    await page.getByRole("button", { name: /切り終わる/ }).click();
  }
}

test.describe("P4 HOME hero: the shop picture follows the stage", () => {
  test("a fresh save shows the 屋台, loaded and inside the hero", async ({ page }) => {
    await open(page, null);
    const hero = page.getByTestId("home-hero-shop");
    await expect(hero).toHaveAttribute("data-shop-hero", "stall");
    await expect(hero).toBeVisible();
    expect(await hero.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    const heroBox = await page.locator(".home-hero").boundingBox();
    const imgBox = await hero.boundingBox();
    expect(heroBox && imgBox).toBeTruthy();
    expect(imgBox!.y).toBeGreaterThanOrEqual(heroBox!.y);
    expect(imgBox!.y + imgBox!.height).toBeLessThanOrEqual(heroBox!.y + heroBox!.height + 4);
  });

  for (const [reputation, key] of [
    [40, "small"],
    [110, "popular"],
    [210, "famous"],
    [340, "legendary"],
  ] as const) {
    test(`reputation ${reputation} shows ${key}`, async ({ page }) => {
      await open(page, saveAt(reputation));
      await expect(page.getByTestId("home-hero-shop")).toHaveAttribute("data-shop-hero", key);
    });
  }

  test("a round that crosses 40 returns to a HOME already showing the 小さな店", async ({ page }) => {
    test.setTimeout(120_000);
    await open(page, saveAt(39));
    await expect(page.getByTestId("home-hero-shop")).toHaveAttribute("data-shop-hero", "stall");
    await page.getByRole("button", { name: /注文を受ける/ }).click();
    await startBoardOrder(page);
    await cookMargherita(page);
    await expect(page.getByTestId("result-rank-up")).toContainText("一人前（小さな店）に昇格しました！");
    await page.getByRole("button", { name: /次の注文へ/ }).click();
    await expect(page.getByTestId("order-board")).toBeVisible();
    await page.getByRole("button", { name: /ホーム/ }).first().click();
    await expect(page.getByTestId("home-reputation")).toContainText("一人前（小さな店）");
    await expect(page.getByTestId("home-hero-shop")).toHaveAttribute("data-shop-hero", "small");
  });
});
