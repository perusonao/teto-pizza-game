import { expect, test, type Page } from "@playwright/test";
import { withPlayedShop } from "./support/playedShop";

/**
 * Issue #1221 P2-2 (#972): HOME has no duplicate 市場 button.
 * - Action grid is 1+3: full-width 注文を受ける over equal-width メニュー開発 / ランチラッシュ / 特別注文.
 * - 市場 appears exactly once on HOME, in the bottom tab bar (1 tap to open Shop).
 * - Fits one screen with no scroll at 390x844, 375x667, and 360x800.
 */

const SAVE_KEY = "teto-pizza-save-v1";

const PLAYED_SAVE = withPlayedShop(
  {
    schemaVersion: 2,
    dex: [{ recipeId: "margherita", discovered: true, bestScore: 84, bestStars: 3, timesMade: 2 }],
    pitzBalance: 250,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
    missionBest: {},
    inventory: { "tomato-sauce": 10, mozzarella: 30, basil: 20 },
    shopProgress: { reputation: 15, grantedMenuRecipeIds: ["margherita"] },
  },
  { rank: 2 },
);

async function openPlayedHome(page: Page): Promise<void> {
  await page.goto("icons/icon-16.png");
  await page.evaluate(
    ([key, value]) => {
      localStorage.clear();
      localStorage.setItem(key, value);
    },
    [SAVE_KEY, JSON.stringify(PLAYED_SAVE)] as const,
  );
  await page.goto("/");
  await expect(page.getByTestId("home-tab-bar")).toBeVisible();
}

for (const vp of [
  { width: 390, height: 844 },
  { width: 375, height: 667 },
  { width: 360, height: 800 },
]) {
  test(`HOME has a single 市場 entry (tab bar) and 1+3 actions at ${vp.width}x${vp.height}`, async ({ page }) => {
    await page.setViewportSize(vp);
    await openPlayedHome(page);

    const actions = page.getByTestId("home-actions");
    await expect(actions.locator(".cta-button")).toHaveCount(4);
    await expect(actions.getByRole("button", { name: /市場/ })).toHaveCount(0);

    // Exactly one 市場 button on HOME, living in the bottom tab bar
    await expect(page.getByRole("button", { name: "市場" })).toHaveCount(1);
    const marketTab = page.getByTestId("home-tab-bar").getByRole("button", { name: "市場" });
    await expect(marketTab).toBeVisible();

    const layout = await page.evaluate(() => {
      const screen = document.querySelector<HTMLElement>(".home-screen")!;
      const [order, dev, lunch, dinner] = Array.from(document.querySelectorAll<HTMLElement>("[data-testid=home-actions] .cta-button")).map(
        (el) => el.getBoundingClientRect(),
      );
      return {
        scrollHeight: screen.scrollHeight,
        clientHeight: screen.clientHeight,
        docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        orderW: order.width,
        devW: dev.width,
        lunchW: lunch.width,
        dinnerW: dinner.width,
        dinnerTop: dinner.top,
        devTop: dev.top,
        lunchTop: lunch.top,
        orderBottom: order.bottom,
      };
    });

    expect(layout.scrollHeight, "no vertical scroll on HOME").toBeLessThanOrEqual(layout.clientHeight + 1);
    expect(layout.docOverflowX, "no horizontal overflow").toBeLessThanOrEqual(0);
    expect(layout.devTop, "secondary row sits below primary CTA").toBeGreaterThan(layout.orderBottom);
    expect(Math.abs(layout.devTop - layout.lunchTop), "メニュー開発 and ランチラッシュ align on one row").toBeLessThanOrEqual(1);
    expect(Math.abs(layout.devW - layout.lunchW), "メニュー開発 and ランチラッシュ have equal width").toBeLessThanOrEqual(2);
    expect(Math.abs(layout.devTop - layout.dinnerTop)).toBeLessThanOrEqual(1);
    expect(Math.abs(layout.devW - layout.dinnerW)).toBeLessThanOrEqual(2);
    expect(layout.orderW, "注文を受ける spans all three columns").toBeGreaterThan(layout.devW * 3);

    // 1 tap from HOME opens the Market screen, and ホーム returns to HOME
    await marketTab.click();
    await expect(page.getByTestId("shop-screen")).toBeVisible();
    await expect(page.getByTestId("home-tab-bar").getByRole("button", { name: "市場" })).toHaveAttribute("aria-current", "page");

    await page.getByTestId("home-tab-bar").getByRole("button", { name: "ホーム" }).click();
    await expect(page.locator(".home-screen")).toBeVisible();
  });
}
