import { legacyProgressionUrl } from "./support/legacyProgression";
import { expectResearchLead } from "./support/hintNote";
import { test, expect, type Page } from "@playwright/test";
import { DISCOVERY_LADDER } from "../src/data/discoveryLadder";
import { bakeToTarget, completeDoughStep, paintSauceRing, tapDoughPercent } from "./gestures";
import { chipOnTrayOrPin } from "./support/handPick";

/**
 * Anti-Oracle Contract 2.1 S6: final mobile verification at 390x844 and 360x800 (the two iphone projects), on the
 * Dex 25 ladder save (pesto-pollo = the single Research Entry; members: pesto, mozzarella, fresh tomato, chicken;
 * the unlock fact is chicken). Real gameplay only. Evidence screenshots: HV_SCREENSHOT_DIR.
 *
 * Phase 5 (Q11 wave 2): the legacy Pitz Hint 5.0 case of `contract-2-1-final.spec.ts` (E), split out unchanged for the K7 removal.
 * Its shop counterpart (a research-point reveal before cooking) is not excluded from the judgment today -- reported to the Owner
 * (PR #1054, finding 5) -- so the shop spec has no E until that is decided.
 */
const SAVE_KEY = "teto-pizza-save-v1";
const OPT_OUT_KEY = "teto.dev.researchIdentify";
const FREE_BAKE = { start: 58, end: 78 };
const keysBefore = (step: number) => ["margherita", ...DISCOVERY_LADDER.steps.filter((s) => s.step < step).map((s) => s.keyRecipeId)];
const materials = DISCOVERY_LADDER.steps.filter((s) => s.step <= 25).flatMap((s) => s.ingredientIds as readonly string[]);
const discovered = [...keysBefore(25), "brazilian-calabresa", "aussie", "chilean-napolitana", "grandma-pizza"];
const SPOTS: ReadonlyArray<readonly [number, number]> = [[38, 42], [50, 38], [62, 42], [42, 56], [58, 56], [50, 66], [34, 52], [66, 52]];

interface SaveOpts {
  facts?: string[];
  stock?: Record<string, number>;
}
const saveJson = ({ facts, stock }: SaveOpts = {}) =>
  JSON.stringify({
    schemaVersion: 2,
    dex: discovered.map((recipeId) => ({ recipeId, discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 })),
    pitzBalance: 999,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", ...materials],
    missionBest: {},
    inventory: { ...Object.fromEntries(materials.map((m) => [m, 30])), ...(stock ?? {}) },
    starterGrantClaimedRecipeIds: [],
    unlockedForShopIngredientIds: materials,
    ...(facts ? { discoveryHintFacts: { "pesto-pollo": facts } } : {}),
  });
const bar = (page: Page) => page.locator(".prepare-bake-bar");
const result = (page: Page) => page.locator(".result-panel--original");

async function open(page: Page, opts: SaveOpts & { flagOff?: boolean } = {}) {
  await page.goto("icons/icon-16.png");
  await page.evaluate(([key, value, optKey, off]) => {
    localStorage.clear();
    localStorage.setItem(key, value);
    if (off) localStorage.setItem(optKey, "0");
  }, [SAVE_KEY, saveJson(opts), OPT_OUT_KEY, !!opts.flagOff] as const);
  await page.goto(legacyProgressionUrl());
  await page.waitForSelector(".app-frame");
}

async function pickChip(page: Page, name: RegExp) {
  const chip = await chipOnTrayOrPin(page, name);
  await chip.click();
}

async function startResearch(page: Page) {
  await page.getByRole("button", { name: /ピザ図鑑/ }).click();
  await page.waitForSelector(".dex-overlay");
  await page.locator(".dex-overlay__research").getByRole("button", { name: /^？？？ピザ（[^（）]+）を研究する$/ }).click();
  await expectResearchLead(page, "？？？ピザ");
}

interface Cook {
  sauce?: RegExp;
  cheeses?: RegExp[];
  toppings?: RegExp[];
}
/** Dough -> sauce -> cheeses -> toppings -> bake (PREPARE already open). Ends on RESULT. */
async function cookPrepared(page: Page, { sauce = /トマトソース/, cheeses = [], toppings = [] }: Cook) {
  await page.waitForSelector(".pizza-stage");
  await completeDoughStep(page);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  await page.locator(".ingredient-chip").filter({ hasText: sauce }).first().click();
  await paintSauceRing(page, 25, 16);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  let i = 0;
  for (const c of cheeses) {
    await pickChip(page, c);
    await tapDoughPercent(page, ...SPOTS[i++ % SPOTS.length]);
  }
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  for (const t of toppings) {
    await pickChip(page, t);
    await tapDoughPercent(page, ...SPOTS[i++ % SPOTS.length]);
  }
  await bakeToTarget(page, FREE_BAKE);
  await page.waitForSelector(".result-panel");
}

const chipsOf = async (page: Page) =>
  (await page.getByTestId("research-rows").locator("li").allTextContents()).map((t) => t.replace(/\s+/g, ""));
const usedItem = (page: Page, text: string | RegExp) => result(page).getByRole("list", { name: "使った材料" }).getByRole("listitem").filter({ hasText: text });


async function openNotebook(page: Page) {
  await result(page).getByRole("button", { name: /試作ノート/ }).click();
  const nb = page.locator("[data-trial-notebook]");
  await expect(nb).toBeVisible();
  return nb;
}
const closeNotebook = async (page: Page) => {
  await page.locator("[data-trial-notebook]").getByRole("button", { name: /結果にもどる/ }).click();
  await expect(page.locator("[data-trial-notebook]")).toHaveCount(0);
};

test.describe("Contract 2.1 final (mobile)", () => {
  test.setTimeout(300_000);

  test("E. Hint bought before cooking: that ingredient is not judged, shows ✓, and is not in the Notebook", async ({ page }) => {
    await open(page);
    await startResearch(page);
    await bar(page).getByRole("button", { name: "ヒント" }).click();
    const dialog = page.getByRole("dialog", { name: /ヒント/ });
    await dialog.locator(".hint-sheet__h5-next .hint-sheet__next").click(); // SAUCE rung -> the sauce becomes known
    await expect(dialog.locator(".hint-sheet__fact-line, .hint-sheet__chip").first()).toBeVisible();
    await dialog.getByRole("button", { name: "閉じる" }).click();
    await cookPrepared(page, { sauce: /ジェノベーゼ|ペスト/, toppings: [/ナス/] });
    expect(await chipsOf(page)).toEqual(["ナス×"]);
    await expect(usedItem(page, "ジェノベーゼ")).toContainText("✓");
    await expect(usedItem(page, "ジェノベーゼ")).toHaveAttribute("aria-label", "ジェノベーゼソース、すでにわかっている材料");
    const nb = await openNotebook(page);
    const text = await nb.locator("[data-trial-entry]").innerText();
    expect(text).toContain("ナス×");
    expect(text).not.toContain("ジェノベーゼソース○");
    await closeNotebook(page);
  });
});
