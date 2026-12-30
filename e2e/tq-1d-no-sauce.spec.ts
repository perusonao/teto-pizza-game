import { expectResearchLead } from "./support/hintNote";
import { mkdirSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, tapDoughPercent } from "./gestures";
import { chipOnTrayOrPin } from "./support/handPick";
import { expectNoUndiscoveredIdentity } from "./support/antiSpoiler";
import { shopCohortScene, shopResearchCohorts, type ShopResearchScene } from "../src/logic/testSupport/shopResearchScene";
import { openShopScene, SHOP_SAVE_KEY } from "./support/shopResearchSave";
import { activeShopCatalog, catalogChapterOf, catalogRecipes, stageRecipeIds } from "../src/logic/progression/shopProgression";
import { stageMenuHeading } from "../src/logic/progression/shopStageView";
import { RECIPE_DISCOVERY_CATALOG } from "../src/data/discoveryCatalog";
import { requiredTechniquesOf } from "../src/logic/techniques/detection";
import { pinLegacyShop } from "./support/legacyShop";

// 店の規模が本番 ON になった後も、旧ショップ画面・無限スターターを前提にしたこの spec は旧経路（?shopScale=off）で動かす。期待値は変えない。
test.beforeEach(async ({ page }) => {
  await pinLegacyShop(page);
});

/**
 * TQ-1D / NO_SAUCE Production Activation: Aussie (オージーピザ, the first recipe made without a sauce) and the
 * Technique 「ソースなし」, played for real on both iPhone widths.
 *
 * Saves: ladder step 12 (onion owned and stocked), pizza-portuguesa and brazilian-calabresa already found, so Aussie is
 * the one Research Entry; 13 credited recipes are found, which opens the no-sauce affordance. Every state below is reached
 * by real operations (Dex, Research, cooking gestures, Pizza Select); only the starting save is seeded.
 *
 * Optional output: HV_SCREENSHOT_DIR (screenshots), HV_VIDEO=1 (Playwright video, 390x844 project only).
 *
 * Phase 5 (Q11 wave 2, E5): the shop model. The save is the onion cohort's scene (`shopCohortScene`, the legacy step 12) with
 * pizza-portuguesa and brazilian-calabresa developed, so Aussie (A of the cohort) is the lone entry; the no-sauce affordance is open
 * once Aussie's materials are reached. The menu count, Aussie's slot and its stage heading are derived from the adopted catalog; the Dex may list other
 * techniques of the shop model, so the no-sauce card is picked by its riddle / name. The seed's technique ledger is what play would
 * have recorded for its developed recipes (`SEED_LEDGER`: e.g. grandma-pizza's 「天板焼き」), so no-sauce is the only new entry.
 *
 * "Before the affordance" has no shop state: Aussie's materials are reached at reputation 0, so the riddle is open from the start.
 * That case is split out unchanged (legacy-pinned) into `tq-1d-no-sauce.legacy.spec.ts` and reported to the Owner (PR #1059).
 */
const SAVE_KEY = SHOP_SAVE_KEY;
const ONION = shopResearchCohorts().find((c) => c.unlockId === "onion")!;
/** Aussie is the lone entry: the onion cohort's other two recipes are developed. */
const SCENE = shopCohortScene(ONION, ["pizza-portuguesa", "brazilian-calabresa"]);
const FOUND = SCENE.discovered;
const CATALOG = activeShopCatalog();
const AUSSIE_STAGE = catalogChapterOf("aussie", CATALOG)!;
const AUSSIE_STAGE_IDS: string[] = stageRecipeIds(AUSSIE_STAGE, CATALOG);
const AUSSIE_SLOT = String(AUSSIE_STAGE_IDS.indexOf("aussie") + 1).padStart(2, "0");

const RIDDLE = "いつもの“ぬるもの”がなくても…？";
/** The ledger play would have written for `found`: every technique a developed recipe requires (the recipe path), in registry order. */
const ledgerOf = (found: readonly string[]): string[] => {
  const ids = new Set(RECIPE_DISCOVERY_CATALOG.filter((t) => found.includes(t.recipeId)).flatMap((t) => requiredTechniquesOf(t)));
  return [...ids];
};
const SEED_LEDGER = ledgerOf(FOUND);
const saveScene = (found: readonly string[] = FOUND, ledger: readonly string[] = SEED_LEDGER): ShopResearchScene & { ledger: readonly string[] } => ({
  ...SCENE,
  discovered: [...found],
  ledger,
});

if (process.env.HV_VIDEO) test.use({ video: { mode: "on", size: { width: 390, height: 844 } } });

const bar = (page: Page) => page.locator(".prepare-bake-bar");
const hold = (page: Page, ms = 1400) => page.waitForTimeout(process.env.HV_VIDEO ? ms : 0);
const SPOTS: [number, number][] = [[50, 24], [73, 36], [76, 63], [58, 79], [38, 79], [22, 63], [25, 36], [50, 52]];
const FREE_BAKE = { start: 58, end: 78 };
const NAME = "ソースなし";
const AUSSIE = "オージーピザ";

async function capture(page: Page, name: string, project: string) {
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${name}-${project}.png` });
}
async function noOverflow(page: Page, where: string) {
  const d = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(d, `${where}: horizontal overflow`).toBeLessThanOrEqual(0);
}
async function open(page: Page, scene: ShopResearchScene & { ledger: readonly string[] }) {
  await openShopScene(page, scene, { stock: 30, pitzBalance: 999, extra: { discoveredTechniqueIds: [...scene.ledger] } });
}
const savedLedger = (page: Page) =>
  page.evaluate((key) => (JSON.parse(localStorage.getItem(key) ?? "{}").discoveredTechniqueIds ?? []) as string[], SAVE_KEY);

interface Cook {
  /** Optional sauce chip (omitted = the SAUCE step is simply confirmed with nothing on the dough). */
  sauce?: RegExp;
  cheese?: [RegExp, number][];
  toppings: [RegExp, number][];
}
/** PREPARE already open: dough -> sauce (skipped) -> cheese -> toppings -> bake (inside the Free Cooking window) -> RESULT. */
async function cookPrepared(page: Page, { sauce, cheese, toppings }: Cook) {
  await page.waitForSelector(".pizza-stage");
  await completeDoughStep(page);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  expect(sauce, "these scenarios never use a sauce").toBeUndefined();
  await bar(page).getByRole("button", { name: /次へ/ }).click(); // the SAUCE step, left empty
  let spot = 0;
  for (const [name, count] of cheese ?? []) {
    await page.locator(".ingredient-chip").filter({ hasText: name }).first().click();
    for (let i = 0; i < count; i += 1) await tapDoughPercent(page, ...SPOTS[spot++ % SPOTS.length]);
  }
  await bar(page).getByRole("button", { name: /次へ/ }).click(); // CHEESE step
  for (const [name, count] of toppings) {
    const chip = await chipOnTrayOrPin(page, name);
    await chip.click();
    for (let i = 0; i < count; i += 1) await tapDoughPercent(page, ...SPOTS[spot++ % SPOTS.length]);
  }
  await bakeToTarget(page, FREE_BAKE);
  await page.waitForSelector(".result-panel");
}
const EXACT_AUSSIE: Cook = { cheese: [[/モッツァレラ/, 2]], toppings: [[/ベーコン/, 2], [/たまご/, 1], [/たまねぎ/, 2]] };
const NOT_AUSSIE: Cook = { cheese: [[/モッツァレラ/, 2]], toppings: [[/たまご/, 1]] };

/** The RESULT text with the technique stage taken out: the technique's name may appear only there. */
const withoutTechniqueBlock = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector(".result-panel");
    if (!root) return "";
    const clone = root.cloneNode(true) as HTMLElement;
    clone.querySelectorAll("[data-technique-reveal]").forEach((e) => e.remove());
    return clone.textContent ?? "";
  });

/** Dex -> the anonymous Research card -> its research CTA. */
async function researchTheEntry(page: Page) {
  await page.getByRole("button", { name: /ピザ図鑑/ }).click();
  await page.waitForSelector(".dex-overlay");
  await page.locator(".dex-overlay__research").getByRole("button", { name: "？？？ピザ A（たまねぎ）を研究する" }).click();
  await expectResearchLead(page, "？？？ピザ");
}

test.describe("TQ-1D: Aussie and the Technique 「ソースなし」", () => {
  test.setTimeout(480_000);

  test("#393: the RESULT notebook isolates keyboard focus and returns it on close", async ({ page }, testInfo) => {
    await open(page, saveScene());
    await researchTheEntry(page);
    await cookPrepared(page, NOT_AUSSIE);
    const notebookEntry = page.locator(".result-panel--original").getByRole("button", { name: /試作ノート/ });
    await notebookEntry.click();
    const notebook = page.locator("[data-trial-notebook]");
    await expect(notebook).toBeVisible();
    await capture(page, "result-notebook", testInfo.project.name);
    await hold(page, 2000);
    const notebookBack = notebook.getByRole("button", { name: /結果にもどる/ });
    await expect(notebookBack).toBeFocused();
    await expect(page.locator(".game-screen")).toHaveAttribute("inert", "");
    for (const key of ["Shift+Tab", "Tab", "Tab"]) {
      await page.keyboard.press(key);
      expect(await notebook.evaluate((sheet) =>
        document.activeElement === document.body || sheet.contains(document.activeElement),
      )).toBe(true);
    }
    await notebookBack.focus();
    await page.keyboard.press("Enter");
    await expect(notebook).toHaveCount(0);
    await expect(notebookEntry).toBeFocused();
    await hold(page, 2000);
  });

  test("usage path: the Dex shows only 「？？？」 + riddle; a sauce-free pizza reveals the technique; then Aussie itself is discovered; the Dex names it", async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(String(e)));
    const project = testInfo.project.name;
    await open(page, saveScene());
    await expect(page.locator(".home-status__menu-count")).toHaveText(`${FOUND.length}/${catalogRecipes(CATALOG).length}`);
    await hold(page);

    // 1. Dex before: the technique is undiscovered but its affordance is open -> 「？？？」 + the fixed riddle, never the name.
    await page.getByRole("button", { name: /ピザ図鑑/ }).click();
    await page.waitForSelector(".dex-overlay");
    const section = page.locator("[data-dex-techniques]");
    await expect(section).toBeVisible();
    const locked = section.locator('[data-technique-state="RIDDLE"]').filter({ hasText: RIDDLE });
    await expect(locked).toHaveCount(1);
    await expect(locked).toContainText("？？？");
    await expect(page.locator(".dex-overlay")).not.toContainText(NAME);
    await expect(page.locator(".dex-overlay")).not.toContainText(AUSSIE);
    await expect(page.locator(".dex-overlay__research .dex-research-card")).toHaveCount(1); // Aussie: anonymous like any entry
    await expectNoUndiscoveredIdentity(page, FOUND, "Dex before the technique");
    await noOverflow(page, "Dex before");
    await section.scrollIntoViewIfNeeded();
    await capture(page, "tq1d-01-dex-riddle", project);
    await hold(page, 2500);

    // 2. Research the entry; a sauce-free pizza that is NOT Aussie: ORIGINAL + the technique stage; the rows have no sauce row.
    await page.locator(".dex-overlay__research").getByRole("button", { name: "？？？ピザ A（たまねぎ）を研究する" }).click();
    await expectResearchLead(page, "？？？ピザ");
    await cookPrepared(page, NOT_AUSSIE);
    const original = page.locator(".result-panel--original");
    await expect(original).toBeVisible();
    const reveal = page.locator("[data-technique-reveal]");
    await expect(reveal).toHaveCount(1);
    await expect(reveal).toContainText("新しい調理法を発見！");
    await expect(reveal).toContainText(`「${NAME}」`);
    const rows = page.getByTestId("research-rows");
    await expect(rows).toBeVisible();
    const chips = (await rows.locator("li").allTextContents()).map((t) => t.replace(/\s+/g, ""));
    expect(chips.length).toBeGreaterThan(0);
    for (const c of chips) expect(c, `row ${c}`).not.toMatch(/ソース|なし|不要/); // no sauce row, no absence wording in any row
    expect(await rows.locator("h4, h3, [data-research-category]").allTextContents().then((t) => t.join("|"))).not.toMatch(/ソース/);
    await expectNoUndiscoveredIdentity(page, FOUND, "technique reveal RESULT");
    await noOverflow(page, "technique reveal RESULT");
    await capture(page, "tq1d-02-result-technique-original", project);
    await hold(page, 3000);
    expect(await savedLedger(page)).toEqual([...SEED_LEDGER, "no-sauce"]);

    // 3. The Notebook's feedback line never states an absence.
    await original.getByRole("button", { name: /試作ノート/ }).click();
    const notebook = page.locator("[data-trial-notebook]");
    await expect(notebook).toBeVisible();
    const feedback = await notebook.locator("[data-trial-entry]").first().innerText();
    expect(feedback).not.toMatch(/ソースなし|ソース不要|ソース：なし/);
    await expectNoUndiscoveredIdentity(page, FOUND, "Notebook");
    await capture(page, "tq1d-03-notebook", project);
    await hold(page, 2000);
    await notebook.getByRole("button", { name: /結果にもどる/ }).click();

    // 4. The exact Aussie: a NEW recipe, the technique is already known (no second reveal), and no sauce row on the result.
    await original.getByRole("button", { name: /もう一度試す/ }).click();
    await cookPrepared(page, EXACT_AUSSIE);
    const discovery = page.locator(".result-panel--discovery");
    await expect(discovery).toBeVisible();
    await expect(discovery).toContainText(AUSSIE);
    await expect(page.locator("[data-technique-reveal]")).toHaveCount(0);
    const barKeys = await page.locator(".score-breakdown-panel__row").evaluateAll((rows) => rows.map((r) => r.getAttribute("data-bar")));
    expect(barKeys).toEqual(["dough", "count", "layout", "bake"]); // Scoring 3.0 no-sauce: no sauce row, no zero-point sauce row
    expect(await withoutTechniqueBlock(page)).not.toMatch(/ソース\s*[：:]?\s*なし|ソース不要/);
    await noOverflow(page, "NEW RECIPE");
    await capture(page, "tq1d-04-result-new-recipe-aussie", project);
    await hold(page, 3000);

    // 5. Dex after: the technique's name, and Aussie's card (Chapter 2 No.11) with no sauce among its ingredients.
    await page.getByRole("button", { name: /ホーム/ }).first().click();
    await page.getByRole("button", { name: /ピザ図鑑/ }).first().click();
    await page.waitForSelector(".dex-overlay");
    const known = page.locator('[data-dex-techniques] [data-technique-state="DISCOVERED"]').filter({ hasText: NAME });
    await expect(known).toHaveCount(1);
    await expect(page.locator('[data-dex-techniques] [data-technique-state="RIDDLE"]').filter({ hasText: RIDDLE })).toHaveCount(0);
    await expect(known).toContainText(NAME);
    await expect(page.locator("[data-dex-techniques]")).not.toContainText("いつもの“ぬるもの”がなくても");
    const card = page.locator(".dex-card").filter({ hasText: AUSSIE });
    await expect(card).toHaveCount(1);
    await expect(card).toContainText(`No.${AUSSIE_SLOT}`); // stage-relative slot
    await expect(card.locator(".dex-card__ingredient")).toHaveCount(4);
    await expect(card.locator(".dex-card__ingredient").filter({ hasText: /ソース|オイル/ })).toHaveCount(0);
    await expect(page.locator(".dex-overlay__chapter")).toContainText(stageMenuHeading(AUSSIE_STAGE));
    await expect(page.locator(".dex-overlay__chapter")).toContainText(`/${AUSSIE_STAGE_IDS.length}`);
    await card.scrollIntoViewIfNeeded();
    await noOverflow(page, "Dex after");
    await capture(page, "tq1d-05-dex-technique-and-aussie", project);
    await hold(page, 3000);
    const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}"), SAVE_KEY);
    expect(saved.schemaVersion).toBe(2);
    expect(saved.discoveredTechniqueIds).toEqual([...SEED_LEDGER, "no-sauce"]);
    expect(saved.dex.map((e: { recipeId: string }) => e.recipeId)).toContain("aussie");
    expect(errors).toEqual([]);
  });

  test("recipe path: discovering Aussie first reveals the technique BEFORE the recipe, once; no 「ソース：なし」 row anywhere", async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(String(e)));
    const project = testInfo.project.name;
    await open(page, saveScene());
    await researchTheEntry(page);
    await cookPrepared(page, EXACT_AUSSIE);
    const discovery = page.locator(".result-panel--discovery");
    await expect(discovery).toBeVisible();
    await expect(discovery).toContainText(AUSSIE);
    const reveal = page.locator("[data-technique-reveal]");
    await expect(reveal).toHaveCount(1);
    await expect(reveal).toContainText(`「${NAME}」`);
    // ① Technique, then ② Recipe: the technique block comes first in the document.
    const order = await page.evaluate(() => {
      const t = document.querySelector("[data-technique-reveal]");
      const r = document.querySelector(".discovered-banner--new-pizza");
      return t && r ? Boolean(t.compareDocumentPosition(r) & Node.DOCUMENT_POSITION_FOLLOWING) : null;
    });
    expect(order).toBe(true);
    expect(await page.locator(".score-breakdown-panel__row").evaluateAll((rows) => rows.map((r) => r.getAttribute("data-bar")))).toEqual(["dough", "count", "layout", "bake"]);
    // The name appears only inside the technique stage; nowhere else on the result (no row, no line).
    expect(await withoutTechniqueBlock(page)).not.toMatch(/ソース\s*[：:]?\s*なし|ソース不要/);
    await noOverflow(page, "technique then recipe");
    await capture(page, "tq1d-06-result-technique-then-recipe", project);
    await hold(page, 3000);
    expect(await savedLedger(page)).toEqual([...SEED_LEDGER, "no-sauce"]);
    expect(errors).toEqual([]);
  });

  // "Before the affordance" is legacy only (no shop state has the riddle closed): `tq-1d-no-sauce.legacy.spec.ts`, unchanged.

  test("guided Aussie (after discovery): no SAUCE step and a Reference preview without any sauce", async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(String(e)));
    const project = testInfo.project.name;
    await open(page, saveScene([...FOUND, "aussie"], [...SEED_LEDGER, "no-sauce"]));
    // The shop model's guided round: the Dex's practice menu (「メニューから選んで練習する」).
    await page.getByRole("button", { name: /ピザ図鑑/ }).click();
    await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
    await page.getByRole("button", { name: new RegExp(`${AUSSIE}、`) }).click();
    await capture(page, "tq1d-09-pizza-select-aussie", project);
    await page.getByRole("button", { name: /このピザを作る/ }).click();
    await page.waitForSelector(".pizza-stage");
    // Steps derive from the recipe's own categories: DOUGH -> CHEESE -> TOPPING (no ソース tab, no SAUCE step).
    await expect(page.getByRole("tab", { name: "生地" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "チーズ" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "具材" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "ソース" })).toHaveCount(0);
    // The Reference popover: pieces only, no sauce caption / bars / heatmap.
    await page.locator(".mini-reference").first().click();
    const preview = page.locator(".reference-preview, .reference-preview__popover, [role=dialog]").first();
    await expect(page.locator(".reference-mini-pizza")).toBeVisible();
    await expect(page.locator(".reference-mini-pizza__sauce")).toHaveCount(0);
    await expect(page.locator(".reference-preview__bar-row")).toHaveCount(0);
    expect(await page.locator(".reference-preview__caption").innerText()).not.toMatch(/ソース|塗/);
    void preview;
    await noOverflow(page, "guided Aussie");
    await capture(page, "tq1d-10-guided-aussie-reference", project);
    expect(errors).toEqual([]);
  });
});
