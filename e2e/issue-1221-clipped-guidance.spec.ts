import { expect, test, type Page } from "@playwright/test";
import { withPlayedShop } from "./support/playedShop";

/**
 * Issue #1221: three places where guidance was cut off or hidden on a phone screen.
 * 1. the menu development card's guidance line was ellipsized to a few characters;
 * 2. the explicit DOUGH hint was clamped to two lines, hiding how to fix the thin spots;
 * 3. a notice card on HOME pushed the 1+3 buttons and the research card under the tab bar.
 * Every size is set by the test itself (CI runs only 390x844 / 360x800 projects).
 */
const SIZES = [
  { width: 390, height: 844 },
  { width: 375, height: 667 },
  { width: 360, height: 640 },
];

const save = {
  schemaVersion: 2,
  dex: ["margherita", "funghi", "bismarck"].map((recipeId) => ({ recipeId, discovered: true, bestScore: 60, bestStars: 2, timesMade: 1 })),
  pitzBalance: 500,
  ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
  missionBest: {},
  shopProgress: { reputation: 5, grantedMenuRecipeIds: [] },
};

/** `noticed` = a pre-starter save, which gets the starter delivery notice on HOME. */
async function openHome(page: Page, noticed: boolean): Promise<void> {
  await page.goto("icons/icon-16.png");
  await page.evaluate((text) => {
    localStorage.clear();
    localStorage.setItem("teto-pizza-save-v1", text);
  }, JSON.stringify(noticed ? save : withPlayedShop(save, { setup: false })));
  await page.goto("/");
  await expect(page.getByTestId("home-tab-bar")).toBeVisible();
}

for (const size of SIZES) {
  test.describe(`${size.width}x${size.height}`, () => {
    test.use({ viewport: size });

    test("menu development card shows its whole guidance line", async ({ page }) => {
      await openHome(page, false);
      await page.getByRole("button", { name: /メニュー開発/ }).click();
      // This save owns only the starters, so there is nothing to research: the card asks the player to buy new ingredients.
      const prompt = page.locator(".dev-target-card__prompt");
      await expect(prompt).toBeVisible();
      expect(await prompt.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    });

    test("the explicit dough hint is not cut off", async ({ page }) => {
      await openHome(page, false);
      await page.getByRole("button", { name: /注文を受ける/ }).click();
      // An advanced card first turned back into a normal one, so no memorize preview covers the stage.
      const normal = page.getByRole("button", { name: "普通に作る" });
      await expect(page.getByTestId("order-board")).toBeVisible();
      while (await normal.count()) await normal.first().click();
      await page.getByRole("button", { name: /この注文を作る/ }).first().click();
      await page.getByTestId("hint-button").click();
      const hint = page.getByTestId("order-card-hint");
      await expect(hint).toContainText("寄せられるよ");
      expect(await hint.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    });

    test("HOME with a notice card still fits one screen", async ({ page }) => {
      await openHome(page, true);
      await expect(page.getByTestId("starter-initial-grant-notice")).toBeVisible();
      const screen = page.locator(".home-screen");
      expect(await screen.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0);
      const card = (await page.locator(".home-research-hint").boundingBox())!;
      const tabs = (await page.getByTestId("home-tab-bar").boundingBox())!;
      expect(card.y + card.height).toBeLessThanOrEqual(tabs.y);
    });
  });
}
