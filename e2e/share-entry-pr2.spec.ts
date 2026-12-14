import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import {
  bakeToTarget,
  completeDoughStep,
  completeEmptyFinishIfOffered,
  cutThreeLines,
  paintSauceRing,
  playFullMargheritaRound,
  startFreshMargherita,
  tapDoughPercent,
} from "./gestures";
import { chipOnTrayOrPin } from "./support/handPick";
import { withPlayedShop } from "./support/playedShop";

/**
 * Share images PR-2 (docs/design/TETO_SHARE-IMAGES_1.0.md §3): the 「シェア」 pill on the RESULT's pizza stage and its preview sheet,
 * on an order result (result share, switch off by default) and on a NEW MENU result (discovery card, switch on by default).
 *
 * - the pill sits inside the stage, clear of the pizza, and moves nothing on the result screen (no overflow)
 * - the sheet shows the real 1080x1440 PNG, fits the phone with 「画像を保存」 on screen, makes the picture again when the switch moves
 * - 「画像を保存」 downloads the PNG in the browser build
 *
 * Env flags (Human Verification, the same as issue-956-pr2-new-menu-result.spec.ts):
 * - `HV_SCREENSHOT_DIR=<dir>`: save PNGs into `<dir>`
 * - `HV_VIDEO=1`: record 390x844 video with human-readable pauses
 */

if (process.env.HV_VIDEO) {
  test.use({ video: { mode: "on", size: { width: 390, height: 844 } } });
}

const hold = (page: Page, ms = 1400) => page.waitForTimeout(process.env.HV_VIDEO ? ms : 0);

async function capture(page: Page, testInfo: TestInfo, name: string) {
  const vp = page.viewportSize()!;
  const file = `${name}-${vp.width}x${vp.height}`;
  const body = await page.screenshot();
  await testInfo.attach(`${file}.png`, { body, contentType: "image/png" });
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${file}.png` });
}

const SAVE_KEY = "teto-pizza-save-v1";
const FREE_COOK_BAKE_TARGET = { start: 58, end: 78 };

async function openShopHomeForBismarck(page: Page) {
  const save = {
    schemaVersion: 2,
    dex: [{ recipeId: "margherita", discovered: true, bestScore: 72, bestStars: 3, timesMade: 1 }],
    pitzBalance: 100,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "egg", "mushroom"],
    missionBest: {},
    inventory: { egg: 5, mushroom: 5 },
    starterGrantClaimedRecipeIds: [],
    unlockedForShopIngredientIds: ["egg", "mushroom"],
    shopProgress: { reputation: 5, grantedMenuRecipeIds: [] },
  };
  await page.goto("icons/icon-16.png");
  await page.evaluate(
    ([key, value]) => {
      localStorage.clear();
      localStorage.setItem(key, value);
    },
    [SAVE_KEY, JSON.stringify(withPlayedShop(save, { setup: false }))] as const,
  );
  await page.goto("/");
  await page.waitForSelector(".app-frame");
}

/** The NEW MENU route of issue-956-pr2-new-menu-result.spec.ts: an egg on a Margherita discovers ビスマルク. */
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
  await bakeToTarget(page, FREE_COOK_BAKE_TARGET);
  if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
    await cutThreeLines(page);
    await page.getByRole("button", { name: /切り終わる/ }).click();
  }
  await completeEmptyFinishIfOffered(page);
  await page.waitForSelector(".result-panel--discovery");
}

/** The pill: inside the stage, clear of the pizza, on screen, a 44px target; the screen does not scroll. */
async function expectEntryPlacement(page: Page) {
  const entry = page.getByTestId("share-entry");
  await expect(entry).toBeVisible();
  const m = await page.evaluate(() => {
    const box = (sel: string) => {
      const r = document.querySelector(sel)!.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    };
    const screen = document.querySelector(".game-screen") as HTMLElement;
    return {
      entry: box('[data-testid="share-entry"]'),
      stage: box(".pizza-stage--result"),
      pizza: box(".pizza-stage--result .pizza-dough"),
      vw: window.innerWidth,
      vh: window.innerHeight,
      overflow: screen.scrollHeight - screen.clientHeight,
      docOverflow: document.documentElement.scrollHeight - document.documentElement.clientHeight,
      horizOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  expect(m.entry.height, "44px tap target").toBeGreaterThanOrEqual(44);
  expect(m.entry.right).toBeLessThanOrEqual(m.vw);
  expect(m.entry.top).toBeGreaterThanOrEqual(0);
  expect(m.entry.top).toBeGreaterThanOrEqual(m.stage.top - 1);
  expect(m.entry.right).toBeLessThanOrEqual(m.stage.right + 1);
  const overlaps = m.entry.left < m.pizza.right && m.entry.right > m.pizza.left && m.entry.top < m.pizza.bottom && m.entry.bottom > m.pizza.top;
  expect(overlaps, `the pill is clear of the pizza ${JSON.stringify(m)}`).toBe(false);
  expect(m.overflow, ".game-screen overflow").toBeLessThanOrEqual(0);
  expect(m.docOverflow, "document overflow").toBeLessThanOrEqual(0);
  expect(m.horizOverflow, "horizontal overflow").toBeLessThanOrEqual(0);
}

/** The preview: the real PNG at 1080x1440, and the sheet fits the phone with 「画像を保存」 on screen. */
async function expectPreviewReady(page: Page) {
  const img = page.getByRole("img", { name: "シェア画像のプレビュー" });
  await expect(img).toBeVisible({ timeout: 20_000 });
  await expect
    .poll(async () => img.evaluate((el) => [(el as HTMLImageElement).naturalWidth, (el as HTMLImageElement).naturalHeight]), { timeout: 10_000 })
    .toEqual([1080, 1440]);
  const fit = await page.evaluate(() => {
    const save = document.querySelector('[data-testid="share-save"]')!.getBoundingClientRect();
    const preview = document.querySelector('[data-testid="share-preview"]')!.getBoundingClientRect();
    return { saveBottom: save.bottom, previewTop: preview.top, previewW: preview.width, previewH: preview.height, vh: window.innerHeight };
  });
  expect(fit.saveBottom, `「画像を保存」 on screen ${JSON.stringify(fit)}`).toBeLessThanOrEqual(fit.vh);
  expect(fit.previewTop).toBeGreaterThanOrEqual(0);
  expect(Math.abs(fit.previewW / fit.previewH - 0.75), "3:4 preview").toBeLessThan(0.02);
  expect(fit.previewH).toBeGreaterThanOrEqual(300);
  return img.getAttribute("src");
}

async function exerciseSheet(page: Page, testInfo: TestInfo, opts: { title: string; spoilerDefault: boolean; kind: "result" | "discovery" }) {
  await page.getByTestId("share-entry").click();
  const dialog = page.getByRole("dialog", { name: opts.title });
  await expect(dialog).toBeVisible();
  const sw = dialog.getByRole("switch", { name: "ネタバレなし" });
  await expect(sw).toHaveAttribute("aria-checked", String(opts.spoilerDefault));
  const first = await expectPreviewReady(page);
  await hold(page, 2000);
  await capture(page, testInfo, `share-${opts.kind}-${opts.spoilerDefault ? "spoiler-free" : "shown"}`);

  await sw.click();
  await expect(sw).toHaveAttribute("aria-checked", String(!opts.spoilerDefault));
  await expect.poll(async () => page.getByRole("img", { name: "シェア画像のプレビュー" }).getAttribute("src"), { timeout: 20_000 }).not.toBe(first);
  await expectPreviewReady(page);
  await hold(page, 2000);
  await capture(page, testInfo, `share-${opts.kind}-${opts.spoilerDefault ? "shown" : "spoiler-free"}`);

  const [download] = await Promise.all([page.waitForEvent("download"), dialog.getByRole("button", { name: "画像を保存" }).click()]);
  expect(download.suggestedFilename()).toMatch(new RegExp(`^teto-pizza-${opts.kind}-\\d{8}-\\d{4}\\.png$`));
  await expect(page.getByTestId("share-save-status")).toHaveText("画像を保存しました");
  await hold(page);

  await page.keyboard.press("Escape");
  await expect(page.getByTestId("share-sheet")).toHaveCount(0);
  await expect(page.getByTestId("share-entry")).toBeFocused();
}

test.describe("share images PR-2: 「シェア」 on the result screen", () => {
  test.setTimeout(150_000);

  test("order result: the pill, the result share (shown by default), the switch and 「画像を保存」", async ({ page }, testInfo) => {
    await startFreshMargherita(page);
    await expect(page.getByTestId("share-entry"), "no pill while cooking").toHaveCount(0);
    await playFullMargheritaRound(page);
    await page.waitForSelector('[data-testid="result-service"]');
    await page.waitForTimeout(400);
    await expectEntryPlacement(page);
    await hold(page, 2000);
    await capture(page, testInfo, "result-screen-with-share");
    await exerciseSheet(page, testInfo, { title: "結果のシェア画像", spoilerDefault: false, kind: "result" });
    // the result screen is as it was
    await expect(page.getByTestId("result-service")).toBeVisible();
    await expectEntryPlacement(page);
  });

  test("NEW MENU result: the discovery card, spoiler-free by default", async ({ page }, testInfo) => {
    await openShopHomeForBismarck(page);
    await cookBismarckFreely(page);
    await page.waitForTimeout(400);
    await expectEntryPlacement(page);
    await hold(page, 2000);
    await capture(page, testInfo, "discovery-screen-with-share");
    await exerciseSheet(page, testInfo, { title: "発見カード", spoilerDefault: true, kind: "discovery" });
  });
});
