import { expect, type Page } from "@playwright/test";

/**
 * 注文ボード (Owner 2026-11-29, docs/design/TETO_ORDER-BOARD_1.0_DESIGN_2026-11-29.md): once a save has served its first order,
 * HOME's 「注文を受ける」 and RESULT's 「次の注文へ」 open the board (shop model) instead of the single Mito order. This starts
 * `recipeId`'s order from the open board -- the step that replaced the old ORDER dialogue's 「ピザを作る」. The round lands at PREPARE.
 */
export async function startBoardOrder(page: Page, recipeId = "margherita") {
  await expect(page.getByTestId("order-board")).toBeVisible();
  await page
    .locator(`[data-testid="order-card"][data-recipe-id="${recipeId}"]`)
    .getByRole("button", { name: /この注文を作る/ })
    .click();
}
