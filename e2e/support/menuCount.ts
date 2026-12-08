import { expect, type Page } from "@playwright/test";
import { MENU_CATALOG } from "../../src/data/menuCatalog";

/**
 * Shop model: HOME shows the menu count (discovered adopted recipes / the adopted menu), not the legacy header's Dex pill.
 * `discoveredIds` is whatever the seeded save has discovered; only adopted recipes count.
 */
export async function expectMenuCount(page: Page, discoveredIds: readonly string[], message?: string) {
  const adopted = new Set(MENU_CATALOG.map((e) => e.recipeId as string));
  const n = new Set(discoveredIds.filter((id) => adopted.has(id))).size;
  await expect(page.getByTestId("home-info-menu").locator(".home-status__menu-count"), message).toHaveText(`${n}/${MENU_CATALOG.length}`);
}
