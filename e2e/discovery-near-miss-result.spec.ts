import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, paintSauceRing, tapDoughPercent } from "./gestures";
import { PROFILES, ProfileDriver, readViewport, type Profile } from "./support/layoutProfiles";
import { runOnlyOnWidth } from "./support/projectGuard";
import { expectNoUndiscoveredIdentity } from "./support/antiSpoiler";
import { pickResearchTargetIfPrompted, startTargetlessFreeCook } from "./support/startFreeCook";
import { getRecipe } from "../src/data/recipes";
import { activeShopCatalog, catalogRecipes } from "../src/logic/progression/shopProgression";
import { shopResearchScene } from "../src/logic/testSupport/shopResearchScene";
import { openShopScene, SHOP_SAVE_KEY } from "./support/shopResearchSave";

/**
 * Discovery Hint 2.0 (Issue #229, 229-C): the Free Cooking RESULT's "おしい" row, played for real
 * (dough -> sauce -> cheese -> toppings -> bake) on a Dex 3 ladder save, where funghi (tomato
 * sauce, mozzarella, mushroom) is the one DISCOVERABLE recipe.
 *
 * Each result is measured at 390x844, 360x800, the short 390x664 / 360x640 and (Chromium) the three
 * safe-area profiles: no horizontal overflow, the primary CTA fully on screen above the bottom
 * inset, and no recipe name on screen. 「💡 ヒントを見る」 then opens Free Cooking with the hint
 * sheet. Profiles are forced per state, so this runs once per engine (the *-390x844 project).
 *
 * Phase 5 (Q11 wave 2, E5): the shop model. The save is the Vitest scene `shopResearchScene("funghi")` (funghi the lone entry
 * at the reputation that opens it, every other open-stage recipe developed, every material reached there owned and stocked).
 * The purchase from the RESULT door is the research-point hint (K7: Pitz never buys a hint; PURCHASE_SHOP_HINT), so the
 * Pitz-price CTA checks become the board's: the reveal is saved in `shopProgress.hintRevealsByRecipe` and Pitz is untouched.
 */

const SAVE_KEY = SHOP_SAVE_KEY;
const FREE_BAKE = { start: 58, end: 78 };
const SCENE = shopResearchScene("funghi");
const DISCOVERED = SCENE.discovered;
const UNDISCOVERED = catalogRecipes(activeShopCatalog()).filter((r) => !DISCOVERED.includes(r.id)).map((r) => r.nameJa);

async function openWithSave(page: Page) {
  await openShopScene(page, SCENE, { stock: 30, shopProgress: { researchPointsEarned: 10 } });
  await expect(page.locator(".home-status__menu-count")).toHaveText(`${DISCOVERED.length}/${catalogRecipes(activeShopCatalog()).length}`);
}

const bar = (page: Page) => page.locator(".prepare-bake-bar");

async function place(page: Page, name: RegExp, spots: [number, number][]) {
  await page.locator(".ingredient-chip").filter({ hasText: name }).first().click();
  for (const [x, y] of spots) await tapDoughPercent(page, x, y);
}

/** One Free Cooking round with tomato sauce plus `pieces`, baked on target, to its RESULT. */
async function cookFree(page: Page, pieces: { cheese: [RegExp, number][]; toppings: [RegExp, number][]; sauceDab?: boolean }) {
  await startTargetlessFreeCook(page);
  await pickResearchTargetIfPrompted(page); // the shop model asks for the target even for a lone entry
  await page.waitForSelector(".pizza-stage");
  await completeDoughStep(page);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  await page.locator(".ingredient-chip").filter({ hasText: /トマトソース/ }).first().click();
  if (pieces.sauceDab) await tapDoughPercent(page, 50, 50);
  else await paintSauceRing(page, 25, 16);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  const spots: [number, number][] = [[40, 50], [60, 50], [50, 32], [50, 66], [34, 38], [66, 62]];
  let s = 0;
  for (const [name, n] of pieces.cheese) await place(page, name, spots.slice(s, (s += n)));
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  for (const [name, n] of pieces.toppings) {
    await place(page, name, spots.slice(s % 6, (s % 6) + n));
    s += n;
  }
  await bakeToTarget(page, FREE_BAKE);
  await page.waitForSelector(".result-panel");
}

function profilesFor(browserName: string): Profile[] {
  // #229 Final Gate: the 7 Layout Contract profiles on Chromium; N and S at both widths on WebKit
  // (no safe-area override there).
  const all = Object.values(PROFILES);
  return browserName === "chromium" ? all : all.filter((p) => !p.inset);
}

async function checkResult(page: Page, driver: ProfileDriver, browserName: string, label: string) {
  for (const profile of profilesFor(browserName)) {
    await driver.apply(profile);
    const vp = await readViewport(page);
    const m = await page.evaluate(() => {
      const cta = document.querySelector(".result-panel__actions .cta-button--primary")!.getBoundingClientRect();
      return { scrollWidth: document.documentElement.scrollWidth, cta: { top: cta.top, bottom: cta.bottom } };
    });
    const where = `${label} @${profile.id}`;
    expect.soft(m.scrollWidth, `${where}: horizontal overflow`).toBeLessThanOrEqual(vp.innerWidth);
    expect.soft(m.cta.top, `${where}: primary CTA on screen`).toBeGreaterThanOrEqual(0);
    expect.soft(m.cta.bottom, `${where}: primary CTA above the bottom inset`).toBeLessThanOrEqual(vp.innerHeight - vp.sab + 0.5);
  }
  await driver.apply(PROFILES.N390);
  const text = (await page.locator(".result-panel").textContent()) ?? "";
  for (const name of UNDISCOVERED) expect(text, `${label}: ${name}`).not.toContain(name);
  await expectNoUndiscoveredIdentity(page, DISCOVERED, label);
}

async function capture(page: Page, name: string) {
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
}

test.describe("Discovery Hint 2.0 near-miss RESULT (229-C)", () => {
  test.beforeEach(() => runOnlyOnWidth(test.info(), 390));

  for (const [name, pieces, text, shot] of [
    ["ADD_ONE", { cheese: [[/モッツァレラ/, 3]], toppings: [] }, /別の組み合わせも試してみよう/, "c1-add-one"],
    ["REMOVE_ONE", { cheese: [[/モッツァレラ/, 2]], toppings: [[/マッシュルーム/, 3], [/バジル/, 1]] }, /別の組み合わせも試してみよう/, "c2-remove-one"],
    ["CLOSE", { cheese: [[/モッツァレラ/, 2]], toppings: [[/マッシュルーム/, 2], [/バジル/, 1], [/たまご/, 1]] }, /別の組み合わせも試してみよう/, "c3-close"],
  ] as const) {
    test(`ORIGINAL ${name}: the neutral secondary line (no near/far oracle) + hint CTA, CTA bar on screen`, async ({ page, browserName }) => {
      const driver = await ProfileDriver.create(page, browserName);
      await driver.apply(PROFILES.N390);
      await openWithSave(page);
      await cookFree(page, pieces as never);
      await expect(page.locator(".result-panel--original")).toBeVisible();
      await expect(page.locator(".result-near-miss__text")).toHaveCount(0); // #346 S0: no near/far line on an ORIGINAL (text kept for table shape)
      void text;
      await checkResult(page, driver, browserName, name);
      await capture(page, shot);
    });
  }

  test("INCOMPLETE_MATCH reads as an ordinary original (PR-1), then 「💡 ヒントを見る」 opens Free Cooking with the hint sheet", async ({ page, browserName }) => {
    const driver = await ProfileDriver.create(page, browserName);
    await driver.apply(PROFILES.N390);
    await openWithSave(page);
    // The exact funghi set with a single sauce dab: the set matches, funghi's own sauce-amount
    // check does not (Free Cooking itself never checks the sauce amount).
    await cookFree(page, { cheese: [[/モッツァレラ/, 2]], toppings: [[/マッシュルーム/, 3]], sauceDab: true });
    // Discovery 3.0 PR-1: the same neutral lead as any original, the generic far row an ordinary far pizza gets, and a
    // recipe-independent line about the thin sauce.
    await expect(page.locator(".original-pizza__lead")).toHaveText("まだ新しいレシピは見つかっていません");
    await expect(page.locator(".result-near-miss__text")).toHaveCount(0); // #346 S0
    await expect(page.locator(".original-pizza__advice")).toHaveText("ソースが少なめかも。もう少し広く塗ってみよう。");
    await checkResult(page, driver, browserName, "INCOMPLETE_MATCH");
    await capture(page, "c4-incomplete-match");

    await page.getByRole("button", { name: /ヒントを見る/ }).click();
    const sheet = page.getByRole("dialog", { name: /ヒント/ });
    await expect(sheet).toBeVisible();
    await expect(page.locator(".order-card--free-cook")).toHaveCount(0); // the note card is gone (Hint sheet, Owner decision #401 HV)
    await expect(sheet).toHaveAttribute("data-hint-ladder", "shop");
    await expect(sheet).not.toContainText(getRecipe("funghi")!.nameJa);
    await expectNoUndiscoveredIdentity(page, DISCOVERED, "RESULT -> hint sheet");
    await capture(page, "c5-hint-cta-sheet");

    // The RESULT door buys through the same reducer authority (PURCHASE_SHOP_HINT): research points, never Pitz.
    const board = sheet.getByTestId("shop-hint-board");
    const before = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), SAVE_KEY);
    // (The trial's research rows already made the sauce known, so the board sells the dough shape first.)
    await board.getByRole("button", { name: /生地の形を見る/ }).click();
    await expect(board.getByRole("button", { name: /生地の形を見る/ })).toHaveCount(0);
    await expectNoUndiscoveredIdentity(page, DISCOVERED, "RESULT -> hint sheet bought");
    const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), SAVE_KEY);
    expect(saved.pitzBalance).toBe(before.pitzBalance);
    expect(Object.keys(saved.shopProgress.hintRevealsByRecipe)).toEqual(["funghi"]);
    expect(saved.shopProgress.hintRevealsByRecipe.funghi).toHaveLength(1);
    expect(saved.shopProgress.researchPointsSpent).toBeGreaterThan(before.shopProgress.researchPointsSpent ?? 0);
    // The facts the trial's research rows confirmed are unchanged by the purchase; no Pitz-era purchase record.
    expect(saved.discoveryHintFacts ?? {}).toEqual(before.discoveryHintFacts ?? {});
    expect(saved.discoveryHintPurchases ?? {}).toEqual({});

    await sheet.getByRole("button", { name: "閉じる" }).click();
    await expect(sheet).toHaveCount(0);
    await expect(page.getByTestId("dev-target-card").getByTestId("hint-button")).toBeFocused();
    await expect(page.locator(".pizza-stage")).toBeVisible();
  });
});
