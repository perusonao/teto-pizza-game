import { test, expect, type Page } from "@playwright/test";
import { playFullMargheritaRound } from "./gestures";
import { startBoardOrder } from "./support/orderBoard";

/**
 * #1002 PR-C (docs/design/TETO_RANK-UP-CONDITIONS_1.0_DESIGN_2026-12-09.md §6, §10.3 E2E): the rank-up promotion through the real
 * UI, with the Preview / DEV switch (`?promotion=on`; production keeps it off until PR-D). HOME's card (bar + unmet rows) -> the
 * order board's wording -> one margherita order completes the conditions -> RESULT's one line -> HOME's button -> confirm ->
 * the promotion modal -> a reload keeps the saved rank, the Pitz and the opened stage.
 *
 * The save is the `shokunin-one-order` preset, written by the app's own preset code (the dev server serves the module), plus a
 * board holding margherita. `RANK_UP_HV=1` holds each state for the Human Verification video (1-3 s per state).
 */

const SAVE_KEY = "teto-pizza-save-v1";
const HV = !!process.env.RANK_UP_HV;
const hold = (page: Page, ms = 1500) => (HV ? page.waitForTimeout(ms) : Promise.resolve());
/** `RANK_UP_SHOTS=<dir>`: the before / after screenshots of the PR (docs/reports/screenshots/), taken on the way. */
const SHOTS = process.env.RANK_UP_SHOTS;
async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/${name}-${page.viewportSize()?.width}x${page.viewportSize()?.height}.png` });
}

async function seedPreset(page: Page, preset: string) {
  await page.goto("./");
  await page.waitForSelector(".app-frame");
  await page.evaluate(
    async ({ preset, key }) => {
      localStorage.clear();
      const mod = await import(/* @vite-ignore */ `${location.pathname}src/preview/promotionPreview.ts`);
      if (!mod.applyPromotionPreset(preset, localStorage)) throw new Error("preset not stored");
      const save = JSON.parse(localStorage.getItem(key) ?? "{}");
      save.orderBoard = { v: 1, orders: [{ id: "board-1", recipeId: "margherita", condition: null }], nextSeq: 2 };
      localStorage.setItem(key, JSON.stringify(save));
    },
    { preset, key: SAVE_KEY },
  );
}

async function saved(page: Page): Promise<{ rank: number; pitz: number; reputation: number }> {
  return page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key) ?? "{}");
    return { rank: save.shopGrowth?.rank, pitz: save.pitzBalance, reputation: save.shopProgress?.reputation };
  }, SAVE_KEY);
}

test.describe("#1002 rank-up promotion (Preview / DEV switch)", () => {
  test("職人: rows -> one order -> RESULT line -> expand -> modal -> reload keeps it", async ({ page }) => {
    test.setTimeout(180_000);
    await seedPreset(page, "shokunin-one-order");
    await page.goto("./?promotion=on");
    await page.waitForSelector('[data-testid="home-rank-up"]');

    // HOME (§6.1): the saved rank's badge, the bar toward 110, the unmet row only (the special order is cleared).
    await expect(page.getByTestId("home-rank-badge")).toContainText("一人前（小さな店）");
    await expect(page.getByTestId("home-rank-up")).toContainText("次は 職人（人気店）");
    await expect(page.getByTestId("home-rank-up-reputation")).toHaveText("108/110");
    await expect(page.locator("[data-rank-up-row]")).toHaveText([/提供したピザの種類\s*9\/10 種/]);
    await expect(page.getByTestId("home-rank-up-button")).toHaveCount(0);
    await shot(page, "after-01-home-rows");
    await hold(page, 2500);

    // Order board (§6.2): the reputation still missing.
    await page.getByRole("button", { name: /注文を受ける/ }).click();
    await expect(page.getByTestId("order-board-rank-up-text")).toHaveText("職人の評判まで あと 2");
    await shot(page, "after-02-board-reputation");
    await hold(page, 2000);
    await startBoardOrder(page, "margherita");
    await playFullMargheritaRound(page);

    // RESULT (§6.4): no 「職人に昇格！」; the one line says it can be promoted at HOME.
    await expect(page.getByTestId("result-reputation")).toContainText(/評判 \+\d/);
    await expect(page.getByTestId("result-rank-up")).toHaveCount(0);
    await expect(page.getByTestId("result-rank-up-line")).toContainText("職人に昇格できます！ ホームで拡張しよう（拡張費 800 Pitz）");
    await shot(page, "after-03-result-ready-line");
    await hold(page, 3000);
    const afterOrder = await saved(page);
    expect(afterOrder.rank).toBe(3);
    expect(afterOrder.reputation).toBeGreaterThanOrEqual(110);

    await page.getByRole("button", { name: /次の注文へ/ }).click();
    await expect(page.getByTestId("order-board-rank-up-text")).toHaveText("ホームで職人に昇格できます");
    await shot(page, "after-04-board-ready");
    await hold(page, 2000);
    await page.getByRole("button", { name: /ホーム/ }).first().click();

    // HOME: the button replaces the rows; confirm; the modal lists the opened stage.
    const button = page.getByTestId("home-rank-up-button");
    await expect(button).toHaveText(/職人に昇格する（拡張費 800 Pitz）/);
    await expect(button).toBeEnabled();
    await shot(page, "after-05-home-button");
    await hold(page, 2000);
    await button.click();
    await expect(page.getByTestId("shop-promotion-confirm")).toContainText("拡張費 800 Pitz を払って、職人（人気店）に昇格しますか？");
    await shot(page, "after-06-confirm");
    await hold(page, 2000);
    await page.getByTestId("shop-promotion-confirm-ok").click();
    const modal = page.getByTestId("shop-promotion-dialog");
    await expect(modal).toContainText("職人（人気店）に昇格しました！");
    await expect(modal.locator('[data-stage-opening="recipes"]')).toContainText("新しいメニューを開発できるようになった");
    await shot(page, "after-07-promotion-modal");
    await hold(page, 3000);
    await modal.getByRole("button", { name: "OK" }).click();
    await expect(page.getByTestId("home-rank-badge")).toContainText("職人（人気店）");
    await expect(page.getByTestId("home-rank-up")).toContainText("次は 達人（有名店）");
    const promoted = await saved(page);
    expect(promoted.rank).toBe(4);
    expect(promoted.pitz).toBe(afterOrder.pitz - 800);
    await shot(page, "after-08-home-promoted");
    await hold(page, 2500);

    // A reload keeps the saved rank and the Pitz (one write, flushed before the dispatch).
    await page.reload();
    await page.waitForSelector('[data-testid="home-rank-up"]');
    await expect(page.getByTestId("home-rank-badge")).toContainText("職人（人気店）");
    expect(await saved(page)).toEqual(promoted);
    await hold(page, 2000);
  });

  test("Pitz short: the button is disabled and says how much is missing", async ({ page }) => {
    await seedPreset(page, "shokunin-ready-short");
    await page.goto("./?promotion=on");
    const button = page.getByTestId("home-rank-up-button");
    await expect(button).toBeDisabled();
    await expect(page.getByTestId("home-rank-up-short")).toHaveText("拡張費 800 Pitz（あと 300 Pitz）");
    await shot(page, "after-09-home-pitz-short");
  });

  test("a save from before the switch is raised to its reputation's rank once, never lowered", async ({ page }) => {
    await seedPreset(page, "pre-cutover");
    await page.goto("./?promotion=on");
    await expect(page.getByTestId("home-rank-badge")).toContainText("職人（人気店）");
    expect((await saved(page)).rank).toBe(4);
  });

  test("off (production): HOME, the board and RESULT stay the reputation's (N-5)", async ({ page }) => {
    test.setTimeout(180_000);
    await seedPreset(page, "shokunin-one-order");
    await page.goto("./");
    await expect(page.getByTestId("home-rank-next")).toContainText("次のランクまで");
    await expect(page.getByTestId("home-rank-up")).toHaveCount(0);
    await shot(page, "before-01-home");
    await page.getByRole("button", { name: /注文を受ける/ }).click();
    await expect(page.getByTestId("order-board-rank-bar")).toContainText("次のランクまで");
    await expect(page.getByTestId("order-board-rank-up-text")).toHaveCount(0);
    await shot(page, "before-02-board");
    await startBoardOrder(page, "margherita");
    await playFullMargheritaRound(page);
    // The reputation crosses 職人's floor: promoted by the reputation, as today.
    await expect(page.getByTestId("result-rank-up")).toContainText("職人（人気店）に昇格！");
    await expect(page.getByTestId("result-rank-up-line")).toHaveCount(0);
    await shot(page, "before-03-result-promoted");
  });
});
