import { mkdirSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { completeDoughStep, enterBakePaused, landNeedleAndTakeOut, paintSauceRing, tapDoughPercent } from "./gestures";
import { chipOnTrayOrPin } from "./support/handPick";
import { ProfileDriver } from "./support/layoutProfiles";
import { RECIPES } from "../src/data/recipes";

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


const STEPS = ["dough", "sauce", "cheese", "topping", "bake", "post-bake"];

async function measure(page: Page, mode: string, step: string) {
  const stage = page.locator(".game-screen--cooking > .pizza-stage");
  const board = stage.locator(".pizza-dough");
  await expect(board).toBeVisible();
  const metrics = await stage.evaluate((el) => {
    const screen = el.closest(".game-screen")!;
    const childHeight = (selector: string) => screen.querySelector(selector)?.getBoundingClientRect().height;
    return {
      width: el.querySelector(".pizza-dough")!.getBoundingClientRect().width,
      stageHeight: el.getBoundingClientRect().height,
      header: childHeight(".order-card"),
      dock: childHeight(".prepare-dock"),
      overflow: screen.scrollHeight - screen.clientHeight,
      viewport: window.innerWidth,
    };
  });
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (dir) {
    const folder = `${dir}/${page.viewportSize()!.width}x${page.viewportSize()!.height}`;
    mkdirSync(folder, { recursive: true });
    await page.screenshot({ path: `${folder}/${mode}-${step}.png`, animations: "disabled" });
  }
  console.log(`[1030 ${mode} ${step}]`, JSON.stringify(metrics));
  if (!process.env.HV_BEFORE) expect(metrics.overflow, `${mode} ${step} scroll`).toBe(0);
  return metrics;
}

async function cook(page: Page, mode: "order" | "development") {
  const measurements = [];
  const next = () => page.locator(".prepare-bake-bar").getByRole("button", { name: /次へ/ }).click();
  measurements.push(await measure(page, mode, "dough"));
  await completeDoughStep(page);
  await next();
  measurements.push(await measure(page, mode, "sauce"));
  await (await chipOnTrayOrPin(page, /トマトソース/)).click();
  await paintSauceRing(page, 25, 16);
  await next();
  measurements.push(await measure(page, mode, "cheese"));
  await (await chipOnTrayOrPin(page, /モッツァレラ/)).click();
  for (const [x, y] of [[40, 50], [60, 50], [50, 30]]) await tapDoughPercent(page, x, y);
  await next();
  measurements.push(await measure(page, mode, "topping"));
  await (await chipOnTrayOrPin(page, /バジル/)).click();
  await tapDoughPercent(page, 45, 60);
  await tapDoughPercent(page, 58, 42);
  await enterBakePaused(page);
  measurements.push(await measure(page, mode, "bake"));
  await landNeedleAndTakeOut(page, mode === "order" ? { start: 60, end: 80 } : { start: 58, end: 78 }, { finish: false });
  await expect(page.getByRole("button", { name: mode === "order" ? /切り終わる/ : /^完成$/ })).toBeVisible();
  measurements.push(await measure(page, mode, "post-bake"));
  return measurements;
}

test("Issue #1030: order and stocked menu development share the cooking board size", async ({ page, browserName }) => {
  test.setTimeout(120_000);
  const { width, height } = page.viewportSize()!;
  const open = async (target: Page, development: boolean) => {
    await target.goto("icons/icon-16.png");
    const driver = await ProfileDriver.create(target, browserName);
    // Exercise the full standalone viewport with status bar and home indicator insets on Chromium.
    await driver.apply({ id: "P390i", width, height, inset: browserName === "chromium" ? { top: 62, bottom: 34 } : null });
    await target.evaluate((save) => {
      localStorage.clear();
      if (save) localStorage.setItem("teto-pizza-save-v1", JSON.stringify(save));
    }, development ? HEAVY_INVENTORY_SAVE : null);
    await target.goto("");
  };
  await open(page, false);
  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await page.getByRole("button", { name: /ピザを作る/ }).click();
  const order = await cook(page, "order");
  const devPage = await page.context().newPage();
  await open(devPage, true);
  await devPage.locator(".cta-button--free-cook").first().click();
  await expect(devPage.getByTestId("dev-target-card")).toBeVisible();
  const development = await cook(devPage, "development");
  if (process.env.HV_BEFORE) return;
  for (const [i, step] of STEPS.entries()) {
    expect(Math.abs(development[i].width - order[i].width) / width, `${step} board width difference`).toBeLessThanOrEqual(0.02);
  }
});

/**
 * Tall heights: the menu-development board is the order board's size (within 2% of the width, #1030). Short heights (<= 700px): the F1 layout
 * (Owner 2026-12-07, PR #1075 comment 7475930327) keeps the family row above the cards by trimming paddings, at the price of exactly 8px of
 * board (390x664 279 -> 271, 360x640 255 -> 247): never larger than the order board, never more than 8px (+1px of layout rounding) smaller.
 */
function expectBoardWithinChoice(dev: number, order: number, vp: { width: number; short: boolean }, message: string) {
  if (!vp.short) {
    expect(Math.abs(dev - order) / vp.width, message).toBeLessThanOrEqual(0.02);
    return;
  }
  expect(order - dev, `${message}: not larger than the order board`).toBeGreaterThanOrEqual(-0.5);
  expect(order - dev, `${message}: at most the 8px the F1 layout costs`).toBeLessThanOrEqual(9);
}

test("Issue #1053 / F1: short visible heights keep the menu development board within 8px of the order size, the family row above the cards", async ({ page, browser, browserName }, info) => {
  test.setTimeout(120_000);
  const { width } = page.viewportSize()!;
  const cases =
    width === 360
      ? [
          { id: "360x640", width: 360, height: 640, inset: null, short: true },
          { id: "360x680", width: 360, height: 680, inset: null, short: true },
          { id: "360x740", width: 360, height: 740, inset: null, short: false },
          { id: "360x800", width: 360, height: 800, inset: null, short: false },
        ]
      : [
          { id: "390x664", width: 390, height: 664, inset: null, short: true },
          { id: "412x660", width: 412, height: 660, inset: null, short: true },
          { id: "390x844", width: 390, height: 844, inset: browserName === "chromium" ? { top: 62, bottom: 34 } : null, short: false },
        ];

  const boot = async (target: Page, development: boolean) => {
    await target.goto("icons/icon-16.png");
    const driver = await ProfileDriver.create(target, browserName);
    await driver.apply({ id: "P390i", width: cases[0].width, height: cases[0].height, inset: cases[0].inset });
    await target.evaluate((save) => {
      localStorage.clear();
      if (save) localStorage.setItem("teto-pizza-save-v1", JSON.stringify(save));
    }, development ? HEAVY_INVENTORY_SAVE : null);
    await target.goto("");
    if (development) {
      await target.locator(".cta-button--free-cook").first().click();
      await expect(target.getByTestId("dev-target-card")).toBeVisible();
    } else {
      await target.getByRole("button", { name: /注文を受ける/ }).click();
      await target.getByRole("button", { name: /ピザを作る/ }).click();
    }
    await expect(target.locator(".game-screen--cooking > .pizza-stage .pizza-dough")).toBeVisible();
    return driver;
  };

  const orderDriver = await boot(page, false);
  // Its own browser context (its own localStorage): the two boards are two separate saves, not two tabs of one save. In one context the
  // menu development save written here is another tab's write to the order page, which then shows the stale-save notice (#1091) and
  // its board shrinks under it.
  const devContext = await browser.newContext(info.project.use);
  const devPage = await devContext.newPage();
  const devDriver = await boot(devPage, true);

  // Check DOUGH across all short and normal viewports
  for (const vp of cases) {
    await orderDriver.apply({ id: "P390i", width: vp.width, height: vp.height, inset: vp.inset });
    await devDriver.apply({ id: "P390i", width: vp.width, height: vp.height, inset: vp.inset });
    const o = await measure(page, `1053-order-${vp.id}`, "dough");
    const d = await measure(devPage, `1053-dev-${vp.id}`, "dough");
    expectBoardWithinChoice(d.width, o.width, vp, `${vp.id} DOUGH board width difference`);
  }

  // Advance menu development to TOPPING and verify family filter placement + dynamic height transitions
  await devDriver.apply({ id: "P390i", width: cases.at(-1)!.width, height: cases.at(-1)!.height, inset: cases.at(-1)!.inset });
  const devNext = () => devPage.locator(".prepare-bake-bar").getByRole("button", { name: /次へ/ }).click();
  await completeDoughStep(devPage);
  await devNext();
  await devNext();
  // The sauce is disclosed by the bought hint and none is chosen, so leaving SAUCE asks first (missingSauceWarning).
  await devPage.getByRole("alertdialog", { name: "ソースが選ばれていません" }).getByRole("button", { name: "ソースなしで進む" }).click();
  await devNext();
  await expect(devPage.locator(".ingredient-chip").first()).toBeVisible();

  for (const vp of [...cases, cases[0]]) {
    await orderDriver.apply({ id: "P390i", width: vp.width, height: vp.height, inset: vp.inset });
    await devDriver.apply({ id: "P390i", width: vp.width, height: vp.height, inset: vp.inset });
    const o = await measure(page, `1053-order-${vp.id}`, "dough-ref");
    const d = await measure(devPage, `1053-dev-${vp.id}`, "topping");
    expectBoardWithinChoice(d.width, o.width, vp, `${vp.id} TOPPING board width difference`);
    // F1 (Owner 2026-12-07): the family row is above the cards on short heights too (it was folded inline there by #1053).
    await expect(devPage.locator(".tray-family-row"), `${vp.id} above family row`).toBeVisible();
    await expect(devPage.locator(".ingredient-page-nav--with-family"), `${vp.id} no inline family row`).toHaveCount(0);
  }
  await devContext.close();
});

