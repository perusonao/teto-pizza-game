import { expect, type Page } from "@playwright/test";
import { test } from "./support/failureEvidence"; // #394: DOM / waiting location on failure
import { bakeToTarget, completeDoughStep, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";
import { reloadApp } from "./support/diag";

/**
 * Save R8 (Issue #617), Lunch Rush L-1 in a real browser (Chromium and WebKit, 390x844 and 360x800).
 * Until now the Lunch Rush save/restore rules were pinned only in Vitest (src/state/pendingRound.lunchRush.test.ts);
 * no browser test reloaded a Lunch Rush round. This spec checks the three cases that decide whether stock can be lost or
 * duplicated, against the real localStorage save:
 *   1. a pizza baked but NOT served is not saved as consumed -- a reload on the result screen leaves the stock as it was;
 *   2. serving is the commit point -- the consumption and the registration are saved, and a reload keeps them;
 *   3. after a serve, a second baked-but-unserved pizza is the only one outstanding: a reload keeps the served one consumed
 *      (G-5a: the real serve leaves the state G-5b seeds; G-5b: the second pizza and the reload -- one bake each, see the comment at G-5a).
 *   4. leaving the run inside the app (HOME) without serving gives the unserved pizza's stock back (the Owner-approved exception, HV G-6).
 * Starter ingredients (tomato sauce, mozzarella, basil) are unlimited and never consumed, so the order is funghi, whose mushrooms are a finite, consumed stock.
 * The Lunch Rush run itself is not persisted: a reload returns to HOME (no pendingRound journal is ever written for it).
 */

const SAVE_KEY = "teto-pizza-save-v1";
const MUSHROOM_STOCK = 9;
const SERVED_MUSHROOM_STOCK = MUSHROOM_STOCK - 3;
/**
 * Sauce taps per pizza. G-5 and G-6 used to bake TWO pizzas inside one test, sharing the default 30 s budget (NOT extended); each now bakes one.
 * G-6 used to repeat the same two-bake setup and intermittently exhausted that budget in WebKit 390x844 shard 2/3 (#680).
 * It now starts from the exact persistent state produced by one served funghi and bakes only the unserved pizza whose HOME refund
 * is the contract under test.
 * 16 taps (the ring every other e2e paints), not 8: since #1224 only a COMPLETED pizza registers in the Dex on serve, and 8 taps leave the sauce
 * under the completion gate's floor (INSUFFICIENT_SAUCE: 「トマトソースをもう少し広くぬろう！」「注文失敗」), so timesMade stayed 1 in G-4 / G-5a.
 */
const SAUCE_TAPS = 16;

const missionSave = (served = false) => ({
  schemaVersion: 2,
  dex: [{ recipeId: "funghi", discovered: true, bestScore: 60, bestStars: 1, timesMade: served ? 2 : 1 }],
  pitzBalance: 100,
  ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "mushroom"],
  missionBest: {},
  inventory: { mushroom: served ? SERVED_MUSHROOM_STOCK : MUSHROOM_STOCK },
  starterGrantClaimedRecipeIds: [] as string[],
});

type SavedGame = {
  inventory: Record<string, number>;
  dex: { recipeId: string; timesMade: number }[];
  pitzBalance: number;
  pendingRound?: unknown;
};

const readSave = (page: Page) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null") as SavedGame | null, SAVE_KEY);

const timesMade = (save: SavedGame | null) => save?.dex.find((e) => e.recipeId === "funghi")?.timesMade;

/** Same script-free seeding as e2e/r8-pending-round.spec.ts and lunch-rush-material-shortage.spec.ts (WebKit-safe). */
async function openRun(page: Page, save = missionSave()) {
  await page.goto("icons/icon-16.png");
  await page.evaluate(
    ([k, v]) => {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem(k, v);
    },
    [SAVE_KEY, JSON.stringify(save)] as const,
  );
  await page.goto("./?missionDuration=300");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ランチラッシュ/ }).click();
  await page.getByRole("button", { name: "スタート" }).click();
  await expect(page.locator(".making-step-tabs")).toBeVisible();
}

/** Funghi (mushroom topping), baked and cut to the Lunch Rush serve panel. Nothing is served yet. */
async function bakeToServePanel(page: Page) {
  await completeDoughStep(page);
  await page.getByRole("button", { name: /次へ/ }).click();

  await page.getByRole("button", { name: /トマトソース/ }).click();
  await paintSauceRing(page, 25, SAUCE_TAPS);
  await page.getByRole("button", { name: /次へ/ }).click();

  await page.getByRole("button", { name: /モッツァレラ/ }).click();
  await tapDoughPercent(page, 40, 50);
  await tapDoughPercent(page, 60, 50);
  await tapDoughPercent(page, 50, 30);
  await page.getByRole("button", { name: /次へ/ }).click();

  await page.getByRole("button", { name: /マッシュルーム/ }).click();
  await tapDoughPercent(page, 45, 55);
  await tapDoughPercent(page, 55, 45);
  await tapDoughPercent(page, 50, 60);

  await bakeToTarget(page, { start: 58, end: 78 }); // funghi's own bakeTarget is 48-88 (src/data/recipes.ts); aim at its centre
  if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
    await cutThreeLines(page);
    await page.getByRole("button", { name: /切り終わる/ }).click();
  }
  await expect(page.locator(".mission-serve-panel")).toBeVisible();
}

test.describe("Lunch Rush save/restore in the browser (R8 L-1)", () => {
  test("G-1: a pizza baked but not served is not saved as consumed; a reload on the serve panel leaves the stock and the Dex as they were", async ({ page }) => {
    await openRun(page);
    await bakeToServePanel(page);

    const unserved = await readSave(page);
    expect(unserved?.inventory.mushroom, "the unserved pizza's mushrooms is not saved as consumed").toBe(MUSHROOM_STOCK);
    expect(timesMade(unserved), "nothing is registered before the serve").toBe(1);
    expect(unserved?.pendingRound, "Lunch Rush never writes a pendingRound journal").toBeUndefined();

    await reloadApp(page, "lunch-rush-r8");
    const after = await readSave(page);
    expect(after?.inventory.mushroom).toBe(MUSHROOM_STOCK);
    expect(timesMade(after)).toBe(1);
    expect(after?.pitzBalance).toBe(unserved?.pitzBalance);
    await expect(page.locator('[data-round-notice="settled"]')).toHaveCount(0); // Lunch Rush leaves no "interrupted pizza" notice
  });

  test("G-4: serving is the commit point; the consumption and the registration are saved together and a reload keeps them", async ({ page }) => {
    await openRun(page);
    await bakeToServePanel(page);

    await page.getByRole("button", { name: "次の注文へ" }).click();
    await expect(page.locator(".making-step-tabs")).toBeVisible();

    const served = await readSave(page);
    expect(served?.inventory.mushroom ?? 0, "the served pizza's mushrooms is consumed").toBeLessThan(MUSHROOM_STOCK);
    expect(timesMade(served), "the served pizza is registered once").toBe(2);

    await reloadApp(page, "lunch-rush-r8");
    const after = await readSave(page);
    expect(after?.inventory.mushroom, "a reload does not give a served pizza's stock back").toBe(served?.inventory.mushroom);
    expect(timesMade(after), "a reload does not register it twice").toBe(2);
    expect(after?.pitzBalance).toBe(served?.pitzBalance);
  });

  // G-5 used to bake TWO pizzas in one test (serve one, bake and abandon the second, reload). Two bakes use 16-18 s in a healthy WebKit
  // run (27-31 s in a slow one) against the default 30 s budget, which is NOT extended (#394, TETO_CI_WEBKIT_394_PHASE2_Fresh-Audit_Result.md
  // §3.1 / D5). It is split into two tests that bake ONCE each, in the same way G-6 was (#680):
  //   G-5a  the real serve, and the persisted state it leaves -- which must equal exactly what G-5b seeds (that ties the seed to reality);
  //   G-5b  from that state, the second pizza that is baked and never served, and the reload.
  test("G-5a: after a real serve the saved state is exactly the one G-5b starts from (one served pizza consumed and registered), and the next order is open", async ({ page }) => {
    await openRun(page);
    await bakeToServePanel(page);

    await page.getByRole("button", { name: "次の注文へ" }).click();
    await expect(page.locator(".making-step-tabs")).toBeVisible();

    const served = await readSave(page);
    expect(served?.inventory.mushroom, "the served pizza's mushrooms are consumed, exactly as the G-5b seed holds").toBe(SERVED_MUSHROOM_STOCK);
    expect(timesMade(served), "the served pizza is registered once, exactly as the G-5b seed holds").toBe(2);
    expect(served?.pendingRound, "Lunch Rush never writes a pendingRound journal").toBeUndefined();
  });

  test("G-5b: after a serve, only the second (unserved) pizza is outstanding; a reload gives back that one and keeps the served one consumed", async ({ page }) => {
    // The persisted result of one served funghi (G-5a pins that the real serve leaves exactly this), so this test bakes only the second pizza.
    await openRun(page, missionSave(true));
    const servedStock = (await readSave(page))?.inventory.mushroom ?? 0;
    expect(servedStock, "the seed keeps one served pizza consumed").toBe(SERVED_MUSHROOM_STOCK);
    expect(servedStock).toBeLessThan(MUSHROOM_STOCK);

    await bakeToServePanel(page); // the second pizza is baked and visible, but it is never served
    expect((await readSave(page))?.inventory.mushroom, "the second, unserved pizza is not saved as consumed").toBe(servedStock);

    await reloadApp(page, "lunch-rush-r8");
    const after = await readSave(page);
    expect(after?.inventory.mushroom, "only the unserved pizza is given back; the served one stays consumed").toBe(servedStock);
    expect(timesMade(after)).toBe(2);
  });

  test("G-6: leaving by HOME without serving gives the unserved pizza's stock back (known, Owner-approved exception); a served pizza stays consumed; a reload agrees", async ({ page }) => {
    // G-4 pins the real serve transaction. Seed that same persisted result here so G-6 spends its budget only on
    // the distinct HOME-refund contract instead of repeating the first bake and serve.
    await openRun(page, missionSave(true));
    const servedBaseline = await readSave(page);
    expect(servedBaseline?.inventory.mushroom, "the seed keeps one served pizza consumed").toBe(SERVED_MUSHROOM_STOCK);
    expect(timesMade(servedBaseline), "the seed keeps one served pizza registered").toBe(2);
    expect(servedBaseline?.pendingRound, "Lunch Rush never writes a pendingRound journal").toBeUndefined();

    await bakeToServePanel(page); // an additional pizza is baked and visible, but it is never served
    await page.getByRole("button", { name: /ホーム/ }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "ホームに戻る" }).click();
    await expect(page.locator(".home-screen")).toBeVisible();

    const left = await readSave(page);
    expect(left?.inventory.mushroom, "leaving puts only the unserved pizza's stock back").toBe(SERVED_MUSHROOM_STOCK);
    expect(timesMade(left), "the unserved pizza is not registered").toBe(2);
    expect(left?.pendingRound, "Lunch Rush never writes a pendingRound journal").toBeUndefined();
    await expect(page.locator('[data-round-notice="settled"]')).toHaveCount(0);

    await reloadApp(page, "lunch-rush-r8");
    const after = await readSave(page);
    expect(after?.inventory.mushroom, "the leave and a reload agree").toBe(SERVED_MUSHROOM_STOCK);
    expect(timesMade(after)).toBe(2);
    expect(after?.pitzBalance).toBe(left?.pitzBalance);
  });
});
