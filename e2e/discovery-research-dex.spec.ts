import { test, expect, type Page } from "@playwright/test";
import { getIngredient } from "../src/data/ingredients";
import { shopCohortScene, shopResearchCohorts, lastOwnedFiniteOf } from "../src/logic/testSupport/shopResearchScene";
import { productionReputationTable } from "../src/logic/testSupport/shopReach";
import { openShopScene } from "./support/shopResearchSave";

/**
 * Discovery 3.0 #346 S2: the Dex 「🔎 研究中のピザ」 section. Two or more registered entries show
 * anonymous cards labelled by unlock fact and cohort letter (Research 2.0; display only, no CTA), no hidden name / No.xx / count, and no horizontal
 * overflow at the two iPhone widths; the formal chapters below still render.
 *
 * Phase 5 (Q11 wave 2, E5): the shop model. The save is the onion cohort's scene (`shopCohortScene`, the legacy step-12 trio)
 * with two lone entries left undeveloped beside it (fugazza and capricciosa, each the only recipe naming its material), every
 * material at stock 0 -- the legacy mix of lettered and bare cards. The labels are derived (the material owned last).
 */

const ONION = shopResearchCohorts().find((c) => c.unlockId === "onion")!;
const LONE = ["fugazza", "capricciosa"];
const BASE = shopCohortScene(ONION);
const SCENE = { ...BASE, discovered: BASE.discovered.filter((id) => !LONE.includes(id)) };
const loneLabel = (id: string) => `？？？ピザ（${getIngredient(lastOwnedFiniteOf(id, SCENE.owned)!)!.nameJa}）`;
/** The shop Dex shows its chapters as tabs, one per reputation chapter floor, and the selected chapter below. */
const CHAPTERS = productionReputationTable().chapterFloors.length;

async function open(page: Page) {
  await openShopScene(page, SCENE, { stock: 0 });
}

test("research section: anonymous cards, no overflow, formal Dex intact", async ({ page }, testInfo) => {
  await open(page);
  await page.getByRole("button", { name: /ピザ図鑑/ }).click();
  await page.waitForSelector(".dex-overlay");
  const section = page.locator(".dex-overlay__research");
  await expect(section).toHaveCount(1);
  await section.scrollIntoViewIfNeeded();
  await expect(section).toContainText("🔎 研究中のピザ");
  const titles = await section.locator(".dex-research-card h3").allTextContents();
  expect(titles.length).toBeGreaterThanOrEqual(2);
  // Research 2.0 (D+ Cohort Letter): entries of different cohorts are told apart by their unlock fact, only the
  // three onion siblings carry letters (never the retired ①②③).
  // The lettered siblings stay together, in letter order.
  expect(titles.filter((t) => /ピザ [A-Z]（/.test(t))).toEqual(["？？？ピザ A（たまねぎ）", "？？？ピザ B（たまねぎ）", "？？？ピザ C（たまねぎ）"]);
  expect([...titles].sort()).toEqual(
    [...LONE.map(loneLabel), "？？？ピザ A（たまねぎ）", "？？？ピザ B（たまねぎ）", "？？？ピザ C（たまねぎ）"].sort(),
  );
  // #378: every material is at stock 0 here, so each (registered) card carries the fixed notice and the Shop
  // CTA -- and still no research CTA, name, number or count.
  await expect(section.locator("button", { hasText: "研究する" })).toHaveCount(0);
  await expect(section.locator(".dex-card__research-stock-notice")).toHaveCount(titles.length);
  await expect(section).not.toContainText(/No\.|残り|あと|\/|%/);
  await expect(page.locator(".dex-overlay").getByRole("tab")).toHaveCount(CHAPTERS);
  await expect(page.locator(".dex-overlay__chapter")).toHaveCount(1);
  await expect(page.locator(".dex-overlay__chapter .dex-card").first()).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const bodyOverflow = await page.locator(".dex-overlay__body").evaluate((e) => e.scrollWidth - e.clientWidth);
  expect(bodyOverflow).toBeLessThanOrEqual(0);
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (dir) {
    await page.locator(".dex-overlay__body").evaluate((e) => (e.scrollTop = 0));
    await page.screenshot({ path: `${dir}/dex-research-top-${testInfo.project.name}.png` });
    await section.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${dir}/dex-research-${testInfo.project.name}.png` });
  }
});
