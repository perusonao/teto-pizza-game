import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";

/**
 * Issue #1221 P1-2: 注文ボード右上の常連帳の入口は、狭い幅（390・375・360）でも「📖 常連帳」と文字を出す
 * （ホームの常連帳カード #1222 と同じ呼び名）。見出しは 1 行のまま、ボタン・残高が画面からはみ出さず、
 * 見出しの「注文ボード」も切れないこと。各プロジェクトの幅（390×844 / 360×800）と 375×667 で確かめる。
 * CI では画面写真を HTML レポートに添付する（HV_SCREENSHOT_DIR を指定すればそこにも保存する）。
 */

const entry = (recipeId: string) => ({ recipeId, discovered: true, bestScore: 60, bestStars: 2, timesMade: 1 });

function save(pitzBalance: number) {
  return {
    schemaVersion: 2,
    dex: [entry("margherita"), entry("funghi"), entry("bismarck")],
    pitzBalance,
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
}

async function openBoard(page: Page, pitzBalance: number) {
  await page.goto("/");
  await page.evaluate((text) => {
    localStorage.clear();
    localStorage.setItem("teto-pizza-save-v1", text);
  }, JSON.stringify(save(pitzBalance)));
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await expect(page.getByTestId("order-board")).toBeVisible();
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

/** 見出しの 4 つ（ホーム・見出し・常連帳・残高）が 1 行に左から並び、画面に収まり、文字が切れていないこと。 */
async function expectHeaderFits(page: Page) {
  const header = page.locator(".order-board-screen > .app-header");
  const m = await header.evaluate((el) => {
    const box = (sel: string) => {
      const n = el.querySelector(sel) as HTMLElement;
      const r = n.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, scrollWidth: n.scrollWidth, clientWidth: n.clientWidth };
    };
    const h = el.getBoundingClientRect();
    return {
      header: { top: h.top, bottom: h.bottom, height: h.height, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth },
      viewport: window.innerWidth,
      home: box(".app-header__home-button"),
      title: box(".app-header__title"),
      book: box(".order-board__book-button"),
      label: box(".order-board__book-label"),
      balance: box(".order-board__balance"),
    };
  });
  // 1 行のまま（ホームのボタン 40px＋上下の余白 16px）。
  expect(m.header.height).toBeLessThanOrEqual(57);
  expect(m.header.scrollWidth).toBeLessThanOrEqual(m.header.clientWidth);
  const row = [m.home, m.title, m.book, m.balance];
  for (const b of row) {
    expect(b.top).toBeGreaterThanOrEqual(m.header.top - 0.5);
    expect(b.bottom).toBeLessThanOrEqual(m.header.bottom + 0.5);
  }
  for (let i = 1; i < row.length; i += 1) expect(row[i].left).toBeGreaterThanOrEqual(row[i - 1].right - 0.5);
  expect(m.balance.right).toBeLessThanOrEqual(m.viewport);
  // 「注文ボード」が省略記号で切れていない。
  expect(m.title.scrollWidth).toBeLessThanOrEqual(m.title.clientWidth + 1);
  // 「常連帳」の文字が出ている。
  expect(m.label.right - m.label.left).toBeGreaterThan(20);
  expect(m.book.bottom - m.book.top).toBeGreaterThanOrEqual(32);
}

test.describe("Issue #1221 P1-2: 注文ボードの常連帳の入口に文字を出す", () => {
  test("project viewport: 「常連帳」の文字が出て、見出しは 1 行に収まる", async ({ page }, testInfo) => {
    await openBoard(page, 200);
    const book = page.getByTestId("order-board-open-book");
    await expect(book).toBeVisible();
    await expect(book).toContainText("常連帳");
    await expect(page.locator(".order-board__book-label")).toBeVisible();
    await expectHeaderFits(page);
    await shot(page, testInfo, `order-board-book-label-${testInfo.project.name}`);
    await book.click();
    await expect(page.getByTestId("regulars-book")).toBeVisible();
  });

  test("project viewport: 残高が 5 桁でも見出しは 1 行に収まる", async ({ page }) => {
    await openBoard(page, 99999);
    await expect(page.locator(".order-board__book-label")).toBeVisible();
    await expectHeaderFits(page);
  });

  test("375×667: 「常連帳」の文字が出て、見出しは 1 行に収まる", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await openBoard(page, 200);
    await expect(page.locator(".order-board__book-label")).toBeVisible();
    await expectHeaderFits(page);
    await shot(page, testInfo, `order-board-book-label-375x667-${testInfo.project.name}`);
  });
});
