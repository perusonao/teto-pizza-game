import { test, expect, type Page } from "@playwright/test";

/**
 * 常連 1.0 PR-4（docs/design/TETO_REGULARS-SYSTEM_1.0_DESIGN_2026-12-06.md §5.4・§9）: 常連帳。
 * `REGULARS_ENABLED` は本番 ON（Owner 決定 2026-12-13）。検証用の `?regularsPreview=on`（＋検証用プリセット `&regularsPreset=`）で ON にして確かめる。
 * 10 人がスクロールなしで 1 画面に収まること・未登場のシルエット・詳細シート（390×844 / 360×800 の両プロジェクトで実行）。
 */

const entry = (recipeId: string) => ({ recipeId, discovered: true, bestScore: 60, bestStars: 2, timesMade: 1 });

const BOARD = {
  v: 1,
  orders: [
    { id: "board-1", recipeId: "margherita", condition: null },
    { id: "board-2", recipeId: "funghi", condition: null },
    { id: "board-3", recipeId: "bismarck", condition: null },
  ],
  nextSeq: 4,
};

/** reputation: 5 = 屋台（段階 1）、350 = 伝説の店（段階 5。10 人すべてに会える）。 */
function saveWith(reputation: number) {
  return {
    schemaVersion: 2,
    dex: [entry("margherita"), entry("funghi"), entry("bismarck")],
    pitzBalance: 200,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
    missionBest: {},
    shopProgress: { reputation, grantedMenuRecipeIds: [] },
    orderBoard: BOARD,
  };
}

async function openBoard(page: Page, query: string, reputation: number) {
  await page.goto("/");
  await page.evaluate((text) => {
    localStorage.clear();
    localStorage.setItem("teto-pizza-save-v1", text);
  }, JSON.stringify(saveWith(reputation)));
  await page.goto(`/${query}`);
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await expect(page.getByTestId("order-board")).toBeVisible();
}

async function openBook(page: Page, query: string, reputation: number) {
  await openBoard(page, query, reputation);
  await page.getByTestId("order-board-open-book").click();
  await expect(page.getByTestId("regulars-book")).toBeVisible();
}

const cell = (page: Page, key: string) => page.locator(`[data-testid="regulars-book-cell"][data-customer-key="${key}"]`);

test.describe("常連 1.0 PR-4 常連帳", () => {
  test("production default (no query): the entrance to the book is shown (Owner 2026-12-13)", async ({ page }) => {
    await openBoard(page, "", 350);
    await expect(page.getByTestId("order-board-open-book")).toBeVisible();
  });

  test("flag ON: the entrance opens the book and 戻る returns to the board", async ({ page }) => {
    await openBook(page, "?regularsPreview=on&regularsPreset=book-full", 350);
    await page.getByTestId("regulars-book-back").click();
    await expect(page.getByTestId("order-board")).toBeVisible();
    await expect(page.getByTestId("regulars-book")).toHaveCount(0);
  });

  test("all ten regulars fit one screen without scrolling (stage 5, every regular met)", async ({ page }) => {
    await openBook(page, "?regularsPreview=on&regularsPreset=book-full", 350);
    await expect(page.getByTestId("regulars-book-cell")).toHaveCount(10);
    await expect(page.locator('[data-testid="regulars-book-cell"][data-met="true"]')).toHaveCount(10);

    const { width, height } = page.viewportSize()!;
    for (const c of await page.getByTestId("regulars-book-cell").all()) {
      const box = (await c.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
      // Nothing inside a cell is clipped (the cell itself does not overflow its own box).
      const clipped = await c.evaluate((el) => el.scrollHeight - el.clientHeight);
      expect(clipped).toBeLessThanOrEqual(1);
    }
    const overflow = await page.evaluate(() => {
      const g = document.querySelector('[data-testid="regulars-book-grid"]') as HTMLElement;
      return { doc: document.documentElement.scrollHeight - window.innerHeight, grid: g.scrollHeight - g.clientHeight };
    });
    expect(overflow.doc).toBeLessThanOrEqual(0);
    expect(overflow.grid).toBeLessThanOrEqual(0);

    // The preset's spread of hearts is visible (0..4).
    await expect(cell(page, "fumi").getByTestId("regulars-book-hearts")).toHaveAttribute("data-hearts", "4");
    await expect(cell(page, "mika").getByTestId("regulars-book-hearts")).toHaveAttribute("data-hearts", "0");
  });

  test("regulars whose stage is not reached are silhouettes with 「<stage>で会える」 and cannot be opened (stage 1)", async ({ page }) => {
    await openBook(page, "?regularsPreview=on", 5);
    await expect(page.getByTestId("regulars-book-cell")).toHaveCount(10);
    await expect(page.locator('[data-testid="regulars-book-cell"][data-met="true"]')).toHaveCount(3);
    const locked = page.locator('[data-testid="regulars-book-cell"][data-met="false"]');
    await expect(locked).toHaveCount(7);
    await expect(cell(page, "marco")).toContainText("有名店で会える");
    await expect(cell(page, "gen")).toContainText("伝説の店で会える");
    await expect(cell(page, "marco")).not.toContainText("マルコ");
    await cell(page, "gen").click({ force: true });
    await expect(page.getByTestId("regulars-book-detail")).toHaveCount(0);

    const { height } = page.viewportSize()!;
    for (const c of await page.getByTestId("regulars-book-cell").all()) {
      const box = (await c.boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(height);
    }
  });

  test("the detail sheet shows taste, satisfaction and recipe icons, fits the viewport, and closes", async ({ page }) => {
    await openBook(page, "?regularsPreview=on&regularsPreset=fumi-28", 5);
    await cell(page, "fumi").click();
    const sheet = page.getByTestId("regulars-book-detail");
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("heading", { name: "フミさん" })).toBeVisible();
    await expect(page.getByTestId("regulars-book-taste")).toContainText("あっさり");
    await expect(page.getByTestId("regulars-book-satisfaction")).toHaveText("28");
    await expect(page.getByTestId("regulars-book-detail-next")).toContainText("常連」まであと 12");
    // margherita is on the menu (coloured); the rest of フミさん's recipes are still "？".
    await expect(sheet.locator('[data-testid="regulars-book-recipe"][data-in-menu="true"]')).toHaveCount(1);
    expect(await sheet.locator('[data-testid="regulars-book-recipe"][data-in-menu="false"]').count()).toBeGreaterThan(0);

    const { width, height } = page.viewportSize()!;
    const box = (await sheet.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(height);
    expect(await sheet.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);

    await sheet.getByRole("button", { name: "閉じる" }).click();
    await expect(sheet).toHaveCount(0);
    await expect(page.getByTestId("regulars-book")).toBeVisible();
  });

  test("an unknown preset name changes nothing (every regular at 0, still opens)", async ({ page }) => {
    await openBook(page, "?regularsPreview=on&regularsPreset=nope", 5);
    await expect(cell(page, "fumi").getByTestId("regulars-book-hearts")).toHaveAttribute("data-hearts", "0");
    await expect(cell(page, "fumi").getByTestId("regulars-book-level")).toHaveText("はじめまして");
  });
});
