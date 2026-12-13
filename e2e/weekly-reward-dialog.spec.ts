import { expect, test, type Page } from "@playwright/test";
import { shopResearchScene } from "../src/logic/testSupport/shopResearchScene";
import { openShopScene, SHOP_SAVE_KEY } from "./support/shopResearchSave";
import { pinLegacyShop } from "./support/legacyShop";

// 店の規模が本番 ON になった後も、旧ショップ画面・無限スターターを前提にしたこの spec は旧経路（?shopScale=off）で動かす。期待値は変えない。
test.beforeEach(async ({ page }) => {
  await pinLegacyShop(page);
});

/**
 * Issue #1080 P3 (Owner R-7 / R-8 / R-9 / R-10): the weekly ranking reward dialog on HOME.
 *
 * The server answer is set with the test-only `__tetoWeeklyRewardAnswer` (tools/testHooksPlugin.ts; no shipped build has it) and the
 * clock is fixed at 2027-02-09 (JST), so the claimable weeks are 2027-W05 .. W02 and the first paying week (2027-W01) has finished.
 * The save is a shop scene with 1,000 Pitz.
 *
 *  1 an answer that pays two weeks -> ONE dialog with both rows and the total; the Pitz are already in HOME's balance and the save;
 *    "受け取る" closes it; a reload shows nothing and pays nothing more (the week pays once)
 *  2 an answer with nothing to pay -> no dialog, the Pitz unchanged (R-9)
 *  3 a failed call -> quiet: no dialog, no error, the Pitz unchanged (R-10)
 *  4 the dialog fits one screen without scrolling on the short viewports and keeps its button reachable
 */

const SCENE = shopResearchScene("funghi");
const FIXED_NOW = new Date("2027-02-09T12:00:00+09:00");

const TWO_WEEKS = {
  status: "success",
  finalizedThrough: "weekly_2027-W05",
  rewards: [
    { periodId: "weekly_2027-W05", rank: 1, pitz: 500, score: 900 },
    { periodId: "weekly_2027-W04", rank: 4, pitz: 100, score: 620 },
  ],
} as const;

async function open(page: Page, answer: unknown) {
  await page.clock.setFixedTime(FIXED_NOW);
  await page.addInitScript((a) => {
    (globalThis as { __tetoWeeklyRewardAnswer?: unknown }).__tetoWeeklyRewardAnswer = a;
  }, answer);
  await openShopScene(page, SCENE, { pitzBalance: 1000 });
}

const savedPitz = (page: Page) => page.evaluate((key) => (JSON.parse(localStorage.getItem(key) ?? "{}") as { pitzBalance?: number }).pitzBalance, SHOP_SAVE_KEY);
const savedWeekly = (page: Page) => page.evaluate((key) => (JSON.parse(localStorage.getItem(key) ?? "{}") as { weeklyRewards?: unknown }).weeklyRewards, SHOP_SAVE_KEY);

test("a paid answer shows ONE dialog with every week and the total, pays once, and a reload shows nothing more", async ({ page }) => {
  await open(page, TWO_WEEKS);
  const dialog = page.getByTestId("weekly-reward-dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("dialog", { name: /先週のランチラッシュ結果/ })).toBeVisible();
  const rows = dialog.locator(".weekly-reward__row");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("2/01〜07");
  await expect(rows.nth(0)).toContainText("1位");
  await expect(rows.nth(0)).toContainText("+500 Pitz");
  await expect(rows.nth(1)).toContainText("4位");
  await expect(rows.nth(1)).toContainText("+100 Pitz");
  await expect(page.getByTestId("weekly-reward-total")).toContainText("+600");

  // Already paid when the dialog shows: the save holds the Pitz, both markers and the week it asked about.
  expect(await savedPitz(page)).toBe(1600);
  expect(await savedWeekly(page)).toMatchObject({
    v: 1,
    checkedThrough: "weekly_2027-W05",
    claimed: { "weekly_2027-W05": { rank: 1, pitz: 500 }, "weekly_2027-W04": { rank: 4, pitz: 100 } },
  });

  // A tap outside does not close it; the button does.
  await dialog.click({ position: { x: 4, y: 4 } });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "受け取る" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator(".home-screen")).toContainText("1,600 Pitz");

  // A reload: the same answer arrives again, the weeks have markers, so nothing is shown and nothing is added.
  await page.reload();
  await page.waitForSelector(".app-frame");
  await expect(page.locator(".home-screen")).toContainText("1,600 Pitz");
  await expect(page.getByTestId("weekly-reward-dialog")).toHaveCount(0);
  expect(await savedPitz(page)).toBe(1600);
});

test("an answer with nothing to pay shows no dialog and leaves the Pitz alone (R-9)", async ({ page }) => {
  await open(page, { status: "success", finalizedThrough: "weekly_2027-W05", rewards: [] });
  await expect(page.locator(".home-screen")).toBeVisible();
  await expect.poll(async () => (await savedWeekly(page)) as { checkedThrough?: string } | undefined).toMatchObject({ checkedThrough: "weekly_2027-W05" });
  await expect(page.getByTestId("weekly-reward-dialog")).toHaveCount(0);
  expect(await savedPitz(page)).toBe(1000);
});

test("a failed call is quiet: no dialog, no error, nothing paid (R-10)", async ({ page }) => {
  await open(page, { status: "failed", message: "network" });
  await expect(page.locator(".home-screen")).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByTestId("weekly-reward-dialog")).toHaveCount(0);
  await expect(page.locator(".save-notice")).toHaveCount(0);
  expect(await savedPitz(page)).toBe(1000);
  expect(await savedWeekly(page)).toBeUndefined();
});

for (const size of [
  { width: 390, height: 844 },
  { width: 360, height: 800 },
  { width: 360, height: 640 },
  { width: 390, height: 664 },
]) {
  test(`the dialog with four weeks fits ${size.width}x${size.height} without scrolling and its button is on screen`, async ({ page }) => {
    await page.setViewportSize(size);
    await open(page, {
      status: "success",
      finalizedThrough: "weekly_2027-W05",
      rewards: [
        { periodId: "weekly_2027-W05", rank: 1, pitz: 500, score: 900 },
        { periodId: "weekly_2027-W04", rank: 2, pitz: 300, score: 800 },
        { periodId: "weekly_2027-W03", rank: 3, pitz: 200, score: 700 },
        { periodId: "weekly_2027-W02", rank: 10, pitz: 100, score: 600 },
      ],
    });
    const panel = page.getByTestId("weekly-reward-dialog").locator(".weekly-reward__panel");
    await expect(panel).toBeVisible();
    await expect(page.getByTestId("weekly-reward-total")).toContainText("+1,100");
    const metrics = await panel.evaluate((el) => ({ client: el.clientHeight, scroll: el.scrollHeight, box: el.getBoundingClientRect().toJSON() }));
    expect(metrics.scroll).toBeLessThanOrEqual(metrics.client);
    expect(metrics.box.top).toBeGreaterThanOrEqual(0);
    expect(metrics.box.bottom).toBeLessThanOrEqual(size.height);
    const button = panel.getByRole("button", { name: "受け取る" });
    const buttonBox = (await button.boundingBox())!;
    expect(buttonBox.height).toBeGreaterThanOrEqual(44);
    expect(buttonBox.y + buttonBox.height).toBeLessThanOrEqual(size.height);
  });
}
