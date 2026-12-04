import { expect, type Page } from "@playwright/test";
import { DISCOVERY_LADDER } from "../../src/data/discoveryLadder";
import { completeDoughStep } from "../gestures";
import { base, HAND_ON_OWNED } from "./familyTray";
import { startTargetlessFreeCook } from "./startFreeCook";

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
 * discovery affordances, pre-Dough 2.0 square dough, or pre-#967 Free Cooking pixel baselines without MenuDevTargetCard.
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

/** Legacy-only Free Cooking boot (no shop MenuDevTargetCard), kept for pre-#967 short-viewport pixel baselines. */
export async function bootLegacyFree(page: Page, width: number, height: number, owned: readonly string[]) {
  await openLegacyWith(page, width, height, base(owned));
  await startTargetlessFreeCook(page);
  await page.waitForSelector(".pizza-stage");
  await completeDoughStep(page);
}

/** Legacy-only Research boot (no shop MenuDevTargetCard), kept for pre-#967 short-viewport pixel baselines. */
export async function bootLegacyResearch(page: Page, width: number, height: number) {
  const step = 25;
  const keys = ["margherita", ...DISCOVERY_LADDER.steps.filter((s) => s.step < step).map((s) => s.keyRecipeId), "brazilian-calabresa"];
  const materials = DISCOVERY_LADDER.steps.filter((s) => s.step <= step).flatMap((s) => s.ingredientIds as readonly string[]);
  await openLegacyWith(page, width, height, {
    ...base([...new Set([...HAND_ON_OWNED])]),
    dex: keys.map((recipeId) => ({ recipeId, discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 })),
    pitzBalance: 999,
    unlockedForShopIngredientIds: materials,
    discoveryHintFacts: {},
  });
  await page.getByRole("button", { name: /ピザ図鑑/ }).click();
  await page.waitForSelector(".dex-overlay");
  const section = page.locator(".dex-overlay__research");
  await section.scrollIntoViewIfNeeded();
  await section.getByRole("button", { name: /を研究する/ }).first().click();
  await page.waitForSelector(".pizza-stage");
  await expect(page.getByTestId("research-context"), "Owner decision: no Research card above the pizza").toHaveCount(0);
  await completeDoughStep(page);
}
