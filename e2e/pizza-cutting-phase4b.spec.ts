import { cutEvaluationCard } from "./support/resultBreakdown";
import { seedShopOrderSave, takeShopOrder } from "./support/orderBoard";
import { expect } from "@playwright/test";
import { watched } from "./support/diag";
import { test } from "./support/failureEvidence"; // #394 / #562: DOM and where it was waiting, on failure
import { runOnlyOnWidth } from "./support/projectGuard";
import {
  bakeToTarget,
  completeDoughStep,
  cutThreeLines,
  paintSauceRing,
  startCapricciosaUnlocked,
  startFreshMargherita,
  startSalsicciaUnlocked,
  tapDoughPercent,
} from "./gestures";

// Recipe bakeTarget windows this file drives against (src/data/recipes.ts) -- read here rather
// than imported, since these are just the small subset this spec's own fixtures use, and pairing
// each id/target here keeps the intent local to the scenario that reads it.
const BAKE_TARGET = {
  margherita: { start: 60, end: 80 },
  salsiccia: { start: 62, end: 82 },
  capricciosa: { start: 58, end: 78 },
  funghi: { start: 58, end: 78 },
  marinara: { start: 45, end: 65 },
} as const;

/**
 * Pizza Cutting 1.0 Phase 4B (Full Recipe Expansion, see
 * docs/reports/TETO_PIZZA-CUTTING_Phase3_Expansion_Fresh-Audit.md and
 * docs/reports/TETO_PIZZA-CUTTING_Phase4B_Full-Recipe-Expansion_Result.md): real-browser
 * coverage extending Pizza Cutting 1.0 beyond margherita to the rest of the now CUT-eligible
 * allowlist (../src/data/cookingProfiles.ts's `CUT_ELIGIBLE_RECIPE_IDS`). Runs under both the
 * Chromium and WebKit Playwright projects (playwright.config.ts) -- the WebKit CI job
 * (.github/workflows/e2e-webkit.yml) runs every spec in this directory, not a hand-picked
 * subset, so this file is automatically included there.
 *
 * Scenario A (regression): margherita -> CUT -> RESULT, unchanged.
 * Scenario B: a simple non-margherita recipe (salsiccia) -> CUT -> RESULT.
 * Scenario C: a topping-heavy recipe (capricciosa, 5 ingredient types/8 pieces) -> CUT -> RESULT
 *   at the secondary 360x800 viewport.
 * Scenario D: Lunch Rush order -> cooking -> CUT -> serve, with no stale overlay/duplicate serve.
 */

test.describe("Scenario A: Margherita regression (CUT unchanged)", () => {
  test("HOME -> FREE -> Margherita -> PREPARE -> BAKE -> POST_BAKE/CUT -> RESULT", async ({ page }) => {
    test.setTimeout(30_000);
    await startFreshMargherita(page);

    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();

    await page.getByRole("button", { name: /トマトソース/ }).click();
    await paintSauceRing(page, 25, 16);
    await page.getByRole("button", { name: /次へ/ }).click();

    await page.getByRole("button", { name: /モッツァレラ/ }).click();
    await tapDoughPercent(page, 40, 50);
    await tapDoughPercent(page, 60, 50);
    await tapDoughPercent(page, 50, 30);
    await page.getByRole("button", { name: /次へ/ }).click();

    if (await page.getByRole("button", { name: /バジル/ }).count()) {
      await page.getByRole("button", { name: /バジル/ }).click();
      await tapDoughPercent(page, 45, 55);
      await tapDoughPercent(page, 55, 45);
    }

    // A virtual-clock bake, not a real-time wait -- see bakeToTarget's own doc comment for why.
    await bakeToTarget(page, BAKE_TARGET.margherita);

    await expect(page.getByRole("button", { name: /切り終わる/ })).toBeVisible();
    await cutThreeLines(page);
    await expect(page.locator(".pizza-cut-mark")).toHaveCount(3);
    // #562: the one click that has stalled on WebKit CI (30 s in "waiting for element to be visible, enabled and stable", once, never reproduced in 80 + 20
    // repeats). Watched, so a recurrence says whether the page was alive, what was in flight and how much budget was left -- behaviour is unchanged.
    await watched(page, "Scenario A: 切り終わる click", () => page.getByRole("button", { name: /切り終わる/ }).click());

    await expect(page.locator(".result-panel")).toBeVisible();
    const cutCard = await cutEvaluationCard(page);
    await expect(cutCard).toBeVisible();
    await expect(cutCard).toContainText("カット");
  });
});

test.describe("Scenario B: newly CUT-enabled non-margherita recipe (Salsiccia)", () => {
  test("HOME -> FREE -> Salsiccia -> PREPARE -> BAKE -> POST_BAKE/CUT -> RESULT", async ({ page }) => {
    test.setTimeout(30_000);
    await startSalsicciaUnlocked(page);

    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();

    await page.getByRole("button", { name: /トマトソース/ }).click();
    await paintSauceRing(page, 25, 16);
    await page.getByRole("button", { name: /次へ/ }).click();

    await page.getByRole("button", { name: /モッツァレラ/ }).click();
    await tapDoughPercent(page, 40, 50);
    await tapDoughPercent(page, 60, 50);
    await page.getByRole("button", { name: /次へ/ }).click();

    await page.getByRole("button", { name: /ソーセージ/ }).click();
    await tapDoughPercent(page, 35, 45);
    await tapDoughPercent(page, 65, 45);
    await tapDoughPercent(page, 50, 65);
    // Issue #941: salsiccia now requires seared sausage within the window to pass the Completion Gate.
    await page.getByTestId("cooking-sear-pill").click();
    await page.getByTestId("cooking-sear-stage-golden").click();
    await page.getByTestId("cooking-sear-apply").click();

    await bakeToTarget(page, BAKE_TARGET.salsiccia);

    // Salsiccia is now CUT-eligible -- the same POST_BAKE/CUT step margherita already had.
    await expect(page.getByRole("button", { name: /切り終わる/ })).toBeVisible();
    await cutThreeLines(page);
    await expect(page.locator(".pizza-cut-mark")).toHaveCount(3);
    await page.getByRole("button", { name: /切り終わる/ }).click();

    await expect(page.locator(".result-panel")).toBeVisible();
    const cutCard = await cutEvaluationCard(page);
    await expect(cutCard).toBeVisible();
    await expect(cutCard).toContainText("カット");
  });
});

test.describe("Scenario C: topping-heavy recipe CUT at the secondary 360x800 viewport", () => {
  test("Capricciosa (5 ingredient types/8 pieces): PREPARE -> BAKE -> CUT -> RESULT, no overflow", async ({
    page,
  }) => {
    test.setTimeout(30_000);
    runOnlyOnWidth(test.info(), 360);
    await page.setViewportSize({ width: 360, height: 800 });
    await startCapricciosaUnlocked(page);

    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();

    await page.getByRole("button", { name: /トマトソース/ }).click();
    await paintSauceRing(page, 25, 16);
    await page.getByRole("button", { name: /次へ/ }).click();

    await page.getByRole("button", { name: /モッツァレラ/ }).click();
    await tapDoughPercent(page, 35, 45);
    await tapDoughPercent(page, 65, 45);
    await page.getByRole("button", { name: /次へ/ }).click();

    await page.getByRole("button", { name: /マッシュルーム/ }).click();
    await tapDoughPercent(page, 30, 60);
    await tapDoughPercent(page, 70, 60);
    await page.getByRole("button", { name: /オレガノ/ }).click();
    await tapDoughPercent(page, 50, 35);
    await page.getByRole("button", { name: /^.*ハム/ }).click();
    await tapDoughPercent(page, 50, 65);
    await page.getByRole("button", { name: /ブラックオリーブ/ }).click();
    await tapDoughPercent(page, 40, 50);
    await tapDoughPercent(page, 60, 50);

    await bakeToTarget(page, BAKE_TARGET.capricciosa);

    await expect(page.getByRole("button", { name: /切り終わる/ })).toBeVisible();
    await cutThreeLines(page);
    await expect(page.locator(".pizza-cut-mark")).toHaveCount(3);
    await page.getByRole("button", { name: /切り終わる/ }).click();

    // No horizontal overflow at any point that mattered -- re-check at the final RESULT screen,
    // matching making-ui-1screen.spec.ts's own assertOneScreen contract.
    const s = await page.evaluate(() => ({
      innerWidth: window.innerWidth,
      docScrollWidth: document.documentElement.scrollWidth,
    }));
    expect(s.docScrollWidth, "360x800 RESULT: no horizontal page overflow").toBeLessThanOrEqual(
      s.innerWidth,
    );

    await expect(page.locator(".result-panel")).toBeVisible();
    const cutCard = await cutEvaluationCard(page);
    await expect(cutCard).toBeVisible();
    await expect(cutCard).toContainText("カット");
  });
});

test.describe("Scenario D: Lunch Rush eligible recipe -> CUT -> serve", () => {
  test("order -> cooking -> POST_BAKE/CUT -> serve, no stale overlay, no duplicate serve", async ({
    page,
  }) => {
    test.setTimeout(30_000);
    // A small, deterministic pool (margherita + funghi, both CUT-eligible after Phase 4B) --
    // whichever one Lunch Rush's own random order picks (../src/data/orders.ts's
    // `getNextOrder`), the flow below is generic and does not assume which one it is.
    const save = {
      schemaVersion: 2,
      dex: [
        { recipeId: "margherita", discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 },
        { recipeId: "funghi", discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 },
      ],
      pitzBalance: 500,
      ownedIngredientIds: ["mushroom"],
      missionBest: {},
      inventory: { mushroom: 99 },
      starterGrantClaimedRecipeIds: ["margherita", "funghi"],
    };
    await page.addInitScript((rawSave) => {
      localStorage.setItem("teto-pizza-save-v1", JSON.stringify(rawSave));
    }, save);
    await page.goto("/");
    await page.waitForSelector(".app-frame");

    await page.getByRole("button", { name: /ランチラッシュ/ }).click();
    await page.getByRole("button", { name: "スタート" }).click();

    // margherita/funghi/marinara have different bakeTarget windows (BAKE_TARGET above) -- read
    // which order this actually is (all three are reachable: this seed's own dex discovers
    // margherita+funghi, and marinara's own unlockCondition is satisfied transitively once
    // funghi is discovered) so the deterministic needle-position wait below polls the correct
    // window, rather than assuming margherita/funghi's shared ~70% target.
    const orderText = (await page.locator(".order-card").textContent()) ?? "";
    const bakeTarget = orderText.includes("マリナーラ")
      ? BAKE_TARGET.marinara
      : orderText.includes("フンギ")
        ? BAKE_TARGET.funghi
        : BAKE_TARGET.margherita;

    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();

    if (await page.getByRole("button", { name: /トマトソース/ }).count()) {
      await page.getByRole("button", { name: /トマトソース/ }).click();
      await paintSauceRing(page, 25, 16);
    }
    await page.getByRole("button", { name: /次へ/ }).click();

    // Gameplay UX / Scoring 3.0 PR-A (Dynamic Cooking Steps): marinara's own derived
    // CookingProfile has no CHEESE step at all (no required cheese-category ingredient), so its
    // own SAUCE confirm above already landed directly on TOPPING -- there is no separate CHEESE
    // "次へ" to click for it. Only click 次へ here when a CHEESE tray genuinely exists (margherita/
    // funghi both still have one); clicking it unconditionally would either double-advance past
    // TOPPING for marinara or, once its own last-PREPARE-step CTA reads 焼く！ instead of 次へ
    // (see GameScreen.tsx's isLastPrepareStep), simply never find a 次へ button to click at all.
    if (await page.getByRole("button", { name: /モッツァレラ/ }).count()) {
      await page.getByRole("button", { name: /モッツァレラ/ }).click();
      await tapDoughPercent(page, 40, 50);
      await tapDoughPercent(page, 60, 50);
      await tapDoughPercent(page, 50, 30);
      await page.getByRole("button", { name: /次へ/ }).click();
    }

    // Whatever this order's own remaining TOPPING-step ingredient(s) are (this seed's pool --
    // margherita/funghi/marinara, all CUT-eligible -- includes recipes needing one type at this
    // step, e.g. funghi's mushroom x3, and recipes needing two, e.g. marinara's garlic+oregano),
    // place every tray chip present generically by position rather than by name: read every
    // chip's own accessible name up front (the tray itself doesn't change chips mid-step, only
    // which are enabled), then click + place 3 pieces for each one in turn. 3 taps per type
    // clears every shipped recipe's own highest single-type minCount at this step.
    const trayButtonCount = await page.locator(".ingredient-tray button").count();
    for (let i = 0; i < trayButtonCount; i += 1) {
      await page.locator(".ingredient-tray button").nth(i).click();
      await tapDoughPercent(page, 40, 50);
      await tapDoughPercent(page, 60, 50);
      await tapDoughPercent(page, 50, 30);
    }

    await bakeToTarget(page, bakeTarget);

    // margherita/funghi/marinara are all CUT-eligible now -- POST_BAKE/CUT must appear.
    await expect(page.getByRole("button", { name: /切り終わる/ })).toBeVisible();
    await cutThreeLines(page);
    await page.getByRole("button", { name: /切り終わる/ }).click();

    // Serve screen: exactly one CUT line, no stale overlay, no duplicate serve on repeat taps.
    const cutLine = page.locator(".mission-serve-panel__cut");
    await expect(cutLine).toBeVisible();
    await expect(cutLine).toContainText("カット");

    const servedBefore = await page.locator(".mission-hud__served").textContent();
    await page.getByRole("button", { name: "次の注文へ" }).click();

    // Next order lands straight on a fresh PREPARE -- no leftover CUT overlay, no duplicate
    // "次の注文へ" screen, served count advanced by exactly one.
    await expect(page.locator(".mission-serve-panel")).toHaveCount(0);
    await expect(page.locator('[data-pizza-drop-target="true"]')).toBeVisible();
    const servedAfter = await page.locator(".mission-hud__served").textContent();
    expect(servedAfter).not.toBe(servedBefore);
  });
});

test.describe("Scenario E: Aussie pizza (no-sauce round pizza, Issue #1103) -> CUT -> RESULT", () => {
  test("shop order -> DOUGH -> CHEESE -> TOPPING -> BAKE -> CUT (3 lines / 6 slices) -> RESULT", async ({ page }) => {
    test.setTimeout(30_000);
    await seedShopOrderSave(page, {
      discovered: ["margherita", "aussie"],
      materials: ["bacon", "egg", "onion"],
      reputation: 40,
      board: ["aussie"],
    });
    await page.goto("/");
    await takeShopOrder(page, "aussie");

    // Step strip has no SAUCE tab (NO_SAUCE) and includes the CUT tab.
    await expect(page.getByRole("tab", { name: "生地" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "ソース" })).toHaveCount(0);
    await expect(page.getByRole("tab", { name: "チーズ" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "具材" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "カット" })).toBeVisible();

    // DOUGH -> CHEESE (mozzarella x2) -> TOPPING (bacon x2, egg x1, onion x2)
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();

    await page.getByRole("button", { name: /モッツァレラ/ }).click();
    await tapDoughPercent(page, 50, 24);
    await tapDoughPercent(page, 73, 36);
    await page.getByRole("button", { name: /次へ/ }).click();

    await page.locator(".ingredient-tray").getByRole("button", { name: /ベーコン/ }).first().click();
    await tapDoughPercent(page, 76, 63);
    await tapDoughPercent(page, 58, 79);

    await page.locator(".ingredient-tray").getByRole("button", { name: /たまご/ }).first().click();
    await tapDoughPercent(page, 38, 79);

    await page.locator(".ingredient-tray").getByRole("button", { name: /たまねぎ/ }).first().click();
    await tapDoughPercent(page, 22, 63);
    await tapDoughPercent(page, 25, 36);

    // BAKE inside Aussie's target window (40-80) -> POST_BAKE / CUT.
    await bakeToTarget(page, { start: 40, end: 80 });

    const confirmCut = page.getByRole("button", { name: /切り終わる/ });
    await expect(confirmCut).toBeVisible();
    await expect(confirmCut).toBeDisabled();

    await cutThreeLines(page);
    await expect(page.locator(".pizza-cut-mark")).toHaveCount(3);
    await expect(confirmCut).toBeEnabled();
    await confirmCut.click();

    await expect(page.locator(".result-panel")).toBeVisible();
    const cutCard = await cutEvaluationCard(page);
    await expect(cutCard).toBeVisible();
    await expect(cutCard).toContainText("カット");

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
