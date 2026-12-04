import type { Page } from "@playwright/test";

export const LEGACY_PROGRESSION_QUERY = "?progression=legacy";

export function legacyProgressionUrl(path = "/") {
  const [pathname, query] = path.split("?");
  const params = new URLSearchParams(query);
  params.set("progression", "legacy");
  return `${pathname}?${params}`;
}

/**
 * Legacy-only boot helper (Phase 5 PR-1): kept solely for specs that assert pre-Dough 2.0 / legacy-only UI
 * (removed together with legacy dough UI in Phase 5 PR-4 / item 2-7).
 */
export async function startLegacyMargherita(page: Page, query = "") {
  await page.addInitScript(() => {
    localStorage.setItem(
      "teto-pizza-save-v1",
      JSON.stringify({
        schemaVersion: 1,
        dex: [{ recipeId: "margherita", discovered: true, bestScore: 60, bestStars: 1, timesMade: 1 }],
        pitzBalance: 0,
        ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
        missionBest: {},
      }),
    );
  });
  await page.goto(legacyProgressionUrl(`/${query}`));
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザを作る/ }).click();
  await page.getByRole("button", { name: /マルゲリータ、/ }).click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
}

/**
 * Legacy-only save boot helper (Phase 5 PR-1): kept solely for legacy-only specs that assert pre-shop
 * discovery affordances and pre-Dough 2.0 square dough (removed in Phase 5 PR-4).
 */
export async function openLegacyWith(page: Page, width: number, height: number, save: object) {
  await page.setViewportSize({ width, height });
  await page.goto("icons/icon-16.png");
  await page.evaluate(([k, v]) => {
    localStorage.clear();
    localStorage.setItem(k, v);
  }, ["teto-pizza-save-v1", JSON.stringify(save)] as const);
  await page.goto(legacyProgressionUrl());
  await page.waitForSelector(".app-frame");
}
