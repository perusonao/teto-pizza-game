import { legacyProgressionUrl } from "./support/legacyProgression";
import { expectFreeNote, freeNoteText } from "./support/hintNote";
import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, paintSauceRing, tapDoughPercent } from "./gestures";
import { CATALOG_COUNTS } from "../src/logic/catalog/testSupport/catalogDerived";

/**
 * Progression 2.0 Phase 3-3 (Issue #198): 0-recipe onboarding, driven through the real UI at
 * 390x844 and 360x800 (Chromium and WebKit projects, playwright.config.ts). Scenarios:
 * A fresh HOME state, B Recipe Select pre-discovery gate, C hint escalation, D first discovery
 * (NEW + OD-02 Pitz floor/bonus), E post-discovery unlock (Lunch Rush + guided Recipe Select).
 */

// FREE_COOK_BAKE_TARGET (src/data/freeCook.ts) -- the generic window the BAKE gauge shows for a
// free-cook round.
const FREE_COOK_BAKE_TARGET = { start: 58, end: 78 };

async function openHomeFresh(page: Page) {
  await page.goto(legacyProgressionUrl());
  await page.waitForSelector(".app-frame");
}

/** One free-cook round with the starter trio; `basil` false makes an unregistered (ORIGINAL)
 *  combination -- used both for the discovery scenario and to drive hint-escalation attempts. */
async function cookStarterPizza(page: Page, { basil }: { basil: boolean }) {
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

  if (basil) {
    await page.getByRole("button", { name: /バジル/ }).click();
    await tapDoughPercent(page, 45, 60);
    await tapDoughPercent(page, 58, 42);
  }
  await bakeToTarget(page, FREE_COOK_BAKE_TARGET);
  await page.waitForSelector(".result-panel");
}

test.describe("Progression 2.0 Phase 3-3 onboarding (Issue #198)", () => {
  test("A-E: fresh HOME, Recipe Select gate, hint escalation, first discovery, post-discovery unlock", async ({
    page,
  }) => {
    test.setTimeout(120_000);

    // A. Fresh HOME: Dex 0, フリークッキング is the primary CTA, ランチラッシュ is locked with a
    // reason, ピザを作る is still present (secondary).
    await openHomeFresh(page);
    await expect(page.locator(".app-header__dex-pill")).toHaveText(new RegExp(`0/${CATALOG_COUNTS.recipes}`));
    await expect(page.getByRole("button", { name: /レシピ発見/ })).toBeVisible();
    const lunchRushButton = page.getByRole("button", { name: /ランチラッシュ/ });
    await expect(lunchRushButton).toBeDisabled();
    await expect(page.locator(".home-lunch-rush-hint")).toHaveText(/まず1枚ピザを発見しよう/);
    await expect(page.getByRole("button", { name: "\u{1F355} ピザを作る" })).toBeVisible();
    await expect(page.locator(".home-hero__bubble")).toHaveText(/レシピ発見で最初の1枚/);

    // B. Recipe Select (Discovery 2.0 A′, OD-DISC-1/3): at Dex 0 there is no recipe card and no
    // recipe name at all -- only the anonymous first-discovery prompt to Free Cooking.
    await page.getByRole("button", { name: "\u{1F355} ピザを作る" }).click();
    await expect(page.locator(".pizza-select-screen")).toBeVisible();
    await expect(page.locator(".pizza-select-grid-card")).toHaveCount(0);
    await expect(page.locator(".pizza-select-screen")).not.toContainText("マルゲリータ");
    await expect(page.locator(".pizza-select-prompt")).toContainText("まずはレシピ発見で1枚目のピザを見つけよう！");
    const goFreeCookButton = page.locator(".pizza-select-prompt").getByRole("button", { name: /レシピ発見/ });
    await expect(goFreeCookButton).toBeVisible();

    // B continued: routes straight into Free Cooking, not a guided SELECT_RECIPE round.
    await goFreeCookButton.click();
    await page.waitForSelector(".pizza-stage");
    await expectFreeNote(page);
    await expect(page.locator(".pizza-select-screen")).toHaveCount(0);

    // C. Hint escalation: level 0 is the pre-existing generic free-cook hint; three
    // non-matching (ORIGINAL) attempts escalate it through levels 1-3, never before that.
    expect(await freeNoteText(page)).not.toMatch(/赤・白・緑|トマトソースを塗って、モッツァレラ/);

    await cookStarterPizza(page, { basil: false }); // attempt 1 -> ORIGINAL
    await expect(page.locator(".result-panel__heading--original")).toBeVisible();
    await page.getByRole("button", { name: "もう一度試す" }).click();
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click(); // DOUGH -> SAUCE, level 1 hint
    expect(await freeNoteText(page)).toContain("赤・白・緑");
    await page.getByRole("button", { name: "やり直す" }).click();

    await cookStarterPizza(page, { basil: false }); // attempt 2 -> ORIGINAL
    await page.getByRole("button", { name: "もう一度試す" }).click();
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click(); // level 2 hint
    expect(await freeNoteText(page)).toContain("赤いソース、とろける白いチーズ");
    await page.getByRole("button", { name: "やり直す" }).click();

    await cookStarterPizza(page, { basil: false }); // attempt 3 -> ORIGINAL
    await page.getByRole("button", { name: "もう一度試す" }).click();
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click(); // level 3 hint -- near-explicit
    expect(await freeNoteText(page)).toContain("トマトソースを塗って、モッツァレラをのせて、バジルをちらして");
    await page.getByRole("button", { name: "やり直す" }).click();

    // D. First discovery: the same starter trio, now with basil, matches Margherita.
    await cookStarterPizza(page, { basil: true });
    await expect(page.locator(".discovered-banner--new-pizza")).toHaveText(
      /NEW PIZZA!.*マルゲリータを発見しました！/,
    );
    // OD-02 / Issue #956 PR-2: the ★1 floor + first-discovery bonus both apply to this first-ever
    // registration -- the itemized breakdown lives in the 「点数の内訳」 modal.
    await page.getByTestId("score-breakdown-panel-details-btn").click();
    const breakdownDialog = page.getByRole("dialog", { name: "点数の内訳" });
    await expect(breakdownDialog).toContainText("初回発見ボーナス");
    await expect(breakdownDialog).toContainText("+50 Pitz");
    await breakdownDialog.getByRole("button", { name: "閉じる" }).click();
    const save1 = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("teto-pizza-save-v1")!),
    );
    expect(
      save1.dex.find((e: { recipeId: string }) => e.recipeId === "margherita")?.discovered,
    ).toBe(true);

    // E. Post-discovery: HOME reverts to the pre-Phase-3-3 layout (ピザを作る primary, Lunch
    // Rush unlocked), and Recipe Select now lets margherita be guided-selected directly.
    await page.getByRole("button", { name: /ホーム/ }).click();
    await expect(page.locator(".home-screen")).toBeVisible();
    await expect(page.getByRole("button", { name: "\u{1F355} ピザを作る" })).toBeVisible();
    await expect(page.locator(".cta-button--free-cook-lead")).toHaveCount(0);
    await expect(page.locator(".home-lunch-rush-hint")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /ランチラッシュ/ })).toBeEnabled();

    await page.getByRole("button", { name: /ランチラッシュ/ }).click();
    await expect(page.getByTestId("lunch-rush-screen")).toBeVisible();
    await expect(page.locator(".game-screen")).toHaveCount(0);
    await page.getByTestId("lunch-rush-screen").getByRole("button", { name: /ホーム/ }).click();
    // Issue #1070: Lunch Rush uses a dedicated screen, returning directly to HOME without exposing
    // GAME's underlying ORDER screen.
    await expect(page.getByTestId("lunch-rush-screen")).toHaveCount(0);
    await expect(page.locator(".home-screen")).toBeVisible();

    await page.getByRole("button", { name: "\u{1F355} ピザを作る" }).click();
    await page.getByRole("button", { name: /^マルゲリータ、/ }).click();
    const guidedCta = page.getByRole("button", { name: /このピザを作る/ });
    await expect(guidedCta).toBeVisible();
    await expect(guidedCta).toBeEnabled();
    await guidedCta.click();
    await page.waitForSelector(".pizza-stage");
    await expect(page.locator(".order-card__recipe-name")).toHaveText(/マルゲリータ/);
  });

  test("existing save: an already-discovered Dex is untouched, no forced reset (migration/back-compat)", async ({
    page,
  }) => {
    // Simulates an "existing player" save (Progression 2.0 pre-dates this phase, so a v1 schema
    // save with a real prior discovery already stands in for that -- see the Fresh Audit report
    // for the full save-compatibility reasoning).
    await page.addInitScript(() => {
      localStorage.setItem(
        "teto-pizza-save-v1",
        JSON.stringify({
          schemaVersion: 1,
          dex: [{ recipeId: "margherita", discovered: true, bestScore: 70, bestStars: 3, timesMade: 2 }],
          pitzBalance: 40,
          ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
          missionBest: {},
        }),
      );
    });
    await openHomeFresh(page);
    await expect(page.locator(".app-header__dex-pill")).toHaveText(new RegExp(`1/${CATALOG_COUNTS.recipes}`));
    await expect(page.locator(".cta-button--free-cook-lead")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "\u{1F355} ピザを作る" })).toBeVisible();
    await expect(page.getByRole("button", { name: /ランチラッシュ/ })).toBeEnabled();
    await expect(page.locator(".home-lunch-rush-hint")).toHaveCount(0);

    await page.getByRole("button", { name: "\u{1F355} ピザを作る" }).click();
    await page.getByRole("button", { name: /^マルゲリータ、/ }).click();
    const guidedCta = page.getByRole("button", { name: /このピザを作る/ });
    await expect(guidedCta).toBeEnabled();
  });

  test("reset (Full Game Reset) returns a played save to true Dex 0", async ({ page }) => {
    // `page.goto` -> `page.evaluate(setItem)` -> `page.reload()` is not WebKit-safe (see
    // e2e/gestures.ts's `startQuattroFormaggiHeavyInventory` own comment for the exact race:
    // WebKit's reload can read back a fresh/empty save instead of the just-written fixture).
    // A plain `addInitScript` isn't right either here, since it would re-run -- and re-seed the
    // "already played" save right back -- on the reset button's own `window.location.reload()`,
    // defeating the very reset this test verifies. A sessionStorage marker makes it seed exactly
    // once (sessionStorage survives a same-tab reload, so the second run sees it and skips).
    await page.addInitScript(() => {
      if (sessionStorage.getItem("__e2e_seeded_once")) return;
      sessionStorage.setItem("__e2e_seeded_once", "1");
      localStorage.setItem(
        "teto-pizza-save-v1",
        JSON.stringify({
          schemaVersion: 1,
          dex: [{ recipeId: "margherita", discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 }],
          pitzBalance: 100,
          ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
          missionBest: {},
        }),
      );
    });
    await page.goto(legacyProgressionUrl());
    await page.waitForSelector(".app-frame");
    await expect(page.locator(".app-header__dex-pill")).toHaveText(new RegExp(`1/${CATALOG_COUNTS.recipes}`));

    await page.getByRole("button", { name: "設定" }).click();
    await page.getByRole("button", { name: "ゲームデータをリセット" }).click();
    const confirmPanel = page.locator(".settings-reset-confirm__panel");
    // handleResetGameData clears the save then calls window.location.reload() -- give the real
    // full-page reload (not just the SPA's own state) time to complete.
    await confirmPanel.getByRole("button", { name: "最初からやり直す" }).click();
    await page.waitForLoadState("load");
    await page.waitForSelector(".app-frame");
    await expect(page.locator(".app-header__dex-pill")).toHaveText(new RegExp(`0/${CATALOG_COUNTS.recipes}`), { timeout: 15_000 });
    await expect(page.getByRole("button", { name: /レシピ発見/ })).toBeVisible();
  });
});

test.describe("Progression 2.0 Phase 3-3: one-screen at 390x844 / 360x800", () => {
  test("HOME's fresh-save layout needs no scroll and no horizontal overflow", async ({ page }) => {
    await openHomeFresh(page);
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      scrollHeight: document.querySelector(".home-screen")!.scrollHeight,
      clientHeight: document.querySelector(".home-screen")!.clientHeight,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);
    // Codex review (P2): the Dex-0 フリークッキング CTA row + ランチラッシュ reason line are new
    // content on this screen -- assert the vertical measurement this test already records, not
    // just horizontal, or a regression that pushes HOME below the fold would pass silently.
    expect(overflow.scrollHeight).toBeLessThanOrEqual(overflow.clientHeight);
  });
});
