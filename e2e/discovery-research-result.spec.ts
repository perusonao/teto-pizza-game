import { expectResearchLead } from "./support/hintNote";
import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, paintSauceRing, tapDoughPercent } from "./gestures";
import { expectNoUndiscoveredIdentity } from "./support/antiSpoiler";
import { startTargetlessFreeCook } from "./support/startFreeCook";
import { shopResearchScene } from "../src/logic/testSupport/shopResearchScene";
import { openShopScene, SHOP_SAVE_KEY } from "./support/shopResearchSave";

/**
 * Discovery 3.0 #346 S4: the Research Recipe player loop around RESULT, played for real on the Dex 25 ladder save with
 * the non-credit calabresa closed (pesto-pollo is the single Research Entry):
 *   Dex card -> 研究する -> a trial that matches nothing -> Research ORIGINAL RESULT -> 📓 試作ノート -> back
 *   -> 💡 ヒント (the Research Target is the subject; a bought rung adds knowledge) -> another trial -> もう一度試す
 *   -> the same Research Target is still the subject.
 * Chromium 390×844 and 360×800 (the two iphone projects). Each state: no horizontal overflow, every CTA inside the
 * viewport, no oracle wording, no hidden recipe identity in the DOM.
 * HV_SCREENSHOT_DIR (optional) writes the Human Verification screenshots.
 *
 * Phase 5 (Q11 wave 2, E5): the shop model. The save is the Vitest scene `shopResearchScene("pesto-pollo")` with the same saved
 * exclusion row, and research points to spend: the Hint is the research-point board (K7), its purchase kept in
 * `shopProgress.hintRevealsByRecipe` (the Pitz-era `discoveryHintFacts` are not written).
 */

const SAVE_KEY = SHOP_SAVE_KEY;
const FREE_BAKE = { start: 58, end: 78 };
const SCENE = shopResearchScene("pesto-pollo");
const discovered = SCENE.discovered;

// Wording the Research RESULT / Notebook must never use (recipe-attributed correctness, counts, distance, near/far).
const ORACLE = /一致しません|不一致|正解|不正解|✕|足りない|間違|残り|あと[0-9０-９]|おしい|かなり近|別の組み合わせ|新しく入荷|[0-9０-９]+\s*[/／]\s*[0-9０-９]+|[0-9０-９]+\s*[%％]/;
const bar = (page: Page) => page.locator(".prepare-bake-bar");

async function open(page: Page) {
  await openShopScene(page, SCENE, {
    stock: 30,
    shopProgress: { researchPointsEarned: 10 },
    // Research Board (S4): a saved disclosed-NEGATIVE row, shown as ✗ above the attempt log.
    extra: { researchExclusions: { "pesto-pollo": ["egg"] } },
  });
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

async function startResearch(page: Page) {
  await open(page);

  // Dex -> the single Research Entry -> 研究する
  await page.getByRole("button", { name: /ピザ図鑑/ }).click();
  await page.waitForSelector(".dex-overlay");
  await page.locator(".dex-overlay__research").getByRole("button", { name: /^？？？ピザ（[^（）]+）を研究する$/ }).click();
  await expectResearchLead(page, "？？？ピザ");
}

/** Dough -> tomato sauce -> no cheese -> a lone chicken pair -> bake: a pizza no recipe has. Ends on its RESULT. */
async function cookResearchFromPrepare(page: Page, target = FREE_BAKE) {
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
  await bakeToTarget(page, target);
  await page.waitForSelector(".result-panel");
}

test("Research loop: ORIGINAL result -> Notebook -> Hint -> retry keeps the same Research Target", async ({ page }) => {
  test.setTimeout(420_000);
  await startResearch(page);
  await cookResearchFromPrepare(page);

  // A. Research ORIGINAL result
  const result = page.locator(".result-panel--original");
  await expect(result).toBeVisible();
  await expect(result).toContainText("試作の結果");
  await expect(result).toContainText("まだ新しいレシピは見つかっていません");
  await expect(result).toContainText("研究中 ？？？ピザ");
  expect(await result.innerText()).not.toMatch(ORACLE);
  await expectNoOverflow(page, "research ORIGINAL result");
  await expectNoUndiscoveredIdentity(page, discovered, "research ORIGINAL result");
  const retryCta = result.getByRole("button", { name: "もう一度試す" });
  const notebookCta = result.getByRole("button", { name: /試作ノート/ });
  const hintCta = result.getByRole("button", { name: /ヒント/ });
  for (const [name, cta] of [["retry", retryCta], ["notebook", notebookCta], ["hint", hintCta]] as const) {
    await expect(cta, name).toBeVisible();
    await expectInViewport(page, cta, `CTA ${name}`);
  }
  await shot(page, "01-research-original-result");

  // B. Trial Notebook: the player's own history only
  await notebookCta.click();
  const notebook = page.locator("[data-trial-notebook]");
  await expect(notebook).toBeVisible();
  await expect(notebook.locator("[data-trial-research]")).toContainText("いまの研究対象");
  await expect(notebook.locator("[data-trial-research]")).toContainText("？？？ピザ");
  // Research Board (S4): saved facts of the current target only, above the session attempt log
  const board = notebook.locator("[data-research-board]");
  await expect(board).toBeVisible();
  await expect(board).toContainText("これまでの試作で確定して、保存された情報");
  await expect(board.locator("[data-research-board-known]")).toContainText("チキン");
  await expect(board.locator("[data-research-board-excluded]")).toContainText("たまご");
  await expect(board.locator("[data-research-board-unsure]")).toHaveCount(0);
  expect(await board.innerText()).not.toMatch(/No\.|候補|残り|回目|テクニック|試作 #/);
  const boardBox = (await board.boundingBox())!;
  const firstEntryBox = (await notebook.locator("[data-trial-entry]").first().boundingBox())!;
  expect(boardBox.y + boardBox.height, "Board sits above the attempt log").toBeLessThanOrEqual(firstEntryBox.y);
  await expect(notebook.locator("[data-trial-entry]")).toHaveCount(1);
  await expect(notebook.locator("[data-trial-entry]")).toContainText("チキン");
  await expect(notebook.locator("[data-trial-entry]")).toContainText("トマトソース");
  expect(await notebook.innerText()).not.toMatch(ORACLE);
  await expectNoOverflow(page, "notebook");
  await expectNoUndiscoveredIdentity(page, discovered, "notebook");
  await shot(page, "02-notebook");
  await notebook.getByRole("button", { name: /結果にもどる/ }).click();
  await expect(notebook).toHaveCount(0);
  await expect(result).toBeVisible();

  // C. Hint from RESULT: a fresh round whose sheet is about the Research Target; a bought rung adds knowledge
  await hintCta.click();
  const dialog = page.getByRole("dialog", { name: /ヒント/ });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute("data-hint-ladder", "shop");
  await expectNoOverflow(page, "hint sheet");
  await expectNoUndiscoveredIdentity(page, discovered, "hint sheet");
  await shot(page, "03-hint-from-result");
  const hintBoard = dialog.getByTestId("shop-hint-board");
  await hintBoard.getByRole("button", { name: /ソースを見る/ }).click();
  await expect(hintBoard.locator('[data-shop-hint-row="SAUCE"]')).toContainText("ジェノベーゼソース");
  await expectNoUndiscoveredIdentity(page, discovered, "after purchase");
  const reveals = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}").shopProgress?.hintRevealsByRecipe ?? {}, SAVE_KEY);
  expect(reveals).toEqual({ "pesto-pollo": ["sauce"] });
  await dialog.getByRole("button", { name: "閉じる" }).click();

  // The round the Hint opened is still the Research Target's; another trial, then 「もう一度試す」
  await expectResearchLead(page, "？？？ピザ");
  await cookResearchFromPrepare(page);
  await expect(page.locator(".result-panel--original")).toContainText("研究中 ？？？ピザ");
  await expect(page.locator(".result-panel--original")).toContainText("まだ新しいレシピは見つかっていません");
  await page.locator(".result-panel--original").getByRole("button", { name: "もう一度試す" }).click();
  await page.waitForSelector(".pizza-stage");
  await expectResearchLead(page, "？？？ピザ");
  await expectNoOverflow(page, "retry");
  await expectNoUndiscoveredIdentity(page, discovered, "retry");
  await shot(page, "04-retry-same-target");

  // J. reload: the Hint knowledge stays, the entry is re-derived, the Research Target is not restored
  await page.reload();
  await page.waitForSelector(".app-frame");
  const after = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}"), SAVE_KEY);
  expect(JSON.stringify(after)).not.toMatch(/researchTarget/);
  expect(after.shopProgress.hintRevealsByRecipe).toEqual({ "pesto-pollo": ["sauce"] });
  await page.getByRole("button", { name: /ピザ図鑑/ }).click();
  await page.waitForSelector(".dex-overlay");
  await expect(page.locator(".dex-overlay__research .dex-research-card")).toHaveCount(1);
  await page.getByRole("button", { name: "閉じる", exact: true }).click();
  await startTargetlessFreeCook(page);
  await page.waitForSelector(".pizza-stage");
  await expect(page.getByTestId("research-context")).toHaveCount(0);
});

for (const [outcome, target] of [["original", FREE_BAKE], ["failed", { start: 94, end: 98 }]] as const) {
  test(`#766: research ${outcome} hint clears the fixed actions before scrolling`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 664 });
    await startResearch(page);
    await cookResearchFromPrepare(page, target);
    const panel = page.locator(`.result-panel--${outcome}`);
    await expect(panel.getByTestId("research-rows")).toBeVisible();
    const hint = panel.getByRole("button", { name: /ヒント/ });
    await expect(hint).toBeVisible();
    const actions = panel.locator(".result-panel__actions");
    await expect(actions.getByRole("button")).toHaveCount(3);

    for (const [width, height] of [[390, 664], [375, 667], [360, 640], [390, 844], [375, 812], [360, 800]]) {
      await page.setViewportSize({ width, height });
      const box = await hint.boundingBox();
      const barBox = await actions.boundingBox();
      const label = `${width}x${height}`;
      if (height === 664) {
        await shot(page, `research-${outcome}-390x664`);
      }
      // Check the full vertical tap area without Playwright scrolling the hint into view.
      const blockedRows = await hint.evaluate((button) => {
        const { left, width, top, height } = button.getBoundingClientRect();
        const blocked: number[] = [];
        for (let y = 0.5; y < height; y++) {
          if (!button.contains(document.elementFromPoint(left + width / 2, top + y))) blocked.push(y);
        }
        return blocked;
      });
      expect(blockedRows, label).toEqual([]);
      expect(box!.y, label).toBeGreaterThanOrEqual(0);
      expect(box!.y + box!.height, label).toBeLessThanOrEqual(barBox!.y);
      expect(barBox!.y + barBox!.height, label).toBeCloseTo(height, 0);
      expect(await page.locator(".game-screen").evaluate((screen) => [
        screen.scrollTop, screen.scrollWidth - screen.clientWidth,
        document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight,
      ]), label).toEqual([0, 0, 0, 0]);
    }
  });
}
