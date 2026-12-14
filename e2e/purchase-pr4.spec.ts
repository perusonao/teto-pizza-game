import { test, expect, type Page } from "@playwright/test";

/**
 * PR-4 (docs/design/TETO_PURCHASE_1.0_DESIGN_2026-12-14.md §7, §7.1): the purchase screen through the real UI, with the
 * Preview switch `?purchasePreview=on` (the mock store; never a real store). The save is the `shokunin-ready-short` preset
 * (一人前, the 職人 conditions met, reputation 120), written by the app's own preset code (the dev server serves the module).
 *
 * Unowned: the auto sheet opens once (the conditions line), 「またあとで」 closes it, a reload does not open it again, HOME's
 * card offers 「本編を見る（職人への昇格）」 in place of the promotion button. Buying in the sheet writes the entitlement record,
 * the card goes back to the normal promotion button (Pitz short here), and Settings says the full game is playable.
 *
 * `PURCHASE_HV=1` holds each state for the Human Verification video; `PURCHASE_SHOTS=<dir>` writes the PR's screenshots.
 */

const ENTITLEMENT_KEY = "teto-pizza-entitlement-v1";
const HV = !!process.env.PURCHASE_HV;
const hold = (page: Page, ms = 1500) => (HV ? page.waitForTimeout(ms) : Promise.resolve());
const SHOTS = process.env.PURCHASE_SHOTS;
async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}-${page.viewportSize()?.width}x${page.viewportSize()?.height}.png` });
}

async function seedPreset(page: Page, preset: string) {
  await page.goto("./");
  await page.waitForSelector(".app-frame");
  await page.evaluate(async (preset) => {
    localStorage.clear();
    const mod = await import(/* @vite-ignore */ `${location.pathname}src/preview/promotionPreview.ts`);
    if (!mod.applyPromotionPreset(preset, localStorage)) throw new Error("preset not stored");
  }, preset);
}

test.describe("PR-4 purchase screen", () => {
  test("auto sheet once -> later -> HOME entry -> buy -> promotion button and Settings", async ({ page }) => {
    test.setTimeout(120_000);
    await seedPreset(page, "shokunin-ready-short");
    await page.goto("./?purchasePreview=on");
    // The preset save has no starter-grant marker, so HOME first shows that notice; the auto sheet waits until HOME is clear.
    const starterNotice = page.getByTestId("starter-initial-grant-notice");
    await expect(starterNotice).toBeVisible();
    await expect(page.getByTestId("purchase-sheet")).toHaveCount(0);
    await starterNotice.getByRole("button", { name: "確認した" }).click();

    // The auto sheet (D-8): the conditions line, the price (tax included in the Japanese store), buy and restore.
    const sheet = page.getByTestId("purchase-sheet");
    await expect(sheet).toBeVisible();
    await expect(page.getByTestId("purchase-sheet-auto")).toBeVisible();
    await expect(page.getByTestId("purchase-sheet-price")).toContainText("1回きりのお支払い");
    await expect(page.getByTestId("purchase-sheet-buy")).toBeEnabled();
    await expect(page.getByTestId("purchase-sheet-restore")).toBeVisible();
    await shot(page, "after-01-auto-sheet");
    await hold(page, 3000);
    await page.getByTestId("purchase-sheet-later").click();
    await expect(sheet).toHaveCount(0);

    // HOME: the unowned entry in place of the promotion button.
    const entry = page.getByTestId("home-rank-up-purchase");
    await expect(entry).toContainText("本編を見る（職人への昇格）");
    await expect(page.getByTestId("home-rank-up-button")).toHaveCount(0);
    await shot(page, "after-02-home-entry");
    await hold(page, 2500);

    // A reload does not open the auto sheet again (both prompts were marked shown).
    await page.reload();
    await page.waitForSelector('[data-testid="home-rank-up"]');
    await page.waitForTimeout(500);
    await expect(sheet).toHaveCount(0);

    // Buy from the HOME entry: the thanks state, then OK.
    await page.getByTestId("home-rank-up-purchase").click();
    await expect(sheet).toBeVisible();
    await expect(page.getByTestId("purchase-sheet-auto")).toHaveCount(0);
    await hold(page, 2000);
    await page.getByTestId("purchase-sheet-buy").click();
    const done = page.getByTestId("purchase-sheet-done");
    await expect(done).toContainText("ありがとう！");
    await shot(page, "after-03-purchased");
    await hold(page, 2500);
    await done.getByRole("button", { name: "OK" }).click();
    await expect(sheet).toHaveCount(0);
    const record = await page.evaluate((key) => localStorage.getItem(key), ENTITLEMENT_KEY);
    expect(JSON.parse(record ?? "{}").fullGame).toBe(true);

    // HOME: the normal promotion button comes back (Pitz short in this preset).
    await expect(page.getByTestId("home-rank-up-purchase")).toHaveCount(0);
    await expect(page.getByTestId("home-rank-up-button")).toBeDisabled();
    await expect(page.getByTestId("home-rank-up-short")).toHaveText("拡張費 800 Pitz（あと 300 Pitz）");
    await shot(page, "after-04-home-owned");
    await hold(page, 2500);

    // Settings: the full game section says it is playable; no buy button.
    await page.getByTestId("home-tab-bar").getByRole("button", { name: "設定" }).click();
    await expect(page.getByTestId("settings-purchase-owned")).toContainText("本編を遊べます");
    await expect(page.getByTestId("settings-purchase-open")).toHaveCount(0);
    await page.getByTestId("settings-purchase-section").scrollIntoViewIfNeeded();
    await shot(page, "after-05-settings-owned");
    await hold(page, 2500);
  });
});
