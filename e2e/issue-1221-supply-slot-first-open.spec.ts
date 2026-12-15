import { test, expect, type Page } from "@playwright/test";

/**
 * Issue #1221（市場／食材庫・初回仕入れ枠選択の導線）:
 * 初めて市場（および注文ボード）を開くときに枠選択画面が先に出る理由と、
 * 決めるとそのまま目的の画面へ入れることを明示し、390×844 / 375×667 / 360×800 の
 * いずれでも 1 画面に収まることを回帰検証する。
 */

const SAVE_KEY = "teto-pizza-save-v1";
const slotNow = () => Math.floor((Date.now() + 9 * 3600e3) / (3 * 3600e3));

const STAGE1 = [
  "margherita", "marinara", "bismarck", "funghi", "fugazza", "salsiccia",
  "pepperoni", "breakfast-pizza", "melanzane-pizza", "parmigiana-pizza", "bambino", "hawaiian",
];
const MATERIALS = [
  "egg", "bacon", "mushroom", "eggplant", "parmigiano", "pepperoni", "sausage",
  "ham", "corn", "pineapple", "oregano", "onion", "olive-oil", "garlic",
];

function makeSave() {
  return {
    schemaVersion: 2,
    dex: STAGE1.map((recipeId, i) => ({
      recipeId,
      discovered: true,
      bestScore: 70,
      bestStars: 3,
      timesMade: STAGE1.length - i,
    })),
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
  };
}

async function openApp(page: Page) {
  await page.addInitScript(
    ([key, v]) => {
      if (!localStorage.getItem("__seeded")) {
        localStorage.setItem(key as string, JSON.stringify(v));
        localStorage.setItem("__seeded", "1");
      }
    },
    [SAVE_KEY, makeSave()],
  );
  await page.goto("./");
  await page.waitForSelector(".app-frame");
}

async function expectPickerFitsOneScreen(page: Page) {
  const metrics = await page.evaluate(() => {
    const confirm = document.querySelector<HTMLElement>('[data-testid="slot-picker-confirm"]')!.getBoundingClientRect();
    const grid = document.querySelector<HTMLElement>(".slot-picker__grid")!.getBoundingClientRect();
    return {
      scrollH: document.documentElement.scrollHeight,
      scrollW: document.documentElement.scrollWidth,
      h: window.innerHeight,
      w: window.innerWidth,
      confirmTop: confirm.top,
      confirmBottom: confirm.bottom,
      gridHeight: grid.height,
    };
  });
  expect(metrics.scrollH).toBeLessThanOrEqual(metrics.h);
  expect(metrics.scrollW).toBeLessThanOrEqual(metrics.w);
  expect(metrics.confirmTop).toBeGreaterThanOrEqual(0);
  expect(metrics.confirmBottom).toBeLessThanOrEqual(metrics.h);
  expect(metrics.gridHeight).toBeGreaterThanOrEqual(360);
}

async function verifyFirstOpenFlow(page: Page) {
  await openApp(page);

  // 1. 市場の初回オープン: 案内バナーと「この内容で市場へ」が表示され、1 画面に収まる
  await page.getByRole("button", { name: /市場/ }).first().click();
  await expect(page.getByTestId("shop-slot-picker")).toBeVisible();
  const supplyIntro = page.getByTestId("slot-picker-intro");
  await expect(supplyIntro).toBeVisible();
  await expect(supplyIntro).toContainText("市場を開く前に");
  await expect(supplyIntro).toContainText("決めると市場に入れるよ");
  await expect(supplyIntro.locator('[data-ui-icon="cart"]')).toHaveCount(1);

  const supplyConfirm = page.getByTestId("slot-picker-confirm");
  await expect(supplyConfirm).toHaveText("この内容で市場へ");
  await expect(supplyConfirm.locator('[data-ui-icon="cart"]')).toHaveCount(1);
  await expectPickerFitsOneScreen(page);

  // 決めずに閉じるとホームへ戻り保存しない（Q-9b / Q-9c 維持）
  await page.getByTestId("slot-picker-close").click();
  await expect(page.getByRole("button", { name: /注文を受ける/ })).toBeVisible();
  const setupAfterClose = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).shopSetup, SAVE_KEY);
  expect(setupAfterClose).toBeUndefined();

  // もう一度市場を開いて確定 -> 市場画面へ入る
  await page.getByRole("button", { name: /市場/ }).first().click();
  await page.getByTestId("slot-picker-confirm").click();
  await expect(page.getByTestId("market-edit-supply")).toBeVisible();

  // 2. 市場からの再編集: 初回案内バナーは出ず、ボタンも「この内容で決める」のまま
  await page.getByTestId("market-edit-supply").click();
  await expect(page.getByTestId("shop-slot-picker")).toBeVisible();
  await expect(page.getByTestId("slot-picker-intro")).toHaveCount(0);
  await expect(page.getByTestId("slot-picker-confirm")).toHaveText("この内容で決める");
  await expectPickerFitsOneScreen(page);
  await page.getByTestId("slot-picker-close").click();
  await expect(page.getByTestId("market-edit-supply")).toBeVisible();

  // 3. 注文ボードの初回オープン: 案内バナーと「この内容で注文ボードへ」が表示され、1 画面に収まる
  await page.getByRole("button", { name: /ホーム/ }).first().click();
  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await expect(page.getByTestId("shop-slot-picker")).toBeVisible();
  const menuIntro = page.getByTestId("slot-picker-intro");
  await expect(menuIntro).toBeVisible();
  await expect(menuIntro).toContainText("注文を受ける前に");
  await expect(menuIntro).toContainText("注文ボードが開くよ");
  await expect(menuIntro.locator('[data-ui-icon="receipt"]')).toHaveCount(1);

  const menuConfirm = page.getByTestId("slot-picker-confirm");
  await expect(menuConfirm).toHaveText("この内容で注文ボードへ");
  await expect(menuConfirm.locator('[data-ui-icon="receipt"]')).toHaveCount(1);
  await expectPickerFitsOneScreen(page);

  await menuConfirm.click();
  await expect(page.getByTestId("order-board")).toBeVisible();
}

test("first-open supply and menu slot pickers explain destination and fit one screen (project viewport)", async ({ page }) => {
  await verifyFirstOpenFlow(page);
});

test("first-open supply and menu slot pickers explain destination and fit one screen (375x667)", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await verifyFirstOpenFlow(page);
});
