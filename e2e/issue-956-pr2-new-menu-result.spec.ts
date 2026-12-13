import { mkdirSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, completeEmptyFinishIfOffered, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";
import { chipOnTrayOrPin } from "./support/handPick";
import { withPlayedShop } from "./support/playedShop";

/**
 * Issue #956 PR-2: NEW MENU (S1, development success) result screen hierarchy & 1-screen fit
 * at 390x844 and 360x800 (`?progression=shop`).
 *
 * Design doc: docs/design/TETO_ISSUE-956_MENU-DEV-RESULT-UI_DESIGN_2026-12-03.md (§3.1, §3.5, §4.1–4.3, §6, §7.2)
 * Owner decisions: O-1..O-10 (2026-12-03) + PR #986 panel 5 decisions.
 *
 * Env flags:
 * - `HV_BEFORE=1`: capture-only baseline mode (for `main` before screenshots/metrics without PR-2 assertions)
 * - `HV_SCREENSHOT_DIR=<dir>`: save PNGs into `<dir>`
 * - `HV_VIDEO=1`: record 390x844 video with human-readable pauses
 */

const SAVE_KEY = "teto-pizza-save-v1";
const FREE_COOK_BAKE_TARGET = { start: 58, end: 78 };
const STRICT = !process.env.HV_BEFORE;

if (process.env.HV_VIDEO) {
  test.use({ video: { mode: "on", size: { width: 390, height: 844 } } });
}

const hold = (page: Page, ms = 1400) => page.waitForTimeout(process.env.HV_VIDEO ? ms : 0);

async function capture(page: Page, name: string) {
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${name}.png` });
}

function shopSave(reputation: number) {
  return {
    schemaVersion: 2,
    dex: [{ recipeId: "margherita", discovered: true, bestScore: 72, bestStars: 3, timesMade: 1 }],
    pitzBalance: 100,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "egg", "mushroom"],
    missionBest: {},
    inventory: { egg: 5, mushroom: 5 },
    starterGrantClaimedRecipeIds: [],
    unlockedForShopIngredientIds: ["egg", "mushroom"],
    shopProgress: { reputation, grantedMenuRecipeIds: [] },
  };
}

async function openShopHome(page: Page, reputation: number) {
  await page.goto("icons/icon-16.png");
  await page.evaluate(
    ([key, value]) => {
      localStorage.clear();
      localStorage.setItem(key, value);
    },
    [SAVE_KEY, JSON.stringify(withPlayedShop(shopSave(reputation), { setup: false }))] as const,
  );
  await page.goto("/");
  await page.waitForSelector(".app-frame");
}

async function cookBismarckFreely(page: Page) {
  await page.locator(".cta-button--free-cook").first().click();
  await page.locator('[data-testid="research-target-picker"], .dex-overlay, .pizza-stage').first().waitFor({ state: "visible" });
  const picker = page.getByTestId("research-target-picker");
  if (await picker.isVisible()) {
    await picker.getByRole("button", { name: /たまご.*を研究する/ }).first().click();
  } else if (await page.locator(".dex-overlay").isVisible()) {
    await page.locator(".dex-overlay").getByRole("button", { name: /たまご.*を研究する/ }).first().click();
  }
  await page.waitForSelector(".pizza-stage");
  await completeDoughStep(page);
  await page.locator(".prepare-bake-bar").getByRole("button", { name: /次へ/ }).click();
  await (await chipOnTrayOrPin(page, /トマトソース/)).click();
  await paintSauceRing(page, 25, 16);
  await page.locator(".prepare-bake-bar").getByRole("button", { name: /次へ/ }).click();
  await (await chipOnTrayOrPin(page, /モッツァレラ/)).click();
  await tapDoughPercent(page, 40, 48);
  await tapDoughPercent(page, 60, 48);
  await tapDoughPercent(page, 50, 32);
  await page.locator(".prepare-bake-bar").getByRole("button", { name: /次へ/ }).click();
  await (await chipOnTrayOrPin(page, /たまご/)).click();
  await tapDoughPercent(page, 50, 56);
  await hold(page, 800);
  await bakeToTarget(page, FREE_COOK_BAKE_TARGET);
  if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
    await cutThreeLines(page);
    await page.getByRole("button", { name: /切り終わる/ }).click();
  }
  await completeEmptyFinishIfOffered(page);
  await page.waitForSelector(".result-panel--discovery");
}

async function measureDiscoveryLayout(page: Page) {
  return page.evaluate(() => {
    const screen = document.querySelector(".game-screen") as HTMLElement;
    const panel = document.querySelector(".result-panel--discovery") as HTMLElement;
    const pizza = document.querySelector(".pizza-dough") as HTMLElement | null;
    const nameEl = document.querySelector(".discovered-banner__name") as HTMLElement | null;
    const actions = document.querySelector(".result-panel__actions") as HTMLElement | null;
    const chips = Array.from(document.querySelectorAll(".result-chips > *")) as HTMLElement[];
    const breakdown = document.querySelector(".score-breakdown-panel") as HTMLElement | null;

    const nonFixedChildren = Array.from(panel.children).filter(
      (el) => !el.classList.contains("result-panel__actions") && getComputedStyle(el).position !== "fixed",
    ) as HTMLElement[];
    const lastContentBottom = nonFixedChildren.reduce(
      (max, el) => Math.max(max, Math.round(el.getBoundingClientRect().bottom)),
      0,
    );
    const actionsTop = actions ? Math.round(actions.getBoundingClientRect().top) : null;
    const actionsBottom = actions ? Math.round(actions.getBoundingClientRect().bottom) : null;
    const actionsHeight = actions ? Math.round(actions.getBoundingClientRect().height) : 0;
    const gapToActions = actionsTop !== null ? actionsTop - lastContentBottom : null;
    const chipTops = chips.map((c) => Math.round(c.getBoundingClientRect().top));
    // 行の数え方: 上端が 6px 以内のチップは同じ行（旧: `Math.round(top / 6)` のバケット。バケット境界をまたぐ 1px のずれで、1 行のチップが 2 行と数えられていた）。
    const sortedTops = [...chipTops].sort((x, y) => x - y);
    const chipRowCount = sortedTops.length === 0 ? 0 : sortedTops.filter((t, i) => i === 0 || t - sortedTops[i - 1] > 6).length;

    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      overflow: screen.scrollHeight - screen.clientHeight,
      docOverflow: document.documentElement.scrollHeight - document.documentElement.clientHeight,
      horizOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      pizzaTop: pizza ? Math.round(pizza.getBoundingClientRect().top) : null,
      pizzaHeight: pizza ? Math.round(pizza.getBoundingClientRect().height) : null,
      nameFontSize: nameEl ? parseFloat(getComputedStyle(nameEl).fontSize) : null,
      chipRowCount,
      breakdownHeight: breakdown ? Math.round(breakdown.getBoundingClientRect().height) : null,
      breakdownOverflow: breakdown ? breakdown.scrollHeight - breakdown.clientHeight : null,
      lastContentBottom,
      actionsTop,
      actionsBottom,
      actionsHeight,
      gapToActions,
      totalUsedHeight: actionsBottom !== null ? lastContentBottom + actionsHeight : lastContentBottom,
    };
  });
}

test.describe("Issue #956 PR-2: NEW MENU (S1) result screen", () => {
  test.setTimeout(120_000);

  test("S1 normal (no event slot): 1-screen fit, hierarchy, panel, modal, Dex link", async ({ page }, testInfo) => {
    await openShopHome(page, 5);
    await cookBismarckFreely(page);
    await page.waitForTimeout(200);

    const vp = page.viewportSize()!;
    const vpTag = `${vp.width}x${vp.height}`;
    const m = await measureDiscoveryLayout(page);
    console.log(`[S1-normal ${vpTag}]`, JSON.stringify(m));
    await capture(page, `s1-normal-${vpTag}`);
    await hold(page, 2200);

    if (!STRICT) return;

    // §4.2 layout assertions
    expect(m.overflow, `${vpTag} .game-screen overflow`).toBeLessThanOrEqual(0);
    expect(m.docOverflow, `${vpTag} docOverflow`).toBeLessThanOrEqual(0);
    expect(m.horizOverflow, `${vpTag} horizontal overflow`).toBeLessThanOrEqual(0);
    expect(m.pizzaTop, `${vpTag} pizza top <= 60`).toBeLessThanOrEqual(60);
    expect(m.nameFontSize, `${vpTag} recipe name font-size >= 22`).toBeGreaterThanOrEqual(22);
    expect(m.chipRowCount, `${vpTag} chips on 1 row`).toBe(1);
    expect(m.breakdownOverflow, `${vpTag} panel no internal scroll`).toBeLessThanOrEqual(0);
    expect(m.actionsTop, `${vpTag} actions present`).not.toBeNull();
    expect(m.lastContentBottom, `${vpTag} content clears actions by >= 8px`).toBeLessThanOrEqual(m.actionsTop! - 8);
    expect(m.gapToActions, `${vpTag} gap <= 96px`).toBeLessThanOrEqual(96);
    expect(m.actionsBottom, `${vpTag} actions within viewport`).toBeLessThanOrEqual(vp.height + 1);
    if (vp.width >= 390) {
      expect(m.totalUsedHeight, `${vpTag} total height <= 798`).toBeLessThanOrEqual(798);
      expect(m.breakdownHeight, `${vpTag} breakdown panel <= 172`).toBeLessThanOrEqual(172);
    } else {
      expect(m.totalUsedHeight, `${vpTag} total height <= 762`).toBeLessThanOrEqual(762);
      expect(m.breakdownHeight, `${vpTag} breakdown panel <= 164`).toBeLessThanOrEqual(164);
    }

    // O-4: no 「もう一度試す」 on S1
    await expect(page.getByRole("button", { name: "もう一度試す" })).toHaveCount(0);
    // O-3: title notation, no 「第○章」
    const dexRow = page.getByTestId("dex-registration-row");
    await expect(dexRow).toContainText("見習いのメニュー");
    await expect(page.locator(".result-panel--discovery")).not.toContainText(/第[0-9０-９]+章/);

    // Open 「点数の内訳」 modal from panel's 「くわしく」 button
    await page.getByTestId("score-breakdown-panel-details-btn").click();
    const dialog = page.getByRole("dialog", { name: "点数の内訳" });
    await expect(dialog).toBeVisible();
    // §6.1: "total" section excluded in modal when panel is shown
    await expect(dialog.locator('[data-breakdown-section="total"]')).toHaveCount(0);
    await expect(dialog.locator('[data-breakdown-section="reward"]')).toBeVisible();
    await expect(dialog.getByTestId("pitz-row-research-points")).toBeVisible();
    await capture(page, `s1-normal-modal-${vpTag}`);
    await hold(page, 1800);
    await dialog.getByRole("button", { name: "閉じる" }).click();
    await expect(dialog).toHaveCount(0);

    // Whole Dex row opens the Dex overlay and returns cleanly
    await dexRow.click();
    await expect(page.locator(".dex-overlay")).toBeVisible();
    await hold(page, 1200);
    await page.locator(".dex-overlay__header").getByRole("button", { name: "閉じる" }).click();
    await expect(page.locator(".dex-overlay")).toHaveCount(0);
    await expect(page.locator(".result-panel--discovery")).toBeVisible();
    void testInfo;
  });

  // #1002 PR-D (design §6.4): RESULT announces only 駆け出し (reputation 15; it opens no stage), so the promotion event here is the
  // 駆け出し line from 13 (+3 for the menu development). Until PR-D it was 「一人前（小さな店）に昇格！」 from 38, a button opening
  // the modal's お店 section; that section moved to the home's promotion modal.
  test("S1 with promotion event slot: 1-screen fit; the 駆け出し line opens nothing", async ({ page }) => {
    await openShopHome(page, 13);
    await cookBismarckFreely(page);
    await page.waitForTimeout(200);

    const vp = page.viewportSize()!;
    const vpTag = `${vp.width}x${vp.height}`;
    const m = await measureDiscoveryLayout(page);
    console.log(`[S1-promotion ${vpTag}]`, JSON.stringify(m));
    await capture(page, `s1-promotion-${vpTag}`);
    await hold(page, 2200);

    if (!STRICT) return;

    expect(m.overflow, `${vpTag} promotion .game-screen overflow`).toBeLessThanOrEqual(0);
    expect(m.docOverflow, `${vpTag} promotion docOverflow`).toBeLessThanOrEqual(0);
    expect(m.horizOverflow, `${vpTag} promotion horizOverflow`).toBeLessThanOrEqual(0);
    expect(m.pizzaTop, `${vpTag} promotion pizza top <= 60`).toBeLessThanOrEqual(60);
    expect(m.nameFontSize, `${vpTag} promotion recipe name >= 22`).toBeGreaterThanOrEqual(22);
    expect(m.chipRowCount, `${vpTag} promotion chips on 1 row`).toBe(1);
    expect(m.lastContentBottom, `${vpTag} promotion clears actions`).toBeLessThanOrEqual(m.actionsTop! - 8);
    expect(m.gapToActions, `${vpTag} promotion gap <= 96px`).toBeLessThanOrEqual(96);
    if (vp.width >= 390) {
      expect(m.totalUsedHeight, `${vpTag} promotion total <= 798`).toBeLessThanOrEqual(798);
    } else {
      expect(m.totalUsedHeight, `${vpTag} promotion total <= 762`).toBeLessThanOrEqual(762);
    }

    const eventSlot = page.getByTestId("result-event-slot");
    await expect(eventSlot).toContainText("駆け出し（屋台）に昇格！");
    expect(await eventSlot.evaluate((el) => el.tagName)).toBe("P");
    await expect(page.locator('[data-breakdown-section="shop"]')).toHaveCount(0);
  });
});
