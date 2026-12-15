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

test.describe("P4 / #959 HOME hero: the shop picture follows the stage without dogs or bubble", () => {
  test("a fresh save shows the 屋台, loaded and inside the cream hero, with Mito/Blue and bubble removed", async ({ page }) => {
    await open(page, null);
    const hero = page.getByTestId("home-hero-shop");
    await expect(hero).toHaveAttribute("data-shop-hero", "stall");
    await expect(hero).toBeVisible();
    expect(await hero.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    await expect(page.locator('img[alt="ミト"]')).toHaveCount(0);
    await expect(page.locator('img[alt="ブルー"]')).toHaveCount(0);
    await expect(page.locator(".home-hero__bubble")).toHaveCount(0);
    await expect(page.locator(".app-header--shop-sign")).toHaveCount(0);
    await expect(page.getByTestId("home-sign")).toBeVisible();
    await expect(page.getByTestId("home-rank-badge")).toContainText("見習い（屋台）");
    const teto = page.getByTestId("home-hero-teto");
    await expect(teto).toBeVisible();
    await expect(teto).toHaveAttribute("src", /\/variants\/teto-[a-z-]+\.webp$/);
    await expect(teto).not.toHaveAttribute("src", /teto-sitting-legendary/);
    await expect.poll(() => teto.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    const heroBox = await page.locator(".home-hero").boundingBox();
    const imgBox = await hero.boundingBox();
    const viewportWidth = page.viewportSize()!.width;
    expect(heroBox && imgBox).toBeTruthy();
    expect(imgBox!.y).toBeGreaterThanOrEqual(heroBox!.y);
    expect(imgBox!.y + imgBox!.height).toBeLessThanOrEqual(heroBox!.y + heroBox!.height + 4);
    expect(imgBox!.width).toBeGreaterThanOrEqual(viewportWidth - 8);
    const tetoBox = (await teto.boundingBox())!;
    expect(tetoBox.height / heroBox!.height).toBeGreaterThanOrEqual(0.55);
    expect(tetoBox.height / heroBox!.height).toBeLessThanOrEqual(0.70);
    expect(tetoBox.x + tetoBox.width / 2).toBeGreaterThan(heroBox!.x + heroBox!.width / 2);
    expect(tetoBox.y + tetoBox.height).toBeCloseTo(heroBox!.y + heroBox!.height, 0);
  });

  for (const [reputation, key, badge] of [
    [40, "small", "一人前（小さな店）"],
    [110, "popular", "職人（人気店）"],
    [210, "famous", "達人（有名店）"],
    [340, "legendary", "匠（伝説の店）"],
  ] as const) {
    test(`reputation ${reputation} shows ${key}, loaded inside hero with no dogs`, async ({ page }) => {
      await open(page, saveAt(reputation));
      const hero = page.getByTestId("home-hero-shop");
      await expect(hero).toHaveAttribute("data-shop-hero", key);
      await expect(hero).toBeVisible();
      expect(await hero.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
      await expect(page.getByTestId("home-rank-badge")).toContainText(badge);
      await expect(page.locator('img[alt="ミト"]')).toHaveCount(0);
      await expect(page.locator('img[alt="ブルー"]')).toHaveCount(0);
    });
  }

  // #1002 PR-D (design §6.1 / §6.4): the rank above 駆け出し comes by the home's expansion, so a round crossing 40 keeps the 屋台.
  // Until PR-D this case returned to a HOME already showing the 小さな店 after RESULT's 「一人前（小さな店）に昇格！」.
  test("a round that crosses 40 keeps the 屋台: RESULT says the reputation reached 一人前's mark, HOME shows what is left", async ({ page }) => {
    test.setTimeout(120_000);
    await open(page, saveAt(39));
    await expect(page.getByTestId("home-hero-shop")).toHaveAttribute("data-shop-hero", "stall");
    await page.getByRole("button", { name: /注文を受ける/ }).click();
    await startBoardOrder(page);
    await cookMargherita(page);
    await expect(page.getByTestId("result-rank-up-line")).toContainText("評判が一人前の目安に届きました");
    await expect(page.getByTestId("result-rank-up")).toHaveCount(0);
    await page.getByRole("button", { name: /次の注文へ/ }).click();
    await expect(page.getByTestId("order-board")).toBeVisible();
    await page.getByRole("button", { name: /ホーム/ }).first().click();
    await expect(page.getByTestId("home-rank-badge")).toContainText("駆け出し（屋台）");
    await expect(page.getByTestId("home-hero-shop")).toHaveAttribute("data-shop-hero", "stall");
    await expect(page.getByTestId("home-rank-up")).toHaveAttribute("data-target-rank", "3");
    await expect(page.getByTestId("home-rank-up-rows")).toContainText("キーピザ");
    await expect(page.locator('img[alt="ミト"]')).toHaveCount(0);
    await expect(page.locator('img[alt="ブルー"]')).toHaveCount(0);
  });

  test("#966 / #982 HOME layout: consolidated rank panel, labeled research pill, <=60px vertical gap and area-dominant primary CTA", async ({ page }) => {
    await open(page, saveAt(0));
    const rankPanel = page.getByTestId("home-rank-panel");
    await expect(rankPanel).toBeVisible();
    await expect(rankPanel.getByTestId("home-rank-badge")).toContainText("見習い（屋台）");
    // #1002 PR-D (design §6.1): 駆け出し is automatic, so its line is the reputation countdown (until PR-D 「次のランクまで あと 15（駆け出し）」).
    await expect(rankPanel.getByTestId("home-rank-next")).toContainText("駆け出しの評判まで あと 15");
    await expect(rankPanel.getByTestId("home-research-points")).toHaveText("研究 0");
    // #1134: the glyph is the dedicated SVG icon, not an emoji.
    await expect(rankPanel.getByTestId("home-research-points").locator("[data-ui-icon=microscope]")).toBeVisible();

    const metrics = await page.evaluate(() => {
      const statusCard = document.querySelector<HTMLElement>(".home-status__card")!.getBoundingClientRect();
      const next = document.querySelector<HTMLElement>("[data-testid=home-rank-next]")!;
      const remaining = document.querySelector<HTMLElement>(".home-status__next-remaining")!;
      const order = document.querySelector<HTMLElement>(".home-action--order")!;
      const research = document.querySelector<HTMLElement>(".home-action--research")!;
      const dinner = document.querySelector<HTMLElement>(".home-action--dinner")!;
      const lunch = document.querySelector<HTMLElement>(".home-action--lunch")!;
      const hero = document.querySelector<HTMLElement>(".home-hero")!.getBoundingClientRect();
      const img = document.querySelector<HTMLElement>("[data-testid=home-hero-shop]")!.getBoundingClientRect();
      const orderRect = order.getBoundingClientRect();
      const researchRect = research.getBoundingClientRect();
      const dinnerRect = dinner.getBoundingClientRect();
      const lunchRect = lunch.getBoundingClientRect();
      return {
        nextFont: parseFloat(getComputedStyle(next).fontSize),
        remainingFont: parseFloat(getComputedStyle(remaining).fontSize),
        orderFont: parseFloat(getComputedStyle(order).fontSize),
        researchFont: parseFloat(getComputedStyle(research).fontSize),
        orderBorder: parseFloat(getComputedStyle(order).borderTopWidth),
        researchBorder: parseFloat(getComputedStyle(research).borderTopWidth),
        gapTop: img.top - hero.top,
        gapBot: hero.bottom - img.bottom,
        statusToImgGap: img.top - statusCard.bottom,
        imgToActionsGap: orderRect.top - img.bottom,
        orderArea: orderRect.width * orderRect.height,
        secondaryMaxArea: Math.max(
          researchRect.width * researchRect.height,
          dinnerRect.width * dinnerRect.height,
          lunchRect.width * lunchRect.height,
        ),
        orderWidth: orderRect.width,
        secondaryMaxWidth: Math.max(researchRect.width, dinnerRect.width, lunchRect.width),
      };
    });

    expect(metrics.nextFont).toBeGreaterThanOrEqual(13);
    expect(metrics.remainingFont).toBeGreaterThanOrEqual(15);
    expect(metrics.orderFont).toBeGreaterThan(metrics.researchFont);
    expect(metrics.orderBorder).toBeGreaterThan(metrics.researchBorder);
    expect(metrics.gapTop).toBeLessThanOrEqual(36);
    expect(metrics.gapBot).toBeLessThanOrEqual(36);
    expect(metrics.statusToImgGap + metrics.imgToActionsGap).toBeLessThanOrEqual(60);
    expect(metrics.orderArea).toBeGreaterThan(metrics.secondaryMaxArea * 2);
    expect(metrics.orderWidth).toBeGreaterThan(metrics.secondaryMaxWidth * 2);
  });
});
