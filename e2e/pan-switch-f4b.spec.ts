import { expect, test, type Page } from "@playwright/test";
import { completeDoughStep } from "./gestures";
import { base, SAVE_KEY } from "./support/familyTray";
import { isTrayAffordanceOpen } from "../src/logic/techniques/panSwitch";
import { EMPTY_SHOP_PROGRESS } from "../src/logic/progression/shopProgress";
import { pickResearchTargetIfPrompted, startTargetlessFreeCook } from "./support/startFreeCook";

/**
 * Square Dough F4-b (#538): the DOUGH step's ○/□ switch in the real game. No catalog recipe requires the tray yet, so Production never
 * opens the switch; `?panSwitch=open` (Preview / DEV only) stands in for the derived affordance. Runs on both authority viewports.
 * HV_SHOT_DIR (optional) writes the before/after screenshots.
 */
const SHOT_DIR = process.env.HV_SHOT_DIR;
async function shot(page: Page, name: string) {
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/${test.info().project.name}-${name}.png` });
}

/** Boots the starter-trio save with `query` on the URL (the shared `openWith` takes none). */
async function open(page: Page, query: string, dex: unknown[] = []) {
  await page.goto("icons/icon-16.png");
  await page.evaluate(([k, v]) => {
    localStorage.clear();
    localStorage.setItem(k, v);
  }, [SAVE_KEY, JSON.stringify({ ...base(["tomato-sauce", "mozzarella", "basil"]), dex })] as const);
  await page.goto(`/${query}`);
  await page.waitForSelector(".app-frame");
}

async function freeCookDough(page: Page, query: string) {
  await open(page, query);
  await startTargetlessFreeCook(page);
  await pickResearchTargetIfPrompted(page);
  await page.waitForSelector(".pizza-stage");
}

const sw = (page: Page) => page.getByTestId("pan-switch");
const round = (page: Page) => page.getByRole("radio", { name: "丸い生地" });
const square = (page: Page) => page.getByRole("radio", { name: "四角い生地" });
const next = (page: Page) => page.getByRole("button", { name: /次へ/ });

async function noOverflow(page: Page) {
  const m = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    iw: window.innerWidth,
    sh: document.documentElement.scrollHeight,
    ih: window.innerHeight,
  }));
  expect(m.sw).toBeLessThanOrEqual(m.iw);
  expect(m.sh).toBeLessThanOrEqual(m.ih);
}

test.describe("F4-b ○/□ switch", () => {
  test("Production (no preview param): the switch shows exactly when the production affordance is open for the save", async ({ page }) => {
    await freeCookDough(page, "");
    // Shop model: the affordance follows the open stages' catalog (a tray recipe in a reached chapter opens it), not "closed for everyone".
    const open = isTrayAffordanceOpen([], undefined, EMPTY_SHOP_PROGRESS);
    await expect(sw(page)).toHaveCount(open ? 1 : 0);
    await shot(page, "before-closed");
  });

  test("open: two 44px targets inside the viewport, clear of the pizza and 次へ, no scroll", async ({ page }) => {
    await freeCookDough(page, "?panSwitch=open");
    await expect(sw(page)).toBeVisible();
    for (const r of [round(page), square(page)]) {
      const b = (await r.boundingBox())!;
      expect(b.height).toBeGreaterThanOrEqual(44);
      expect(b.width).toBeGreaterThanOrEqual(44);
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    }
    const s = (await sw(page).boundingBox())!;
    const stage = (await page.locator(".pizza-stage").boundingBox())!;
    const n = (await next(page).boundingBox())!;
    expect(s.y).toBeGreaterThanOrEqual(stage.y + stage.height - 1);
    expect(s.y + s.height).toBeLessThanOrEqual(n.y + 1);
    await noOverflow(page);
    await shot(page, "after-round");
  });

  test("□ shows the square sheet; ○ again restores the round dough as it was (nothing lost)", async ({ page }) => {
    await freeCookDough(page, "?panSwitch=open");
    await completeDoughStep(page);
    await expect(next(page)).toBeEnabled();
    await square(page).click();
    await expect(square(page)).toHaveAttribute("aria-checked", "true");
    await expect(page.locator(".pizza-dough")).toHaveClass(/pizza-dough--square-pan/); // Dough Shaping 2.0's square pan
    await expect(next(page)).toBeDisabled(); // the square dough is not shaped yet
    await noOverflow(page);
    await shot(page, "after-square");
    await round(page).click();
    await expect(round(page)).toHaveAttribute("aria-checked", "true");
    await expect(page.locator(".pizza-dough")).not.toHaveClass(/pizza-dough--square-pan/);
    await expect(next(page)).toBeEnabled(); // the stretched round dough survived the round trip
  });

  test("「次へ」 settles the shape: no switch in later steps", async ({ page }) => {
    await freeCookDough(page, "?panSwitch=open");
    await completeDoughStep(page);
    await next(page).click();
    await expect(sw(page)).toHaveCount(0);
  });

  test("a guided round never shows it", async ({ page }) => {
    await open(page, "?panSwitch=open", [{ recipeId: "margherita", discovered: true, bestScore: 60, bestStars: 1, timesMade: 1 }]);
    await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
    await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
    await page.getByRole("button", { name: /マルゲリータ、/ }).click();
    await page.getByRole("button", { name: /このピザを作る/ }).click();
    await page.waitForSelector(".pizza-stage");
    await expect(sw(page)).toHaveCount(0);
  });

  test("□ runs the square dough end to end (Dough 2.0): shaped -> 次へ moves on and the shape is settled", async ({ page }) => {
    test.setTimeout(120_000);
    await freeCookDough(page, "?panSwitch=open");
    await square(page).click();
    await expect(page.locator(".pizza-dough")).toHaveClass(/pizza-dough--square-pan/);
    await completeDoughStep(page);
    await expect(next(page)).toBeEnabled();
    // Both choices stay open until 次へ, and the finished square dough survives a round trip.
    await round(page).click();
    await expect(page.locator(".pizza-dough")).not.toHaveClass(/pizza-dough--square-pan/);
    await square(page).click();
    await expect(page.locator(".pizza-dough")).toHaveClass(/pizza-dough--square-pan/);
    await next(page).click();
    await expect(sw(page)).toHaveCount(0); // settled: no switch in SAUCE
    await expect(page.getByRole("button", { name: /トマトソース/ })).toBeVisible();
  });
});
