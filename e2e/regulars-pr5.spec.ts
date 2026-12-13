import { test, expect, type Page } from "@playwright/test";

/**
 * 常連 1.0 PR-5 準備（docs/design/TETO_REGULARS-SYSTEM_1.0_DESIGN_2026-12-06.md §6.6-5・§6.6-6）: Preview／DEV の検証用プリセット
 * `?regularsRequest=now`（リクエストをいま 1 件出す）と、`?debug=1` の常連 stats。`REGULARS_ENABLED` は本番 ON（Owner 決定 2026-12-13）
 * （プリセットは `?regularsPreview=on` がなければ何もしない）。390×844 / 360×800 の両プロジェクトで実行。
 */

const entry = (recipeId: string) => ({ recipeId, discovered: true, bestScore: 60, bestStars: 2, timesMade: 1 });

const SAVE = {
  schemaVersion: 2,
  dex: [entry("margherita"), entry("funghi"), entry("bismarck")],
  pitzBalance: 200,
  ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
  missionBest: {},
  shopProgress: { reputation: 40, grantedMenuRecipeIds: [] },
  orderBoard: {
    v: 1,
    orders: [
      { id: "board-1", recipeId: "margherita", condition: null },
      { id: "board-2", recipeId: "funghi", condition: null },
      { id: "board-3", recipeId: "bismarck", condition: null },
    ],
    nextSeq: 4,
  },
};

async function openBoard(page: Page, query: string) {
  await page.goto("/");
  await page.evaluate((text) => {
    localStorage.clear();
    localStorage.setItem("teto-pizza-save-v1", text);
  }, JSON.stringify(SAVE));
  await page.goto(`/${query}`);
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await expect(page.getByTestId("order-board")).toBeVisible();
}

const ribbons = (page: Page) => page.getByTestId("order-card-request-ribbon");
const ON = "?regularsPreview=on&regularsPreset=fumi-38";

test.describe("常連 1.0 PR-5 準備: リクエストのプリセット・stats", () => {
  test("?regularsRequest=now turns exactly one board card into a request, and the board still fits one screen", async ({ page }) => {
    await openBoard(page, `${ON}&regularsRequest=now`);
    await expect(ribbons(page)).toHaveCount(1);
    await expect(page.getByTestId("order-card")).toHaveCount(3);
    const vp = page.viewportSize()!;
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    const box = (await page.getByTestId("order-board").boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 1);
  });

  test("without regularsRequest, with an unknown value, or without the opt-in: no request is made", async ({ page }) => {
    await openBoard(page, ON);
    await expect(ribbons(page)).toHaveCount(0);
    await openBoard(page, `${ON}&regularsRequest=later`);
    await expect(ribbons(page)).toHaveCount(0);
    await openBoard(page, "?regularsRequest=now");
    await expect(ribbons(page)).toHaveCount(0);
  });

  test("?debug=1 lists the 10 regulars and the board's request; without it no panel", async ({ page }) => {
    await openBoard(page, `${ON}&regularsRequest=now&debug=1`);
    const panel = page.getByTestId("regulars-debug-panel");
    await expect(panel).toBeVisible();
    await expect(panel.locator("tbody tr")).toHaveCount(10);
    await expect(panel.locator('tr[data-regular="fumi"] td').first()).toHaveText("38");
    await expect(page.getByTestId("regulars-debug-globals")).not.toContainText("ボードのリクエスト なし");
    await openBoard(page, `${ON}&regularsRequest=now`);
    await expect(page.getByTestId("regulars-debug-panel")).toHaveCount(0);
  });

  test("production default (no preview): the regulars are ON, so ?debug=1 shows the debug panel (Owner 2026-12-13)", async ({ page }) => {
    await openBoard(page, "?debug=1");
    await expect(page.getByTestId("regulars-debug-panel")).toBeVisible();
  });
});
