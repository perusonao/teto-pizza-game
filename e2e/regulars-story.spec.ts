import { test, expect, type Page } from "@playwright/test";

/**
 * 常連帳の「おはなし」（常連の物語案、Owner 決定 2027-01-02）。詳細シートの「ようす／おはなし」切り替えと、
 * おはなしの 6 行（5 場面＋思い出のピザ）が 1 画面に収まること（390×844 / 360×800 の両プロジェクトで実行）。
 * 検証用の `?regularsPreview=on&regularsPreset=book-full`（フミさん = 大ファン、ケンジ = 常連）を使う。
 */

const entry = (recipeId: string) => ({ recipeId, discovered: true, bestScore: 60, bestStars: 2, timesMade: 1 });

function saveWith(reputation: number) {
  return {
    schemaVersion: 2,
    dex: [entry("margherita"), entry("funghi"), entry("bismarck")],
    pitzBalance: 200,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
    missionBest: {},
    shopProgress: { reputation, grantedMenuRecipeIds: [] },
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

async function openStory(page: Page, key: string) {
  await page.goto("/");
  await page.evaluate((text) => {
    localStorage.clear();
    localStorage.setItem("teto-pizza-save-v1", text);
  }, JSON.stringify(saveWith(350)));
  await page.goto("/?regularsPreview=on&regularsPreset=book-full");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await page.getByTestId("order-board-open-book").click();
  await page.locator(`[data-testid="regulars-book-cell"][data-customer-key="${key}"]`).click();
  const sheet = page.getByTestId("regulars-book-detail");
  await expect(sheet).toBeVisible();
  await sheet.getByTestId("regulars-book-tab-story").click();
  await expect(sheet.getByTestId("regulars-book-story")).toBeVisible();
  return sheet;
}

async function expectFits(page: Page, sheet: ReturnType<Page["getByTestId"]>) {
  const { width, height } = page.viewportSize()!;
  const box = (await sheet.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(width);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(height);
  expect(await sheet.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  const story = sheet.getByTestId("regulars-book-story");
  expect(await story.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
}

test.describe("常連帳 おはなし", () => {
  test("大ファンのフミさん: 5 scenes are open, the epilogue waits for グランマピザ, and it all fits one screen", async ({ page }) => {
    const sheet = await openStory(page, "fumi");
    const lines = sheet.getByTestId("regulars-book-story-line");
    await expect(lines).toHaveCount(5);
    await expect(sheet.locator('[data-testid="regulars-book-story-line"][data-open="true"]')).toHaveCount(5);
    await expect(sheet.getByTestId("regulars-book-story-epilogue")).toHaveAttribute("data-state", "needsRecipe");
    await expect(sheet.getByTestId("regulars-book-story-epilogue")).toContainText("思い出のピザがメニューに入ると読めます");
    await expectFits(page, sheet);
  });

  test("常連のケンジ: scenes beyond 常連 are ？？？ with the next milestone; ようす brings the status back", async ({ page }) => {
    const sheet = await openStory(page, "kenji");
    await expect(sheet.locator('[data-testid="regulars-book-story-line"][data-open="true"]')).toHaveCount(3);
    await expect(sheet.locator('[data-testid="regulars-book-story-line"][data-level="3"]')).toContainText("「お得意さま」になると読めます");
    await expectFits(page, sheet);
    await sheet.getByTestId("regulars-book-tab-status").click();
    await expect(page.getByTestId("regulars-book-taste")).toBeVisible();
  });
});
