import { expect, test, type Page } from "@playwright/test";
import { completeDough2Step, paintSauceRing } from "./gestures";

/**
 * Issue #938: in an order round 「ヒント」 only swaps the order card's line for its explicit wording, so a press could change
 * nothing on screen (a second press, or a step whose explicit line equals the plain one). A pressable 「ヒント」 must always do
 * something visible: it is enabled only while a press changes the card, and disabled (faded) otherwise. Drives the shop model's
 * first order (production's default) through the real UI: DOUGH and SAUCE (the steps of the report), then CHEESE.
 */

async function openFirstShopOrder(page: Page) {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/?progression=shop");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await page.getByRole("button", { name: /ピザを作る/ }).click();
  await expect(page.getByTestId("order-card-hint")).toBeVisible();
}

const hint = (page: Page) => page.locator(".prepare-bake-bar").getByRole("button", { name: "ヒント" });
const card = (page: Page) => page.getByTestId("order-card-hint");

async function pressShowsMore(page: Page) {
  const before = await card(page).textContent();
  await expect(hint(page)).toBeEnabled();
  await hint(page).click();
  await expect(card(page)).not.toHaveText(before ?? "");
  // The explicit line is on the card now; a second press would change nothing, so the button says so.
  await expect(hint(page)).toBeDisabled();
}

test("order round: 「ヒント」 is enabled only while a press changes the order card (DOUGH, SAUCE, CHEESE)", async ({ page }) => {
  await openFirstShopOrder(page);
  await pressShowsMore(page);

  await completeDough2Step(page);
  await page.getByRole("button", { name: /^次へ/ }).click();
  await expect(card(page)).toContainText("トマトソースを塗ろう");
  await pressShowsMore(page);
  await expect(card(page)).toContainText("ふちの近くまで大胆に広げてみて");

  await page.getByRole("button", { name: /トマトソース/ }).click();
  await paintSauceRing(page, 25, 16);
  await page.getByRole("button", { name: /^次へ/ }).click();
  // CHEESE: the explicit line is the plain one, so a press would change nothing -- disabled from the start.
  await expect(card(page)).toContainText("モッツァレラ");
  await expect(hint(page)).toBeDisabled();
});
