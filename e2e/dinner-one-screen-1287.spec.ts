import { expect, test, type Page } from "@playwright/test";
import { DM_A, openWithSave } from "./support/dinner";
import { withPlayedShop } from "./support/playedShop";

/**
 * Issue #1287: Special Order screen (特別注文) must fit within 1 screen without vertical or
 * horizontal scroll on 390x844 and 360x800 (as well as iPhone safe-area-inset 47/34 and
 * browser-chrome short viewports 390x664 / 360x640), with all primary buttons completely visible
 * inside the viewport and legible typography.
 */

const DM_B_EXTRA = ["melanzane-pizza", "parmigiana-pizza"] as const;

function makeSave(
  discovered: readonly string[],
  inventory: Record<string, number> = { egg: 5, bacon: 5, mushroom: 5, eggplant: 5, parmigiano: 5 },
  reputation = 10,
) {
  return withPlayedShop(
    {
      schemaVersion: 2,
      dex: discovered.map((recipeId) => ({
        recipeId,
        discovered: true,
        bestScore: 80,
        bestStars: 4,
        timesMade: 1,
      })),
      pitzBalance: 500,
      ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "egg", "bacon", "mushroom", "eggplant", "parmigiano"],
      unlockedForShopIngredientIds: ["egg", "bacon", "mushroom", "eggplant", "parmigiano"],
      inventory,
      missionBest: {},
      shopProgress: { reputation },
    },
    { setup: false },
  );
}

interface LayoutCheck {
  winH: number;
  winW: number;
  docScrollH: number;
  docScrollW: number;
  screenScrollH: number;
  screenClientH: number;
  screenScrollW: number;
  screenClientW: number;
  bodyScrollH: number;
  bodyClientH: number;
  detailBodyScrollH: number;
  detailBodyClientH: number;
  footerTop: number | null;
  buttons: { text: string; top: number; bottom: number; left: number; right: number; height: number }[];
  minTitleFontPx: number | null;
  minBodyFontPx: number | null;
}

async function assertNoScrollAndButtonsVisible(page: Page, label: string) {
  const m: LayoutCheck = await page.evaluate(() => {
    const screen = document.querySelector<HTMLElement>(".dinner-screen");
    const body = document.querySelector<HTMLElement>(".dinner-screen__body");
    const detailBody = document.querySelector<HTMLElement>(".dinner-detail__body");
    const tabBar = document.querySelector<HTMLElement>(".home-tab-bar");
    const footerTop = tabBar ? tabBar.getBoundingClientRect().top : null;

    const buttons = [...document.querySelectorAll<HTMLButtonElement>(".dinner-screen button")].map((btn) => {
      const r = btn.getBoundingClientRect();
      return {
        text: (btn.textContent ?? "").trim().replace(/\s+/g, " "),
        top: r.top,
        bottom: r.bottom,
        left: r.left,
        right: r.right,
        height: r.height,
      };
    });

    const titles = [...document.querySelectorAll<HTMLElement>(".dinner-mission-card__title, .dinner-detail__title")];
    const minTitleFontPx = titles.length > 0 ? Math.min(...titles.map((el) => parseFloat(getComputedStyle(el).fontSize))) : null;

    const bodies = [
      ...document.querySelectorAll<HTMLElement>(
        ".dinner-screen__lead, .dinner-mission-card__lock, .dinner-progress-card__next-pill, .dinner-detail__lead",
      ),
    ];
    const minBodyFontPx = bodies.length > 0 ? Math.min(...bodies.map((el) => parseFloat(getComputedStyle(el).fontSize))) : null;

    return {
      winH: window.innerHeight,
      winW: window.innerWidth,
      docScrollH: document.documentElement.scrollHeight,
      docScrollW: document.documentElement.scrollWidth,
      screenScrollH: screen?.scrollHeight ?? 0,
      screenClientH: screen?.clientHeight ?? 0,
      screenScrollW: screen?.scrollWidth ?? 0,
      screenClientW: screen?.clientWidth ?? 0,
      bodyScrollH: body?.scrollHeight ?? 0,
      bodyClientH: body?.clientHeight ?? 0,
      detailBodyScrollH: detailBody?.scrollHeight ?? 0,
      detailBodyClientH: detailBody?.clientHeight ?? 0,
      footerTop,
      buttons,
      minTitleFontPx,
      minBodyFontPx,
    };
  });

  const bottomLimit = m.footerTop !== null ? Math.min(m.winH, m.footerTop) : m.winH;

  expect(m.docScrollH, `${label}: document must not vertically scroll`).toBeLessThanOrEqual(m.winH + 1);
  expect(m.docScrollW, `${label}: document must not horizontally overflow`).toBeLessThanOrEqual(m.winW + 1);
  expect(m.screenScrollH, `${label}: .dinner-screen must not vertically scroll`).toBeLessThanOrEqual(m.screenClientH + 1);
  expect(m.screenScrollW, `${label}: .dinner-screen must not horizontally overflow`).toBeLessThanOrEqual(m.screenClientW + 1);
  if (m.bodyClientH > 0) {
    expect(m.bodyScrollH, `${label}: .dinner-screen__body must not vertically scroll`).toBeLessThanOrEqual(m.bodyClientH + 1);
  }
  if (m.detailBodyClientH > 0) {
    expect(m.detailBodyScrollH, `${label}: .dinner-detail__body must not vertically scroll`).toBeLessThanOrEqual(
      m.detailBodyClientH + 1,
    );
  }

  expect(m.buttons.length, `${label}: primary buttons must exist`).toBeGreaterThan(0);
  for (const btn of m.buttons) {
    expect(btn.top, `${label}: button "${btn.text}" top inside viewport`).toBeGreaterThanOrEqual(-0.5);
    expect(btn.bottom, `${label}: button "${btn.text}" bottom inside viewport/above footer`).toBeLessThanOrEqual(bottomLimit + 0.5);
    expect(btn.left, `${label}: button "${btn.text}" left inside viewport`).toBeGreaterThanOrEqual(-0.5);
    expect(btn.right, `${label}: button "${btn.text}" right inside viewport`).toBeLessThanOrEqual(m.winW + 0.5);
    expect(btn.height, `${label}: button "${btn.text}" height legible/tappable`).toBeGreaterThanOrEqual(36);
  }

  if (m.minTitleFontPx !== null) {
    expect(m.minTitleFontPx, `${label}: card/detail title font size >= 14px`).toBeGreaterThanOrEqual(14);
  }
  if (m.minBodyFontPx !== null) {
    expect(m.minBodyFontPx, `${label}: body/lead font size >= 11.5px`).toBeGreaterThanOrEqual(11.5);
  }
}

test.describe("Issue #1287: Special Order screen fits in 1 screen without scroll", () => {
  test("list states (all locked, one unlocked + one locked, all unlocked) fit without scroll", async ({ page }) => {
    // 1. All locked (initial)
    await openWithSave(page, makeSave(["margherita"]));
    await page.getByRole("button", { name: /特別注文/ }).click();
    await expect(page.locator(".dinner-screen")).toBeVisible();
    await assertNoScrollAndButtonsVisible(page, "all-locked");

    // 2. One unlocked + one locked
    await openWithSave(page, makeSave([...DM_A], undefined, 30));
    await page.getByRole("button", { name: /特別注文/ }).click();
    await expect(page.locator(".dinner-screen")).toBeVisible();
    await assertNoScrollAndButtonsVisible(page, "one-unlocked-one-locked");

    // 3. All unlocked
    await openWithSave(page, makeSave([...DM_A, ...DM_B_EXTRA], undefined, 35));
    await page.getByRole("button", { name: /特別注文/ }).click();
    await expect(page.locator(".dinner-screen")).toBeVisible();
    await assertNoScrollAndButtonsVisible(page, "all-unlocked");
  });

  test("detail states (READY and SHORTAGE) fit without scroll and keep CTA buttons visible", async ({ page }) => {
    // 1. READY
    await openWithSave(page, makeSave([...DM_A], { egg: 5, bacon: 5, mushroom: 5 }, 30));
    await page.getByRole("button", { name: /特別注文/ }).click();
    await page.locator(".dinner-mission-card", { hasText: /特別注文 1/ }).click();
    await expect(page.locator(".dinner-detail")).toBeVisible();
    await expect(page.getByRole("button", { name: /スタート/ })).toBeEnabled();
    await assertNoScrollAndButtonsVisible(page, "detail-ready");

    // 2. SHORTAGE (all finite ingredients missing)
    await openWithSave(page, makeSave([...DM_A], { egg: 0, bacon: 0, mushroom: 0 }, 30));
    await page.getByRole("button", { name: /特別注文/ }).click();
    await page.locator(".dinner-mission-card", { hasText: /特別注文 1/ }).click();
    await expect(page.locator(".dinner-detail__shortage")).toBeVisible();
    await expect(page.getByRole("button", { name: /市場で補充する/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /スタート/ })).toBeDisabled();
    await assertNoScrollAndButtonsVisible(page, "detail-shortage");
  });

  test("iPhone safe-area-inset (47/34) and short browser-chrome height fit without scroll", async ({ page, browserName }) => {
    const vp = page.viewportSize()!;
    await openWithSave(page, makeSave(["margherita"]));
    await page.getByRole("button", { name: /特別注文/ }).click();
    await expect(page.locator(".dinner-screen")).toBeVisible();

    // Real iPhone standalone/Capacitor safe-area-inset (CDP on Chromium)
    if (browserName === "chromium" && vp.width === 390 && vp.height === 844) {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Emulation.setSafeAreaInsetsOverride", {
        insets: { top: 47, bottom: 34, left: 0, right: 0 },
      });
      await assertNoScrollAndButtonsVisible(page, "all-locked 390x844 safe-area 47/34");
      await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: 0, bottom: 0, left: 0, right: 0 } });
    }

    // Short browser-chrome height (iPhone Safari 390x664 / Android Chrome 360x640)
    const shortHeight = vp.width >= 390 ? 664 : 640;
    await page.setViewportSize({ width: vp.width, height: shortHeight });
    await assertNoScrollAndButtonsVisible(page, `all-locked ${vp.width}x${shortHeight}`);
  });
});
