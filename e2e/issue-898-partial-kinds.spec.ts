import { test, expect, type Page } from "@playwright/test";
import { shopResearchScene } from "../src/logic/testSupport/shopResearchScene";
import { openShopScene } from "./support/shopResearchSave";
import { expectResearchLead } from "./support/hintNote";
import { bakeToTarget, completeDoughStep, paintSauceRing, tapDoughPercent } from "./gestures";
import { chipOnTrayOrPin } from "./support/handPick";

/**
 * Issue #898 evidence: a Research trial that uses FEWER kinds than the target recipe (pesto-pollo = 4 kinds) still
 * records ○× for the ingredients it used, on the RESULT panel and in the 試作ノート. Pins the current behaviour.
 */
const SCENE = shopResearchScene("pesto-pollo");
const FREE_BAKE = { start: 58, end: 78 };
const bar = (page: Page) => page.locator(".prepare-bake-bar");

test("a trial with fewer kinds than the recipe still shows ○× in the 試作ノート (#898)", async ({ page }) => {
  test.setTimeout(240_000);
  await openShopScene(page, SCENE, { stock: 30, storage: {} });
  await page.getByRole("button", { name: /ピザ図鑑/ }).click();
  await page.waitForSelector(".dex-overlay");
  await page.locator(".dex-overlay__research").getByRole("button", { name: /^？？？ピザ（[^（）]+）を研究する$/ }).click();
  await expectResearchLead(page, "？？？ピザ");
  await page.waitForSelector(".pizza-stage");
  await completeDoughStep(page);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  await page.locator(".ingredient-chip").filter({ hasText: /トマトソース/ }).first().click();
  await paintSauceRing(page, 25, 16);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  let i = 0;
  for (const t of [/ナス/, /^トマト×/]) {
    await (await chipOnTrayOrPin(page, t)).click();
    await tapDoughPercent(page, 38 + (i % 3) * 12, 40);
    i += 1;
  }
  await bakeToTarget(page, FREE_BAKE);
  await page.waitForSelector(".result-panel");
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (dir) await page.screenshot({ path: `${dir}/result-partial-kinds.png` });
  await page.locator(".result-panel--original").getByRole("button", { name: /試作ノート/ }).click();
  const entry = page.locator("[data-trial-entry]");
  await expect(entry).toHaveCount(1);
  await expect(entry).toContainText("トマト○");
  await expect(entry).toContainText("ナス×");
  if (dir) await page.screenshot({ path: `${dir}/notebook-partial-kinds.png` });
});
