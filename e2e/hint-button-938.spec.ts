import { expect, test, type Page } from "@playwright/test";
import { advanceMakingStepAllowingSauceless, completeDough2Step, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Issue #938 + Issue #954: in an order round 「ヒント」 swaps the order card's line for its explicit wording, so a pressable
 * 「ヒント」 must always do something visible: enabled only while a press changes the card, and disabled (faded) otherwise.
 * Issue #954 & PR #957: each PREPARE step (DOUGH / SAUCE / CHEESE / TOPPING) shows only its own step's copy (no sauce copy
 * lingering in CHEESE when sauce was skipped, no mozzarella copy leaking into SAUCE after painting sauce), and CHEESE / TOPPING
 * have tap-accurate normal + explicit pairs.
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

test("order round: 「ヒント」 is enabled only while a press changes the order card and every step keeps its own copy (DOUGH, SAUCE, CHEESE, TOPPING)", async ({ page }) => {
  await openFirstShopOrder(page);
  await pressShowsMore(page);

  await completeDough2Step(page);
  await page.getByRole("button", { name: /^次へ/ }).click();
  await expect(card(page)).toContainText("トマトソースを塗ろう");
  await pressShowsMore(page);
  await expect(card(page)).toContainText("ふちの近くまで大胆に広げてみて");

  await page.getByRole("button", { name: /トマトソース/ }).click();
  await paintSauceRing(page, 25, 16);
  // PR #957: painting sauce while still on SAUCE must stay on SAUCE copy (never leak mozzarella/CHEESE copy).
  await expect(card(page)).toContainText("ソースが塗れたよ");
  await expect(card(page)).not.toContainText("モッツァレラ");
  await expect(hint(page)).toBeDisabled();

  await page.getByRole("button", { name: /^次へ/ }).click();
  // Issue #954: CHEESE has its own tap-accurate normal and explicit copy.
  await expect(card(page)).toContainText("モッツァレラ");
  await expect(card(page)).toContainText("タップ");
  await expect(card(page)).not.toContainText("ドラッグ");
  await pressShowsMore(page);
  await expect(card(page)).toContainText("モッツァレラを選んでピザをタップ");

  await page.getByRole("button", { name: /モッツァレラ/ }).click();
  await tapDoughPercent(page, 40, 50);
  await tapDoughPercent(page, 60, 50);
  await tapDoughPercent(page, 50, 32);
  // Placing required cheese while still on CHEESE must stay on CHEESE copy (never leak basil/TOPPING copy).
  await expect(card(page)).toContainText("チーズがのったよ");
  await expect(card(page)).not.toContainText("バジル");
  await expect(hint(page)).toBeDisabled();

  await page.getByRole("button", { name: /^次へ/ }).click();
  await expect(card(page)).toContainText("バジル");
  await expect(card(page)).toContainText("タップ");
  await expect(card(page)).not.toContainText("ドラッグ");
  await pressShowsMore(page);
  await expect(card(page)).toContainText("バジルを選んでピザをタップ");

  await page.getByRole("button", { name: /バジル/ }).click();
  await tapDoughPercent(page, 45, 55);
  await tapDoughPercent(page, 55, 45);
  await expect(card(page)).toContainText("焼く！");
  await expect(hint(page)).toBeDisabled();
});

test("Issue #954: advancing to CHEESE without painting sauce still shows CHEESE normal and explicit copy (never SAUCE)", async ({ page }) => {
  await openFirstShopOrder(page);
  await completeDough2Step(page);
  await page.getByRole("button", { name: /^次へ/ }).click(); // DOUGH -> SAUCE
  await expect(card(page)).toContainText("トマトソースを塗ろう");

  await advanceMakingStepAllowingSauceless(page); // SAUCE (unpainted) -> CHEESE
  await expect(card(page)).toContainText("モッツァレラ");
  await expect(card(page)).not.toContainText("トマトソース");
  await pressShowsMore(page);
  await expect(card(page)).toContainText("モッツァレラを選んでピザをタップ");
  await expect(card(page)).not.toContainText("トマトソース");
});
