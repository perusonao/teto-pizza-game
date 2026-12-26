import { test, expect, type Page } from "@playwright/test";
import { playFullMargheritaRound } from "./gestures";
import { startBoardOrder } from "./support/orderBoard";

/**
 * 上級注文 1.0 PR-3（docs/design/TETO_ADVANCED-ORDERS_1.0_DESIGN_2026-12-11.md §9・§11.1）: 記憶注文の画面。
 * Preview／DEV 限定の `?advancedOrdersPreview=on` で ON にして確かめる。フラグ OFF で何も出ないことは `?advancedOrdersPreview=off` で
 * 確かめる（本番の `ADVANCED_ORDERS_ENABLED` が OFF でも ON でも、どちらのテストも同じ期待値で動く）。
 * 注文ボードは 390×844／360×800／375×667 のどれでも 3 枚＋ランク進捗バーがスクロールなしで 1 画面に収まる。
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
      { id: "board-1", recipeId: "margherita", condition: null }, // 記憶注文
      { id: "board-2", recipeId: "funghi", condition: { kind: "QUALITY", minStars: 3 } },
      { id: "board-3", recipeId: "bismarck", condition: null },
    ],
    nextSeq: 4,
  },
  advancedOrders: { v: 1, onBoard: [{ kind: "MEMORY", orderId: "board-1" }] },
};

async function openBoard(page: Page, query: string) {
  await page.addInitScript((text) => localStorage.setItem("teto-pizza-save-v1", text), JSON.stringify(SAVE));
  await page.goto(`/${query}`);
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await expect(page.getByTestId("order-board")).toBeVisible();
}

const card = (page: Page, orderId: string) => page.locator(`[data-testid="order-card"][data-order-id="${orderId}"]`);

test.describe("上級注文 1.0 PR-3 注文ボード", () => {
  test("flag OFF (?advancedOrdersPreview=off): no ribbon, advanced row or 普通に作る appears even with a stored mark", async ({ page }) => {
    // 本番フラグの値に依らず OFF の経路を確かめる（`ADVANCED_ORDERS_ENABLED` を ON にした後もこのテストは OFF のまま意味を持つ）。
    await openBoard(page, "?advancedOrdersPreview=off");
    await expect(page.getByTestId("order-card")).toHaveCount(3);
    await expect(page.getByTestId("order-card-advanced-ribbon")).toHaveCount(0);
    await expect(page.getByTestId("order-card-advanced-rule")).toHaveCount(0);
    await expect(page.getByTestId("order-card-downgrade")).toHaveCount(0);
    await expect(page.getByTestId("order-card-reward-bonus")).toHaveCount(0);
  });

  for (const vp of [
    { width: 390, height: 844 },
    { width: 360, height: 800 },
    { width: 375, height: 667 },
  ]) {
    test(`flag ON ${vp.width}x${vp.height}: 3 cards + rank bar fit one screen, the advanced card has ribbon / row / reward bonus / 普通に作る`, async ({ page }) => {
      await page.setViewportSize(vp);
      await openBoard(page, "?advancedOrdersPreview=on");
      await expect(page.getByTestId("order-card")).toHaveCount(3);
      const c = card(page, "board-1");
      await expect(c.getByTestId("order-card-advanced-ribbon")).toHaveText("上級・見本なし");
      await expect(c.getByTestId("order-card-advanced-rule")).toContainText("上級：見本を一度だけ見て作る");
      await expect(c.getByTestId("order-card-downgrade")).toHaveText("普通に作る");
      await expect(c.getByTestId("order-card-condition")).toHaveCount(0);
      await expect(c.getByTestId("order-card-reward")).toContainText("報酬 約 100 Pitz");
      await expect(c.getByTestId("order-card-reward-bonus")).toHaveText("＋上級ボーナス 40〜90（★3以上）");
      await expect(c.getByTestId("order-card-reward-bonus")).toBeInViewport({ ratio: 1 });
      await expect(card(page, "board-2").getByTestId("order-card-reward-bonus")).toHaveCount(0);
      // 1 画面: 縦横ともスクロールしない。最後のカードの下端がビューポートの中。
      const dims = await page.evaluate(() => ({
        sx: document.documentElement.scrollWidth - window.innerWidth,
        sy: document.documentElement.scrollHeight - window.innerHeight,
      }));
      expect(dims.sx).toBeLessThanOrEqual(0);
      expect(dims.sy).toBeLessThanOrEqual(0);
      const last = (await card(page, "board-3").boundingBox())!;
      expect(last.y + last.height).toBeLessThanOrEqual(vp.height);
      const ribbon = (await c.getByTestId("order-card-advanced-ribbon").boundingBox())!;
      expect(ribbon.y).toBeGreaterThanOrEqual(0);
      // 上級の行は条件行を置き換えるだけ: 条件行（board-2）と同じ 1 行の高さで、カードの高さを増やさない。
      const rule = (await c.getByTestId("order-card-advanced-rule").boundingBox())!;
      const cond = (await card(page, "board-2").getByTestId("order-card-condition").boundingBox())!;
      expect(Math.abs(rule.height - cond.height)).toBeLessThanOrEqual(2);
    });
  }

  test("普通に作る removes only the mark: same recipe, same slot, 3 cards, and 断る/条件 are not invented", async ({ page }) => {
    await openBoard(page, "?advancedOrdersPreview=on");
    await card(page, "board-1").getByTestId("order-card-downgrade").click();
    await expect(page.getByTestId("order-card")).toHaveCount(3);
    const c = card(page, "board-1");
    await expect(c).toHaveAttribute("data-recipe-id", "margherita");
    await expect(c.getByTestId("order-card-advanced-ribbon")).toHaveCount(0);
    await expect(c.getByTestId("order-card-downgrade")).toHaveCount(0);
    await expect(c.getByTestId("order-card-condition")).toHaveCount(0);
    await expect(c.getByTestId("order-card-reward-bonus")).toHaveCount(0);
  });
});

test.describe("上級注文 1.0 PR-3 記憶注文の通し", () => {
  test("memorize -> hidden sample / ? mark / no ×N -> bake -> result row and 見本と比べる", async ({ page }) => {
    // WebKit can spend the full default 30s on memorization, cooking and the result comparison.
    test.setTimeout(60_000);
    await openBoard(page, "?advancedOrdersPreview=on");
    await startBoardOrder(page, "margherita");
    await page.waitForSelector(".pizza-stage");

    // 調理開始: 見本が自動で開く。閉じる手段は「覚えたら始める」だけ。
    const note = page.getByTestId("memorize-note");
    await expect(note).toBeVisible();
    await expect(page.getByRole("dialog", { name: /見本/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /閉じる/ })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(note).toBeVisible();
    const startBtn = page.getByTestId("memorize-start");
    const box = (await startBtn.boundingBox())!;
    const vh = page.viewportSize()!.height;
    expect(box.y + box.height).toBeLessThanOrEqual(vh);
    await startBtn.click();
    await expect(note).toHaveCount(0);

    // 調理中: 見本は開けない。ミニ見本は「？」、レシピ名の横に「記憶」。
    await expect(page.getByTestId("order-card-memory-mark")).toBeVisible();
    await page.getByTestId("mini-reference-memory").click();
    await expect(page.getByTestId("memory-toast")).toBeVisible();
    await expect(page.getByRole("dialog", { name: /見本/ })).toHaveCount(0);
    await expect(page.locator(".mini-reference .reference-thumbnail")).toHaveCount(0);

    await playFullMargheritaRound(page);

    // 結果: 上級の行（条件の位置）と、答え合わせの「見本と比べる」。
    await expect(page.getByTestId("result-service")).toBeVisible();
    const row = page.getByTestId("result-advanced-row");
    await expect(row).toBeVisible();
    await expect(page.getByTestId("result-advanced-text")).toContainText("上級（見本なし）");
    const vp = page.viewportSize()!;
    const rowBox = (await row.boundingBox())!;
    expect(rowBox.y + rowBox.height).toBeLessThanOrEqual(vp.height);
    await page.getByTestId("result-advanced-compare").click();
    await expect(page.getByRole("dialog", { name: /見本/ })).toBeVisible();
    await expect(page.getByTestId("memorize-start")).toHaveCount(0);
    await page.getByRole("button", { name: /閉じる/ }).click();
    await expect(page.getByRole("dialog", { name: /見本/ })).toHaveCount(0);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("普通に作る then cook: an ordinary round (no memorize screen, normal sample, no result row)", async ({ page }) => {
    await openBoard(page, "?advancedOrdersPreview=on");
    await card(page, "board-1").getByTestId("order-card-downgrade").click();
    await startBoardOrder(page, "margherita");
    await page.waitForSelector(".pizza-stage");
    await expect(page.getByTestId("memorize-start")).toHaveCount(0);
    await expect(page.getByTestId("mini-reference-memory")).toHaveCount(0);
    await expect(page.locator(".mini-reference .reference-thumbnail")).toBeVisible();
    await playFullMargheritaRound(page);
    await expect(page.getByTestId("result-service")).toBeVisible();
    await expect(page.getByTestId("result-advanced-row")).toHaveCount(0);
  });
});
