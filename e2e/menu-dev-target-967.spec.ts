import { mkdirSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { completeDough2Step } from "./gestures";
import { RECIPES } from "../src/data/recipes";

/**
 * Issue #967 + Issue #900: Menu Development (メニュー開発) target card & mandatory research target selection.
 *
 * Scenarios verified at both 390x844 (authority) and 360x800 (secondary) under the shop model (`?progression=shop`):
 * 1. Fresh save (Dex 0, starter-only): HOME -> メニュー開発 lands directly on DOUGH with the Target Card
 *    (？？？ silhouette, revealed hints prompt, research points 0) — 1 screen, no scroll, no spoiler.
 * 2. Single research target with revealed hints (funghi, shape + sauce revealed, RP 3): HOME -> メニュー開発
 *    lands on DOUGH showing ？？？ピザ（マッシュルーム）, condition chips (生地：まる型 / ソース：トマトソース / マッシュルーム),
 *    and 研究ポイント 3 — 1 screen, no scroll, no spoiler.
 * 3. Multiple research targets (funghi + bismarck, Issue #900): HOME -> メニュー開発 opens the Research Target Picker
 *    blocking trial start until a target is chosen; choosing a target starts the round with that target in the Target Card,
 *    and tapping 「変更」 lets the player switch targets in-place.
 * 4. Heavy inventory TOPPING step (family filter row + 2-row tray + pager): Target Card stays visible while
 *    every PREPARE step (DOUGH / SAUCE / CHEESE / TOPPING) fits strictly within 1 screen with zero scroll.
 *
 * Env flags:
 * - `HV_BEFORE=1`: capture-only baseline mode on unmodified `main` (writes `before-*.png`).
 * - `HV_SCREENSHOT_DIR=<dir>`: write screenshots into `<dir>`.
 * - `HV_VIDEO=1`: record 390x844 Human Verification walkthrough video.
 */

const SAVE_KEY = "teto-pizza-save-v1";
const STRICT = !process.env.HV_BEFORE;
const PREFIX = process.env.HV_BEFORE ? "before" : "after";

if (process.env.HV_VIDEO) {
  test.use({ video: { mode: "on", size: { width: 390, height: 844 } } });
}

const hold = (page: Page, ms = 1200) => page.waitForTimeout(process.env.HV_VIDEO ? ms : 0);

function vpTag(page: Page): string {
  const vp = page.viewportSize()!;
  return `${vp.width}x${vp.height}`;
}

async function capture(page: Page, name: string) {
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${PREFIX}-${name}-${vpTag(page)}.png` });
}

async function openShop(page: Page, save: object | null) {
  await page.goto("icons/icon-16.png");
  await page.evaluate(
    ([key, value]) => {
      localStorage.clear();
      if (value) localStorage.setItem(key, value);
    },
    [SAVE_KEY, save ? JSON.stringify(save) : null] as const,
  );
  await page.goto("/");
  await page.waitForSelector(".app-frame");
}

async function assertOneScreen(page: Page, label: string) {
  const m = await page.evaluate(() => {
    const gs = document.querySelector(".game-screen") as HTMLElement | null;
    const bar = document.querySelector(".prepare-bake-bar") as HTMLElement | null;
    const dough = document.querySelector(".pizza-dough") as HTMLElement | null;
    const stage = document.querySelector(".pizza-stage") as HTMLElement | null;
    return {
      innerW: window.innerWidth,
      innerH: window.innerHeight,
      docScrollW: document.documentElement.scrollWidth,
      docScrollH: document.documentElement.scrollHeight,
      gsOverflow: gs ? gs.scrollHeight - gs.clientHeight : 0,
      barBottom: bar ? Math.round(bar.getBoundingClientRect().bottom) : null,
      doughRect: dough ? dough.getBoundingClientRect() : null,
      stageRect: stage ? stage.getBoundingClientRect() : null,
    };
  });
  expect(m.docScrollW, `${label}: no horizontal overflow`).toBeLessThanOrEqual(m.innerW);
  expect(m.docScrollH, `${label}: no document vertical scroll`).toBeLessThanOrEqual(m.innerH);
  expect(m.gsOverflow, `${label}: .game-screen fits without internal scroll`).toBeLessThanOrEqual(0);
  if (m.barBottom !== null) {
    expect(m.barBottom, `${label}: bottom CTA bar fully inside viewport`).toBeLessThanOrEqual(m.innerH + 1);
  }
  if (m.doughRect && m.stageRect) {
    expect(m.doughRect.width, `${label}: dough keeps comfortable size`).toBeGreaterThanOrEqual(190);
    expect(m.doughRect.top, `${label}: dough inside stage top`).toBeGreaterThanOrEqual(m.stageRect.top - 1);
    expect(m.doughRect.bottom, `${label}: dough inside stage bottom`).toBeLessThanOrEqual(m.stageRect.bottom + 1);
  }
}

const SINGLE_HINTS_SAVE = {
  schemaVersion: 2,
  dex: [{ recipeId: "margherita", discovered: true, bestScore: 78, bestStars: 3, timesMade: 2 }],
  pitzBalance: 288,
  ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "mushroom"],
  missionBest: {},
  inventory: { mushroom: 10 },
  starterGrantClaimedRecipeIds: [],
  unlockedForShopIngredientIds: ["mushroom"],
  shopProgress: {
    reputation: 15,
    grantedMenuRecipeIds: [],
    researchPointsEarned: 5,
    researchPointsSpent: 2,
    hintRevealsByRecipe: { funghi: ["shape", "sauce"] },
  },
};

const MULTI_ENTRY_SAVE = {
  schemaVersion: 2,
  dex: [{ recipeId: "margherita", discovered: true, bestScore: 78, bestStars: 3, timesMade: 2 }],
  pitzBalance: 288,
  ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "mushroom", "egg"],
  missionBest: {},
  inventory: { mushroom: 10, egg: 10 },
  starterGrantClaimedRecipeIds: [],
  unlockedForShopIngredientIds: ["mushroom", "egg"],
  shopProgress: {
    reputation: 15,
    grantedMenuRecipeIds: [],
    researchPointsEarned: 5,
    researchPointsSpent: 1,
    hintRevealsByRecipe: { funghi: ["sauce"] },
  },
};

const HEAVY_TOPPINGS = [
  "mushroom",
  "egg",
  "bacon",
  "pepperoni",
  "sausage",
  "ham",
  "corn",
  "pineapple",
  "eggplant",
  "parmigiano",
  "onion",
  "garlic",
  "oregano",
  "olive-oil",
];
const HEAVY_DISCOVERED = RECIPES.filter(
  (r) => r.id !== "funghi" && r.requiredIngredients.every((q) => ["tomato-sauce", "mozzarella", "basil", ...HEAVY_TOPPINGS].includes(q.ingredientId)),
).map((r) => r.id);

const HEAVY_INVENTORY_SAVE = {
  schemaVersion: 2,
  dex: HEAVY_DISCOVERED.map((recipeId) => ({ recipeId, discovered: true, bestScore: 72, bestStars: 3, timesMade: 1 })),
  pitzBalance: 500,
  ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", ...HEAVY_TOPPINGS],
  missionBest: {},
  inventory: Object.fromEntries(HEAVY_TOPPINGS.map((id) => [id, 10])),
  starterGrantClaimedRecipeIds: [],
  unlockedForShopIngredientIds: HEAVY_TOPPINGS,
  shopProgress: {
    reputation: 45,
    grantedMenuRecipeIds: [],
    researchPointsEarned: 8,
    researchPointsSpent: 3,
    hintRevealsByRecipe: { funghi: ["shape", "sauce", "ing:mozzarella"] },
  },
};

test.describe("Issue #967 + #900: Menu Development target card & target selection", () => {
  test.setTimeout(120_000);

  test("1. Fresh save (Dex 0): target card appears at entrance with ？？？ silhouette and RP 0", async ({ page }) => {
    let orderBoardWidth = 0;
    if (STRICT) {
      await openShop(page, null);
      await page.getByRole("button", { name: /注文を受ける/ }).click();
      await page.getByRole("button", { name: /ピザを作る/ }).click();
      const orderPizza = page.locator(".game-screen--order .pizza-dough");
      await expect(orderPizza).toBeVisible();
      orderBoardWidth = (await orderPizza.boundingBox())!.width;
    }
    await openShop(page, null);
    await page.locator(".cta-button--free-cook").first().click();
    await page.waitForSelector(".pizza-stage");
    await hold(page, 1200);
    await capture(page, "fresh-dough");

    if (STRICT) {
      const card = page.getByTestId("dev-target-card");
      await expect(card).toBeVisible();
      await expect(card).toHaveAccessibleName("メニュー開発の目標");
      await expect(card).toContainText("開発中のレシピ：？？？");
      await expect(card).toContainText("研究ポイント");
      await expect(card).toContainText("0");
      await expect(card).not.toContainText("マルゲリータ");
      await assertOneScreen(page, "fresh DOUGH");
      expect((await page.locator(".pizza-dough").boundingBox())!.width).toBeCloseTo(orderBoardWidth, 0);
    }
  });

  test("2. Single target with hints (funghi): target card shows silhouette, revealed chips, and RP balance", async ({ page }) => {
    await openShop(page, SINGLE_HINTS_SAVE);
    await page.locator(".cta-button--free-cook").first().click();
    await page.waitForSelector(".pizza-stage");
    await hold(page, 1400);
    await capture(page, "single-hints-dough");

    if (STRICT) {
      const card = page.getByTestId("dev-target-card");
      await expect(card).toBeVisible();
      await expect(card).toContainText("？？？ピザ（マッシュルーム）");
      const chips = page.getByTestId("shop-hint-strip");
      await expect(chips).toBeVisible();
      await expect(chips).toContainText("生地：まる型");
      await expect(chips).toContainText("ソース：トマトソース");
      await expect(chips).toContainText("マッシュルーム");
      await expect(card).toContainText("研究ポイント");
      await expect(card).toContainText("3");
      await expect(card).not.toContainText("フンギ");
      await assertOneScreen(page, "single-hints DOUGH");
      await expect(card.locator(".dev-target-silhouette")).toBeVisible();
      await expect(card.locator(".mini-reference")).toHaveCount(0);
      await expect(page.getByTestId("hint-button")).toHaveCount(1);
      const hint = page.locator(".prepare-bake-bar").getByRole("button", { name: "ヒント", exact: true });
      await expect(hint).toBeInViewport({ ratio: 1 });
      await hint.click();
      const sheet = page.locator(".hint-sheet");
      await expect(sheet).toBeVisible();
      await expect(sheet).not.toContainText("フンギ");
      await sheet.getByRole("button", { name: "閉じる" }).click();
      await expect(sheet).toHaveCount(0);
      await expect(hint).toBeFocused();
    }
  });

  test("3. Multiple research entries (Issue #900): entrance requires picking target and supports switching via 変更", async ({ page }) => {
    await openShop(page, MULTI_ENTRY_SAVE);
    await page.locator(".cta-button--free-cook").first().click();

    if (!STRICT) {
      await page.locator(".dex-overlay, .pizza-stage").first().waitFor({ state: "visible" });
      await capture(page, "multi-entry");
      return;
    }

    const picker = page.getByTestId("research-target-picker");
    await expect(picker).toBeVisible();
    await expect(picker).toContainText("開発するレシピを選ぼう");
    await expect(picker).toContainText("？？？ピザ（マッシュルーム）");
    await expect(picker).toContainText("？？？ピザ（たまご）");
    await expect(picker).toContainText("ソース：トマトソース");
    await expect(picker).not.toContainText("フンギ");
    await expect(picker).not.toContainText("ビスマルク");
    await hold(page, 1600);
    await capture(page, "multi-entry-picker");

    // Pick egg target (bismarck)
    await picker.getByRole("button", { name: /たまご.*を研究する/ }).click();
    await expect(picker).toHaveCount(0);
    const card = page.getByTestId("dev-target-card");
    await expect(card).toBeVisible();
    await expect(card).toContainText("？？？ピザ（たまご）");
    await expect(card).toContainText("研究ポイント");
    await expect(card).toContainText("4");
    await assertOneScreen(page, "multi-entry picked DOUGH");
    await hold(page, 1400);
    await capture(page, "multi-entry-picked");

    // Switch target via 「変更」 button on card
    await card.getByRole("button", { name: /変更/ }).click();
    await expect(picker).toBeVisible();
    await picker.getByRole("button", { name: /マッシュルーム.*を研究する/ }).click();
    await expect(picker).toHaveCount(0);
    await expect(card).toContainText("？？？ピザ（マッシュルーム）");
    await expect(page.getByTestId("shop-hint-strip")).toContainText("ソース：トマトソース");
    await assertOneScreen(page, "multi-entry switched DOUGH");
  });

  test("4. Heavy inventory across DOUGH -> SAUCE -> CHEESE -> TOPPING fits in 1 screen with zero scroll", async ({ page }) => {
    await openShop(page, HEAVY_INVENTORY_SAVE);
    await page.locator(".cta-button--free-cook").first().click();
    await page.waitForSelector(".pizza-stage");

    if (STRICT) {
      await expect(page.getByTestId("dev-target-card")).toBeVisible();
      await assertOneScreen(page, "heavy DOUGH");
    }

    await completeDough2Step(page);
    await page.locator(".prepare-bake-bar").getByRole("button", { name: /次へ/ }).click();
    if (STRICT) await assertOneScreen(page, "heavy SAUCE");

    await page.locator(".prepare-bake-bar").getByRole("button", { name: /次へ/ }).click();
    // The sauce is disclosed by the bought hint and none is chosen, so leaving SAUCE asks first (missingSauceWarning).
    await page.getByRole("alertdialog", { name: "ソースが選ばれていません" }).getByRole("button", { name: "ソースなしで進む" }).click();
    if (STRICT) await assertOneScreen(page, "heavy CHEESE");

    await page.locator(".prepare-bake-bar").getByRole("button", { name: /次へ/ }).click();
    await page.waitForSelector(".tray-family-row");
    await hold(page, 1400);
    await capture(page, "topping-heavy");

    if (STRICT) {
      await expect(page.getByTestId("dev-target-card")).toBeVisible();
      await assertOneScreen(page, "heavy TOPPING (family row + 2-row tray + pager)");
    }
  });
});
