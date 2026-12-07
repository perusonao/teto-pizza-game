import type { Page } from "@playwright/test";
import { seedShopOrderSave, takeShopOrder } from "./orderBoard";

/**
 * Phase 5 (Q11 wave 2, E3): the shop-model start of a guided Margherita round -- a save that has served margherita, HOME
 * 「注文を受ける」 -> the board's margherita order -> PREPARE. `query` (e.g. `?pan=square&squareStart=lumpy`) rides on the first load.
 * The shop counterpart of the legacy `startLegacyMargherita` (ピザを作る → マルゲリータ → このピザを作る).
 */
export async function startShopMargherita(page: Page, query = "") {
  await seedShopOrderSave(page);
  await page.goto(`/${query}`);
  await takeShopOrder(page, "margherita");
}
