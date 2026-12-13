import { test, expect, type Page } from "@playwright/test";

/**
 * 常連 1.0 PR-3（docs/design/TETO_REGULARS-SYSTEM_1.0_DESIGN_2026-12-06.md §5・§9）: 注文ボードのハート・リクエストのカード・断る。
 * `REGULARS_ENABLED` は本番 ON（Owner 決定 2026-12-13）。検証用の `?regularsPreview=on` で ON にして確かめる。
 * 3 枚のカードがスクロールなしで 1 画面に収まること（390×844 / 360×800 の両プロジェクトで実行）。
 */

const entry = (recipeId: string) => ({ recipeId, discovered: true, bestScore: 60, bestStars: 2, timesMade: 1 });

const BOARD = {
  v: 1,
  orders: [
    { id: "board-1", recipeId: "margherita", condition: { kind: "QUALITY", minStars: 3 } }, // フミさんのリクエスト
    { id: "board-2", recipeId: "funghi", condition: null }, // ケンジ（まだ一度も提供していない）
    { id: "board-3", recipeId: "bismarck", condition: null }, // ソウタ
  ],
  nextSeq: 4,
};

function saveWith(regulars: object) {
  return {
    schemaVersion: 2,
    dex: [entry("margherita"), entry("funghi"), entry("bismarck")],
    pitzBalance: 200,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
    missionBest: {},
    shopProgress: { reputation: 5, grantedMenuRecipeIds: [] },
    orderBoard: BOARD,
    regulars,
  };
}

const REGULARS = {
  v: 1,
  byCustomer: {
    fumi: { sat: 45, served: 6, ms: [1, 2], req: 0, reqAt: 0 },
    sota: { sat: 16, served: 3, ms: [1], req: 0, reqAt: 0 },
  },
  boardServed: 9,
  declineAt: 0,
  reqGapAt: 0,
  requests: [{ kind: "KODAWARI", id: "rq-1", customer: "fumi", orderId: "board-1", line: 1 }],
  nextRequestSeq: 2,
};

async function open(page: Page, query: string, save: object) {
  await page.goto("/");
  await page.evaluate((text) => {
    localStorage.clear();
    localStorage.setItem("teto-pizza-save-v1", text);
  }, JSON.stringify(save));
  await page.goto(`/${query}`);
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await expect(page.getByTestId("order-board")).toBeVisible();
}

const card = (page: Page, orderId: string) => page.locator(`[data-testid="order-card"][data-order-id="${orderId}"]`);

test.describe("常連 1.0 PR-3 注文ボード", () => {
  test("production default (no query): the regulars are ON -- hearts, decline and the request ribbon appear (Owner 2026-12-13)", async ({ page }) => {
    await open(page, "", saveWith(REGULARS));
    await expect(page.getByTestId("order-card")).toHaveCount(3);
    await expect(card(page, "board-1").getByTestId("order-card-hearts")).toHaveAttribute("data-hearts", "2");
    await expect(card(page, "board-1").getByTestId("order-card-request-ribbon")).toBeVisible();
    await expect(page.getByTestId("order-board-decline-charges")).toHaveText("断れる：1");
  });

  test("flag ON: hearts, the request card and the decline count; three cards fit one screen without scrolling", async ({ page }) => {
    await open(page, "?regularsPreview=on", saveWith(REGULARS));
    await expect(page.getByTestId("order-card")).toHaveCount(3);

    await expect(card(page, "board-1")).toHaveAttribute("data-request", "true");
    await expect(card(page, "board-1").getByTestId("order-card-request-ribbon")).toBeVisible();
    await expect(card(page, "board-1").getByRole("button", { name: /依頼を受けて作る/ })).toBeVisible();
    await expect(card(page, "board-1").getByTestId("order-card-hearts")).toHaveAttribute("data-hearts", "2");
    await expect(card(page, "board-3").getByTestId("order-card-hearts")).toHaveAttribute("data-hearts", "1");
    await expect(card(page, "board-2").getByTestId("order-card-hearts")).toHaveAttribute("data-hearts", "0"); // はじめて
    await expect(card(page, "board-2").getByTestId("order-card-hearts")).toContainText("はじめて");
    await expect(page.getByTestId("order-board-decline-charges")).toHaveText("断れる：1");

    // No scrolling: every card and the screen itself sit inside the viewport.
    const vh = page.viewportSize()!.height;
    for (const id of ["board-1", "board-2", "board-3"]) {
      const box = (await card(page, id).boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(vh);
    }
    const overflow = await page.evaluate(() => {
      const b = document.querySelector('[data-testid="order-board"] .order-board__body') as HTMLElement | null;
      return { doc: document.documentElement.scrollHeight - window.innerHeight, body: b ? b.scrollHeight - b.clientHeight : 0 };
    });
    expect(overflow.doc).toBeLessThanOrEqual(0);
    expect(overflow.body).toBeLessThanOrEqual(0);
  });

  test("declining a normal order asks once, then uses the right; a second try only shows a gentle notice", async ({ page }) => {
    await open(page, "?regularsPreview=on", saveWith(REGULARS));
    await card(page, "board-3").getByTestId("order-card-decline").click({ force: true });
    await page.getByTestId("decline-cancel").click();
    await expect(page.getByTestId("order-card")).toHaveCount(3);
    await expect(card(page, "board-3")).toHaveCount(1);

    await card(page, "board-3").getByTestId("order-card-decline").click({ force: true });
    await page.getByTestId("decline-confirm").click();
    await expect(card(page, "board-3")).toHaveCount(0);
    await expect(page.getByTestId("order-card")).toHaveCount(3); // refilled
    await expect(page.getByTestId("order-board-decline-charges")).toHaveText("断れる：0");

    const another = page.getByTestId("order-card").filter({ hasNot: page.getByTestId("order-card-request-ribbon") }).first();
    await another.getByTestId("order-card-decline").click({ force: true });
    await expect(page.getByTestId("order-board-toast")).toContainText("あと");
    await expect(page.getByTestId("decline-confirm")).toHaveCount(0);
  });

  test("a request can always be declined, even with no right left, and it does not spend the right", async ({ page }) => {
    await open(page, "?regularsPreview=on", saveWith({ ...REGULARS, declineAt: 99 }));
    await expect(page.getByTestId("order-board-decline-charges")).toHaveText("断れる：0");
    await card(page, "board-1").getByTestId("order-card-decline").click({ force: true });
    await page.getByTestId("decline-confirm").click();
    await expect(card(page, "board-1")).toHaveCount(0);
    await expect(page.getByTestId("order-card")).toHaveCount(3);
    await expect(page.getByTestId("order-board-decline-charges")).toHaveText("断れる：0");
  });
});
