import { LEGACY_PROGRESSION_QUERY } from "./support/legacyProgression";
import { startBoardOrder } from "./support/orderBoard";
import { legacyStartupSave } from "./support/legacyStartupSave";
import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * B案 Phase 2a (Issue #901): the service-order loop through the real UI, on the dev server (DEV accepts the same
 * `?progression=shop` instruction a Preview build does). Order -> cook -> evaluation -> Pitz + reputation -> chapter -> the
 * materials the Shop sells. The legacy HOME is checked to be unchanged first.
 *
 * Phase 2b (Owner 2026-11-26): the chapter wording became the owner's title ladder, so the lines that named 「第○章」 name the title.
 */

const MARGHERITA_BAKE = { start: 60, end: 80 }; // src/data/recipes.ts

/** Opens the game with `save` (or a fresh one) under `query`; the save is written once, before the first load. */
async function open(page: Page, query: string, save: object | null) {
  await page.goto("/");
  await page.evaluate((text) => {
    localStorage.clear();
    if (text) localStorage.setItem("teto-pizza-save-v1", text);
  }, save ? JSON.stringify(save) : null);
  await page.goto(`/${query}`);
  await page.waitForSelector(".app-frame");
}

/** DOUGH -> SAUCE -> CHEESE (3 mozzarella) -> TOPPING (2 basil) -> BAKE -> CUT, from PREPARE. */
async function cookMargherita(page: Page) {
  await completeDoughStep(page);
  await page.getByRole("button", { name: /次へ/ }).click();
  await page.getByRole("button", { name: /トマトソース/ }).click();
  await paintSauceRing(page, 25, 16);
  await page.getByRole("button", { name: /次へ/ }).click();
  await page.getByRole("button", { name: /モッツァレラ/ }).click();
  for (const [x, y] of [
    [40, 50],
    [60, 50],
    [50, 30],
  ] as const)
    await tapDoughPercent(page, x, y);
  await page.getByRole("button", { name: /次へ/ }).click();
  await page.getByRole("button", { name: /バジル/ }).click();
  await tapDoughPercent(page, 45, 60);
  await tapDoughPercent(page, 58, 42);
  await bakeToTarget(page, MARGHERITA_BAKE);
  if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
    await cutThreeLines(page);
    await page.getByRole("button", { name: /切り終わる/ }).click();
  }
}

async function savedShop(page: Page): Promise<{ reputation: number } | undefined> {
  return page.evaluate(() => JSON.parse(localStorage.getItem("teto-pizza-save-v1") ?? "{}").shopProgress);
}

test.describe("B案 Phase 2a: service orders (shop model)", () => {
  test("legacy: HOME is unchanged -- no reputation line, 「ピザを作る」 leads", async ({ page }) => {
    await open(page, LEGACY_PROGRESSION_QUERY, null);
    await expect(page.getByTestId("home-reputation")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /注文を受ける/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /ピザを作る/ })).toBeVisible();
  });

  test("a legacy save opens in shop at reputation zero with the shared progress and order entry", async ({ page }) => {
    await open(page, "?progression=shop", legacyStartupSave);
    await expect(page.getByTestId("home-reputation")).toContainText("評判 0");
    await expect(page.getByLabel("Pitz残高 731")).toBeVisible();
    await expect(page.getByLabel("ピザ図鑑 メニュー 1 / 60")).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => ({
      save: JSON.parse(localStorage.getItem("teto-pizza-save-v1") ?? "null"),
      keys: Object.keys(localStorage),
    }))).toMatchObject({
      save: legacyStartupSave,
      keys: expect.arrayContaining(["teto-pizza-save-v1"]),
    });
    // Phase 5 PR-2a (K2): the progression choice is no longer remembered, so no Preview key is written.
    expect(await page.evaluate(() => Object.keys(localStorage))).not.toContain("teto-pizza-preview-progression-model");

    // 注文ボード: the save has served margherita already, so the order entry opens the board.
    await page.getByRole("button", { name: /注文を受ける/ }).click();
    await expect(page.getByTestId("order-board")).toBeVisible();
  });

  test("a new save: take margherita's order, serve it, earn reputation, take the next order", async ({ page }) => {
    test.setTimeout(120_000);
    await open(page, "?progression=shop", null);
    await expect(page.getByTestId("home-reputation")).toContainText("評判 0");
    await expect(page.getByTestId("home-reputation")).toContainText("見習い（屋台）");

    await page.getByRole("button", { name: /注文を受ける/ }).click();
    await expect(page.locator(".dialogue-area")).toBeVisible();
    await page.getByRole("button", { name: /ピザを作る/ }).click();
    await cookMargherita(page);

    const gain = page.getByTestId("result-reputation");
    await expect(gain).toContainText(/評判 \+\d/);
    await expect(page.getByTestId("result-pitz")).toContainText("Pitz");
    const reputation = (await savedShop(page))?.reputation ?? 0;
    expect(reputation).toBeGreaterThan(0);

    // 注文ボード: from the second order on, 「次の注文へ」 opens the board.
    await page.getByRole("button", { name: /次の注文へ/ }).click();
    await expect(page.getByTestId("order-board")).toBeVisible();
    await page.getByRole("button", { name: /ホーム/ }).first().click();
    await expect(page.getByTestId("home-reputation")).toContainText(`評判 ${reputation}`);
  });

  test("crossing a chapter floor: 「一人前（小さな店）に昇格！」 and the new materials are announced", async ({ page }) => {
    test.setTimeout(120_000);
    await open(page, "?progression=shop", {
      schemaVersion: 2,
      dex: [{ recipeId: "margherita", discovered: true, bestScore: 60, bestStars: 1, timesMade: 1 }],
      pitzBalance: 0,
      ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
      missionBest: {},
      shopProgress: { reputation: 39, grantedMenuRecipeIds: [] },
    });
    await expect(page.getByTestId("home-reputation")).toContainText("次のランクまで あと 1");
    await page.getByRole("button", { name: /注文を受ける/ }).click();
    await startBoardOrder(page);
    await cookMargherita(page);
    await expect(page.getByTestId("result-reputation")).toContainText(/評判 \+\d/);
    // Issue #956 PR-4 (§3.5): the promotion is one event-slot line with what it opened (「入荷 N品」) and the Shop shortcut
    // beside it; the materials themselves are listed in the 「点数の内訳」 modal's お店 section.
    await expect(page.getByTestId("result-rank-up")).toContainText("一人前（小さな店）に昇格！");
    await expect(page.getByTestId("result-rank-up")).toContainText(/入荷 \d+品/);
    await expect(page.getByTestId("result-event-row").getByRole("button", { name: /お店へ/ })).toBeVisible();
    await page.getByTestId("result-event-slot").click();
    const shop = page.getByRole("dialog", { name: "点数の内訳" }).locator('[data-breakdown-section="shop"]');
    await expect(shop).toContainText("新しい材料が入荷：");
  });
});
