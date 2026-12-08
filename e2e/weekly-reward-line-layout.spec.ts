import { test, expect } from "@playwright/test";

/**
 * Issue #1080 P4: the "いま N位 → X Pitz" line under 今週のベスト must keep the Lunch Rush start screen on one
 * screen (#1071 contract) at 360x640 and 390x664. The E2E build has no Firebase, so the leaderboard never loads;
 * the real line is inserted with the same markup/class as LunchRushScreen renders (its text rules are covered by
 * weeklyRewardLine.test.ts and LunchRushScreen.test.tsx), using the longest text it can produce.
 */
const SAVE_KEY = "teto-pizza-save-v1";
const LONGEST = "いま圏外。10位まであと1,234点（100 Pitz）";

for (const size of [
  { width: 360, height: 640 },
  { width: 390, height: 664 },
  { width: 390, height: 844 },
]) {
  test(`reward line fits at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto("icons/icon-16.png");
    await page.evaluate(
      ([key, value]) => {
        localStorage.clear();
        localStorage.setItem(key, value);
      },
      [
        SAVE_KEY,
        JSON.stringify({
          schemaVersion: 2,
          dex: [
            {
              recipeId: "margherita",
              discovered: true,
              bestScore: 88,
              bestStars: 3,
              timesMade: 4,
            },
          ],
          pitzBalance: 250,
          ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
          missionBest: { "lunch-rush": 1480 },
          inventory: {},
          shopProgress: { reputation: 12, grantedMenuRecipeIds: [] },
        }),
      ] as const,
    );
    await page.goto("./");
    await page.waitForSelector(".home-screen");
    await page.getByRole("button", { name: /ランチラッシュ/ }).click();
    const screen = page.getByTestId("lunch-rush-screen");
    await expect(screen).toBeVisible();

    await page.screenshot({
      path: `docs/reports/screenshots/p4-weekly-reward-line/before-${size.width}x${size.height}.png`,
    });

    await page.evaluate((text) => {
      const start = document.querySelector<HTMLElement>(
        ".lunch-rush-screen__start",
      )!;
      const p = document.createElement("p");
      p.className = "lunch-rush-screen__reward-line";
      p.setAttribute("data-testid", "lunch-rush-reward-line");
      p.textContent = text;
      start.before(p);
    }, LONGEST);

    const line = page.getByTestId("lunch-rush-reward-line");
    const best = (await screen
      .getByTestId("lunch-rush-my-best")
      .boundingBox())!;
    const lineBox = (await line.boundingBox())!;
    const startBox = (await screen
      .getByRole("button", { name: "スタート" })
      .boundingBox())!;
    expect(lineBox.y).toBeGreaterThanOrEqual(best.y + best.height - 1);
    expect(lineBox.y + lineBox.height).toBeLessThanOrEqual(startBox.y + 1);
    expect(startBox.y + startBox.height).toBeLessThanOrEqual(size.height);
    expect(lineBox.x).toBeGreaterThanOrEqual(0);
    expect(lineBox.x + lineBox.width).toBeLessThanOrEqual(size.width);
    const doc = await page.evaluate(() => ({
      h: document.documentElement.scrollHeight,
      w: document.documentElement.scrollWidth,
    }));
    expect(doc.h).toBeLessThanOrEqual(size.height + 1);
    expect(doc.w).toBeLessThanOrEqual(size.width + 1);
    // One line only: the longest text must not wrap into two rows at 360px.
    expect(lineBox.height).toBeLessThanOrEqual(20);
    await page.screenshot({
      path: `docs/reports/screenshots/p4-weekly-reward-line/after-${size.width}x${size.height}.png`,
    });
  });
}
