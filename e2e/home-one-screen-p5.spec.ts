import { expect, test, type Page } from "@playwright/test";
import { withPlayedShop } from "./support/playedShop";

/**
 * Phase 4 UI P5 (Owner requirement 2026-12-01): the shop-model HOME -- 看板・情報カード・ヒーロー・1+3・研究ヒント帯・タブバー --
 * fits one screen with no scroll, with the tab bar at the bottom. 844 alone does not represent a phone: the Owner's iPhone Safari
 * HV found the bottom card under the tab bar, because Safari's *visible* height is shorter (URL bar / toolbar). So the sizes are
 * the device heights and the repo's Safari visible-area profiles (e2e/support/layoutProfiles.ts S390 = 390x664, S360 = 360x640),
 * plus 390x750 (the height that sat exactly on the edge before the fix). On Chromium the safe-area inset profiles (47 / 34,
 * E390i / E360i / P390i) are checked too, through the same CDP override the Layout Contract uses. Every project runs this spec
 * (CI: webkit-390x844 / webkit-360x800); the test sets each size itself, so either project covers every size.
 */

const SAVE_KEY = "teto-pizza-save-v1";

const SAVES: Record<string, object | null> = {
  fresh: null,
  "menu developed": {
    schemaVersion: 2,
    dex: [{ recipeId: "margherita", discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 }],
    pitzBalance: 731,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "egg"],
    missionBest: {},
    inventory: { egg: 7 },
  },
};

const VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 360, height: 800 },
  { width: 390, height: 750 },
  { width: 390, height: 664 },
  { width: 360, height: 640 },
];

const SAFE_AREA = { top: 47, bottom: 34 };
const INSET_VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 390, height: 664 },
  { width: 360, height: 640 },
];

const ELEMENTS = [
  ".home-sign",
  "[data-testid=home-reputation]",
  ".home-hero",
  "[data-testid=home-actions]",
  ".home-research-hint",
  "[data-testid=home-tab-bar]",
];

async function openHome(page: Page, save: object | null): Promise<void> {
  await page.goto("icons/icon-16.png");
  await page.evaluate(
    ([key, value]) => {
      localStorage.clear();
      if (value) localStorage.setItem(key, value);
    },
    // 常連・店の規模の本番 ON 後の既存プレイヤーの保存形（初回お知らせは出ない）。新規（null）はそのまま。
    [SAVE_KEY, save ? JSON.stringify(withPlayedShop(save as Parameters<typeof withPlayedShop>[0], { setup: false })) : ""] as const,
  );
  await page.goto("/");
  await expect(page.getByTestId("home-tab-bar")).toBeVisible();
}

async function expectOneScreen(page: Page, at: string, height: number): Promise<void> {
  const m = await page.evaluate((selectors) => {
    const screen = document.querySelector<HTMLElement>(".home-screen")!;
    const tab = document.querySelector("[data-testid=home-tab-bar]")!.getBoundingClientRect();
    return {
      scrollHeight: screen.scrollHeight,
      clientHeight: screen.clientHeight,
      tabTop: tab.top,
      tabBottom: tab.bottom,
      boxes: selectors.map((s) => {
        const r = document.querySelector(s)?.getBoundingClientRect();
        return { s, top: r?.top ?? -1, bottom: r?.bottom ?? -1 };
      }),
    };
  }, ELEMENTS);
  expect(m.scrollHeight, `${at}: HOME must not scroll`).toBeLessThanOrEqual(m.clientHeight + 1);
  expect(m.tabBottom, `${at}: tab bar at the bottom`).toBeLessThanOrEqual(height + 1);
  expect(m.tabBottom, `${at}: tab bar at the bottom`).toBeGreaterThanOrEqual(height - 1);
  for (const box of m.boxes) {
    expect(box.top, `${at}: ${box.s} rendered`).toBeGreaterThanOrEqual(0);
    if (box.s !== "[data-testid=home-tab-bar]") {
      expect(box.bottom, `${at}: ${box.s} above the tab bar`).toBeLessThanOrEqual(m.tabTop + 1);
    }
  }
}

for (const [saveName, save] of Object.entries(SAVES)) {
  test(`P5 HOME fits one screen with no scroll (${saveName})`, async ({ page }) => {
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      await openHome(page, save);
      await expectOneScreen(page, `${viewport.width}x${viewport.height}`, viewport.height);
    }
  });

  test(`P5 HOME fits one screen with the safe-area insets (${saveName})`, async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "the safe-area override is a Chromium CDP emulation (the Layout Contract's own limit)");
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { ...SAFE_AREA, left: 0, right: 0 } });
    for (const viewport of INSET_VIEWPORTS) {
      await page.setViewportSize(viewport);
      await openHome(page, save);
      await expectOneScreen(page, `${viewport.width}x${viewport.height} + safe-area 47/34`, viewport.height);
    }
  });
}

test("#1248 HOME keeps 35.5% of the screen for the shop with two promotion conditions", async ({ page }) => {
  const save = withPlayedShop({
    ...SAVES["menu developed"],
    shopProgress: { reputation: 55, grantedMenuRecipeIds: [] },
    dex: [],
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
  }, { rank: 3 });
  for (const viewport of [{ width: 390, height: 844 }, { width: 360, height: 800 }, { width: 375, height: 667 }]) {
    await page.setViewportSize(viewport);
    await openHome(page, save);
    await expect(page.locator("[data-rank-up-row]")).toHaveCount(2);
    await expectOneScreen(page, String(viewport.width), viewport.height);
    const shop = await page.getByTestId("home-hero-shop").boundingBox();
    expect(shop!.height, `shop height at ${viewport.width}x${viewport.height}`).toBeGreaterThanOrEqual(viewport.height * 0.355);
    await expect(page.locator(".home-research-hint")).toHaveCSS("height", "68px");
    await expect(page.getByTestId("home-actions").locator("button")).toHaveText([
      "注文を受ける", "メニュー開発", "ランチラッシュ", "特別注文",
    ]);
    await expect(page.getByTestId("home-tab-bar").locator("button")).toHaveText([
      "ホーム", "市場", "図鑑", "常連帳", "設定",
    ]);
  }
});
