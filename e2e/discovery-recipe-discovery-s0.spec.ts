import { expectFreeNote, freeNoteText } from "./support/hintNote";
import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, paintSauceRing, tapDoughPercent } from "./gestures";
import { expectNoUndiscoveredIdentity } from "./support/antiSpoiler";
import { startTargetlessFreeCook } from "./support/startFreeCook";
import { shopResearchScene } from "../src/logic/testSupport/shopResearchScene";
import { openShopScene } from "./support/shopResearchSave";

/**
 * Discovery 3.0 #346 S0: player-facing 「レシピ発見」. HOME -> レシピ発見 (no Research Target) -> cooking -> ORIGINAL RESULT, on a
 * fresh save (lead CTA + supporting line) and on the Dex 25 ladder save. Chromium 390×844 and 360×800: no horizontal overflow,
 * every CTA inside the viewport, no 「フリー」 wording, no near/far / correctness wording, no hidden recipe identity.
 * HV_SCREENSHOT_DIR (optional) writes the Human Verification screenshots.
 *
 * Phase 5 (Q11 wave 2, E5): the shop model, where the player-facing door is HOME's 「メニュー開発」. A round with no Research Target
 * exists only when nothing is left to research (with an entry the picker is mandatory, #900), so the save is the Vitest scene
 * `shopResearchScene("pesto-pollo")` with pesto-pollo developed as well: every open-stage recipe is on the menu, chicken is owned.
 */

const FREE_BAKE = { start: 58, end: 78 };
const POLLO = shopResearchScene("pesto-pollo");
const SCENE = { ...POLLO, discovered: [...POLLO.discovered, "pesto-pollo"] };
const discovered = SCENE.discovered;

// Wording the Research RESULT / Notebook must never use (recipe-attributed correctness, counts, distance, near/far).
const ORACLE = /一致しません|不一致|正解|不正解|✕|足りない|間違|残り|あと[0-9０-９]|おしい|かなり近|別の組み合わせ|新しく入荷|[0-9０-９]+\s*[/／]\s*[0-9０-９]+|[0-9０-９]+\s*[%％]/;
const bar = (page: Page) => page.locator(".prepare-bake-bar");

async function open(page: Page) {
  await openShopScene(page, SCENE, { stock: 30 });
}

async function shot(page: Page, name: string) {
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (!dir) return;
  await page.screenshot({ path: `${dir}/${test.info().project.name.replace("iphone-", "")}-${name}.png` });
}

async function expectNoOverflow(page: Page, where: string) {
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, vw: window.innerWidth }));
  expect(m.sw, `${where}: horizontal overflow`).toBeLessThanOrEqual(m.vw);
}

async function expectInViewport(page: Page, locator: ReturnType<Page["locator"]>, where: string) {
  await locator.scrollIntoViewIfNeeded();
  const box = (await locator.boundingBox())!;
  const vp = page.viewportSize()!;
  expect(box.x, `${where}: left`).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, `${where}: right`).toBeLessThanOrEqual(vp.width);
  expect(box.y + box.height, `${where}: bottom`).toBeLessThanOrEqual(vp.height);
}

async function pickChip(page: Page, name: RegExp) {
  const chip = page.locator(".ingredient-chip").filter({ hasText: name }).first();
  const next = page.getByRole("button", { name: "次のページ" });
  for (let i = 0; i < 6 && !(await chip.isVisible()); i += 1) {
    if (!(await next.isEnabled().catch(() => false))) break;
    await next.click();
  }
  await chip.click();
}

/** Dough -> tomato sauce -> no cheese -> a lone chicken pair -> bake: a pizza no recipe has. Ends on its RESULT. */
async function cookOriginalFromPrepare(page: Page) {
  await page.waitForSelector(".pizza-stage");
  await completeDoughStep(page);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  await page.locator(".ingredient-chip").filter({ hasText: /トマトソース/ }).first().click();
  await paintSauceRing(page, 25, 16);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  await bar(page).getByRole("button", { name: /次へ/ }).click(); // no cheese
  await pickChip(page, /チキン/);
  await tapDoughPercent(page, 40, 50);
  await tapDoughPercent(page, 60, 50);
  await bakeToTarget(page, FREE_BAKE);
  await page.waitForSelector(".result-panel");
}


const OLD_WORDING = /フリークッキング|フリープレイ|オリジナルピザ完成|おしい|あと少し|かなり近|別の組み合わせ/;

test("fresh HOME: メニュー開発 is on HOME, inside the viewport, no overflow, no old wording", async ({ page }) => {
  await page.goto("icons/icon-16.png");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  // The shop model's HOME leads with 「注文を受ける」; the discovery door is 「メニュー開発」 (no supporting line under the shop HOME).
  await expect(page.getByRole("button", { name: /注文を受ける/ })).toBeVisible();
  const cta = page.getByRole("button", { name: "メニュー開発", exact: true });
  await expect(cta).toBeVisible();
  await expectInViewport(page, cta, "HOME メニュー開発");
  await expectNoOverflow(page, "fresh HOME");
  expect(await page.locator("body").innerText()).not.toMatch(OLD_WORDING);
  await shot(page, "s0-01-home-fresh");
});

test("HOME -> メニュー開発 -> cooking -> ORIGINAL RESULT (no Research Target)", async ({ page }) => {
  test.setTimeout(300_000);
  await open(page);
  const cta = page.getByRole("button", { name: "メニュー開発", exact: true });
  await expect(cta).toBeVisible();
  await expectNoOverflow(page, "HOME");
  expect(await page.locator("body").innerText()).not.toMatch(OLD_WORDING);
  await shot(page, "s0-02-home");
  await startTargetlessFreeCook(page); // #373: HOME 「レシピ発見」 researches when an entry is cookable; Pizza Select's is the targetless door
  await page.waitForSelector(".pizza-stage");
  await expectFreeNote(page, "メニュー開発の試作"); // no card above the pizza; the note is the Hint sheet's first block
  expect(await freeNoteText(page)).not.toMatch(OLD_WORDING);
  await expectNoOverflow(page, "cooking");
  await shot(page, "s0-03-cooking");
  await cookOriginalFromPrepare(page);

  const result = page.locator(".result-panel--original");
  await expect(result).toBeVisible();
  await expect(result).toContainText("🧪 試作の結果");
  await expect(result).toContainText("まだ新しいレシピは見つかっていません");
  await expect(result.locator("[data-research-context]")).toHaveCount(0);
  await expect(page.locator(".result-near-miss__text")).toHaveCount(0);
  const text = await result.innerText();
  expect(text).not.toMatch(ORACLE);
  expect(text).not.toMatch(OLD_WORDING);
  await expectNoOverflow(page, "ORIGINAL RESULT");
  await expectNoUndiscoveredIdentity(page, discovered, "ORIGINAL RESULT");
  for (const name of ["もう一度試す", "レシピを選んで作る"]) {
    await expectInViewport(page, result.getByRole("button", { name }), `CTA ${name}`);
  }
  await shot(page, "s0-04-original-result");
});
