import { LEGACY_PROGRESSION_QUERY } from "./support/legacyProgression";
import { test, expect, type Page } from "@playwright/test";

/**
 * B案 Phase 3a (Issue #901): the curated 60 (`MENU_CATALOG`, 5 stages x 12) are the shop model's catalog. Under
 * `?progression=shop` (DEV / Preview) the Dex, HOME's Dex pill and Pizza Select count and show only those 60, grouped by
 * the Owner's stages; a recipe the catalog does not adopt stays in the game data but is not part of the shop's Dex.
 * Legacy is checked to be unchanged: every recipe, at its legacy chapter.
 */

/** A recipe that exists in `RECIPES` but is not one of the curated 60 (src/data/menuCatalog.ts). */
const NOT_ADOPTED = "pizza-salad";

const SAVE = {
  schemaVersion: 2,
  dex: [
    { recipeId: "margherita", discovered: true, bestScore: 60, bestStars: 1, timesMade: 1 },
    { recipeId: "capricciosa", discovered: true, bestScore: 70, bestStars: 2, timesMade: 1 },
    { recipeId: NOT_ADOPTED, discovered: true, bestScore: 70, bestStars: 2, timesMade: 1 },
  ],
  pitzBalance: 100,
  ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
  missionBest: {},
  shopProgress: { reputation: 45, grantedMenuRecipeIds: [] },
};

async function open(page: Page, query: string) {
  await page.goto("/");
  await page.evaluate((text) => {
    localStorage.clear();
    localStorage.setItem("teto-pizza-save-v1", text);
  }, JSON.stringify(SAVE));
  await page.goto(`/${query}`);
  await page.waitForSelector(".app-frame");
}

async function dexPillCounts(page: Page): Promise<[number, number]> {
  const text = (await page.locator(".app-header__dex-pill").textContent()) ?? "";
  const m = /(\d+)\/(\d+)/.exec(text);
  if (!m) throw new Error(`no count in the Dex pill: ${text}`);
  return [Number(m[1]), Number(m[2])];
}

async function openDex(page: Page) {
  await page.getByRole("button", { name: /ピザ図鑑/ }).click();
  await expect(page.locator(".dex-overlay__chapter").first()).toBeVisible();
}

test.describe("B案 Phase 3a: the curated 60 are the shop's Dex (shop model)", () => {
  test("legacy: HOME's Dex pill and the Dex still count every recipe", async ({ page }) => {
    await open(page, LEGACY_PROGRESSION_QUERY);
    const [found, total] = await dexPillCounts(page);
    expect(found).toBe(3);
    expect(total).toBeGreaterThan(60);
    await openDex(page);
    const titles = (await page.locator(".dex-overlay__chapter-title").allTextContents()).filter((t) => /^第\d+章/.test(t));
    const sum = titles.map((t) => Number(/\/(\d+)/.exec(t)?.[1] ?? 0)).reduce((a, b) => a + b, 0);
    expect(sum).toBe(total);
    expect(titles.length).toBeLessThan(5);
  });

  test("shop: HOME's menu status reads x/60, counting only adopted recipes", async ({ page }) => {
    await open(page, "?progression=shop");
    const menuStatus = page.getByTestId("home-info-menu");
    const text = (await menuStatus.textContent()) ?? "";
    const m = /(\d+)\/(\d+)/.exec(text);
    expect(m && [Number(m[1]), Number(m[2])]).toEqual([2, 60]);
    await expect(menuStatus.locator(".home-status__menu-count")).toHaveAttribute("aria-label", "ピザ図鑑 メニュー 2 / 60");
  });

  test("shop: the Dex lists the 60 in five stages of 12", async ({ page }) => {
    await open(page, "?progression=shop");
    await openDex(page);
    // Phase 4 UI P7: shop Dex uses title-based group tabs (見習い..匠) and 「{称号}のメニュー」 headings instead of 「第○章」.
    const tabLabels = ["見習い", "一人前", "職人", "達人", "匠"];
    const titles: string[] = [];
    let totalCards = 0;
    for (const label of tabLabels) {
      await page.getByRole("tab", { name: new RegExp(`^${label}`) }).click();
      titles.push((await page.locator(".dex-overlay__chapter .dex-overlay__chapter-title").textContent()) ?? "");
      totalCards += await page.locator(".dex-overlay__chapter .dex-card:not(.dex-card--technique)").count();
    }
    // PR #915 (Phase 3b play check): a stage not open yet (reputation 45: stages 3-5) shows what opens it in its heading.
    expect(titles).toEqual([
      "見習いのメニュー1/12",
      "一人前のメニュー1/12",
      "職人のメニュー🔒 職人（評判110）で解放0/12",
      "達人のメニュー🔒 達人（評判210）で解放0/12",
      "匠のメニュー🔒 匠（評判340）で解放0/12",
    ]);
    expect(totalCards).toBe(60);
  });

  test("shop: Pizza Select (practice) shows the menu by stage, counting x/12", async ({ page }) => {
    await open(page, "?progression=shop");
    // Phase 4 UI P5 (Owner 2026-12-01 案 3a): the practice link lives in the ピザ図鑑 (opened from the info card).
    await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
    await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
    await expect(page.getByRole("heading", { name: "練習するピザを選ぼう！" })).toBeVisible();
    const headings = await page.locator(".pizza-select-section").allTextContents();
    expect(headings.length).toBe(5);
    for (const h of headings) expect(h).toMatch(/メニュー \d+\/12/);
  });
});
