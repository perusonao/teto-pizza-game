import { mkdirSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { completeDoughStep, paintSauceRing } from "./gestures";
import { expectNoUndiscoveredIdentity } from "./support/antiSpoiler";
import { startTargetlessFreeCook } from "./support/startFreeCook";
import { activeShopCatalog, catalogRecipes } from "../src/logic/progression/shopProgression";
import { shopCohortScene, shopResearchCohorts } from "../src/logic/testSupport/shopResearchScene";
import { openShopScene, SHOP_SAVE_KEY } from "./support/shopResearchSave";

/**
 * Discovery 3.0 IP-1: the OPEN_POOL next-action UI (Notebook entry), played for real on both iPhone widths. The 食材庫 route is
 * retired with the pantry (All-Owned Cooking Tray): the sheet offers no pantry button or copy at any step.
 *
 * Dex 12 (pool 2: portuguesa + calabresa): Hint (OPEN_POOL) -> 試作ノート -> back -> close -> FREE cooking screen, same step.
 * Nothing about the hidden recipes (name / count / ingredients) reaches the DOM, nothing overflows or clips, no console error.
 *
 * Optional output: HV_SCREENSHOT_DIR.
 *
 * Phase 5 (Q11 wave 2, E5): the shop model. The save is the Vitest scene `shopCohortScene` of the onion cohort (the same pool
 * of 3 as the legacy Dex 12). Under the shop model a targetless round with 2+ entries never reaches an OPEN_POOL sheet: the
 * Research Target Picker is mandatory (#900; its own contract -- no pick, no name -- is in discovery-research-choice). The
 * next-action path is therefore walked from the chosen entry's Hint sheet: Hint -> 試作ノート -> back -> close -> the FREE step;
 * the sheet names only the anonymous label, and no 食材庫 anywhere.
 */

const SAVE_KEY = SHOP_SAVE_KEY;
const SCENE = shopCohortScene(shopResearchCohorts().find((c) => c.unlockId === "onion")!);
const DISCOVERED_12 = SCENE.discovered;
const CHOSEN = "？？？ピザ A（たまねぎ）";

const bar = (page: Page) => page.locator(".prepare-bake-bar");
const hintButton = (page: Page) => page.getByTestId("dev-target-card").getByTestId("hint-button");
const hintSheet = (page: Page) => page.getByRole("dialog", { name: /^💡 ヒント/ });
const notebook = (page: Page) => page.getByRole("dialog", { name: /試作ノート/ });

async function capture(page: Page, name: string, projectName: string) {
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${name}-${projectName}.png` });
}

async function startDex12Free(page: Page) {
  await openShopScene(page, SCENE, { stock: 30 });
  await expect(page.locator(".home-status__menu-count")).toHaveText(`${SCENE.discovered.length}/${catalogRecipes(activeShopCatalog()).length}`);
  await startTargetlessFreeCook(page);
  await page.getByTestId("research-target-picker").getByRole("button", { name: `${CHOSEN}を研究する` }).click();
  await page.waitForSelector(".pizza-stage");
}

/** Visible, inside the viewport, horizontally and vertically, and not overflowing the document. */
async function expectInsideViewport(page: Page, locator: ReturnType<Page["locator"]>) {
  const box = await locator.boundingBox();
  const vp = page.viewportSize()!;
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width + 0.5);
  expect(box!.y + box!.height).toBeLessThanOrEqual(vp.height + 0.5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}

test.describe("Discovery 3.0 IP-1 (Hint -> 試作ノート, shop model)", () => {
  test.setTimeout(180_000);

  test("Hint -> Notebook -> back -> close -> FREE; no 食材庫 anywhere", async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(String(e)));
    await startDex12Free(page);

    // DOUGH: no 食材庫 copy or button (the pantry is gone).
    await hintButton(page).click();
    await expect(hintSheet(page)).toHaveAttribute("data-hint-ladder", "shop");
    await expect(hintSheet(page).getByRole("button", { name: /食材庫/ })).toHaveCount(0);
    await expect(hintSheet(page)).not.toContainText("食材庫");
    await expectInsideViewport(page, hintSheet(page));
    await capture(page, "ip1-dough-copy-only", testInfo.project.name);
    await hintSheet(page).getByRole("button", { name: "閉じる" }).click();

    // Walk to the topping step (the tray).
    await completeDoughStep(page);
    await bar(page).getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /トマトソース/ }).first().click();
    await paintSauceRing(page, 25, 16);
    await bar(page).getByRole("button", { name: /次へ/ }).click();
    await bar(page).getByRole("button", { name: /次へ/ }).click();
    await page.waitForSelector(".ingredient-chip");

    // Hint -> the chosen entry's sheet with its next action (the notebook); only the anonymous label is named.
    await hintButton(page).click();
    const sheet = hintSheet(page);
    await expect(sheet).toHaveAttribute("data-hint-ladder", "shop");
    await expect(sheet.locator("[data-hint-research]")).toContainText(CHOSEN);
    await expect(sheet.getByRole("button", { name: /試作ノートを見る/ })).toBeVisible();
    await expect(sheet.getByRole("button", { name: /食材庫/ })).toHaveCount(0);
    await expectInsideViewport(page, sheet);
    await expectNoUndiscoveredIdentity(page, DISCOVERED_12, "Hint action UI");
    expect(await sheet.locator("[data-hint-research]").innerText()).not.toMatch(/[0-9０-９]+\s*(種類|個|件)|候補|%|％/);
    await capture(page, "ip1-hint-sheet", testInfo.project.name);

    // Notebook and back (focus returns to the entry; the sheet is still open).
    await sheet.getByRole("button", { name: /試作ノートを見る/ }).click();
    await expect(notebook(page)).toBeVisible();
    await expectInsideViewport(page, notebook(page));
    await capture(page, "ip1-notebook", testInfo.project.name);
    await notebook(page).getByRole("button", { name: /ヒントにもどる/ }).click();
    await expect(notebook(page)).toHaveCount(0);
    await expect(sheet).toBeVisible();

    // Close the hint: back on the FREE topping step.
    await sheet.getByRole("button", { name: "閉じる" }).click();
    // Back: the FREE topping step, hint closed, tray intact.
    await expect(hintSheet(page)).toHaveCount(0);
    await expect(page.locator(".pantry-entry")).toHaveCount(0);
    await expect(page.locator(".ingredient-chip").first()).toBeVisible();
    await expect(bar(page).getByRole("button", { name: /焼く/ })).toBeVisible();
    await expectInsideViewport(page, bar(page));
    await capture(page, "ip1-back-to-free", testInfo.project.name);

    // Not saved: schema v2, no notebook.
    const raw = await page.evaluate((key) => localStorage.getItem(key) ?? "", SAVE_KEY);
    expect(JSON.parse(raw).schemaVersion).toBe(2);
    expect(errors).toEqual([]);
  });
});
