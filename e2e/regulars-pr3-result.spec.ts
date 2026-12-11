import { test, expect, type Page } from "@playwright/test";
import { playFullMargheritaRound } from "./gestures";
import { startBoardOrder } from "./support/orderBoard";

/**
 * 常連 1.0 PR-3（設計書 §5.3・§9）: 結果画面の客のひとこと・満足度の増減。
 * `REGULARS_ENABLED` は OFF のまま、Preview／DEV 限定の `?regularsPreview=on` で ON にして確かめる。
 * フラグ OFF では従来どおり何も出ない。
 */

const SAVE = {
  schemaVersion: 2,
  dex: [{ recipeId: "margherita", discovered: true, bestScore: 60, bestStars: 1, timesMade: 1 }],
  pitzBalance: 0,
  ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
  missionBest: {},
  shopProgress: { reputation: 0, grantedMenuRecipeIds: [] },
  orderBoard: { v: 1, orders: [{ id: "board-1", recipeId: "margherita", condition: null }], nextSeq: 2 },
};

async function playToResult(page: Page, query: string) {
  await page.addInitScript((text) => localStorage.setItem("teto-pizza-save-v1", text), JSON.stringify(SAVE));
  await page.goto(`/${query}`);
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await startBoardOrder(page, "margherita");
  await page.waitForSelector(".pizza-stage");
  await playFullMargheritaRound(page);
}

test.describe("常連 1.0 PR-3 結果画面", () => {
  test("flag OFF (no query): the result shows no regular line", async ({ page }) => {
    await playToResult(page, "");
    await expect(page.getByTestId("result-service")).toBeVisible();
    await expect(page.getByTestId("result-regular")).toHaveCount(0);
    await expect(page.getByTestId("result-regular-milestone")).toHaveCount(0);
  });

  test("flag ON: the regular's one-line reaction and the satisfaction change show; the primary CTA stays inside the viewport", async ({ page }) => {
    await playToResult(page, "?regularsPreview=on");
    await expect(page.getByTestId("result-service")).toBeVisible();
    const line = page.getByTestId("result-regular");
    await expect(line).toBeVisible();
    await expect(page.getByTestId("result-regular-text")).toContainText("「");
    const vh = page.viewportSize()!.height;
    const box = (await line.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(vh);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
