import { test, expect, type Page } from "@playwright/test";
import { expectNoUndiscoveredIdentity } from "./support/antiSpoiler";
import { startTargetlessFreeCook } from "./support/startFreeCook";
import { openShopScene } from "./support/shopResearchSave";
import { shopCohortScene, shopResearchCohorts } from "../src/logic/testSupport/shopResearchScene";

/**
 * #353: 2+ registered Research Entries, no Research Target, Hint facts already bought on one entry.
 * targetless Free Cook (#373: Pizza Select's レシピ発見へ; HOME's researches) -> ヒント must not pick a recipe for the player (CHOOSE_RESEARCH); the way to the Dex's anonymous
 * Research cards works; choosing one there starts its research and shows its Hint. Chromium 390×844 / 360×800.
 * HV_SCREENSHOT_DIR (optional) writes the Human Verification screenshots.
 *
 * Phase 5 (Q11 wave 2, E5): the shop model. The save is the Vitest scene (`shopCohortScene` of the onion cohort -- the same
 * three entries as legacy step 12 -- with the old Pitz facts on pizza-portuguesa kept as a saved record, K7), written by the
 * production commit path. Under the shop model a targetless Menu Development round with 2+ entries opens the mandatory Research
 * Target Picker (#900) instead of the CHOOSE_RESEARCH sheet: it picks nothing for the player, names no recipe, and the choice
 * there (or the Dex's anonymous Research card) starts that entry's research with its own research-point Hint board.
 */

const ONION = shopResearchCohorts().find((c) => c.unlockId === "onion")!;
// A Hint already bought on one entry (the legacy sticky trigger), kept as an old purchase record.
const SCENE = shopCohortScene(ONION);
const FACTS = { "pizza-portuguesa": ["ing:tomato-sauce", "h5:sauce"] };
const keysBefore = SCENE.discovered;
const CHOSEN = "？？？ピザ A（たまねぎ）";

async function open(page: Page) {
  await openShopScene(page, SCENE, { extra: { discoveryHintFacts: FACTS } });
}

async function expectNoOverflow(page: Page, where: string) {
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, vw: window.innerWidth }));
  expect(m.sw, `${where}: horizontal overflow`).toBeLessThanOrEqual(m.vw);
}

async function shot(page: Page, name: string) {
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (!dir) return;
  await page.screenshot({ path: `${dir}/${test.info().project.name.replace("iphone-", "")}-${name}.png` });
}

test("targetless + 3 entries + bought facts: the picker asks to choose; the choice then shows that entry's Hint", async ({ page }) => {
  await open(page);
  await startTargetlessFreeCook(page);
  const picker = page.getByTestId("research-target-picker");
  await expect(picker).toBeVisible();
  await shot(page, "after-01-choose-picker");
  await expect(picker).toHaveAttribute("data-mandatory", "true");
  await expect(picker.locator(".research-picker__card")).toHaveCount(3);
  await expect(picker.locator(".research-picker__card--selected")).toHaveCount(0); // nothing picked for the player
  await expect(page.getByTestId("dev-target-title")).toContainText("未選択"); // the card behind the picker names no target
  await expectNoOverflow(page, "picker");
  await expectNoUndiscoveredIdentity(page, keysBefore, "Research Target Picker");
  // No number but the research-point balance (no count, slot or price rides along).
  const pickerText = await picker.evaluate((el) => {
    const clone = el.cloneNode(true) as HTMLElement;
    clone.querySelectorAll(".research-picker__rp").forEach((n) => n.remove());
    return clone.textContent ?? "";
  });
  expect(pickerText).not.toMatch(/\d/);
  const choose = picker.getByRole("button", { name: `${CHOSEN}を研究する` });
  const box = await choose.boundingBox();
  const vp = page.viewportSize()!;
  expect(box!.y + box!.height, "choice inside the viewport").toBeLessThanOrEqual(vp.height);
  expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width);

  await choose.click();
  await expect(picker).toHaveCount(0);
  await page.waitForSelector(".pizza-stage");
  await expect(page.getByTestId("dev-target-title")).toContainText(CHOSEN);
  await page.getByTestId("dev-target-card").getByTestId("hint-button").click();
  await expect(page.getByTestId("shop-hint-board")).toBeVisible();
  await expectNoOverflow(page, "picked hint");
  await expectNoUndiscoveredIdentity(page, keysBefore, "picked Hint board");
  await shot(page, "after-02-chosen-hint");
});

test("the Dex's anonymous Research cards: choosing one starts its research with no picker", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: /ピザ図鑑/ }).click();
  await page.waitForSelector(".dex-overlay");
  const section = page.locator(".dex-overlay__research");
  await expect(section.locator(".dex-research-card")).toHaveCount(3);
  await section.scrollIntoViewIfNeeded();
  await expectNoOverflow(page, "dex research cards");
  await shot(page, "after-03-dex-research-cards");
  await section.getByRole("button", { name: `${CHOSEN}を研究する` }).click();
  await page.waitForSelector(".pizza-stage");
  await expect(page.getByTestId("research-target-picker")).toHaveCount(0);
  await expect(page.getByTestId("dev-target-title")).toContainText(CHOSEN);
  await expectNoUndiscoveredIdentity(page, keysBefore, "Dex-chosen research");
});
