import { test, expect, type Page } from "@playwright/test";
import { completeDoughStep, enterBakePaused, paintSauceRing, playFullMargheritaRound, tapDoughPercent } from "./gestures";
import { startBoardOrder } from "./support/orderBoard";
import { pinLegacyShop } from "./support/legacyShop";

// 店の規模が本番 ON になった後も、旧ショップ画面・無限スターターを前提にしたこの spec は旧経路（?shopScale=off）で動かす。期待値は変えない。
test.beforeEach(async ({ page }) => {
  await pinLegacyShop(page);
});

/**
 * 上級注文 1.0 PR-4（docs/design/TETO_ADVANCED-ORDERS_1.0_DESIGN_2026-12-11.md §9・§11.1）: 焼き上級の画面。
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
      { id: "board-1", recipeId: "margherita", condition: null }, // 焼き上級
      { id: "board-2", recipeId: "funghi", condition: { kind: "QUALITY", minStars: 3 } },
      { id: "board-3", recipeId: "bismarck", condition: null },
    ],
    nextSeq: 4,
  },
  advancedOrders: { v: 1, onBoard: [{ kind: "BAKE", orderId: "board-1" }] },
};

async function openBoard(page: Page, query: string) {
  await page.addInitScript((text) => localStorage.setItem("teto-pizza-save-v1", text), JSON.stringify(SAVE));
  await page.goto(`/${query}`);
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await expect(page.getByTestId("order-board")).toBeVisible();
}

/** 焼くを押す直前まで（生地・ソース・チーズ・バジル）。焼きは各テストが `enterBakePaused` で時計を止めて始める。 */
async function playToBakeStart(page: Page) {
  await completeDoughStep(page);
  await page.getByRole("button", { name: /次へ/ }).click();
  await page.getByRole("button", { name: /トマトソース/ }).click();
  await paintSauceRing(page, 25, 16);
  await page.getByRole("button", { name: /次へ/ }).click();
  await page.getByRole("button", { name: /モッツァレラ/ }).click();
  await tapDoughPercent(page, 40, 50);
  await tapDoughPercent(page, 60, 50);
  await tapDoughPercent(page, 50, 30);
  await page.getByRole("button", { name: /次へ/ }).click();
  if (await page.getByRole("button", { name: /バジル/ }).count()) {
    await page.getByRole("button", { name: /バジル/ }).click();
    await tapDoughPercent(page, 45, 55);
    await tapDoughPercent(page, 55, 45);
  }
}

const zonesOpacity = (page: Page) => page.getByTestId("bake-gauge-zones").evaluate((el) => parseFloat((el as HTMLElement).style.opacity || "1"));

test.describe("上級注文 1.0 PR-4 焼き上級", () => {
  test("flag OFF (?advancedOrdersPreview=off): a stored BAKE mark changes nothing — zones stay, no 目安なし mark", async ({ page }) => {
    // 本番フラグの値に依らず OFF の経路を確かめる（`ADVANCED_ORDERS_ENABLED` を ON にした後もこのテストは OFF のまま意味を持つ）。
    await openBoard(page, "?advancedOrdersPreview=off");
    await expect(page.getByTestId("order-card-advanced-ribbon")).toHaveCount(0);
    await startBoardOrder(page, "margherita");
    await page.waitForSelector(".pizza-stage");
    await playToBakeStart(page);
    await enterBakePaused(page);
    await expect(page.getByTestId("bake-advanced-mark")).toHaveCount(0);
    await page.clock.runFor(2_000);
    await expect(page.locator(".bake-gauge__target")).toBeVisible();
    expect(await page.getByTestId("bake-gauge-zones").getAttribute("data-advanced-bake")).toBeNull();
  });

  test("bake-advanced round: zones fade out on the bake clock, the needle stays, then result row", async ({ page }) => {
    await openBoard(page, "?advancedOrdersPreview=on");
    await expect(page.getByTestId("order-card-advanced-ribbon").first()).toHaveText("上級・目安なし");
    await startBoardOrder(page, "margherita");
    await page.waitForSelector(".pizza-stage");
    // 記憶注文ではない: 見本を自動で開かない。
    await expect(page.getByTestId("memorize-start")).toHaveCount(0);
    await playToBakeStart(page);
    // Pause before starting the bake so WebKit latency cannot advance the fade clock.
    const now = Date.now();
    await page.clock.install({ time: now });
    await page.clock.pauseAt(now + 1_000);
    await page.getByRole("button", { name: /焼く/ }).click();
    await expect(page.getByTestId("bake-advanced-mark")).toHaveText("目安なし");
    await expect(page.locator(".bake-oven__caption")).not.toContainText("緑のゾーン");

    // 時計は止まっている（開始直後）: ゾーンは見えている。時計を進めると消え、針は残る。
    expect(await zonesOpacity(page)).toBe(1);
    await page.clock.runFor(300);
    await expect.poll(() => zonesOpacity(page), { timeout: 5_000 }).toBe(1); // 0.3 秒: まだ薄くならない
    await page.clock.runFor(2_000);
    await expect.poll(() => zonesOpacity(page), { timeout: 5_000 }).toBeLessThan(0.05);
    await expect(page.locator(".bake-gauge__needle")).toBeVisible();
  });

  test("bake-advanced through to the result: the 上級（目安なし） row (no 見本と比べる)", async ({ page }) => {
    await openBoard(page, "?advancedOrdersPreview=on");
    await startBoardOrder(page, "margherita");
    await page.waitForSelector(".pizza-stage");
    await playFullMargheritaRound(page);
    await expect(page.getByTestId("result-service")).toBeVisible();
    const row = page.getByTestId("result-advanced-row");
    await expect(row).toBeVisible();
    await expect(row).toHaveAttribute("data-advanced-kind", "BAKE");
    await expect(page.getByTestId("result-advanced-text")).toContainText("上級（目安なし）");
    await expect(page.getByTestId("result-advanced-compare")).toHaveCount(0);
    const vp = page.viewportSize()!;
    const box = (await row.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });

  test("普通に作る then cook: zones stay visible for the whole bake", async ({ page }) => {
    await openBoard(page, "?advancedOrdersPreview=on");
    await page.getByTestId("order-card-downgrade").click();
    await startBoardOrder(page, "margherita");
    await page.waitForSelector(".pizza-stage");
    await playToBakeStart(page);
    await enterBakePaused(page);
    await expect(page.getByTestId("bake-advanced-mark")).toHaveCount(0);
    await page.clock.runFor(2_000);
    expect(await page.getByTestId("bake-gauge-zones").getAttribute("data-advanced-bake")).toBeNull();
    await expect(page.locator(".bake-gauge__target")).toBeVisible();
  });
});
