import { test, expect } from "@playwright/test";
import { SAVE_KEY } from "./support/starGateSave";

/**
 * Issue #1122 (stale-save notice right after a session starts): a single tab must never report its OWN startup writes.
 * The seeded save has no shop growth for its reputation, so the page rewrites it while starting; a later write of the same
 * page (the order board is drawn when first opened) must still be accepted. Not covered here: another tab or another
 * writer of the key -- that notice is intended (save-protection-pr3.spec.ts). The dev server runs StrictMode, where the
 * #1100 reconcile also heals an unrecorded write, so this fails only when both of those are broken.
 */
const SEED = JSON.stringify({
  schemaVersion: 2,
  dex: [{ recipeId: "margherita", discovered: true, bestScore: 90, bestStars: 5, timesMade: 9 }],
  pitzBalance: 2221,
  ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
  missionBest: {},
  shopProgress: { reputation: 156, grantedMenuRecipeIds: [] },
});

test("#1122: start (with a startup rewrite), a later write and a reload show no stale-save notice", async ({ page }) => {
  await page.goto("icons/icon-16.png");
  await page.evaluate(([key, raw]) => {
    localStorage.clear();
    localStorage.setItem(key, raw);
  }, [SAVE_KEY, SEED] as const);
  const stored = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}"), SAVE_KEY);
  const notice = page.getByText("保存先が想定と異なります");

  await page.goto("./");
  // Not vacuous: the page did rewrite the save while starting.
  await expect.poll(async () => (await stored()).shopGrowth).toBeTruthy();
  expect((await stored()).orderBoard).toBeUndefined();

  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await expect.poll(async () => (await stored()).orderBoard).toBeTruthy();
  await expect(notice).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole("button", { name: /注文を受ける/ })).toBeVisible();
  await expect(notice).toHaveCount(0);
  expect((await stored()).pitzBalance).toBe(2221);
});
