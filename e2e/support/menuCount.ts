import { expect, type Page } from "@playwright/test";
import { MENU_CATALOG } from "../../src/data/menuCatalog";
import { REPUTATION_TABLE } from "../../src/logic/progression/reputationTable";

/**
 * Shop model: HOME shows the menu count (discovered adopted recipes of an OPEN stage / the adopted menu), not the legacy header's Dex pill.
 * `discoveredIds` is whatever the seeded save has discovered; `reputation` is the save's `shopProgress.reputation` (0 when the save has none,
 * i.e. only stage 1 is open and a recipe of a later stage reads as 判明, not on the menu yet).
 */
export async function expectMenuCount(page: Page, discoveredIds: readonly string[], message?: string, reputation = 0) {
  const stageOf = new Map(MENU_CATALOG.map((e) => [e.recipeId as string, e.chapter]));
  const open = (id: string) => {
    const chapter = stageOf.get(id);
    return chapter !== undefined && reputation >= REPUTATION_TABLE.chapterFloors[chapter - 1];
  };
  const n = new Set(discoveredIds.filter(open)).size;
  await expect(page.getByTestId("home-info-menu").locator(".home-status__menu-count"), message).toHaveText(`${n}/${MENU_CATALOG.length}`);
}
