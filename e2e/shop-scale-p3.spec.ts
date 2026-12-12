import { mkdirSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, completeEmptyFinishIfOffered, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";
import { chipOnTrayOrPin } from "./support/handPick";

/**
 * 店の規模 P3（docs/design/TETO_SHOP-SCALE-AND-PANTRY_DESIGN-DRAFT_2026-12-09.md §4.9）: メニュー枠・仕入れ枠の選択、
 * いつでもの入れ替え、市場／食材庫の仕入れ枠外、結果画面の「メニューに入れる？」。`?shopScale=on`（Preview/DEV 限定）でだけ有効。
 *
 * Env: `HV_SCREENSHOT_DIR=<dir>` で PNG を保存、`HV_VIDEO=1` で 390x844 の動画（人が読める間を置く）。
 */

const SAVE_KEY = "teto-pizza-save-v1";
const slotNow = () => Math.floor((Date.now() + 9 * 3600e3) / (3 * 3600e3));

if (process.env.HV_VIDEO) {
  test.use({ video: { mode: "on", size: { width: 390, height: 844 } } });
}

const hold = (page: Page, ms = 1600) => page.waitForTimeout(process.env.HV_VIDEO ? ms : 0);

async function capture(page: Page, name: string) {
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${name}.png` });
}

/** 見習いのメニュー 12 品（屋台の枠は 8）と、市場に並ぶ材料 14 種（枠は 10）。 */
const STAGE1 = [
  "margherita", "marinara", "bismarck", "funghi", "fugazza", "salsiccia",
  "pepperoni", "breakfast-pizza", "melanzane-pizza", "parmigiana-pizza", "bambino", "hawaiian",
];
const MATERIALS = [
  "egg", "bacon", "mushroom", "eggplant", "parmigiano", "pepperoni", "sausage",
  "ham", "corn", "pineapple", "oregano", "onion", "olive-oil", "garlic",
];

function save({ discovered = STAGE1, shopSetup }: { discovered?: string[]; shopSetup?: unknown } = {}) {
  return {
    schemaVersion: 2,
    dex: discovered.map((recipeId, i) => ({ recipeId, discovered: true, bestScore: 70, bestStars: 3, timesMade: discovered.length - i })),
    pitzBalance: 500,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", ...MATERIALS],
    unlockedForShopIngredientIds: MATERIALS,
    inventory: Object.fromEntries(MATERIALS.map((id) => [id, 30])),
    missionBest: {},
    starterGrantClaimedRecipeIds: [],
    shopProgress: { reputation: 20, grantedMenuRecipeIds: [] },
    shopGrowth: {
      v: 1,
      rank: 1,
      starterLedger: { "tomato-sauce": { in: 10, out: 0 }, mozzarella: { in: 30, out: 0 }, basil: { in: 20, out: 0 } },
      starterRefill: { lastSlot: slotNow() },
      grants: ["starter-initial"],
    },
    ...(shopSetup ? { shopSetup } : {}),
  };
}

async function openApp(page: Page, value: unknown, query = "?shopScale=on") {
  await page.addInitScript(
    ([key, v]) => {
      if (!localStorage.getItem("__seeded")) {
        localStorage.setItem(key as string, JSON.stringify(v));
        localStorage.setItem("__seeded", "1");
      }
    },
    [SAVE_KEY, value],
  );
  await page.goto(`./${query}`);
  await page.waitForSelector(".app-frame");
}

/** 1 画面に収まる: ページは縦にも横にもスクロールせず、`selector` は画面内に全部見えている。 */
async function expectOneScreen(page: Page, selector: string) {
  const size = await page.evaluate(() => ({
    scrollH: document.documentElement.scrollHeight,
    scrollW: document.documentElement.scrollWidth,
    h: window.innerHeight,
    w: window.innerWidth,
  }));
  expect(size.scrollH).toBeLessThanOrEqual(size.h);
  expect(size.scrollW).toBeLessThanOrEqual(size.w);
  const box = (await page.locator(selector).boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(size.h);
}

const storedSetup = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).shopSetup, SAVE_KEY);

const takeOrderButton = (page: Page) => page.getByRole("button", { name: /注文を受ける/ });

test("menu slots: first open asks to choose, closing goes HOME, deciding saves and the board stays inside the menu", async ({ page }) => {
  await openApp(page, save());
  await takeOrderButton(page).click();
  const picker = page.getByTestId("shop-slot-picker");
  await expect(picker).toBeVisible();
  await expect(page.getByTestId("slot-picker-count")).toContainText("屋台：8品まで");
  await expect(page.getByTestId("slot-picker-count")).toContainText("選択中 8/8");
  await expectOneScreen(page, '[data-testid="slot-picker-confirm"]');
  await capture(page, "01-menu-picker");
  await hold(page, 2400);

  // 決めずに閉じる -> ホーム。何も保存されない（Q-9b・Q-9c）。
  await page.getByTestId("slot-picker-close").click();
  await expect(takeOrderButton(page)).toBeVisible();
  expect(await storedSetup(page)).toBeUndefined();
  await hold(page);

  await takeOrderButton(page).click();
  // 9 品目をチェックすると決められない。
  await picker.locator('[aria-pressed="false"]').first().click();
  await expect(page.getByTestId("slot-picker-confirm")).toBeDisabled();
  await expect(picker).toContainText("あと1品はずしてね");
  await capture(page, "02-menu-picker-over");
  await hold(page);
  await picker.locator('[aria-pressed="true"]').last().click();
  await page.getByTestId("slot-picker-confirm").click();

  await expect(page.getByTestId("order-board")).toBeVisible();
  await expect(page.getByTestId("order-board-edit-menu")).toContainText("メニュー 8/8");
  await expect.poll(async () => (await storedSetup(page))?.menu?.recipeIds.length).toBe(8);
  await capture(page, "03-order-board");
  await hold(page, 2200);

  // いつでもの編集（Q-9d）: やめるとボードに戻る。
  await page.getByTestId("order-board-edit-menu").click();
  await expect(picker).toBeVisible();
  await hold(page);
  await page.getByTestId("slot-picker-close").click();
  await expect(page.getByTestId("order-board")).toBeVisible();
});

test("supply slots: first market open asks to choose; outside materials are not sold but stay in the pantry", async ({ page }) => {
  await openApp(page, save());
  await page.getByRole("button", { name: /市場/ }).first().click();
  await expect(page.getByTestId("slot-picker-count")).toContainText("屋台：10種まで");
  await expectOneScreen(page, '[data-testid="slot-picker-confirm"]');
  await capture(page, "04-supply-picker");
  await hold(page, 2400);
  await page.getByTestId("slot-picker-confirm").click();

  await expect(page.getByTestId("market-edit-supply")).toContainText("仕入れ枠 10/10");
  await expectOneScreen(page, '[data-testid="market-edit-supply"]');
  const chosen: string[] = (await expect.poll(async () => (await storedSetup(page))?.supply?.ingredientIds.length).toBe(10),
  (await storedSetup(page)).supply.ingredientIds);
  const outside = MATERIALS.filter((id) => !chosen.includes(id));
  expect(outside).toHaveLength(4);
  for (const id of outside) await expect(page.getByTestId("market-pane").locator(`[data-ingredient-id="${id}"]`)).toHaveCount(0);
  await capture(page, "05-market");
  await hold(page, 2200);

  await page.getByTestId("shop-pane-tab-pantry").click();
  const card = page.locator(`.pantry-card[data-ingredient-id="${outside[0]}"]`);
  await expect(card).toHaveAttribute("data-outside-supply", "true");
  await card.scrollIntoViewIfNeeded();
  await capture(page, "06-pantry-outside");
  await hold(page, 2000);
  await card.click();
  await expect(page.getByTestId("pantry-menu-outside")).toBeVisible();
  await expect(page.getByTestId("pantry-menu-buy")).toHaveCount(0);
  await capture(page, "07-pantry-menu-outside");
  await hold(page, 2000);
  await page.getByTestId("pantry-menu-edit-supply").click();
  await expect(page.getByTestId("shop-slot-picker")).toBeVisible();
  await hold(page);
  await page.getByTestId("slot-picker-close").click();
  await expect(page.getByTestId("market-edit-supply")).toBeVisible();
});

test("a newly developed pizza that does not fit offers a swap on the result screen", async ({ page }) => {
  const discovered = STAGE1.filter((id) => id !== "bismarck");
  await openApp(page, save({ discovered, shopSetup: { v: 1, menu: { rev: 1, recipeIds: discovered.slice(0, 8) } } }));
  await page.locator(".cta-button--free-cook").first().click();
  await page.locator('[data-testid="research-target-picker"], .dex-overlay, .pizza-stage').first().waitFor({ state: "visible" });
  const picker = page.getByTestId("research-target-picker");
  if (await picker.isVisible()) {
    await picker.getByRole("button", { name: /たまご.*を研究する/ }).first().click();
  } else if (await page.locator(".dex-overlay").isVisible()) {
    await page.locator(".dex-overlay").getByRole("button", { name: /たまご.*を研究する/ }).first().click();
  }
  await page.waitForSelector(".pizza-stage");
  await completeDoughStep(page);
  await page.locator(".prepare-bake-bar").getByRole("button", { name: /次へ/ }).click();
  await (await chipOnTrayOrPin(page, /トマトソース/)).click();
  await paintSauceRing(page, 25, 16);
  await page.locator(".prepare-bake-bar").getByRole("button", { name: /次へ/ }).click();
  await (await chipOnTrayOrPin(page, /モッツァレラ/)).click();
  await tapDoughPercent(page, 40, 48);
  await tapDoughPercent(page, 60, 48);
  await tapDoughPercent(page, 50, 32);
  await page.locator(".prepare-bake-bar").getByRole("button", { name: /次へ/ }).click();
  await (await chipOnTrayOrPin(page, /たまご/)).click();
  await tapDoughPercent(page, 50, 56);
  await bakeToTarget(page, { start: 58, end: 78 });
  if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
    await cutThreeLines(page);
    await page.getByRole("button", { name: /切り終わる/ }).click();
  }
  await completeEmptyFinishIfOffered(page);
  await page.waitForSelector(".result-panel--discovery");

  const swap = page.getByTestId("result-menu-swap");
  await expect(swap).toBeVisible();
  await expectOneScreen(page, '[data-testid="result-menu-swap"]');
  await expectOneScreen(page, ".result-panel__actions");
  // 入れ替えの行が、下の固定ボタンに重ならない。
  const swapBox = (await swap.boundingBox())!;
  const actionsBox = (await page.locator(".result-panel__actions").boundingBox())!;
  expect(swapBox.y + swapBox.height).toBeLessThanOrEqual(actionsBox.y);
  const breakdownBox = (await page.locator(".score-breakdown-panel").boundingBox())!;
  expect(breakdownBox.y + breakdownBox.height).toBeLessThanOrEqual(actionsBox.y);
  await capture(page, "08-result-swap");
  await hold(page, 2400);

  await swap.click();
  await expect(page.getByTestId("shop-slot-picker")).toBeVisible();
  await expect(page.getByTestId("slot-picker-count")).toContainText("選択中 8/8");
  await hold(page);
  await page.locator('[data-slot-id="margherita"]').click();
  await page.locator('[data-slot-id="bismarck"]').click();
  await page.getByTestId("slot-picker-confirm").click();
  await expect(page.getByTestId("order-board")).toBeVisible();
  await expect.poll(async () => (await storedSetup(page))?.menu?.recipeIds.includes("bismarck")).toBe(true);
  await hold(page, 2200);
});

test("flag OFF: no slot pickers and no slot buttons", async ({ page }) => {
  await openApp(page, save(), "");
  await takeOrderButton(page).click();
  await expect(page.getByTestId("order-board")).toBeVisible();
  await expect(page.getByTestId("shop-slot-picker")).toHaveCount(0);
  await expect(page.getByTestId("order-board-edit-menu")).toHaveCount(0);
  await capture(page, "09-off-order-board");
});
