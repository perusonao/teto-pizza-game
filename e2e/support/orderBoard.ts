import { expect, type Page } from "@playwright/test";
import { withPlayedShop } from "./playedShop";

/**
 * 注文ボード (Owner 2026-11-29, docs/design/TETO_ORDER-BOARD_1.0_DESIGN_2026-11-29.md): once a save has served its first order,
 * HOME's 「注文を受ける」 and RESULT's 「次の注文へ」 open the board (shop model) instead of the single order. This starts
 * `recipeId`'s order from the open board -- the step that replaced the old ORDER dialogue's 「ピザを作る」. The round lands at PREPARE.
 */
export async function startBoardOrder(page: Page, recipeId = "margherita") {
  await expect(page.getByTestId("order-board")).toBeVisible();
  await page
    .locator(`[data-testid="order-card"][data-recipe-id="${recipeId}"]`)
    .getByRole("button", { name: /この注文を作る/ })
    .click();
}

export interface ShopOrderSave {
  /** Recipes on the menu (discovered); margherita, the first menu, is always included. */
  discovered?: readonly string[];
  /** Finite materials owned, each with `stock` units (the starters are always owned). */
  materials?: readonly string[];
  stock?: number;
  pitzBalance?: number;
  reputation?: number;
  /** The open board's orders, in order; defaults to the first of `discovered`. */
  board?: readonly string[];
  extra?: Record<string, unknown>;
}

/** Phase 5 (Q11, Issue #901): a shop-model save whose order board holds `board` -- the shop counterpart of the legacy
 *  "discovered chain + Pizza Select" seeds. Re-applied on every navigation (`addInitScript`). */
export async function seedShopOrderSave(page: Page, save: ShopOrderSave = {}) {
  const discovered = [...new Set(["margherita", ...(save.discovered ?? [])])];
  const materials = save.materials ?? [];
  const board = save.board ?? [discovered[discovered.length - 1]];
  const raw = {
    schemaVersion: 2,
    dex: discovered.map((recipeId) => ({ recipeId, discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 })),
    pitzBalance: save.pitzBalance ?? 500,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", ...materials],
    missionBest: {},
    inventory: Object.fromEntries(materials.map((id) => [id, save.stock ?? 99])),
    shopProgress: { reputation: save.reputation ?? 0, grantedMenuRecipeIds: [] },
    orderBoard: { v: 1, orders: board.map((recipeId, i) => ({ id: `board-${i + 1}`, recipeId, condition: null })), nextSeq: board.length + 1 },
    ...save.extra,
  };
  // 常連・店の規模の本番 ON 後の既存プレイヤーの保存形（スターター配布済み。枠は自動）。
  await page.addInitScript((value) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(value)), withPlayedShop(raw, { setup: false }));
}

/** HOME 「注文を受ける」 -> the board's `recipeId` order -> PREPARE (the shop model's guided round). */
export async function takeShopOrder(page: Page, recipeId: string) {
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await startBoardOrder(page, recipeId);
  await page.waitForSelector(".pizza-stage");
}
