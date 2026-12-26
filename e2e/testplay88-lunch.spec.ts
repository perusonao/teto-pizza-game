import { test, expect, type Page } from "@playwright/test";
import { completeDough2Step, paintSauceRing } from "./gestures";

/**
 * テストプレイ88回目: in Lunch Rush (1) the required piece counts are readable on the tray chips without opening the 見本, and
 * (2) the tray's first row stays at one height in every step, including a 具材 step with two chip rows.
 */

const SAVE_KEY = "teto-pizza-save-v1";

async function startCapricciosaRush(page: Page) {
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
        // Capricciosa is the only order, so the run is deterministic.
        dex: [{ recipeId: "capricciosa", discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 }],
        pitzBalance: 100,
        ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "oregano", "mushroom", "ham", "black-olive"],
        missionBest: {},
        inventory: { oregano: 30, mushroom: 30, ham: 30, "black-olive": 30 },
        shopProgress: { reputation: 200, grantedMenuRecipeIds: ["capricciosa"] },
      }),
    ] as const,
  );
  await page.goto("./");
  await page.getByRole("button", { name: /ランチラッシュ/ }).click();
  await page.getByRole("button", { name: "スタート" }).click();
  await expect(page.locator(".order-card")).toContainText("カプリチョーザ");
}

const trayTop = async (page: Page) => Math.round((await page.locator(".prepare-dock .ingredient-tray").boundingBox())!.y);
const need = (page: Page, name: string) => page.locator(".ingredient-chip", { hasText: name }).getByTestId("chip-need");

test("Lunch Rush shows the needed counts on the chips and keeps the tray's first row in place", async ({ page }) => {
  await startCapricciosaRush(page);
  await completeDough2Step(page);
  await page.getByRole("button", { name: /^次へ/ }).click();

  const sauceTop = await trayTop(page);
  await expect(page.getByTestId("chip-need")).toHaveCount(0);
  await page.getByRole("button", { name: /トマトソース/ }).click();
  await paintSauceRing(page, 25, 12);
  await page.getByRole("button", { name: /^次へ/ }).click();

  await expect(need(page, "モッツァレラ")).toHaveText("0/2個");
  expect(await trayTop(page)).toBe(sauceTop);
  await page.getByRole("button", { name: /モッツァレラ/ }).click();
  await paintSauceRing(page, 20, 2); // two taps = two pieces
  await expect(need(page, "モッツァレラ")).toHaveText("2/2個");
  await page.getByRole("button", { name: /^次へ/ }).click();

  await expect(need(page, "オレガノ")).toHaveText("0/1個");
  await expect(need(page, "マッシュルーム")).toHaveText("0/2個");
  await expect(need(page, "ハム")).toHaveText("0/1個");
  await expect(need(page, "ブラックオリーブ")).toHaveText("0/2個");
  expect(await trayTop(page)).toBe(sauceTop);

  const scroll = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  expect(scroll, "no page scroll").toBeLessThanOrEqual(1);
});
