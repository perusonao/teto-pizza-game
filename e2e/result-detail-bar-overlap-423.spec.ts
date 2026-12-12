import { test, expect, type Page } from "@playwright/test";
import { playFullMargheritaRound, startFreshMargherita } from "./gestures";
import { runOnlyOnWidth } from "./support/projectGuard";

/**
 * Issue #423: RESULT's `.result-panel__actions` bar is a fixed bar at the bottom of the screen over the scrolling
 * `.game-screen`. Contract (390x844 and 360x800 via the project, plus a short Safari-like viewport):
 *  - both buttons are ALWAYS present, inside the screen, topmost at their own centre (the real tap target), at every scroll
 *    position and in every detail state -- the Owner's iPhone once showed no buttons at all;
 *  - the bar is opaque, so nothing shows through it (content is cleanly cut at its top edge);
 *  - at the default viewports nothing sits under the bar at first view.
 *
 * P10 (result screen hierarchy): the old `<details>` rows are gone from this result; every detail is in the 「点数の内訳」
 * modal. The same contract now reads: the 「点数の内訳」 entry is never under the bar (at first view, or at the scroll end on a
 * short viewport); the modal sits above the bar, fits the screen and scrolls inside itself so its last line is readable; and
 * after closing it -- repeatedly -- both buttons are usable again.
 *
 * Issue #956 PR-4 (O-8): the 「点数の内訳」 entry is now the always-visible 内訳 panel's 「📊 くわしく」 button
 * (`DETAILS_BTN`), and the practice buttons read 「🔁 同じピザを練習」 / 「📋 ほかのピザを練習」 (O-2). The contract is unchanged.
 */

const DETAILS_BTN = '[data-testid="score-breakdown-panel-details-btn"]';

/** Presence / visibility / opacity / tap-target checks for the two action buttons in the current state. */
async function expectActionBarUsable(page: Page, label: string) {
  const m = await page.evaluate(() => {
    const bar = document.querySelector<HTMLElement>(".result-panel__actions");
    const btns = Array.from(document.querySelectorAll<HTMLElement>(".result-panel__actions button"));
    const cs = bar && getComputedStyle(bar);
    const alpha = (c: string) => (c.startsWith("rgba") ? Number(c.replace(/^rgba\(|\)$/g, "").split(",")[3]) : 1);
    return {
      exists: !!bar,
      visible: !!cs && cs.visibility === "visible" && cs.display !== "none" && cs.opacity === "1",
      opaque: !!cs && cs.backgroundImage === "none" && alpha(cs.backgroundColor) === 1,
      barBottom: bar?.getBoundingClientRect().bottom ?? -1,
      vh: window.innerHeight,
      buttons: btns.map((b) => {
        const r = b.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        // The labels start with an SVG icon (PR #1141), so the text after it carries a leading space.
        return { text: b.textContent?.trim(), top: r.top, bottom: r.bottom, tappable: hit === b || b.contains(hit) };
      }),
    };
  });
  expect(m.exists, `${label}: bar exists`).toBe(true);
  expect(m.visible, `${label}: bar visible`).toBe(true);
  expect(m.opaque, `${label}: bar is opaque (nothing shows through it)`).toBe(true);
  expect(m.barBottom, `${label}: bar sits at the bottom of the screen`).toBeGreaterThanOrEqual(m.vh - 1);
  expect(m.buttons.map((b) => b.text)).toEqual(["次の注文へ", "同じピザを練習", "ほかのピザを練習"]);
  for (const b of m.buttons) {
    expect(b.top, `${label}: ${b.text} top in screen`).toBeGreaterThanOrEqual(0);
    expect(b.bottom, `${label}: ${b.text} bottom in screen`).toBeLessThanOrEqual(m.vh);
    expect(b.tappable, `${label}: ${b.text} is the topmost element at its centre`).toBe(true);
  }
}

const dialog = (page: Page) => page.getByRole("dialog", { name: "点数の内訳" });

/** The 「点数の内訳」 entry: fully above the bar, inside the screen, and the topmost element at its centre. */
async function expectBreakdownEntryAboveBar(page: Page, label: string) {
  const m = await page.evaluate((sel) => {
    const bar = document.querySelector(".result-panel__actions")!.getBoundingClientRect();
    const b = document.querySelector<HTMLElement>(sel)!;
    const r = b.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { barTop: bar.top, top: r.top, bottom: r.bottom, tappable: hit === b || b.contains(hit) };
  }, DETAILS_BTN);
  expect(m.top, `${label}: 点数の内訳 starts inside the screen`).toBeGreaterThanOrEqual(0);
  expect(m.bottom, `${label}: 点数の内訳 ends above the fixed bar`).toBeLessThanOrEqual(m.barTop);
  expect(m.tappable, `${label}: 点数の内訳 is the topmost element at its centre`).toBe(true);
}

/** Opens the modal and checks it covers the bar, fits the screen and its last line can be read; then closes it. */
async function openReadAndClose(page: Page, label: string, close: "button" | "escape" | "backdrop" = "button") {
  await page.locator(DETAILS_BTN).click();
  await expect(dialog(page)).toBeVisible();
  const m = await page.evaluate(() => {
    const panel = document.querySelector(".score-breakdown__panel")!.getBoundingClientRect();
    const closeBtn = document.querySelector<HTMLElement>(".score-breakdown__close")!;
    const c = closeBtn.getBoundingClientRect();
    const hit = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
    const bar = document.querySelector(".result-panel__actions")!.getBoundingClientRect();
    const barHit = document.elementFromPoint(bar.left + bar.width / 2, bar.top + 4);
    return {
      vh: window.innerHeight,
      top: panel.top,
      bottom: panel.bottom,
      closeTappable: hit === closeBtn || closeBtn.contains(hit),
      barCovered: !!barHit?.closest(".score-breakdown"),
    };
  });
  expect(m.top, `${label}: modal starts inside the screen`).toBeGreaterThanOrEqual(0);
  expect(m.bottom, `${label}: modal ends inside the screen`).toBeLessThanOrEqual(m.vh + 1);
  expect(m.closeTappable, `${label}: 閉じる is tappable`).toBe(true);
  expect(m.barCovered, `${label}: the modal sits above the fixed bar`).toBe(true);
  // The last line is readable once the modal's own body is scrolled to its end.
  await page.evaluate(() => {
    const body = document.querySelector(".score-breakdown__body")!;
    body.scrollTop = body.scrollHeight;
  });
  const last = dialog(page).locator(".score-breakdown__section").last();
  await expect(last).toBeInViewport();
  if (close === "button") await dialog(page).getByRole("button", { name: "閉じる" }).click();
  else if (close === "escape") await page.keyboard.press("Escape");
  else await page.mouse.click(195, 5);
  await expect(dialog(page)).toHaveCount(0);
}

async function reachCutResult(page: Page) {
  await startFreshMargherita(page);
  await playFullMargheritaRound(page);
  await expect(page.locator(DETAILS_BTN)).toBeVisible();
}

test.describe("#423 RESULT detail vs fixed action bar", () => {
  test("CUTあり: 初期から両ボタンが表示・タップ可能、内訳を開くたびにボタンの上に収まり、開閉を繰り返しても崩れない", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await reachCutResult(page);
    await expectActionBarUsable(page, "initial");
    for (const [i, close] of (["button", "escape", "backdrop", "button"] as const).entries()) {
      await openReadAndClose(page, `round ${i + 1}`, close);
      await expectActionBarUsable(page, `closed again (${i + 1})`);
      await expectBreakdownEntryAboveBar(page, `closed again (${i + 1})`);
    }
    for (const top of [0, 150, 99999]) {
      await page.evaluate((t) => {
        document.querySelector(".game-screen")!.scrollTop = t;
      }, top);
      await page.waitForTimeout(120);
      await expectActionBarUsable(page, `scrollTop=${top}`);
    }
    // The primary button really works: a tap starts the next round (RESULT is left).
    await page.getByRole("button", { name: "同じピザを練習" }).click();
    await expect(page.locator(".result-panel")).toHaveCount(0);
  });

  test("初期表示: 結果の中身（点数の内訳を含む）がボタンの上で読める", async ({ page }) => {
    test.setTimeout(60_000);
    await reachCutResult(page);
    await expectBreakdownEntryAboveBar(page, "initial");
    const m = await page.evaluate(() => {
      const bar = document.querySelector(".result-panel__actions")!.getBoundingClientRect();
      const rects = Array.from(document.querySelectorAll(".result-panel--service > *:not(.result-panel__actions)")).map((e) => {
        const r = e.getBoundingClientRect();
        return { text: (e.textContent ?? "").trim().slice(0, 20), top: r.top, bottom: r.bottom };
      });
      return { barTop: bar.top, rects };
    });
    expect(m.rects.length).toBeGreaterThan(0);
    for (const r of m.rects) {
      expect(r.top, `${r.text} starts inside the screen`).toBeGreaterThanOrEqual(0);
      expect(r.bottom, `${r.text} ends above the fixed bar`).toBeLessThanOrEqual(m.barTop);
    }
  });

  for (const [w, h] of [
    [390, 664],
    [390, 560],
  ] as const) {
    test(`短い viewport(ツールバー付きSafari相当 ${w}x${h}): 両ボタンは常に表示・タップ可能で、末尾までスクロールすれば内訳が開ける`, async ({
      page,
    }, testInfo) => {
      runOnlyOnWidth(testInfo, 390);
      test.setTimeout(90_000);
      await page.setViewportSize({ width: w, height: h });
      await reachCutResult(page);
      await expectActionBarUsable(page, "initial");
      await page.evaluate(() => {
        const g = document.querySelector(".game-screen")!;
        g.scrollTop = g.scrollHeight;
      });
      await page.waitForTimeout(120);
      await expectActionBarUsable(page, "scroll end");
      await expectBreakdownEntryAboveBar(page, "scroll end");
      await openReadAndClose(page, "short viewport");
      await expectActionBarUsable(page, "closed, scroll end");
    });
  }

  // PR #947 (Codex review): keyboard only -- Tab reaches the scrolling body, End scrolls it to the last section, and focus never
  // leaves the modal (the result's CTAs behind it are inert).
  test("キーボードのみ: Tab で内訳の本文に移り End で末尾まで読め、フォーカスはモーダルの外に出ない", async ({ page }, testInfo) => {
    runOnlyOnWidth(testInfo, 390);
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 390, height: 560 });
    await reachCutResult(page);
    await page.locator(DETAILS_BTN).focus();
    await page.keyboard.press("Enter");
    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page).getByRole("button", { name: "閉じる" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByTestId("score-breakdown-body")).toBeFocused();
    await page.keyboard.press("End");
    await expect(dialog(page).locator(".score-breakdown__section").last()).toBeInViewport();
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      expect(await page.evaluate(() => !!document.activeElement?.closest(".score-breakdown__panel")), `Tab ${i + 1} stays inside`).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toHaveCount(0);
    await expectActionBarUsable(page, "after keyboard close");
  });
});
