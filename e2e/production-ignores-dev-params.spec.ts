import { test, expect, type Page } from "@playwright/test";
import { PREVIEW_BASE, PREVIEW_KEY, PROD_BASE, PROD_KEY, startDevStateServers, type DevStateServers } from "./support/devStateBuilds";
import { pickResearchTargetIfPrompted } from "./support/startFreeCook";

/**
 * Phase 5 (Q11 wave 2, E1 + E2; Issue #901 comments 7456344846, 7459203762 K7, 7459211659 K8): the production build ignores the
 * development / Preview parameters, whether or not the tools behind them exist. Kept apart from the tools' own specs (which are
 * deleted): these are protections of the PRODUCTION game, checked on a REAL production build served beside a Preview build, so
 * the production save sits next to the Preview save in one origin's localStorage.
 *
 *  1 `?hint5=1&hv=cheese-none` (+ `?progression=legacy`) -> the same HOME, hint sheet and storage as a load without them
 *  2 `?hint5=0` with a stored Preview opt-in -> the same, and the opt-in is left alone
 *  3 `?dev=state` -> the same screen and storage, no editor, no backup key; an unreadable save keeps its raw text in the quarantine
 *
 * (Moved from e2e/hint5-preview.spec.ts P2 / P3 and e2e/dev-state-star-presets.spec.ts "production: ?dev=state is inert".)
 */

const OPT_IN_KEY = "teto-pizza-preview-hint5-optin";
const PROD_SAVE_UNREADABLE = "production-save-must-not-change";

/** A valid save that makes meat-lovers a cookable research target (8 recipes found). */
function meatLoversSave(pitzBalance = 999) {
  const found = ["margherita", "bismarck", "breakfast-pizza", "funghi", "melanzane-pizza", "parmigiana-pizza", "pepperoni", "salsiccia"];
  const materials = ["egg", "bacon", "mushroom", "eggplant", "parmigiano", "pepperoni", "sausage", "ham"];
  return {
    schemaVersion: 2,
    dex: found.map((recipeId) => ({ recipeId, discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 })),
    pitzBalance,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", ...materials],
    missionBest: {},
    inventory: Object.fromEntries(materials.map((m) => [m, 10])),
    starterGrantClaimedRecipeIds: [],
    unlockedForShopIngredientIds: materials,
    discoveryHintFacts: {},
  };
}

let servers: DevStateServers;
test.describe.configure({ mode: "serial" });
test.beforeAll(async () => {
  test.setTimeout(240_000);
  servers = await startDevStateServers();
});
test.afterAll(async () => servers?.close());

const stored = (page: Page, key: string) => page.evaluate((k) => localStorage.getItem(k), key);
const storage = (page: Page) => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])));

async function seed(page: Page, entries: Record<string, string>) {
  await page.goto(`${servers.origin}${PREVIEW_BASE}icons/icon-16.png`);
  await page.evaluate((e) => {
    localStorage.clear();
    for (const [k, v] of Object.entries(e)) localStorage.setItem(k, v);
  }, entries);
}

/** Opens the production hint sheet (from a Free Cooking trial) on freshly seeded storage and returns what the cases compare. */
async function openProductionSheet(page: Page, entries: Record<string, string>, query: string) {
  await seed(page, entries);
  await page.goto("about:blank");
  await page.goto(`${servers.origin}${PROD_BASE}${query}`);
  await page.waitForSelector(".app-frame");
  const home = await page.locator(".home-screen").innerText();
  await page.locator(".cta-button--free-cook").first().click();
  await pickResearchTargetIfPrompted(page);
  await page.waitForSelector(".pizza-stage");
  await page.getByRole("button", { name: /^ヒント$/ }).first().click();
  const sheet = page.locator(".hint-sheet");
  await expect(sheet).toBeVisible();
  return {
    home,
    ladder: await sheet.getAttribute("data-hint-ladder"),
    kind: await sheet.getAttribute("data-hint-kind"),
    text: await sheet.innerText(),
    storage: await storage(page),
  };
}

test("production: ?hint5=1&hv=cheese-none is the same sheet as without the parameters, no seed, no Preview key, the production save untouched", async ({ page }) => {
  const save = meatLoversSave(999);
  const openSheet = (query: string) => openProductionSheet(page, { [PROD_KEY]: JSON.stringify(save) }, query);
  const control = await openSheet("");
  const withParams = await openSheet("?progression=legacy&hint5=1&hv=cheese-none");
  expect(withParams.home).toEqual(control.home);
  expect(withParams.ladder).toBe(control.ladder);
  expect(withParams.kind).toBe(control.kind);
  expect(withParams.text).toBe(control.text);
  await expect(page.locator(".hint-sheet").getByRole("button", { name: "ヒントをもらう" })).toHaveCount(0);
  await expect(page.locator(".preview-badge")).toHaveCount(0);
  // No seed: the production save is the one that was planted, and storage is exactly what a load without the parameters leaves.
  expect(withParams.storage).toEqual(control.storage);
  const after = JSON.parse((await stored(page, PROD_KEY))!);
  expect(after.pitzBalance).toBe(999);
  expect(after.dex.length).toBe(save.dex.length);
  expect(after.dex.map((d: { recipeId: string }) => d.recipeId)).not.toContain("marinara");
  expect(await stored(page, PREVIEW_KEY)).toBeNull();
  expect(await stored(page, OPT_IN_KEY)).toBeNull();
});

test("production: ?hint5=0 (the Preview kill switch) changes nothing, and a stored Preview opt-in is left alone", async ({ page }) => {
  const save = JSON.stringify(meatLoversSave(999));
  const control = await openProductionSheet(page, { [PROD_KEY]: save, [OPT_IN_KEY]: "1" }, "");
  const withParam = await openProductionSheet(page, { [PROD_KEY]: save, [OPT_IN_KEY]: "1" }, "?progression=legacy&hint5=0");
  expect(withParam.home).toEqual(control.home);
  expect(withParam.ladder).toBe(control.ladder);
  expect(withParam.kind).toBe(control.kind);
  expect(withParam.text).toBe(control.text);
  expect(withParam.storage).toEqual(control.storage);
  expect(await stored(page, OPT_IN_KEY)).toBe("1"); // production neither reads nor clears it
});

test("production: ?dev=state is inert, no preset or backup key exists, and an unreadable save keeps its raw text in the quarantine", async ({ page }) => {
  const load = async (url: string) => {
    await seed(page, { [PROD_KEY]: PROD_SAVE_UNREADABLE });
    await page.goto("about:blank");
    await page.goto(url);
    await page.waitForSelector(".app-frame");
    await expect.poll(() => stored(page, PROD_KEY)).not.toBe(PROD_SAVE_UNREADABLE);
    // The first save quarantines the unreadable text, then HOME's notice is re-read from storage on the next render: it
    // turns from "corrupt" (will back up on the next save) into "backup-kept". Reading the screen right after the storage
    // write could catch either (WebKit, intermittently), so wait for the settled notice before comparing the two loads.
    await expect(page.locator('[data-save-notice="backup-kept"]')).toBeVisible();
    return { home: await page.locator(".app-frame").innerText(), storage: await storage(page) };
  };
  const control = await load(`${servers.origin}${PROD_BASE}`);
  const withParam = await load(`${servers.origin}${PROD_BASE}?dev=state`);
  expect(await page.locator("[data-dev-state-editor]").count()).toBe(0);
  expect(await page.locator("[data-preset-id]").count()).toBe(0);
  expect(Object.keys(withParam.storage).filter((k) => k.includes("dev-backup"))).toEqual([]);
  // The same screen and the same storage as without ?dev=state (no key added, changed or removed by it).
  expect(withParam.home).toBe(control.home);
  expect(Object.keys(withParam.storage)).toEqual(Object.keys(control.storage));
  for (const key of Object.keys(control.storage)) {
    if (key.includes("quarantine")) continue; // checked below: the quarantine records carry a timestamp
    expect(withParam.storage[key], key).toBe(control.storage[key]);
  }
  // The unreadable production save is never lost: its text is kept verbatim in the save's quarantine.
  const quarantined = Object.entries(withParam.storage).filter(([k]) => k.includes("quarantine")).map(([, v]) => JSON.parse(v!).raw);
  expect(quarantined).toContain(PROD_SAVE_UNREADABLE);
  const text = await page.evaluate(() => document.body.innerText);
  for (const target of [119, 120, 129, 130]) expect(text).not.toContain(`⭐${target}`);
});
