import { expect, test, type Page } from "@playwright/test";
import { pinLegacyShop } from "./support/legacyShop";

// 店の規模が本番 ON になった後も、旧ショップ画面・無限スターターを前提にしたこの spec は旧経路（?shopScale=off）で動かす。期待値は変えない。
test.beforeEach(async ({ page }) => {
  await pinLegacyShop(page);
});

/**
 * Issue #1038:
 * 1. Bottom tabs (ホーム / 市場 / 図鑑 / 常連帳 / 設定) perform real screen transitions with bottom tab bar
 *    and clear visual active-tab state; HOME's center 市場 button goes to the same 市場 screen.
 * 2. Opening Shop from an Order Board shortage preserves missing-material highlight & return route.
 * 3. Remaining info modals (Dex, Lunch Rush intro, Inventory, Ranking) have a 44x44 × close button,
 *    close on backdrop tap / Escape, and keep the close control pinned even when scrolling Dex.
 * 4. Confirmation dialogs (Settings reset confirm) are distinct from info sheets and do NOT close
 *    on backdrop tap.
 * 5. Browser / iPhone Back (`page.goBack()`) naturally returns across tabs, sub-screens, and modals.
 * 6. Verified at 390x844 (authority), 360x800, and 375x667 with no hidden bottom buttons.
 */

const SAVE_KEY = "teto-pizza-save-v1";

const SAVE = {
  schemaVersion: 2,
  dex: [
    { recipeId: "margherita", discovered: true, bestScore: 88, bestStars: 3, timesMade: 3 },
    { recipeId: "funghi", discovered: true, bestScore: 76, bestStars: 2, timesMade: 1 },
    { recipeId: "bismarck", discovered: true, bestScore: 80, bestStars: 2, timesMade: 1 },
  ],
  pitzBalance: 250,
  ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "egg"],
  unlockedForShopIngredientIds: ["egg", "mushroom", "bacon", "ham", "garlic", "oregano"],
  inventory: { egg: 5 },
  missionBest: {},
  shopProgress: { reputation: 25, grantedMenuRecipeIds: [] },
  orderBoard: {
    v: 1,
    orders: [
      { id: "board-1", recipeId: "margherita", condition: null },
      { id: "board-2", recipeId: "funghi", condition: null },
      { id: "board-3", recipeId: "bismarck", condition: null },
    ],
    nextSeq: 4,
  },
};

async function openShopHome(page: Page) {
  await page.goto("icons/icon-16.png");
  await page.evaluate(
    ([key, value]) => {
      localStorage.clear();
      localStorage.setItem(key, value);
    },
    [SAVE_KEY, JSON.stringify(SAVE)] as const,
  );
  await page.goto("/");
  await expect(page.getByTestId("home-tab-bar")).toBeVisible();
}

async function expectBottomBarAndNoOverflow(page: Page, where: string) {
  const vp = page.viewportSize()!;
  const metrics = await page.evaluate(() => {
    const bar = document.querySelector<HTMLElement>("[data-testid=home-tab-bar]")!;
    const barRect = bar.getBoundingClientRect();
    const tabs = Array.from(bar.querySelectorAll<HTMLButtonElement>("button"));
    const tabRects = tabs.map((t) => {
      const r = t.getBoundingClientRect();
      return {
        label: t.getAttribute("aria-label") ?? t.textContent ?? "",
        current: t.getAttribute("aria-current") === "page",
        bg: getComputedStyle(t).backgroundColor,
        top: r.top,
        bottom: r.bottom,
        height: r.height,
      };
    });
    return {
      docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      docOverflowY: document.documentElement.scrollHeight - window.innerHeight,
      barTop: barRect.top,
      barBottom: barRect.bottom,
      tabRects,
    };
  });
  expect(metrics.docOverflowX, `${where}: no horizontal overflow`).toBeLessThanOrEqual(0);
  expect(metrics.docOverflowY, `${where}: no page scroll`).toBeLessThanOrEqual(0);
  expect(metrics.barTop, `${where}: tab bar top inside viewport`).toBeGreaterThanOrEqual(0);
  expect(metrics.barBottom, `${where}: tab bar bottom inside viewport`).toBeLessThanOrEqual(vp.height + 1);
  expect(metrics.barBottom, `${where}: tab bar sits at bottom`).toBeGreaterThanOrEqual(vp.height - 2);
  const active = metrics.tabRects.filter((t) => t.current);
  const inactive = metrics.tabRects.filter((t) => !t.current);
  expect(active, `${where}: exactly one active tab`).toHaveLength(1);
  expect(active[0].bg, `${where}: active tab visually distinct from inactive`).not.toBe(inactive[0].bg);
  for (const t of metrics.tabRects) {
    expect(t.bottom, `${where}: tab ${t.label} not clipped`).toBeLessThanOrEqual(vp.height + 1);
    expect(t.height, `${where}: tab ${t.label} >= 44px`).toBeGreaterThanOrEqual(44);
  }
}

test.describe("Issue #1038: bottom tabs as real screen transitions & modal close UX", () => {
  for (const vp of [
    { width: 390, height: 844 },
    { width: 360, height: 800 },
    { width: 375, height: 667 },
  ]) {
    test(`tab screens fit cleanly with visible bottom bar at ${vp.width}x${vp.height}`, async ({ page }) => {
      await page.setViewportSize(vp);
      await openShopHome(page);
      const label = `${vp.width}x${vp.height}`;

      // HOME
      await expectBottomBarAndNoOverflow(page, `${label} HOME`);
      const homeScroll = await page.evaluate(() => {
        const el = document.querySelector<HTMLElement>(".home-screen")!;
        return el.scrollHeight - el.clientHeight;
      });
      expect(homeScroll, `${label}: HOME fits 1 screen without scrolling`).toBeLessThanOrEqual(1);

      // 更新情報 screen
      await page.getByRole("button", { name: /更新情報/ }).click();
      await expect(page.getByTestId("changelog-screen")).toBeVisible();
      await expect(page.locator(".dex-overlay")).toHaveCount(0);
      await expect(page.locator(".home-screen")).toHaveCount(0);
      await expectBottomBarAndNoOverflow(page, `${label} 更新情報`);
      const changelogScroll = await page.evaluate(() => {
        const el = document.querySelector<HTMLElement>(".changelog-screen .tab-screen__body")!;
        return el.scrollHeight - el.clientHeight;
      });
      expect(changelogScroll, `${label}: 更新情報 fits 1 screen`).toBeLessThanOrEqual(1);

      // 市場 screen (via bottom tab)
      await page.getByTestId("home-tab-bar").getByRole("button", { name: "市場" }).click();
      await expect(page.getByTestId("shop-screen")).toBeVisible();
      await expect(page.locator(".dex-overlay")).toHaveCount(0);
      await expectBottomBarAndNoOverflow(page, `${label} 市場`);

      // 設定 screen (via bottom tab)
      await page.getByTestId("home-tab-bar").getByRole("button", { name: "設定" }).click();
      await expect(page.getByTestId("settings-screen")).toBeVisible();
      await expect(page.locator(".dex-overlay")).toHaveCount(0);
      await expectBottomBarAndNoOverflow(page, `${label} 設定`);
      // Reset button in Settings must be reachable above the tab bar
      const resetBtn = page.getByRole("button", { name: "ゲームデータをリセット" });
      await resetBtn.scrollIntoViewIfNeeded();
      const resetBox = (await resetBtn.boundingBox())!;
      const barBox = (await page.getByTestId("home-tab-bar").boundingBox())!;
      expect(resetBox.y + resetBox.height, `${label}: reset button above tab bar`).toBeLessThanOrEqual(barBox.y + 1);

      // ホーム -> HOME center 市場 button -> same 市場 screen
      await page.getByTestId("home-tab-bar").getByRole("button", { name: "ホーム" }).click();
      await expect(page.locator(".home-screen")).toBeVisible();
      await page.getByTestId("home-action-shop").click();
      await expect(page.getByTestId("shop-screen")).toBeVisible();
      await expect(page.locator(".dex-overlay")).toHaveCount(0);
      await expect(page.getByTestId("home-tab-bar")).toHaveAttribute("data-active-tab", "SHOP");
    });
  }

  test("Order Board shortage -> Shop highlights missing material & returns via button and browser Back", async ({ page }) => {
    await openShopHome(page);
    await page.getByRole("button", { name: /注文を受ける/ }).click();
    await expect(page.getByTestId("order-board")).toBeVisible();

    const funghi = page.locator('[data-testid="order-card"][data-recipe-id="funghi"]');
    await funghi.getByRole("button", { name: /市場で買う/ }).click();

    await expect(page.getByTestId("shop-screen")).toBeVisible();
    await expect(page.getByTestId("shop-order-need")).toContainText("マッシュルーム");
    await expect(page.locator(".shop-item").first()).toHaveAttribute("data-ingredient-id", "mushroom");
    await expect(page.locator(".shop-item").first()).toHaveAttribute("data-order-need", "true");
    await expect(page.getByTestId("shop-return-button")).toContainText("注文へ戻る");

    // Browser Back returns naturally to Order Board
    await page.goBack();
    await expect(page.getByTestId("order-board")).toBeVisible();

    // Open again, buy mushroom, tap 注文へ戻る -> Order Board shows funghi READY
    await funghi.getByRole("button", { name: /市場で買う/ }).click();
    await page.locator('.shop-item[data-ingredient-id="mushroom"]').getByRole("button", { name: "買う" }).click();
    await page.getByTestId("shop-return-button").click();
    await expect(page.getByTestId("order-board")).toBeVisible();
    await expect(funghi).toHaveAttribute("data-readiness", "READY");
  });

  test("browser Back naturally steps back through tabs, Inventory modal, Dex modal, and Lunch Rush intro", async ({ page }) => {
    await openShopHome(page);

    // Tab history: HOME -> 更新情報 -> 市場 -> 在庫 -> Back -> 市場 -> Back -> 更新情報 -> Back -> HOME
    await page.getByRole("button", { name: /更新情報/ }).click();
    await expect(page.getByTestId("changelog-screen")).toBeVisible();
    await page.getByTestId("home-tab-bar").getByRole("button", { name: "市場" }).click();
    await expect(page.getByTestId("shop-screen")).toBeVisible();
    await page.getByRole("button", { name: /持っている材料/ }).click();
    await expect(page.locator(".inventory-overlay__panel")).toBeVisible();

    await page.goBack();
    await expect(page.locator(".inventory-overlay__panel")).toHaveCount(0);
    await expect(page.getByTestId("shop-screen")).toBeVisible();

    await page.goBack();
    await expect(page.getByTestId("changelog-screen")).toBeVisible();

    await page.goBack();
    await expect(page.locator(".home-screen")).toBeVisible();

    // Dex modal -> Back -> HOME
    await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
    await expect(page.locator(".dex-overlay")).toBeVisible();
    await page.goBack();
    await expect(page.locator(".dex-overlay")).toHaveCount(0);
    await expect(page.locator(".home-screen")).toBeVisible();

    // Lunch Rush screen -> Back -> HOME (Issue #1070: dedicated screen, no modal)
    await page.getByRole("button", { name: /ランチラッシュ/ }).click();
    await expect(page.getByTestId("lunch-rush-screen")).toBeVisible();
    await page.goBack();
    await expect(page.getByTestId("lunch-rush-screen")).toHaveCount(0);
    await expect(page.locator(".home-screen")).toBeVisible();
  });

  test("Dex keeps fixed 44x44 × close button visible after scrolling and closes via ×", async ({ page }) => {
    await openShopHome(page);
    await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
    const overlay = page.locator('.dex-overlay[data-modal-kind="info"]');
    await expect(overlay).toBeVisible();

    const closeBtn = overlay.locator('.dex-overlay__header [data-modal-close="x"]');
    await expect(closeBtn).toBeVisible();
    const iconContent = await closeBtn.evaluate((el) => getComputedStyle(el, "::before").content);
    expect(iconContent).toContain("×");
    const boxBefore = (await closeBtn.boundingBox())!;
    expect(boxBefore.width).toBeGreaterThanOrEqual(44);
    expect(boxBefore.height).toBeGreaterThanOrEqual(44);

    // Scroll Dex body deep down; × button MUST stay pinned in viewport at the exact same top position
    const scrollResult = await page.evaluate(() => {
      const body = document.querySelector<HTMLElement>(".dex-overlay__body")!;
      body.scrollTop = 600;
      return body.scrollTop;
    });
    expect(scrollResult).toBeGreaterThan(200);
    const boxAfter = (await closeBtn.boundingBox())!;
    const vp = page.viewportSize()!;
    expect(Math.abs(boxAfter.y - boxBefore.y)).toBeLessThanOrEqual(1);
    expect(boxAfter.y).toBeGreaterThanOrEqual(0);
    expect(boxAfter.y + boxAfter.height).toBeLessThanOrEqual(vp.height);

    // Issue #1282: opened from the HOME tab the Dex is a full-height tab screen (footer tab bar, no backdrop),
    // so it closes via the × button; the bottom-tab bar stays visible and active on 図鑑.
    await expect(overlay).toHaveClass(/dex-overlay--tab/);
    await expect(overlay.getByTestId("home-tab-bar")).toHaveAttribute("data-active-tab", "DEX");
    await closeBtn.click();
    await expect(overlay).toHaveCount(0);
  });

  test("Lunch Rush screen returns to HOME via back button, while confirmation dialogs ignore backdrop tap", async ({ page }) => {
    await openShopHome(page);

    // Issue #1070: Lunch Rush transitions to dedicated screen (no modal) and returns via header back button
    await page.getByRole("button", { name: /ランチラッシュ/ }).click();
    const lunch = page.getByTestId("lunch-rush-screen");
    await expect(lunch).toBeVisible();
    const backBtn = lunch.getByRole("button", { name: /ホーム/ });
    const backBox = (await backBtn.boundingBox())!;
    expect(backBox.height).toBeGreaterThanOrEqual(44);
    await backBtn.click();
    await expect(lunch).toHaveCount(0);
    await expect(page.locator(".home-screen")).toBeVisible();

    // Settings reset confirmation dialog: backdrop tap must NOT close it
    await page.getByTestId("home-tab-bar").getByRole("button", { name: "設定" }).click();
    await page.getByRole("button", { name: "ゲームデータをリセット" }).click();
    const confirm = page.getByTestId("settings-reset-confirm");
    await expect(confirm).toBeVisible();
    await expect(confirm).toHaveAttribute("data-modal-kind", "confirm");
    await expect(confirm.locator('[data-modal-close="x"]')).toHaveCount(0);

    // Tap top-left corner of backdrop (well outside the centered dialog panel)
    await confirm.click({ position: { x: 10, y: 10 } });
    await expect(confirm).toBeVisible();

    // Explicit Cancel closes it
    await confirm.getByRole("button", { name: "キャンセル" }).click();
    await expect(confirm).toHaveCount(0);
  });
});
