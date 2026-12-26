import { expectMenuCount } from "./support/menuCount";
import { test, expect, type Page } from "@playwright/test";
import { playFullMargheritaRound } from "./gestures";

/**
 * Issue #212 (H-R / OD-2): Lunch Rush material-shortage orders in a real browser, at 390x844 and
 * 360x800 (Chromium and WebKit projects). A short order shows 「材料が足りません」, the missing
 * materials and 「この注文をスキップ」 (never 「ピザを作る！」); a skip draws a cookable order straight
 * into PREPARE while the mission clock keeps running; the skipped recipe never comes back in the
 * same run. (The "nothing cookable" states cannot be built in the shop model -- Owner decision, #1065 comment 7510923034.) See docs/reports/TETO_LUNCH-RUSH_MATERIAL-SHORTAGE-SKIP_Fresh-Revalidation.md §8.
 */

const SAVE_KEY = "teto-pizza-save-v1";

function save(dex: readonly string[], owned: readonly string[], inventory: Record<string, number>) {
  return {
    schemaVersion: 2,
    dex: dex.map((recipeId) => ({ recipeId, discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 })),
    pitzBalance: 120,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", ...owned],
    missionBest: {},
    inventory,
  };
}

/** margherita + bismarck discovered, egg owned at 0: the first order is always the short bismarck
 *  (avoidRepeat excludes the initial margherita round), and margherita is the only cookable one. */
const SHORT_BISMARCK = save(["margherita", "bismarck"], ["egg"], { egg: 0 });

/**
 * Seeds the save on a script-free same-origin document, then opens the app (the Layout Contract's
 * WebKit-safe pattern: no init script, no evaluate + reload on the app itself). The Dex pill is
 * asserted so a seed that did not load can never pass unnoticed.
 */
async function openWithSave(page: Page, raw: { dex: unknown[] }, query = "") {
  await page.goto("icons/icon-16.png");
  await page.evaluate(
    ([key, value]) => {
      localStorage.clear();
      localStorage.setItem(key, value);
    },
    [SAVE_KEY, JSON.stringify(raw)] as const,
  );
  await page.goto(`./${query}`);
  await page.waitForSelector(".app-frame");
  await expectMenuCount(page, raw.dex.map((d: { recipeId: string }) => d.recipeId));
}

async function startRun(page: Page) {
  await page.getByRole("button", { name: /ランチラッシュ/ }).click();
  await page.getByRole("button", { name: "スタート" }).click();
}

async function expectNoPageScroll(page: Page) {
  const s = await page.evaluate(() => ({
    vh: window.innerHeight,
    vw: window.innerWidth,
    sh: document.documentElement.scrollHeight,
    sw: document.documentElement.scrollWidth,
  }));
  expect(s.sh, "no vertical page scroll").toBeLessThanOrEqual(s.vh + 1);
  expect(s.sw, "no horizontal page scroll").toBeLessThanOrEqual(s.vw + 1);
}

async function expectInViewport(page: Page, selector: string) {
  const box = await page.locator(selector).boundingBox();
  const vh = await page.evaluate(() => window.innerHeight);
  expect(box, `${selector} rendered`).not.toBeNull();
  expect(box!.y, `${selector} top`).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height, `${selector} bottom inside the viewport`).toBeLessThanOrEqual(vh + 1);
}

/** `M:SS` from the HUD, in seconds. */
async function hudSeconds(page: Page) {
  const text = (await page.locator(".mission-hud").innerText()).match(/(\d+):(\d{2})/);
  if (!text) throw new Error("mission HUD timer missing");
  return Number(text[1]) * 60 + Number(text[2]);
}

test.describe("Lunch Rush material shortage (Issue #212)", () => {
  test("cookable salsiccia enters PREPARE directly; short salsiccia still shows Takuya on shortage screen", async ({
    page,
  }) => {
    // Issue #1070: cookable Lunch Rush orders go straight to PREPARE (no pre-order conversation screen).
    await openWithSave(page, save(["margherita", "salsiccia"], ["sausage"], { sausage: 10 }));
    await startRun(page);

    await expect(page.locator(".making-step-tabs")).toBeVisible();
    await expect(page.locator(".order-card")).toContainText("サルシッチャ");
    await expect(page.locator(".dialogue-area")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "ピザを作る！" })).toHaveCount(0);

    // Preserves #1008 Takuya avatar regression on the ORDER shortage screen when sausage stock is 0.
    await openWithSave(page, save(["margherita", "salsiccia"], ["sausage"], { sausage: 0 }));
    await startRun(page);

    const dialogue = page.locator(".dialogue-area");
    await expect(dialogue.locator(".dialogue-box__name")).toHaveText(["タクヤ", "てっちゃん"]);
    await expect(dialogue.getByRole("img", { name: "タクヤ" })).toHaveAttribute("src", /customer-takuya/);
    await expect(dialogue).toContainText("サルシッチャ");
  });

  test("short order -> skip -> cookable PREPARE; the clock keeps running; the skipped recipe never returns", async ({ page }) => {
    test.setTimeout(120_000);
    await openWithSave(page, SHORT_BISMARCK, "?missionDuration=120");
    await startRun(page);

    // B: the shortage screen -- what is missing, and only the skip CTA.
    const panel = page.locator(".mission-shortage-panel");
    await expect(panel).toBeVisible();
    await expect(panel.getByRole("heading", { name: /材料が足りません/ })).toBeVisible();
    await expect(panel.locator(".mission-shortage-panel__item")).toHaveText([/たまご\s*0\/1$/]);
    await expect(page.getByRole("button", { name: "ピザを作る！" })).toHaveCount(0);
    await expectInViewport(page, ".mission-shortage-panel .cta-button");
    await expectNoPageScroll(page);

    // J: time passes on the shortage screen and through the skip.
    const before = await hudSeconds(page);
    await page.waitForTimeout(2_200);
    await page.getByRole("button", { name: "この注文をスキップ" }).click();

    // F / "normal orders reach PREPARE": the next order is the cookable margherita, straight in.
    await expect(page.locator(".making-step-tabs")).toBeVisible();
    await expect(page.locator(".mission-shortage-panel")).toHaveCount(0);
    await expect(page.locator(".order-card")).toContainText("マルゲリータ");
    await expect(page.locator(".mission-hud__served")).toContainText("0"); // K: nothing served
    expect(await hudSeconds(page)).toBeLessThanOrEqual(before - 2);

    // One real serve, then the next order: bismarck is SOLD OUT, so it is margherita again,
    // straight into PREPARE (never the shortage screen).
    await playFullMargheritaRound(page);
    await expect(page.locator(".mission-serve-panel")).toBeVisible();
    await page.getByRole("button", { name: "次の注文へ" }).click();
    await expect(page.locator(".making-step-tabs")).toBeVisible();
    await expect(page.locator(".mission-shortage-panel")).toHaveCount(0);
    await expect(page.locator(".order-card")).toContainText("マルゲリータ");
    await expect(page.locator(".mission-hud__served")).toContainText("1");

    // L / I: the skip consumed nothing; the save never carries the run-local SOLD OUT set.
    const stored = await page.evaluate((key) => localStorage.getItem(key) ?? "", SAVE_KEY);
    expect(JSON.parse(stored).inventory.egg).toBe(0);
    expect(stored).not.toMatch(/soldOut|SoldOut/);
  });

  // Test play 90: on a screen too short for the whole order screen (landscape, zoomed or in-app browsers) the skip CTA was pushed
  // below the frame, which does not scroll, so a short order could not be left.
  for (const [width, height] of [
    [844, 390],
    [667, 320],
  ] as const) {
    test(`short screen ${width}x${height}: the skip CTA stays on screen and leads to the next order`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openWithSave(page, SHORT_BISMARCK);
      await startRun(page);

      const skip = page.getByRole("button", { name: "この注文をスキップ" });
      await expect(skip).toBeVisible();
      await expectInViewport(page, ".mission-shortage-panel .cta-button");
      await expectNoPageScroll(page);
      // The frame clips its overflow, so also hit-test: a click at the CTA's centre must reach it.
      await skip.click({ trial: true });
      await skip.click();

      await expect(page.locator(".making-step-tabs")).toBeVisible();
      await expect(page.locator(".mission-shortage-panel")).toHaveCount(0);
      await expect(page.locator(".order-card")).toContainText("マルゲリータ");
    });
  }
});
