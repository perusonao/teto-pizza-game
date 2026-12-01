import { expect, test, type Page } from "@playwright/test";

/**
 * Phase 4 UI P5 (Owner requirement 2026-12-01): the shop-model HOME -- 看板・情報カード・ヒーロー・2x2・特別注文カード・タブバー --
 * fits one screen with no scroll at 390x844 and at 360x800, with the tab bar at the bottom. Every project runs this spec at its
 * own viewport (CI: webkit-390x844 / webkit-360x800); the test also sets each size itself so a single project covers both.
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
];

const ELEMENTS = [
  ".home-sign",
  "[data-testid=home-reputation]",
  ".home-hero",
  "[data-testid=home-actions]",
  ".home-menu__card--dinner",
  "[data-testid=home-tab-bar]",
];

async function openHome(page: Page, save: object | null): Promise<void> {
  await page.goto("icons/icon-16.png");
  await page.evaluate(
    ([key, value]) => {
      localStorage.clear();
      if (value) localStorage.setItem(key, value);
    },
    [SAVE_KEY, save ? JSON.stringify(save) : ""] as const,
  );
  await page.goto("/");
  await expect(page.getByTestId("home-tab-bar")).toBeVisible();
}

for (const [saveName, save] of Object.entries(SAVES)) {
  test(`P5 HOME fits one screen with no scroll (${saveName})`, async ({ page }) => {
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      await openHome(page, save);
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
      const at = `${viewport.width}x${viewport.height}`;
      expect(m.scrollHeight, `${at}: HOME must not scroll`).toBeLessThanOrEqual(m.clientHeight + 1);
      expect(m.tabBottom, `${at}: tab bar at the bottom`).toBeLessThanOrEqual(viewport.height + 1);
      expect(m.tabBottom, `${at}: tab bar at the bottom`).toBeGreaterThanOrEqual(viewport.height - 1);
      for (const box of m.boxes) {
        expect(box.top, `${at}: ${box.s} rendered`).toBeGreaterThanOrEqual(0);
        if (box.s !== "[data-testid=home-tab-bar]") {
          expect(box.bottom, `${at}: ${box.s} above the tab bar`).toBeLessThanOrEqual(m.tabTop + 1);
        }
      }
    }
  });
}
