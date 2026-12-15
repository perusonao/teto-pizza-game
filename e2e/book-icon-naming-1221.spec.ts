import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";

/**
 * Issue #1221 P1-3「呼び名と 📖 の整理」: 常連帳の入口（ホームのカード・注文ボードのボタン）と常連帳の見出しは、図鑑の本とは別の
 * 専用 SVG（`regulars`）で出し、OS の絵文字 📖 を出さない。注文ボードの見出しは 1 行のまま、ボタン・残高が画面からはみ出さない。
 * 各プロジェクトの幅（390×844 / 360×800）と 375×667 で確かめ、CI では画面写真を HTML レポートに添付する
 * （HV_SCREENSHOT_DIR を指定すればそこにも保存する）。
 */

const entry = (recipeId: string) => ({ recipeId, discovered: true, bestScore: 60, bestStars: 2, timesMade: 1 });

const SAVE = {
  schemaVersion: 2,
  dex: [entry("margherita"), entry("funghi"), entry("bismarck")],
  pitzBalance: 200,
  ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
  missionBest: {},
  shopProgress: { reputation: 5, grantedMenuRecipeIds: [] },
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

async function openHome(page: Page) {
  await page.goto("/");
  await page.evaluate((text) => {
    localStorage.clear();
    localStorage.setItem("teto-pizza-save-v1", text);
  }, JSON.stringify(SAVE));
  await page.goto("/");
  await page.waitForSelector(".app-frame");
}

async function shot(page: Page, testInfo: TestInfo, name: string) {
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (!process.env.CI && !dir) return;
  const file = `${name}.png`;
  const body = await page.screenshot();
  if (dir) {
    mkdirSync(dir, { recursive: true });
    await page.screenshot({ path: `${dir}/${file}` });
  }
  await testInfo.attach(file, { body, contentType: "image/png" });
}

async function walk(page: Page, testInfo: TestInfo, tag: string) {
  await openHome(page);
  const card = page.getByTestId("home-open-regulars-book");
  await expect(card.locator('[data-ui-icon="regulars"]')).toBeVisible();
  await expect(card).not.toContainText("\u{1F4D6}");
  await shot(page, testInfo, `home-${tag}`);

  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await expect(page.getByTestId("order-board")).toBeVisible();
  const book = page.getByTestId("order-board-open-book");
  await expect(book.locator('[data-ui-icon="regulars"]')).toBeVisible();
  await expect(book).toContainText("常連帳");
  await expect(book).not.toContainText("\u{1F4D6}");
  // 見出しは 1 行（ホームのボタン 40px＋上下の余白）で、残高が画面の右端からはみ出さない。
  const header = page.locator(".order-board-screen > .app-header");
  const m = await header.evaluate((el) => {
    const h = el.getBoundingClientRect();
    const bal = (el.querySelector(".order-board__balance") as HTMLElement).getBoundingClientRect();
    return { height: h.height, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, balanceRight: bal.right, viewport: window.innerWidth };
  });
  expect(m.height).toBeLessThanOrEqual(57);
  expect(m.scrollWidth).toBeLessThanOrEqual(m.clientWidth);
  expect(m.balanceRight).toBeLessThanOrEqual(m.viewport);
  const menu = page.getByTestId("order-board-edit-menu");
  if (await menu.count()) {
    await expect(menu.locator('[data-ui-icon="menu"]')).toBeVisible();
    await expect(menu).not.toContainText("\u{1F4D6}");
  }
  await shot(page, testInfo, `order-board-${tag}`);

  await book.click();
  const title = page.locator(".regulars-book .app-header__title");
  await expect(title.locator('[data-ui-icon="regulars"]')).toBeVisible();
  await expect(title).toHaveText(/常連帳/);
  await shot(page, testInfo, `regulars-book-${tag}`);
}

test.describe("Issue #1221 P1-3: 常連帳の絵は専用の SVG", () => {
  test("project viewport: ホーム・注文ボード・常連帳", async ({ page }, testInfo) => {
    await walk(page, testInfo, testInfo.project.name);
  });

  test("375×667: ホーム・注文ボード・常連帳", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await walk(page, testInfo, `375x667-${testInfo.project.name}`);
  });
});
