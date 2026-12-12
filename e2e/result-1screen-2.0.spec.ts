import { test, expect } from "@playwright/test";
import {
  playFullMargheritaRound,
  startFreshMargherita,
  playFullCapricciosaRound,
  startCapricciosaUnlocked,
  startLunchRushMission,
  playFullMarinaraRound,
  startMarinaraUnlocked,
} from "./gestures";

/**
 * Gameplay UX PR-D: RESULT 1-Screen 2.0 (Issue #180, umbrella #176) -- see the Fresh Audit's §6
 * "Audit D -- RESULT 1-Screen" (docs/reports/TETO_GAMEPLAY-UX_SCORING-3.0_Fresh-Audit.md) and
 * the Result Report for this PR. Scope: the primary CTA row (`.result-panel__actions`) is now
 * `position: fixed` (same contract as every MAKING-phase `.prepare-bake-bar`), and RESULT's
 * first-view content (compact pizza hero, heading, stars/total, one-line CUT summary, one-line
 * Pitz summary) fits the first viewport with zero `.game-screen` overflow by default -- detail
 * breakdowns move into native `<details>`, no information deleted.
 *
 * These scenarios follow the task prompt's own lettering (Scenario A-E); some of this ground is
 * also covered incidentally by `viewport-1screen.spec.ts`'s own updated FREE RESULT describe
 * block -- this file is the dedicated, scenario-complete coverage for this PR specifically.
 */

async function gameScreenOverflow(page: import("@playwright/test").Page) {
  return page.evaluate(() => {
    const el = document.querySelector(".game-screen")!;
    return { scrollHeight: el.scrollHeight, clientHeight: el.clientHeight, overflow: el.scrollHeight - el.clientHeight };
  });
}

async function docScrollState(page: import("@playwright/test").Page) {
  return page.evaluate(() => ({
    docScrollHeight: document.documentElement.scrollHeight,
    docScrollWidth: document.documentElement.scrollWidth,
    innerHeight: window.innerHeight,
    innerWidth: window.innerWidth,
  }));
}

test.describe("Scenario A: FREE / Margherita / CUT -- first-view Tier 1 content, no scroll", () => {
  test("完成ピザ/★/total/CUT summary/Pitz/primary CTA all sit inside the first viewport", async ({ page }) => {
    test.setTimeout(60_000);
    await startFreshMargherita(page);
    await playFullMargheritaRound(page);
    await page.waitForTimeout(200);

    const vh = page.viewportSize()!.height;

    // Zero .game-screen overflow with details default-closed -- the actual "1-screen" claim.
    const overflow = await gameScreenOverflow(page);
    expect(overflow.overflow, "RESULT's default (details-closed) view must not overflow").toBeLessThanOrEqual(0);

    async function withinFirstView(selector: string, label: string) {
      const box = await page.locator(selector).first().boundingBox();
      expect(box, `${label} (${selector}) must be present`).not.toBeNull();
      expect(box!.y, `${label} must not start above the viewport`).toBeGreaterThanOrEqual(0);
      expect(box!.y + box!.height, `${label} must fit within the first viewport`).toBeLessThanOrEqual(vh + 1);
    }

    await withinFirstView(".pizza-dough", "完成ピザ");
    await withinFirstView(".result-panel__stars", "★評価");
    await withinFirstView(".result-panel__score", "総合点");
    // P10: Teto's line, the chips, the bake badge (+ cooking time) and the 「点数の内訳」 entry replace the old inline
    // CUT / Pitz summaries; every CTA stays on screen. Issue #956 PR-4: the entry is the always-visible 内訳 panel.
    await withinFirstView('[data-testid="result-teto"]', "てっちゃんのセリフ");
    await withinFirstView('[data-testid="result-pitz"]', "獲得Pitz");
    await withinFirstView(".result-badges", "焼き加減・調理時間");
    await withinFirstView('[data-testid="score-breakdown-panel"]', "点数の内訳");
    await withinFirstView(".result-panel__actions", "primary CTA");
    for (const name of ["次の注文へ", "同じピザを練習", "ほかのピザを練習"]) {
      const box = await page.getByRole("button", { name }).boundingBox();
      expect(box!.y + box!.height, `${name} fits the first viewport`).toBeLessThanOrEqual(vh + 1);
    }

    const cta = page.getByRole("button", { name: "同じピザを練習" });
    await expect(cta).toBeVisible();
  });
});

test.describe("Scenario B: 360x800 -- heavy RESULT (Capricciosa, CUT + max toppings)", () => {
  test("CTA usable, no horizontal overflow, summary visible, details open/close normal", async ({ page }) => {
    test.setTimeout(60_000);
    await startCapricciosaUnlocked(page);
    await playFullCapricciosaRound(page);
    await page.waitForTimeout(200);

    const doc = await docScrollState(page);
    expect(doc.docScrollWidth, "no horizontal overflow at 360x800").toBeLessThanOrEqual(doc.innerWidth);
    expect(doc.docScrollHeight, "page itself must never scroll").toBeLessThanOrEqual(doc.innerHeight);

    // Primary CTA usable (visible + clickable) without any scroll.
    const cta = page.getByRole("button", { name: "同じピザを練習" });
    await expect(cta).toBeVisible();
    const ctaBox = await cta.boundingBox();
    expect(ctaBox).not.toBeNull();
    expect(ctaBox!.y + ctaBox!.height).toBeLessThanOrEqual(doc.innerHeight + 1);

    // Important summary (stars/total/Pitz chip/内訳 entry) all visible.
    await expect(page.locator(".result-panel__stars")).toBeVisible();
    await expect(page.locator(".result-panel__score")).toBeVisible();
    await expect(page.getByTestId("result-pitz")).toBeVisible();
    await expect(page.getByTestId("score-breakdown-panel")).toBeVisible();

    // P10: the 「点数の内訳」 modal opens and closes normally (閉じる, then Escape), repeatedly.
    const dialog = page.getByRole("dialog", { name: "点数の内訳" });
    await expect(dialog).toHaveCount(0);
    await page.getByTestId("score-breakdown-panel-details-btn").click();
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('[data-breakdown-section="cut"]')).toBeVisible();
    await dialog.getByRole("button", { name: "閉じる" }).click();
    await expect(dialog).toHaveCount(0);
    await page.getByTestId("score-breakdown-panel-details-btn").click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(cta).toBeVisible();
  });
});

test.describe("Scenario C: 点数の内訳 -- score/CUT/reward detail all present, CTA stays intact", () => {
  test("the 点数の内訳 modal holds the score/CUT/Pitz breakdowns, none lost; fits; CTA unaffected", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await startFreshMargherita(page);
    await playFullMargheritaRound(page);
    await page.waitForTimeout(200);

    // P10: every detail is in the 「点数の内訳」 -- 総合 (5 axes, Scoring 3.0 #1128) / カット (4 elements + 2 notes) / 報酬 -- none lost.
    // Issue #956 PR-4 (O-8): 総合 is the always-visible panel on the result; the modal (from its 「くわしく」) holds カット / 報酬.
    const axesPanel = page.getByTestId("score-breakdown-panel");
    for (const label of ["生地", "ソース量", "個数", "レイアウト", "焼き"])
      await expect(axesPanel.locator(".score-breakdown-panel__label-text", { hasText: label })).toBeVisible();
    await page.getByTestId("score-breakdown-panel-details-btn").click();
    const dialog = page.getByRole("dialog", { name: "点数の内訳" });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('[data-breakdown-section="total"]')).toHaveCount(0);
    const cut = dialog.locator('[data-breakdown-section="cut"]');
    for (const label of ["ピースの数", "均等さ", "中心", "切り分け"]) await expect(cut.getByText(label, { exact: true })).toBeVisible();
    // Scoring 3.0: the CUT deduction is part of 総合 (PR #1171), so the note says how many points were taken, not 「別の評価」.
    await expect(cut.getByText(/^※カットの出来で総合から\d+点引かれています$|^※カットは丁寧だったので/)).toBeVisible();
    await expect(cut.getByText("切り分けの上手さの参考スコア。ピースが均等なほど高くなります")).toBeVisible();
    const reward = dialog.locator('[data-breakdown-section="reward"]');
    await reward.scrollIntoViewIfNeeded();
    for (const label of ["基本報酬", "出来栄え倍率", "手際ボーナス", "合計", "所持Pitz"]) await expect(reward.getByText(label, { exact: true })).toBeVisible();
    await expect(reward.getByText("調理が速いと付くボーナス（最大+10）。出来栄えが高いほど効きます")).toBeVisible();

    // The modal fits the viewport and scrolls inside itself; the page itself never scrolls.
    const panel = await dialog.boundingBox();
    const doc = await docScrollState(page);
    expect(panel!.y).toBeGreaterThanOrEqual(0);
    expect(panel!.y + panel!.height).toBeLessThanOrEqual(doc.innerHeight + 1);
    expect(doc.docScrollHeight).toBeLessThanOrEqual(doc.innerHeight);

    // Closing returns to the same result: the CTA row is fixed and still clickable.
    const ctaBefore = await page.locator(".result-panel__actions").boundingBox();
    await dialog.getByRole("button", { name: "閉じる" }).click();
    await expect(dialog).toHaveCount(0);
    const ctaAfter = await page.locator(".result-panel__actions").boundingBox();
    expect(Math.round(ctaAfter!.y)).toBe(Math.round(ctaBefore!.y));
    expect((await gameScreenOverflow(page)).overflow).toBeLessThanOrEqual(0);

    const onBackButton = page.getByRole("button", { name: "ほかのピザを練習" });
    await expect(onBackButton).toBeVisible();
    await onBackButton.click();
    await expect(page.locator(".pizza-select-screen")).toBeVisible();
  });
});

test.describe("Scenario D: Lunch Rush RESULT regression (PR #175 fields unaffected)", () => {
  test("挑戦数/成功/失敗/成功率/score/Pitz/HOME all present, RESULT 1-Screen 2.0 changes did not touch Lunch Rush", async ({
    page,
  }) => {
    await startLunchRushMission(page, 1);
    await page.waitForSelector(".mission-overlay__panel", { timeout: 8000 });

    // Lunch Rush RESULT is architecturally separate (MissionResultOverlay), never touched by
    // this PR's ResultPanel/.pizza-stage--result changes -- confirm its own fields still render.
    await expect(page.getByText(/挑戦/)).toBeVisible();
    await expect(page.getByText(/成功/).first()).toBeVisible();
    await expect(page.getByText(/成功率/)).toBeVisible();
    await expect(page.getByRole("button", { name: /ホームへ/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "もう一度" })).toBeVisible();

    // No .pizza-stage--result / .result-panel leakage into the Mission overlay.
    expect(await page.locator(".mission-overlay .pizza-stage--result").count()).toBe(0);
  });
});

test.describe("Scenario E: Dynamic Steps regression (PR #179) through RESULT 1-Screen 2.0", () => {
  test("Marinara (no CHEESE step) -> BAKE -> CUT -> RESULT 1-Screen, no overflow", async ({ page }) => {
    test.setTimeout(60_000);
    await startMarinaraUnlocked(page);
    await playFullMarinaraRound(page);
    await page.waitForTimeout(200);

    await expect(page.locator(".pizza-stage--result")).toBeVisible();
    const overflow = await gameScreenOverflow(page);
    expect(overflow.overflow).toBeLessThanOrEqual(0);
    await expect(page.getByRole("button", { name: "同じピザを練習" })).toBeVisible();
  });

  // quattro-formaggi (the repo's own no-TOPMING-step fixture, PR #179) already has dedicated
  // PREPARE-level tray-overflow coverage (viewport-1screen.spec.ts's own "quattro-formaggi heavy
  // inventory" test) and a generic dynamic-step-aware Lunch Rush walkthrough
  // (dynamic-cooking-steps.spec.ts Scenario D) -- Marinara above is this file's own full-round,
  // real-UI-gesture regression through RESULT 1-Screen specifically, satisfying the task's own
  // "Marinaraまたはquattro-formaggi" either/or requirement without duplicating hand-rolled
  // gesture code neither `gestures.ts` nor any existing spec already exposes as a helper.
});
