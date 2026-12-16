import { expect, test, type Page } from "@playwright/test";
import { completeDough2Step, enterBakePaused, landNeedleAndTakeOut, paintSauceRing, startLunchRushMission, tapDoughPercent } from "./gestures";

/**
 * Issue #939: leaving an in-progress round via 🏠ホーム uses the in-app LeaveHomeConfirmDialog
 * instead of browser-native window.confirm (which headless/automated browsers auto-dismiss).
 * Drives the shop model's first Margherita order (the exact reproduction path of the issue)
 * across DOUGH -> SAUCE -> CHEESE -> TOPPING -> BAKE -> CUT.
 */

async function openFirstShopOrder(page: Page) {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await page.getByRole("button", { name: /ピザを作る/ }).click();
  await expect(page.getByTestId("order-card-hint")).toBeVisible();
}

const homeButton = (page: Page) => page.locator(".app-header__home-button");
const confirmDialog = (page: Page) => page.getByTestId("leave-home-confirm-dialog");

test("shop order: DOUGH leaves immediately; SAUCE/CHEESE/TOPPING/BAKE/CUT use in-app modal and never window.confirm", async ({ page }) => {
  test.setTimeout(90_000);
  page.on("dialog", () => {
    throw new Error("browser confirm must not be used for HOME leave confirmation");
  });

  // 1. DOUGH: leaves immediately without modal
  await openFirstShopOrder(page);
  await homeButton(page).click();
  await expect(confirmDialog(page)).toHaveCount(0);
  await expect(page.locator(".home-screen")).toBeVisible();

  // 2. SAUCE (untouched): modal opens, 続ける stays, ホームに戻る leaves to HOME
  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await page.getByRole("button", { name: /ピザを作る/ }).click();
  await completeDough2Step(page);
  await page.getByRole("button", { name: /^次へ/ }).click();
  await expect(page.getByTestId("order-card-hint")).toContainText("トマトソースを塗ろう");

  await homeButton(page).click();
  await expect(confirmDialog(page)).toBeVisible();
  await expect(confirmDialog(page)).toHaveAttribute("data-leave-kind", "unbaked");
  await expect(confirmDialog(page)).toContainText("ピザ作りを中断してホームに戻りますか？");
  await confirmDialog(page).getByRole("button", { name: "続ける" }).click();
  await expect(confirmDialog(page)).toHaveCount(0);
  await expect(page.getByTestId("order-card-hint")).toContainText("トマトソースを塗ろう");

  await homeButton(page).click();
  await expect(confirmDialog(page)).toBeVisible();
  await confirmDialog(page).getByRole("button", { name: "ホームに戻る" }).click();
  await expect(page.locator(".home-screen")).toBeVisible();

  // 3. SAUCE (painted) -> CHEESE -> TOPPING -> BAKE -> CUT (baked R8 modal)
  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await page.getByRole("button", { name: /ピザを作る/ }).click();
  await completeDough2Step(page);
  await page.getByRole("button", { name: /^次へ/ }).click();
  await page.getByRole("button", { name: /トマトソース/ }).click();
  await paintSauceRing(page, 25, 16);

  // SAUCE painted -> cancel
  await homeButton(page).click();
  await expect(confirmDialog(page)).toHaveAttribute("data-leave-kind", "unbaked");
  await confirmDialog(page).getByRole("button", { name: "続ける" }).click();
  await expect(confirmDialog(page)).toHaveCount(0);

  // CHEESE -> cancel
  await page.getByRole("button", { name: /^次へ/ }).click();
  await homeButton(page).click();
  await expect(confirmDialog(page)).toHaveAttribute("data-leave-kind", "unbaked");
  await confirmDialog(page).getByRole("button", { name: "続ける" }).click();

  await page.getByRole("button", { name: /モッツァレラ/ }).click();
  await tapDoughPercent(page, 40, 50);
  await tapDoughPercent(page, 60, 50);
  await tapDoughPercent(page, 50, 30);

  // TOPPING -> cancel
  await page.getByRole("button", { name: /^次へ/ }).click();
  await homeButton(page).click();
  await expect(confirmDialog(page)).toHaveAttribute("data-leave-kind", "unbaked");
  await confirmDialog(page).getByRole("button", { name: "続ける" }).click();

  await page.getByRole("button", { name: /バジル/ }).click();
  await tapDoughPercent(page, 45, 55);
  await tapDoughPercent(page, 55, 45);

  // BAKE -> cancel (needle freezes while modal is open), then bake to CUT
  await enterBakePaused(page);
  await expect(page.locator(".bake-gauge__needle")).toBeVisible();
  await homeButton(page).click();
  await expect(confirmDialog(page)).toHaveAttribute("data-leave-kind", "unbaked");
  const pausedLeft = await page.locator(".bake-gauge__needle").evaluate((el) => (el as HTMLElement).style.left);
  await page.clock.runFor(300);
  const stillPausedLeft = await page.locator(".bake-gauge__needle").evaluate((el) => (el as HTMLElement).style.left);
  expect(stillPausedLeft).toBe(pausedLeft);
  await confirmDialog(page).getByRole("button", { name: "続ける" }).click();

  // Complete bake into CUT and verify baked R8 confirmation copy + leave
  // Keep the needle stopped between observing the target and clicking. A late
  // real-time click can overbake the order and skip CUT entirely (#394).
  await landNeedleAndTakeOut(page, { start: 62, end: 78 }, { finish: false });
  await expect(page.getByRole("button", { name: /切り終わる/ })).toBeVisible();

  await homeButton(page).click();
  await expect(confirmDialog(page)).toBeVisible();
  await expect(confirmDialog(page)).toHaveAttribute("data-leave-kind", "baked");
  await expect(confirmDialog(page)).toContainText("図鑑に登録");
  await confirmDialog(page).getByRole("button", { name: "ホームに戻る" }).click();
  await expect(page.locator(".home-screen")).toBeVisible();
  await expect(page.locator('[data-round-notice="settled"]')).toBeVisible();
});

/** #881: during a Lunch Rush run 🏠ホーム must never be a dead button -- it asks, and 続ける / ホームに戻る both work. */
test("Lunch Rush: ホーム asks first (even on the DOUGH step), 続ける keeps the run, ホームに戻る leaves it (#881)", async ({ page }) => {
  test.setTimeout(60_000);
  page.on("dialog", () => {
    throw new Error("browser confirm must not be used for HOME leave confirmation");
  });
  await startLunchRushMission(page, 180);
  await homeButton(page).click();
  await expect(confirmDialog(page)).toBeVisible();
  await expect(confirmDialog(page)).toHaveAttribute("data-leave-kind", "unbaked");
  await confirmDialog(page).getByRole("button", { name: "続ける" }).click();
  await expect(confirmDialog(page)).toHaveCount(0);
  await expect(page.locator(".pizza-stage")).toBeVisible();
  await expect(page.locator(".home-screen")).toHaveCount(0);

  await homeButton(page).click();
  await confirmDialog(page).getByRole("button", { name: "ホームに戻る" }).click();
  await expect(page.locator(".home-screen")).toBeVisible();
  // the run is gone: no Lunch Rush play surface is left behind
  await expect(page.locator(".pizza-stage")).toHaveCount(0);
});
