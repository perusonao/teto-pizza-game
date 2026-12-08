import { pickResearchTargetIfPrompted, startTargetlessFreeCook } from "./support/startFreeCook";
import { mkdirSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { DISCOVERY_LADDER } from "../src/data/discoveryLadder";
import { bakeToTarget, completeDoughStep, tapDoughPercent } from "./gestures";
import { chipOnTrayOrPin } from "./support/handPick";
import { materialsUpTo } from "../src/logic/catalog/testSupport/catalogDerived";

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
 * Phase 5 (Q11 wave 2): the "before the affordance" case of `tq-1d-no-sauce.spec.ts`, split out unchanged (legacy ladder). The shop
 * model has no such state -- Aussie's materials are reached at reputation 0, so the no-sauce riddle is open from the start --
 * reported to the Owner (PR #1059); this stays until that is decided.
 */
const SAVE_KEY = "teto-pizza-save-v1";
const STARTERS = ["tomato-sauce", "mozzarella", "basil"];
const keysBefore = (step: number) => ["margherita", ...DISCOVERY_LADDER.steps.filter((s) => s.step < step).map((s) => s.keyRecipeId)];

if (process.env.HV_VIDEO) test.use({ video: { mode: "on", size: { width: 390, height: 844 } } });

const bar = (page: Page) => page.locator(".prepare-bake-bar");
const SPOTS: [number, number][] = [[50, 24], [73, 36], [76, 63], [58, 79], [38, 79], [22, 63], [25, 36], [50, 52]];
const FREE_BAKE = { start: 58, end: 78 };

async function capture(page: Page, name: string, project: string) {
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${name}-${project}.png` });
}
async function open(page: Page, json: string) {
  await page.goto("icons/icon-16.png");
  await page.evaluate(([key, value]) => {
    localStorage.clear();
    localStorage.setItem(key, value);
  }, [SAVE_KEY, json] as const);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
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
test.describe("TQ-1D: Aussie and the Technique 「ソースなし」", () => {
  test.setTimeout(480_000);

  test("before the affordance (11 credited recipes): no technique section, and a sauce-free pizza reveals nothing", async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(String(e)));
    const project = testInfo.project.name;
    // The seven first W1 key recipes: far from the onion step, so Aussie is not a Research Entry and the affordance is closed.
    const early = keysBefore(7);
    await open(page, JSON.stringify({
      schemaVersion: 2,
      dex: early.map((recipeId) => ({ recipeId, discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 })),
      pitzBalance: 999,
      ownedIngredientIds: [...STARTERS, ...materialsUpTo(6)],
      missionBest: {},
      inventory: Object.fromEntries(materialsUpTo(6).map((m) => [m, 30])),
      starterGrantClaimedRecipeIds: [],
      unlockedForShopIngredientIds: materialsUpTo(7),
      discoveredTechniqueIds: [],
    }));
    await page.getByRole("button", { name: /ピザ図鑑/ }).click();
    await page.waitForSelector(".dex-overlay");
    // Shop model: other techniques (e.g. the tray) can already be open at stage 1, so the section may exist; the no-sauce technique must not show.
    await expect(page.locator(".dex-overlay")).not.toContainText(/ソースなし/);
    await capture(page, "tq1d-07-dex-before-affordance", project);
    await startTargetlessFreeCook(page);
    await pickResearchTargetIfPrompted(page);
    await page.waitForSelector(".pizza-stage");
    await cookPrepared(page, { cheese: [[/モッツァレラ/, 2]], toppings: [] });
    await expect(page.locator(".result-panel")).toBeVisible();
    await expect(page.locator("[data-technique-reveal]")).toHaveCount(0);
    expect(await page.locator("body").innerText()).not.toMatch(/ソースなし|調理法/);
    expect(await savedLedger(page)).toEqual([]);
    await capture(page, "tq1d-08-result-no-technique-yet", project);
    expect(errors).toEqual([]);
  });
});
