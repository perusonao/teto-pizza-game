import { test, expect, type Page } from "@playwright/test";
import { RECIPES } from "../src/data/recipes";
import { expectNoUndiscoveredIdentity } from "./support/antiSpoiler";
import { startTargetlessFreeCook } from "./support/startFreeCook";
import { openShopScene, SHOP_SAVE_KEY } from "./support/shopResearchSave";
import { shopCohortScene, shopResearchCohorts, shopResearchScene } from "../src/logic/testSupport/shopResearchScene";

/**
 * Discovery 3.0 #346 S3: Research Entry -> 「このピザを研究する」 -> Free Cooking research context -> Hint.
 * Chromium 390×844 / 360×800 (the two iphone projects). Checked at each state: no horizontal overflow,
 * the research context and the Hint CTA inside the viewport, no hidden recipe identity in the DOM.
 * HV_SCREENSHOT_DIR (optional) writes the Human Verification screenshots.
 *
 * Phase 5 (Q11 wave 2, E5): the shop model. The saves are the Vitest scenes -- pesto-pollo as the lone entry
 * (`shopResearchScene`, the legacy step 25 with calabresa / aussie / chilean-napolitana / grandma-pizza found) and the onion
 * cohort (`shopCohortScene`, the legacy step 12). The Hint is the research-point board (data-hint-ladder="shop", K7), bought
 * with research points, and a targetless round with 2+ entries opens the Research Target Picker (#900).
 */

const SAVE_KEY = SHOP_SAVE_KEY;
const POLLO = shopResearchScene("pesto-pollo");
const ONION = shopCohortScene(shopResearchCohorts().find((c) => c.unlockId === "onion")!);
const WITH_POINTS = { shopProgress: { researchPointsEarned: 10 } };

async function openDex(page: Page) {
  await page.getByRole("button", { name: /ピザ図鑑/ }).click();
  await page.waitForSelector(".dex-overlay");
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

test("A. single entry (pesto-pollo): select -> research context -> Hint opens on it and buys a rung", async ({ page }) => {
  const discovered = POLLO.discovered;
  await openShopScene(page, POLLO, WITH_POINTS);
  await openDex(page);
  const section = page.locator(".dex-overlay__research");
  await expect(section.locator(".dex-research-card")).toHaveCount(1);
  await section.scrollIntoViewIfNeeded();
  await expect(section.locator(".dex-research-card h3")).toHaveText("？？？ピザ（チキン）");
  await expect(section).toContainText("チキンを使う");
  await expect(section.locator('[data-research-known-check] [data-ui-icon="check"]')).toHaveCount(1);
  await expectNoOverflow(page, "dex");
  await shot(page, "01-dex-research-card");
  await section.getByRole("button", { name: /^？？？ピザ（[^（）]+）を研究する$/ }).click();

  // cooking: no Research card above the pizza (Owner decision #401 HV); the research context leads the Hint sheet
  await page.waitForSelector(".pizza-stage");
  await expect(page.getByTestId("research-context")).toHaveCount(0);
  await expectNoOverflow(page, "cooking");
  await expectNoUndiscoveredIdentity(page, discovered, "cooking context");
  await page.locator(".prepare-bake-bar").getByTestId("hint-button").click();
  const lead = page.getByRole("dialog", { name: /ヒント/ });
  const ctx = lead.locator("[data-hint-research]");
  const known = lead.locator("[data-hint-research-details]");
  await expect(ctx).toContainText("研究中");
  await expect(ctx).toContainText("？？？ピザ");
  await expect(known).toContainText("チキンを使う");
  await expect(known).not.toContainText("✓");
  await expect(known.locator('[data-hint-known-check] [data-ui-icon="check"]')).toHaveCount(1);
  await expect(ctx).not.toContainText(/全部で|残り|あと|No\./);
  await expect(known).not.toContainText(/残り|あと|No\./);
  await expectNoUndiscoveredIdentity(page, discovered, "hint lead");
  await shot(page, "02-cooking-research-context");
  await lead.getByRole("button", { name: "閉じる" }).click();

  // Hint: the explicit Research Target is the subject; the research-point board buys a hint
  await page.locator(".prepare-bake-bar").getByTestId("hint-button").click();
  const dialog = page.getByRole("dialog", { name: /ヒント/ });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute("data-hint-ladder", "shop");
  await expectNoOverflow(page, "hint sheet");
  await expectNoUndiscoveredIdentity(page, discovered, "hint sheet");
  await shot(page, "03-hint-sheet");
  const board = dialog.getByTestId("shop-hint-board");
  await board.getByRole("button", { name: /ソースを見る/ }).click();
  await expect(board.locator('[data-shop-hint-row="SAUCE"]')).toContainText("ジェノベーゼソース");
  await expectNoUndiscoveredIdentity(page, discovered, "after purchase");
});

test("B. Step 12 multiple: pick B -> only it is the Hint subject, the other stays anonymous", async ({ page }) => {
  const discovered = ONION.discovered;
  await openShopScene(page, ONION);
  await openDex(page);
  const section = page.locator(".dex-overlay__research");
  await section.scrollIntoViewIfNeeded();
  const titles = await section.locator(".dex-research-card h3").allTextContents();
  expect(titles.slice(0, 2)).toEqual(["？？？ピザ A（たまねぎ）", "？？？ピザ B（たまねぎ）"]);
  const ctas = section.locator("button");
  await expect(ctas).toHaveCount(titles.length);
  // no hidden name / id in the section DOM or its aria labels
  const html = await section.evaluate((e) => e.outerHTML);
  for (const r of RECIPES.filter((x) => !discovered.includes(x.id))) {
    expect(html).not.toContain(r.nameJa);
    expect(html).not.toContain(`"${r.id}"`);
  }
  await expectNoOverflow(page, "dex multi");
  await shot(page, "04-dex-multi");
  await section.getByRole("button", { name: "？？？ピザ B（たまねぎ）を研究する" }).click();
  await page.waitForSelector(".pizza-stage");
  await expect(page.getByTestId("research-context")).toHaveCount(0);
  await expectNoOverflow(page, "cooking multi");
  await shot(page, "05-cooking-multi");
  await page.locator(".prepare-bake-bar").getByTestId("hint-button").click();
  const dialog = page.getByRole("dialog", { name: /ヒント/ });
  await expect(dialog.locator("[data-hint-research]")).toContainText("？？？ピザ B（たまねぎ）");
  await expect(dialog.locator("[data-hint-research]")).not.toContainText("？？？ピザ A（たまねぎ）");
  await expect(dialog).toHaveAttribute("data-hint-ladder", "shop");
  await expectNoUndiscoveredIdentity(page, discovered, "hint sheet multi");
  await expectNoOverflow(page, "hint multi");
  await shot(page, "06-hint-multi");
});

test("D. no Research Target (2+ entries): Menu Development asks to choose a research target (#353 / #900; no target, no research context)", async ({ page }) => {
  await openShopScene(page, ONION);
  await startTargetlessFreeCook(page);
  const picker = page.getByTestId("research-target-picker");
  await expect(picker).toBeVisible();
  await expect(picker).toHaveAttribute("data-mandatory", "true");
  await expect(picker.locator(".research-picker__card--selected")).toHaveCount(0);
  await expect(page.getByTestId("dev-target-title")).toContainText("未選択");
  await expect(page.getByTestId("research-context")).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: /ヒント/ })).toHaveCount(0);
});

test("E. a bought hint survives a reload and shows on the research card (the shop's reveal record)", async ({ page }) => {
  await openShopScene(page, POLLO, WITH_POINTS);
  await openDex(page);
  await page.locator(".dex-overlay__research").getByRole("button", { name: /^？？？ピザ（[^（）]+）を研究する$/ }).click();
  await page.waitForSelector(".pizza-stage");
  await page.locator(".prepare-bake-bar").getByTestId("hint-button").click();
  const dialog = page.getByRole("dialog", { name: /ヒント/ });
  await dialog.getByTestId("shop-hint-board").getByRole("button", { name: /ソースを見る/ }).click(); // SAUCE
  await expect(dialog.getByTestId("shop-hint-board").locator('[data-shop-hint-row="SAUCE"]')).toContainText("ジェノベーゼソース");
  await page.reload();
  await page.waitForSelector(".app-frame");
  await openDex(page);
  const card = page.locator(".dex-overlay__research .dex-research-card");
  await expect(card).toContainText("チキンを使う");
  await expect(card.locator('[data-research-known-check] [data-ui-icon="check"]')).toHaveCount(1);
  await expect(card).toContainText("ジェノベーゼソース");
  const stored = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), SAVE_KEY);
  expect(stored.shopProgress.hintRevealsByRecipe).toEqual({ "pesto-pollo": ["sauce"] });
  expect(JSON.stringify(stored)).not.toMatch(/researchTarget/);
});
