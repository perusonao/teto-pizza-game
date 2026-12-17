import { expect, test, type Page } from "@playwright/test";
import { withPlayedShop } from "./support/playedShop";

const save = {
  schemaVersion: 2,
  dex: [{ recipeId: "margherita", discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 }],
  pitzBalance: 500,
  ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "egg"],
  missionBest: {},
  shopProgress: { reputation: 40, grantedMenuRecipeIds: [] },
};

async function open(page: Page, data: object, query = "") {
  await page.addInitScript((value) => {
    localStorage.setItem("teto-pizza-save-v1", value);
  }, JSON.stringify(data));
  await page.goto("./" + query, { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("home-tab-bar")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

async function capture(page: Page, name: string) {
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    const home = document.querySelector(".home-screen");
    return {
      x: doc.scrollWidth - innerWidth,
      y: doc.scrollHeight - innerHeight,
      home: home ? home.scrollHeight - home.clientHeight : 0,
    };
  });
  await test.info().attach(name, { body: await page.screenshot({ animations: "disabled" }), contentType: "image/png" });
  console.log(name, overflow);
  expect(overflow.x).toBeLessThanOrEqual(1);
  expect(overflow.y).toBeLessThanOrEqual(1);
  return overflow.home;
}

for (const viewport of [{ width: 375, height: 667 }, { width: 390, height: 844 }]) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test("配達と保留通知が重なっても最下部まで操作できる", async ({ page }) => {
      await open(page, { ...save, pendingRound: { v: 3, id: "future", status: "pending" } });
      await expect(page.getByTestId("starter-initial-grant-notice")).toBeVisible();
      await expect(page.locator('[data-round-notice="held"]')).toBeVisible();
      await capture(page, "stacked");
      await page.locator(".home-screen").evaluate(el => el.scrollTop = el.scrollHeight);
      await page.getByTestId("home-open-regulars-book").click({ trial: true });
    });

    test("ホームの通知と昇格条件", async ({ page }) => {
      await open(page, save);
      const notice = page.getByTestId("starter-initial-grant-notice");
      await expect(notice).toBeInViewport({ ratio: 1 });
      await expect(page.getByTestId("home-rank-up-reputation")).toBeVisible();
      // 一人前 -> 職人: 特別注文・種類, and since #1002 PR-E the regulars row (no regular yet) -- the 3-row maximum (design §4.1).
      await expect(page.getByTestId("home-rank-up-rows").locator("li")).toHaveCount(3);
      await expect(page.locator('[data-rank-up-row="REGULARS"]')).toContainText("顔なじみの常連");
      await capture(page, "notice");
      await notice.getByRole("button").click();
      await expect(notice).toHaveCount(0);
      expect(await capture(page, "rank")).toBeLessThanOrEqual(1);
      await expect(page.getByTestId("home-open-regulars-book")).toBeInViewport({ ratio: 1 });
    });

    test("常連帳の10人", async ({ page }) => {
      await open(page, { ...save, shopProgress: { reputation: 350, grantedMenuRecipeIds: [] } }, "?regularsPreview=on&regularsPreset=book-full");
      await page.getByTestId("home-open-regulars-book").click();
      const cells = page.locator('[data-testid="regulars-book-cell"][data-met="true"]');
      await expect(cells).toHaveCount(10);
      await capture(page, "book");
      for (const cell of await cells.all()) {
        await expect(cell).toBeInViewport({ ratio: 1 });
        expect(await cell.evaluate(el => Math.max(el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight))).toBeLessThanOrEqual(1);
      }
    });

    test("市場のカートと購入通知", async ({ page }) => {
      await open(page, withPlayedShop(save));
      await page.getByTestId("home-action-shop").click();
      await page.locator('[data-ingredient-id="mozzarella"] button[aria-label*="増やす"]').click();
      await expect(page.getByTestId("market-cart-buy")).toBeInViewport({ ratio: 1 });
      const row = page.locator(".market-row").first();
      await expect(row).toBeInViewport({ ratio: 1 });
      await capture(page, "cart");
      await page.getByTestId("market-cart-buy").click();
      await expect(page.getByTestId("market-toast")).toBeInViewport({ ratio: 1 });
      await expect(row).toBeInViewport({ ratio: 1 });
      await capture(page, "toast");
    });
  });
}
