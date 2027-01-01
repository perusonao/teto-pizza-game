import { mkdirSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, paintSauceRing, tapDoughPercent } from "./gestures";
import { expectNoUndiscoveredIdentity } from "./support/antiSpoiler";
import { chipOnTray } from "./support/handPick";
import { pickResearchTargetIfPrompted, startTargetlessFreeCook } from "./support/startFreeCook";
import { shopResearchScene } from "../src/logic/testSupport/shopResearchScene";
import { openShopScene, SHOP_SAVE_KEY } from "./support/shopResearchSave";
import { activeShopCatalog, catalogChapterOf, catalogRecipes, stageRecipeIds } from "../src/logic/progression/shopProgression";
import { stageMenuHeading } from "../src/logic/progression/shopStageView";
import { pinLegacyShop } from "./support/legacyShop";

// 店の規模が本番 ON になった後も、旧ショップ画面・無限スターターを前提にしたこの spec は旧経路（?shopScale=off）で動かす。期待値は変えない。
test.beforeEach(async ({ page }) => {
  await pinLegacyShop(page);
});

/**
 * Discovery 3.0 No.27 Vertical Slice (pesto-pollo + chicken), played for real on both iPhone widths.
 *
 * Save: the 25 credited W1 recipes + the non-credit calabresa found (Case B), every W1 material owned and
 * stocked, 999 Pitz. Step 25 is reached, so `chicken` is entitled but not bought. Pool = pesto-pollo only.
 *
 * Shop: chicken is NEW (T3 first pack 100 Pitz) -> purchase. Hint: key-free sheet. FREE: a trial without
 * chicken is recorded in the Trial Notebook, the retry with chicken shows "＋ チキン" in the diff and
 * discovers NEW RECIPE (ペストポッロピザ). Dex: No.27 in 第3章 (12 slots since Expansion Slice 1), schema v2 unchanged.
 *
 * Optional output: HV_SCREENSHOT_DIR.
 *
 * Phase 5 (Q11 wave 2, E5): the shop model. The save is the Vitest scene `shopResearchScene("pesto-pollo")` (reputation that opens
 * it, pesto-pollo the lone research entry) with chicken reached but not bought (NEW in the market, stock 0). The market is the HOME
 * tab 「市場」; the Hint is the research-point sheet (K7); each round researches pesto-pollo through the mandatory picker. The
 * RESULT's slot line and the Dex are the stage's (「職人のメニュー」, derived from the adopted catalog); the ladder's material
 * announcement (step 26 shrimp) is gone with the ladder (K14: materials arrive by reputation, shrimp is reached already).
 */

const SAVE_KEY = SHOP_SAVE_KEY;
// Free Cooking judges by the generic window its gauge shows (58-78), not the recipe's own 50-70 (Issue #482 / OD-B6 F1).
const FREE_BAKE = { start: 58, end: 78 };
const SCENE = shopResearchScene("pesto-pollo");
const DISCOVERED = SCENE.discovered;
const CATALOG = activeShopCatalog();
const MENU_TOTAL = catalogRecipes(CATALOG).length;
const STAGE = catalogChapterOf("pesto-pollo", CATALOG)!;
const STAGE_IDS: string[] = stageRecipeIds(STAGE, CATALOG);
const SLOT = String(STAGE_IDS.indexOf("pesto-pollo") + 1).padStart(2, "0");
const STAGE_AFTER = `${STAGE_IDS.filter((id) => id === "pesto-pollo" || DISCOVERED.includes(id)).length}/${STAGE_IDS.length}`;
/** Chicken reached (NEW in the market) but not bought. */
const NOT_BOUGHT = { stock: (id: string) => (id === "chicken" ? 0 : 30), pitzBalance: 999, extra: { ownedIngredientIds: SCENE.owned.filter((m) => m !== "chicken") } };

const SPOTS: [number, number][] = [[50, 24], [73, 36], [76, 63], [58, 79], [38, 79], [22, 63], [25, 36], [50, 52]];
const bar = (page: Page) => page.locator(".prepare-bake-bar");
const hintSheet = (page: Page) => page.getByRole("dialog", { name: /^ヒント/ });
const notebook = (page: Page) => page.getByRole("dialog", { name: /試作ノート/ });

async function capture(page: Page, name: string, projectName: string) {
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${name}-${projectName}.png` });
}

async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}

/** Selects a tray chip, paging the tray (the free-cook tray has several pages). */
async function pickChip(page: Page, name: RegExp) {
  const chip = page.locator(".ingredient-chip").filter({ hasText: name }).first();
  // The sauce / cheese trays have no pager: the helper never waits on a pager button that is not there.
  await (await chipOnTray(page, chip)).click();
}

/** One FREE round: pesto, mozzarella x2, tomato x2, chicken x`chicken` (+ oregano x`oregano` as an extra, making an ORIGINAL). */
async function cookPestoPollo(page: Page, opts: { chicken: number; oregano?: number; from: "HOME" | "RESULT" }) {
  if (opts.from === "HOME") {
    await startTargetlessFreeCook(page);
    await pickResearchTargetIfPrompted(page);
  } else await page.getByRole("button", { name: /もう一度試す/ }).click();
  await page.waitForSelector(".pizza-stage");
  await completeDoughStep(page);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  await pickChip(page, /ジェノベーゼ|ペスト/);
  await paintSauceRing(page, 25, 16);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  let spot = 0;
  await pickChip(page, /モッツァレラ/);
  for (let i = 0; i < 2; i += 1) await tapDoughPercent(page, ...SPOTS[spot++ % SPOTS.length]);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  await pickChip(page, /(?<!チェリー)トマト(?!ソース)/);
  for (let i = 0; i < 2; i += 1) await tapDoughPercent(page, ...SPOTS[spot++ % SPOTS.length]);
  if (opts.chicken > 0) {
    await pickChip(page, /チキン/);
    for (let i = 0; i < opts.chicken; i += 1) await tapDoughPercent(page, ...SPOTS[spot++ % SPOTS.length]);
  }
  if (opts.oregano) {
    await pickChip(page, /オレガノ/);
    for (let i = 0; i < opts.oregano; i += 1) await tapDoughPercent(page, ...SPOTS[spot++ % SPOTS.length]);
  }
  await bakeToTarget(page, FREE_BAKE);
  await page.waitForSelector(".result-panel");
}

test.describe("Discovery 3.0 No.27: pesto-pollo + chicken", () => {
  test.setTimeout(300_000);

  test("Shop(chicken NEW -> buy) -> Hint(key-free) -> FREE trial -> Notebook diff -> NEW RECIPE -> Dex No.27", async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(String(e)));
    const project = testInfo.project.name;

    await openShopScene(page, SCENE, NOT_BOUGHT);
    await expect(page.locator(".home-status__menu-count")).toHaveText(`${DISCOVERED.length}/${MENU_TOTAL}`);

    // Market: pesto-pollo's reputation reached, chicken is NEW and not bought yet.
    await page.getByRole("button", { name: "市場" }).first().click();
    await page.waitForSelector(".shop-overlay__panel");
    const chicken = page.locator('.shop-item[data-ingredient-id="chicken"]');
    await expect(chicken).toHaveCount(1);
    await expect(chicken).toHaveAttribute("data-shop-state", "NEW");
    await expect(chicken).toContainText("チキン");
    await expect(chicken).toContainText("10ピザ分（30個）");
    await expect(chicken).toContainText(/初回 .*100 Pitz/);
    await noOverflow(page);
    await chicken.scrollIntoViewIfNeeded();
    await capture(page, "no27-shop-chicken-new", project);
    await chicken.locator(".shop-item__buy-button").click();
    await expect(chicken).not.toHaveAttribute("data-shop-state", "NEW");
    await expect(chicken).toContainText("在庫 30");
    await capture(page, "no27-shop-chicken-bought", project);
    await page.getByRole("button", { name: /ホーム/ }).first().click();
    await expect(page.locator(".shop-overlay__panel")).toHaveCount(0);

    // FREE: Hint at the topping step is the key-free sheet for the lone candidate (no recipe name / count).
    await startTargetlessFreeCook(page);
    await pickResearchTargetIfPrompted(page);
    await page.waitForSelector(".pizza-stage");
    await completeDoughStep(page);
    await bar(page).getByRole("button", { name: /次へ/ }).click();
    await pickChip(page, /ジェノベーゼ|ペスト/);
    await paintSauceRing(page, 25, 16);
    await page.getByRole("button", { name: "ヒント", exact: true }).click();
    const sheet = hintSheet(page);
    await expect(sheet).toBeVisible();
    await expect(sheet).not.toHaveAttribute("data-hint-kind", "OPEN_POOL");
    // The shop model's research-point sheet (K7): its board offers the recipe's parts, never a recipe name.
    await expect(sheet).toHaveAttribute("data-hint-ladder", "shop");
    await expect(sheet.getByTestId("shop-hint-board")).toBeVisible();
    const text = await sheet.innerText();
    expect(text).not.toContain("ペストポッロ");
    expect(text).not.toMatch(/候補|距離|似て|近い|遠い|[0-9０-９]+\s*(種類|件)/);
    await expectNoUndiscoveredIdentity(page, DISCOVERED, "key-free Hint sheet");
    await noOverflow(page);
    await capture(page, "no27-hint-key-free", project);
    await sheet.getByRole("button", { name: "閉じる" }).click();
    // leave this round: back to Home through the existing exit, then play the real trial from Home.
    await page.reload();
    await page.waitForSelector(".app-frame");

    // Trial without chicken (incomplete): recorded, says nothing about the hidden recipe.
    await cookPestoPollo(page, { chicken: 0, from: "HOME" });
    await expect(page.locator(".result-panel--discovery")).toHaveCount(0);
    await expect(page.locator(".result-panel--original")).toBeVisible();
    await capture(page, "no27-trial-without-chicken", project);

    // Retry with chicken: NEW RECIPE DISCOVERED.
    await cookPestoPollo(page, { chicken: 3, from: "RESULT" });
    const discovery = page.locator(".result-panel--discovery");
    await expect(discovery).toBeVisible();
    await expect(discovery).toContainText("ペストポッロピザ");
    await noOverflow(page);
    await capture(page, "no27-new-recipe-discovered", project);

    // The slot line is the recipe's stage (its slot among the stage's adopted recipes, the stage's developed / total).
    await expect(discovery).toContainText(`図鑑 No.${SLOT} に登録（${stageMenuHeading(STAGE)} ${STAGE_AFTER}）`);
    // Dex: one more menu, the card in its stage's slot; schema unchanged.
    await page.getByRole("button", { name: /ホーム/ }).first().click();
    await page.getByRole("button", { name: /ピザ図鑑/ }).first().click();
    await page.waitForSelector(".dex-overlay");
    await expect(page.locator(".dex-overlay")).toContainText(new RegExp(`メニュー\\s*${DISCOVERED.length + 1}\\s*/\\s*${MENU_TOTAL}`));
    const card = page.locator(".dex-card").filter({ hasText: "ペストポッロピザ" });
    await expect(card).toHaveCount(1);
    await expect(card).toContainText(`No.${SLOT}`); // stage-relative slot
    await expect(page.locator(".dex-overlay__chapter")).toContainText(`${stageMenuHeading(STAGE)}`);
    await expect(page.locator(".dex-overlay__chapter")).toContainText(STAGE_AFTER);
    await card.scrollIntoViewIfNeeded();
    await noOverflow(page);
    await capture(page, "no27-dex-no27", project);
    const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}"), SAVE_KEY);
    expect(saved.schemaVersion).toBe(2);
    expect(saved.dex.map((e: { recipeId: string }) => e.recipeId)).toContain("pesto-pollo");
    expect(errors).toEqual([]);
  });

  test("Notebook: a retry adding chicken shows the player's own diff (＋ チキン), nothing about any recipe", async ({ page }, testInfo) => {
    const project = testInfo.project.name;
    await openShopScene(page, SCENE, { stock: 30, pitzBalance: 999 });
    // Two own ORIGINAL tries (an extra oregano keeps both off the recipe's identity): without, then with chicken.
    await cookPestoPollo(page, { chicken: 0, oregano: 1, from: "HOME" });
    await expect(page.locator(".result-panel--original")).toBeVisible();
    await cookPestoPollo(page, { chicken: 2, oregano: 1, from: "RESULT" });
    await expect(page.locator(".result-panel--discovery")).toHaveCount(0);
    await expect(page.locator(".result-panel--original")).toBeVisible();
    await page.getByRole("button", { name: /レシピ発見|もう一度試す/ }).first().click();
    await page.waitForSelector(".pizza-stage");
    await completeDoughStep(page);
    await bar(page).getByRole("button", { name: /次へ/ }).click();
    await pickChip(page, /ジェノベーゼ|ペスト/);
    await paintSauceRing(page, 25, 16);
    await bar(page).getByRole("button", { name: /次へ/ }).click();
    await bar(page).getByRole("button", { name: /次へ/ }).click();
    const confirmNoCheese = page.getByRole("button", { name: "チーズなしで進む" });
    if (await confirmNoCheese.count()) await confirmNoCheese.click();
    await page.getByRole("button", { name: "ヒント", exact: true }).click();
    await hintSheet(page).getByRole("button", { name: /試作ノート/ }).click();
    const nb = notebook(page);
    await expect(nb).toBeVisible();
    await expect(nb.locator("[data-trial-diff]").first()).toContainText("＋ チキン");
    const nbText = await nb.innerText();
    expect(nbText).not.toMatch(/ペストポッロ|候補|距離|近い|遠い/);
    await noOverflow(page);
    await capture(page, "no27-notebook-chicken-diff", project);
  });
});
