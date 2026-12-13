import { test, expect, type Page } from "@playwright/test";

/**
 * 店の規模＋食材庫 P2（docs/design/TETO_SHOP-SCALE-AND-PANTRY_DESIGN-DRAFT_2026-12-09.md §4.5・§4.7）: 市場｜食材庫タブ・カート購入・
 * 食材庫の並び替え／逆引き・注文ボードの補充待ちからの市場導線。本番で ON（Owner 決定 2026-12-13）。`?shopScale=on` は今は不要（付けても同じ）。
 */

const SAVE_KEY = "teto-pizza-save-v1";
const slotNow = () => Math.floor((Date.now() + 9 * 3600e3) / (3 * 3600e3));

function saveWith(ledger: Record<string, { in: number; out: number }>, pitz: number) {
  return {
    schemaVersion: 2,
    dex: ["margherita", "funghi"].map((recipeId) => ({ recipeId, discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 })),
    pitzBalance: pitz,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "egg", "mushroom"],
    missionBest: {},
    inventory: { egg: 40, mushroom: 6 },
    shopProgress: { reputation: 20, grantedMenuRecipeIds: [] },
    orderBoard: { v: 1, orders: [{ id: "board-1", recipeId: "margherita", condition: null }], nextSeq: 2 },
    shopGrowth: { v: 1, rank: 1, starterLedger: ledger, starterRefill: { lastSlot: slotNow() }, grants: ["starter-initial"] },
  };
}

async function openApp(page: Page, save: unknown, query: string) {
  await page.addInitScript(
    ([key, value]) => {
      if (!localStorage.getItem("__seeded")) {
        localStorage.setItem(key as string, JSON.stringify(value));
        localStorage.setItem("__seeded", "1");
      }
    },
    [SAVE_KEY, save],
  );
  await page.goto(`./${query}`);
  await page.waitForSelector(".app-frame");
}

const FULL = { "tomato-sauce": { in: 10, out: 4 }, mozzarella: { in: 30, out: 28 }, basil: { in: 20, out: 0 } };

test("market cart -> confirm once -> toast; pantry sort + reverse lookup + back to the market cart", async ({ page }) => {
  await openApp(page, saveWith(FULL, 200), "?shopScale=on");
  await page.getByRole("button", { name: /市場/ }).first().click();
  await page.getByTestId("slot-picker-confirm").click(); // P3: the first market open asks for the supply slots; decide with the preselected set
  await expect(page.getByTestId("shop-pane-tab-market")).toHaveAttribute("aria-selected", "true");

  await page.locator('[data-ingredient-id="mozzarella"] button[aria-label*="増やす"]').click();
  await expect(page.getByTestId("market-cart-total")).toContainText("合計 30 Pitz → 残り 170 Pitz");
  await page.getByTestId("market-cart-buy").click();
  await expect(page.getByTestId("market-toast")).toContainText("1品を買いました");
  await expect(page.getByTestId("market-cart-bar")).toHaveCount(0);

  await page.getByTestId("shop-pane-tab-pantry").click();
  await page.getByRole("button", { name: "残りが少ない順" }).click();
  const first = page.locator(".pantry-card").first();
  await expect(first).toHaveAttribute("data-stock-state", /EMPTY|LOW|OK/);
  await page.locator('.pantry-card[data-ingredient-id="mozzarella"]').click();
  await page.getByTestId("pantry-menu-recipes").click();
  const items = page.getByTestId("pantry-recipe-list").getByRole("listitem");
  await expect(items).toHaveCount(2); // margherita + funghi are the only discovered recipes using mozzarella
  await page.getByRole("button", { name: "もどる" }).click();
  await page.getByTestId("pantry-menu-buy").click();
  await expect(page.getByTestId("shop-pane-tab-market")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator('[data-ingredient-id="mozzarella"]')).toHaveAttribute("data-in-cart", "1");
});

test("order board starter wait (R-1 案A, provisional) links to the market with the depleted starters in the cart", async ({ page }) => {
  const empty = { "tomato-sauce": { in: 10, out: 10 }, mozzarella: { in: 30, out: 30 }, basil: { in: 20, out: 20 } };
  await openApp(page, saveWith(empty, 10), "?shopScale=on");
  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await expect(page.getByTestId("starter-refill-wait")).toContainText("でスターター食材が届きます");
  await page.getByTestId("starter-refill-wait-market").click();
  await page.getByTestId("slot-picker-confirm").click(); // P3: the first market open asks for the supply slots
  await expect(page.getByTestId("market-pane")).toBeVisible();
  await expect(page.locator('[data-ingredient-id="mozzarella"]')).toHaveAttribute("data-in-cart", "1");
  await expect(page.getByTestId("market-cart-short")).toBeVisible(); // 10 Pitz cannot pay for the 3 packs: 買う stays disabled
  await expect(page.getByTestId("market-cart-buy")).toBeDisabled();
});

test("production default (no query): the shop scale is ON -- the first market open asks for the supply slots, no 持っている材料 button (Owner 2026-12-13)", async ({ page }) => {
  await openApp(page, saveWith(FULL, 200), "");
  await page.getByRole("button", { name: /市場/ }).first().click();
  await page.getByTestId("slot-picker-confirm").click();
  await expect(page.getByTestId("shop-pane-tab-market")).toBeVisible();
  await expect(page.getByRole("button", { name: /持っている材料/ })).toHaveCount(0);
});
