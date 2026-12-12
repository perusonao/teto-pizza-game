import { test, expect, type Page } from "@playwright/test";

/**
 * Issue #1180: the hint sheet's heading 「ヒント」 stays on one line and the whole sheet fits the screen (or scrolls inside itself so
 * every button is reachable) at 390 / 360 widths and Android-like heights (and a 320 stress width). Real layout only.
 */
const STARTERS = ["tomato-sauce", "mozzarella", "basil"];
const MEAT = ["bacon", "ham", "pepperoni", "sausage"];
const SAVE = {
  schemaVersion: 2,
  dex: [],
  pitzBalance: 500,
  ownedIngredientIds: [...STARTERS, ...MEAT],
  missionBest: {},
  inventory: { bacon: 4, ham: 2, pepperoni: 2, sausage: 4 },
  starterGrantClaimedRecipeIds: [],
  unlockedForShopIngredientIds: [...MEAT],
  shopProgress: { reputation: 45, grantedMenuRecipeIds: [], researchPointsEarned: 10 },
};

const SIZES = [
  { w: 390, h: 844 },
  { w: 360, h: 800 },
  { w: 360, h: 640 },
  { w: 320, h: 568 }, // narrower than any target: stands in for a large Android text size
];

async function openHint(page: Page) {
  await page.goto("icons/icon-16.png");
  await page.evaluate((v) => {
    localStorage.clear();
    localStorage.setItem("teto-pizza-save-v1", v);
  }, JSON.stringify(SAVE));
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.locator(".cta-button--free-cook").first().click();
  await page.getByTestId("research-target-picker").getByRole("button", { name: /を研究する/ }).first().click();
  await page.getByTestId("hint-button").click();
  await expect(page.locator(".hint-sheet")).toBeVisible();
}

for (const { w, h } of SIZES) {
  {
    test(`hint sheet ${w}x${h}: one-line heading, inside the screen, every button reachable`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await openHint(page);
      const sheet = page.locator(".hint-sheet");
      const m = await page.evaluate(() => {
        const t = document.querySelector(".hint-sheet__title") as HTMLElement;
        const lh = parseFloat(getComputedStyle(t).lineHeight) || parseFloat(getComputedStyle(t).fontSize) * 1.3;
        const s = document.querySelector(".hint-sheet")!.getBoundingClientRect();
        const header = document.querySelector(".hint-sheet__header")!.getBoundingClientRect();
        const close = document.querySelector(".hint-sheet__close")!.getBoundingClientRect();
        return { lines: Math.round(t.getBoundingClientRect().height / lh), top: s.top, bottom: s.bottom, vh: innerHeight, headerBottom: header.bottom, close: [close.left, close.right], vw: innerWidth };
      });
      expect(m.lines, "heading wraps").toBe(1);
      expect(m.top).toBeGreaterThanOrEqual(0);
      expect(m.bottom).toBeLessThanOrEqual(m.vh);
      expect(m.close[1]).toBeLessThanOrEqual(m.vw);
      // Every button of the sheet can be scrolled to and ends up inside the sheet's box.
      const buttons = sheet.getByRole("button");
      const n = await buttons.count();
      for (let i = 0; i < n; i++) {
        const b = buttons.nth(i);
        await b.scrollIntoViewIfNeeded();
        const r = await b.evaluate((el) => {
          const e = el.getBoundingClientRect();
          const s = document.querySelector(".hint-sheet")!.getBoundingClientRect();
          return { top: e.top, bottom: e.bottom, sTop: s.top, sBottom: s.bottom };
        });
        expect(r.top).toBeGreaterThanOrEqual(r.sTop - 1);
        expect(r.bottom).toBeLessThanOrEqual(r.sBottom + 1);
      }
    });
  }
}
