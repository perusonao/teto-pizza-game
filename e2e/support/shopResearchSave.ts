import type { Page } from "@playwright/test";
import type { ShopResearchScene } from "../../src/logic/testSupport/shopResearchScene";
import { withPlayedShop } from "./playedShop";

export const SHOP_SAVE_KEY = "teto-pizza-save-v1";

export interface ShopSceneSaveExtras {
  /** Stock of each finite material (default 10), or per material. */
  stock?: number | ((ingredientId: string) => number);
  pitzBalance?: number;
  /** Extra top-level save fields (e.g. old `discoveryHintFacts` records, `shopProgress` overrides go in `shopProgress`). */
  extra?: Record<string, unknown>;
  /** Merged into the saved `shopProgress` (e.g. `researchPointsEarned`, `hintRevealsByRecipe`). */
  shopProgress?: Record<string, unknown>;
  /** Other localStorage keys set beside the save (e.g. a dev opt-out). */
  storage?: Record<string, string>;
}

/**
 * Phase 5 (Q11 wave 2, E5): the save of a shop-model research scene -- the e2e twin of the Vitest seeds
 * (`src/state/testSupport/shopResearch.ts` builds its GameState from the same `ShopResearchScene`): every material reached at the
 * scene's reputation owned and stocked, the scene's recipes developed, `shopProgress` at that reputation. The app's own load
 * path validates it like any stored save. (The production writer cannot run under Playwright: it reads Vite's `import.meta.env`.)
 */
export function shopSceneSave(scene: ShopResearchScene, extras: ShopSceneSaveExtras = {}): string {
  // 常連・店の規模の本番 ON 後の既存プレイヤーの保存形（スターター配布済み。枠は自動）。
  return JSON.stringify(withPlayedShop({
    schemaVersion: 2,
    dex: scene.discovered.map((recipeId) => ({ recipeId, discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 })),
    pitzBalance: extras.pitzBalance ?? 1000,
    ownedIngredientIds: scene.owned,
    missionBest: {},
    inventory: Object.fromEntries(scene.finite.map((id) => [id, typeof extras.stock === "function" ? extras.stock(id) : (extras.stock ?? 10)])),
    starterGrantClaimedRecipeIds: [],
    unlockedForShopIngredientIds: scene.finite,
    shopProgress: { reputation: scene.reputation, grantedMenuRecipeIds: [], ...extras.shopProgress },
    ...extras.extra,
  }, { setup: false }));
}

/** Opens the app (shop model, the default) on a scene's save. */
export async function openShopScene(page: Page, scene: ShopResearchScene, extras: ShopSceneSaveExtras = {}): Promise<void> {
  await page.goto("icons/icon-16.png");
  await page.evaluate(([key, value, others]) => {
    localStorage.clear();
    localStorage.setItem(key, value);
    for (const [k, v] of Object.entries(others)) localStorage.setItem(k, v);
  }, [SHOP_SAVE_KEY, shopSceneSave(scene, extras), extras.storage ?? {}] as const);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
}
