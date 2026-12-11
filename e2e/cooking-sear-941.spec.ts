import { expect, test, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, cutThreeLines, paintSauceRing, startSalsicciaUnlocked, tapDoughPercent } from "./gestures";
import { base, SAVE_KEY } from "./support/familyTray";
import { pickResearchTargetIfPrompted, startTargetlessFreeCook } from "./support/startFreeCook";

/**
 * Cooking Sear (#941):
 * - (a) Whole-pizza bulk sear controls (slider + 5 stage buttons + re-adjustment) alongside long-press hold.
 * - (b) Visible stage badge & progress gauge (target window band in Guided salsiccia; neutral in Free Cooking).
 * - (c) Completion Gate for salsiccia (UNDERSEARED / OVERSEARED / PASS) + Discovery identity mismatch with
 *       cooking-method feedback clue in Free Cooking.
 */
const SHOT_DIR = process.env.HV_SHOT_DIR;
async function shot(page: Page, name: string) {
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/${test.info().project.name}-${name}.png` });
}

const SALSICCIA_OWNED = ["tomato-sauce", "mozzarella", "basil", "sausage"];

async function seedAndGoto(page: Page, save: object, path = "/") {
  await page.goto("icons/icon-16.png");
  await page.evaluate(
    ([k, v]) => {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem(k, v);
    },
    [SAVE_KEY, JSON.stringify(save)] as const,
  );
  await page.goto(path);
  await page.waitForSelector(".app-frame");
}

async function selectChip(page: Page, label: string) {
  const chip = page.locator(".ingredient-chip").filter({ hasText: label }).first();
  for (let i = 0; i < 10 && !(await chip.isVisible()); i += 1) {
    const nextPage = page.getByRole("button", { name: "次のページ" });
    if (!(await nextPage.isEnabled().catch(() => false))) break;
    await nextPage.click();
  }
  await chip.click();
}

async function buildSalsicciaToTopping(page: Page) {
  await completeDoughStep(page);
  await page.getByRole("button", { name: /次へ/ }).click(); // -> SAUCE
  await selectChip(page, "トマトソース");
  await paintSauceRing(page, 28, 12);
  await paintSauceRing(page, 16, 8);
  await page.getByRole("button", { name: /次へ/ }).click(); // -> CHEESE
  await selectChip(page, "モッツァレラ");
  await tapDoughPercent(page, 40, 44);
  await tapDoughPercent(page, 60, 56);
  await page.getByRole("button", { name: /次へ/ }).click(); // -> TOPPING
  await selectChip(page, "ソーセージ");
  await tapDoughPercent(page, 38, 46);
  await tapDoughPercent(page, 62, 48);
  await tapDoughPercent(page, 50, 62);
}

async function noOverflow(page: Page) {
  const m = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    iw: innerWidth,
    sh: document.documentElement.scrollHeight,
    ih: innerHeight,
  }));
  expect(m.sw).toBeLessThanOrEqual(m.iw);
  expect(m.sh).toBeLessThanOrEqual(m.ih);
}

test.describe("Issue #941: whole-pizza bulk sear controls & visible stages", () => {
  test("stage preset buttons, slider, progress gauge, and re-adjustment work with zero overflow", async ({ page }) => {
    await seedAndGoto(page, base(SALSICCIA_OWNED));
    await startTargetlessFreeCook(page);
    await page.waitForSelector(".pizza-stage");
    await pickResearchTargetIfPrompted(page);
    await buildSalsicciaToTopping(page);

    const pill = page.getByTestId("cooking-sear-pill");
    await expect(pill).toBeVisible();
    await expect(page.getByTestId("cooking-sear-pill-stage")).toHaveText("生");
    await shot(page, "01-free-topping-raw-pill");

    await pill.click();
    await expect(page.getByTestId("cooking-sear")).toBeVisible();
    // Free Cooking: neutral gauge only (Anti-Oracle: no target window band/hint)
    await expect(page.getByTestId("cooking-sear-gauge")).toBeVisible();
    await expect(page.getByTestId("cooking-sear-target-band")).toHaveCount(0);
    await expect(page.getByTestId("cooking-sear-slider")).toBeVisible();
    await expect(page.getByTestId("cooking-sear-hold")).toBeVisible();
    await noOverflow(page);
    await shot(page, "02-free-sear-open-raw");

    // Pick こんがり via stage button and apply
    await page.getByTestId("cooking-sear-stage-golden").click();
    await expect(page.getByTestId("cooking-sear-stage")).toHaveText("こんがり");
    await expect(page.getByTestId("cooking-sear-gauge")).toHaveAttribute("aria-valuenow", "50");
    await shot(page, "03-free-sear-golden-preview");

    await page.getByTestId("cooking-sear-apply").click();
    await expect(page.getByTestId("cooking-sear")).toHaveCount(0);
    await expect(page.getByTestId("cooking-sear-done")).toBeVisible();
    await expect(page.getByTestId("cooking-sear-done-stage")).toHaveText("こんがり");
    await shot(page, "04-free-topping-seared-golden");

    // Re-open to adjust via slider to しっかり (75%)
    await page.getByTestId("cooking-sear-done").click();
    await expect(page.getByTestId("cooking-sear")).toBeVisible();
    await page.getByTestId("cooking-sear-slider").fill("75");
    await expect(page.getByTestId("cooking-sear-stage")).toHaveText("しっかり");
    await page.getByTestId("cooking-sear-apply").click();
    await expect(page.getByTestId("cooking-sear-done-stage")).toHaveText("しっかり");
  });
});

/*
 * Issue #394 (Owner decision 2026-12-10, following the 2026-12-08 record and the G-5 split of #1067): the original `:118` (two
 * Free Cooking bakes in one 30s test) and `:157` (three Guided bakes in one 60s test) used most of their budget on slow WebKit
 * runners. Each step already started from its own seed (`seedAndGoto` clears storage; `startSalsicciaUnlocked` re-seeds the same
 * save and reloads), so each is now its own test with one bake. Steps, inputs, assertions, screenshots and timeouts are
 * unchanged: `:118`'s steps keep the default timeout, `:157`'s keep `test.setTimeout(60_000)`.
 */
const FREE_SALSICCIA_SAVE = {
  ...base(SALSICCIA_OWNED),
  dex: [{ recipeId: "margherita", discovered: true, bestScore: 85, bestStars: 4, timesMade: 1 }],
};

test.describe("Issue #941: Discovery identity mismatch & cooking-method feedback", () => {
  test("unseared salsiccia in Free Cooking becomes ORIGINAL with the L1 cooking-method clue (research target)", async ({ page }) => {
    // 1) Unseared -> ORIGINAL + cooking-method clue
    await seedAndGoto(page, FREE_SALSICCIA_SAVE);
    await startTargetlessFreeCook(page);
    await page.waitForSelector(".pizza-stage");
    await pickResearchTargetIfPrompted(page);
    await buildSalsicciaToTopping(page);
    await bakeToTarget(page, { start: 58, end: 78 });
    // Issue #944 Phase 3 (Contract 2.2 §16, Owner F-6 2026-12-10): this save researches salsiccia, so the exact ingredients cooked
    // unseared show the L1 line ("the ingredients match, the way of cooking differs") in the one shortcut slot, and the player-only
    // sear notice steps aside (design §3.5). Without a research target -- or researching another recipe -- the notice is unchanged
    // (src/state/searNotice.ts; trialFeedback944.phase1a.test.tsx pins both). Restoring the notice under L1 is a one-line
    // change in ResultPanel.tsx (`!howLayer &&`).
    await expect(page.locator(".result-panel--original")).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId("result-how-layer")).toContainText("作り方");
    await expect(page.getByTestId("sear-trial-notice")).toHaveCount(0);
    await shot(page, "05-free-unseared-original-clue");
  });

  test("seared (こんがり) salsiccia in Free Cooking discovers salsiccia", async ({ page }) => {
    // 2) Seared to こんがり -> discovers サルシッチャ
    await seedAndGoto(page, FREE_SALSICCIA_SAVE);
    await startTargetlessFreeCook(page);
    await page.waitForSelector(".pizza-stage");
    await pickResearchTargetIfPrompted(page);
    await buildSalsicciaToTopping(page);
    await page.getByTestId("cooking-sear-pill").click();
    await page.getByTestId("cooking-sear-stage-golden").click();
    await page.getByTestId("cooking-sear-apply").click();
    await expect(page.getByTestId("cooking-sear-done-stage")).toHaveText("こんがり");
    await bakeToTarget(page, { start: 58, end: 78 });
    // Free Cook matched salsiccia may proceed through CUT -> RESULT
    if (await page.locator(".pizza-stage--cut").isVisible().catch(() => false)) {
      await cutThreeLines(page);
      await page.getByRole("button", { name: /完成|提供|カット完了/ }).click();
    }
    await expect(page.locator(".result-panel")).toContainText("サルシッチャ", { timeout: 10_000 });
    await shot(page, "06-free-seared-discovered-salsiccia");
  });
});

test.describe("Issue #941: Guided salsiccia completion gate & target window", () => {
  const startGuidedSalsiccia = async (page: Page) => {
    await startSalsicciaUnlocked(page);
    await buildSalsicciaToTopping(page);
  };

  const finishCutIfPresent = async (page: Page) => {
    const cutDone = page.getByRole("button", { name: /切り終わる/ });
    if (await cutDone.isVisible().catch(() => false)) {
      await cutThreeLines(page);
      await cutDone.click();
    }
  };

  test("Guided salsiccia: unseared fails UNDERSEARED", async ({ page }) => {
    test.setTimeout(60_000);
    // 1) Unseared -> FAILED UNDERSEARED
    await startGuidedSalsiccia(page);
    await bakeToTarget(page, { start: 62, end: 82 });
    await finishCutIfPresent(page);
    await expect(page.locator(".result-panel__failed-reason")).toContainText("ソーセージの炙りが足りません", { timeout: 10_000 });
    await shot(page, "07-guided-unseared-failed");
  });

  test("Guided salsiccia: charred fails OVERSEARED", async ({ page }) => {
    test.setTimeout(60_000);
    // 2) Charred (まっくろ) -> FAILED OVERSEARED
    await startGuidedSalsiccia(page);
    await page.getByTestId("cooking-sear-pill").click();
    await page.getByTestId("cooking-sear-stage-charred").click();
    await page.getByTestId("cooking-sear-apply").click();
    await expect(page.getByTestId("cooking-sear-done-stage")).toHaveText("まっくろ");
    await bakeToTarget(page, { start: 62, end: 82 });
    await finishCutIfPresent(page);
    await expect(page.locator(".result-panel__failed-reason")).toContainText("ソーセージが焦げすぎて提供できません", { timeout: 10_000 });
    await shot(page, "08-guided-overseared-failed");
  });

  test("Guided salsiccia shows target window band; golden passes", async ({ page }) => {
    test.setTimeout(60_000);
    // 3) Guided target band visible + seared こんがり -> PASS
    await startGuidedSalsiccia(page);
    await page.getByTestId("cooking-sear-pill").click();
    await expect(page.getByTestId("cooking-sear-target-band")).toBeVisible();
    await expect(page.getByTestId("cooking-sear-target-hint")).toContainText("目標：こんがり〜しっかり");
    await shot(page, "09-guided-sear-target-band");
    await page.getByTestId("cooking-sear-stage-golden").click();
    await page.getByTestId("cooking-sear-apply").click();
    await bakeToTarget(page, { start: 62, end: 82 });
    await finishCutIfPresent(page);
    await expect(page.locator(".result-panel--failed")).toHaveCount(0);
    await expect(page.locator(".result-panel")).toContainText("サルシッチャ", { timeout: 10_000 });
    await shot(page, "10-guided-seared-pass");
  });
});
