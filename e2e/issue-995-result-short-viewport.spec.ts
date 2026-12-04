import { mkdirSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, completeEmptyFinishIfOffered, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";
import { chipOnTrayOrPin } from "./support/handPick";
import { ProfileDriver } from "./support/layoutProfiles";
import { runOnlyOnWidth } from "./support/projectGuard";
import { RECIPES } from "../src/data/recipes";

/**
 * Issue #995: Short-viewport (375x667, iPhone SE standalone) 1-screen fit for menu development result screens
 * (S1 NEW MENU with/without event slot + breakdown notes, S2 unmatched/ORIGINAL, S3 identifiedAwaiting).
 *
 * Env flags:
 * - `HV_BEFORE=1`: capture-only baseline mode (records metrics & before screenshots without strict assertions)
 * - `HV_SCREENSHOT_DIR=<dir>`: save PNGs into `<dir>`
 * - `HV_VIDEO=1`: record video with human-readable pauses
 */

const SAVE_KEY = "teto-pizza-save-v1";
const FREE_COOK_BAKE_TARGET = { start: 58, end: 78 };
const SHORT_VIEWPORT = { width: 375, height: 667 } as const;
const STRICT = !process.env.HV_BEFORE;

const STARTERS = ["tomato-sauce", "mozzarella", "basil"];
const MEAT = ["bacon", "ham", "pepperoni", "sausage"];
const SPOTS: [number, number][] = [
  [50, 24],
  [73, 36],
  [76, 63],
  [58, 79],
  [38, 79],
  [22, 63],
  [25, 36],
  [50, 52],
];

const MEAT_OTHERS = RECIPES.filter(
  (r) => r.id !== "meat-lovers" && r.requiredIngredients.every((x) => [...STARTERS, ...MEAT].includes(x.ingredientId)),
).map((r) => r.id);

if (process.env.HV_VIDEO) {
  test.use({ video: { mode: "on", size: { width: SHORT_VIEWPORT.width, height: SHORT_VIEWPORT.height } } });
}

const hold = (page: Page, ms = 1400) => page.waitForTimeout(process.env.HV_VIDEO ? ms : 0);

async function capture(page: Page, name: string) {
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${name}.png` });
}

async function openShopHome(page: Page, saveData: object) {
  await page.setViewportSize(SHORT_VIEWPORT);
  await page.goto("icons/icon-16.png");
  await page.evaluate(
    ([key, value]) => {
      localStorage.clear();
      localStorage.setItem(key, value);
    },
    [SAVE_KEY, JSON.stringify(saveData)] as const,
  );
  await page.goto("?progression=shop");
  await page.waitForSelector(".app-frame");
}

function s1ShopSave(reputation: number) {
  return {
    schemaVersion: 2,
    dex: [{ recipeId: "margherita", discovered: true, bestScore: 72, bestStars: 3, timesMade: 1 }],
    pitzBalance: 100,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "egg", "mushroom"],
    missionBest: {},
    inventory: { egg: 5, mushroom: 5 },
    starterGrantClaimedRecipeIds: [],
    unlockedForShopIngredientIds: ["egg", "mushroom"],
    shopProgress: { reputation, grantedMenuRecipeIds: [] },
  };
}

function s3IdentifiedSave() {
  return {
    schemaVersion: 2,
    dex: MEAT_OTHERS.map((recipeId) => ({ recipeId, discovered: true, bestScore: 60, bestStars: 1, timesMade: 1 })),
    pitzBalance: 50,
    ownedIngredientIds: [...STARTERS, ...MEAT],
    missionBest: {},
    inventory: { bacon: 4, ham: 2, pepperoni: 2, sausage: 4 },
    starterGrantClaimedRecipeIds: [],
    unlockedForShopIngredientIds: [...MEAT],
    shopProgress: { reputation: 39, grantedMenuRecipeIds: [] },
  };
}

const bar = (page: Page) => page.locator(".prepare-bake-bar");

async function place(page: Page, picks: [RegExp, number][], startSpot = 0) {
  let spot = startSpot;
  for (const [name, count] of picks) {
    await (await chipOnTrayOrPin(page, name)).click();
    for (let i = 0; i < count; i += 1) {
      await tapDoughPercent(page, ...SPOTS[spot++ % SPOTS.length]);
    }
  }
  return spot;
}

async function finishAfterBake(page: Page) {
  if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
    await cutThreeLines(page);
    await page.getByRole("button", { name: /切り終わる/ }).click();
  }
  await completeEmptyFinishIfOffered(page);
  await page.waitForSelector(".result-panel");
}

async function enterResearchForEgg(page: Page) {
  await page.locator(".cta-button--free-cook").first().click();
  await page.locator('[data-testid="research-target-picker"], .dex-overlay, .pizza-stage').first().waitFor({ state: "visible" });
  const picker = page.getByTestId("research-target-picker");
  if (await picker.isVisible()) {
    await picker.getByRole("button", { name: /たまご.*を研究する/ }).first().click();
    await picker.waitFor({ state: "hidden" });
  } else if (await page.locator(".dex-overlay").isVisible()) {
    await page.locator(".dex-overlay").getByRole("button", { name: /たまご.*を研究する/ }).first().click();
  }
  await page.waitForSelector(".pizza-stage");
}

async function cookBismarckFreely(page: Page, opts: { withQuantityNote?: boolean } = {}) {
  await enterResearchForEgg(page);
  await completeDoughStep(page);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  await (await chipOnTrayOrPin(page, /トマトソース/)).click();
  await paintSauceRing(page, 25, 16);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  await (await chipOnTrayOrPin(page, /モッツァレラ/)).click();
  await tapDoughPercent(page, 40, 48);
  await tapDoughPercent(page, 60, 48);
  await tapDoughPercent(page, 50, 32);
  if (opts.withQuantityNote) {
    // 4th mozzarella triggers quantityNoteJa inside ScoreBreakdownPanel while still matching Bismarck (minCount 3).
    await tapDoughPercent(page, 50, 68);
  }
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  await (await chipOnTrayOrPin(page, /たまご/)).click();
  await tapDoughPercent(page, 50, 52);
  await hold(page, 800);
  await bakeToTarget(page, FREE_COOK_BAKE_TARGET);
  await finishAfterBake(page);
  await page.waitForSelector(".result-panel--discovery");
}

async function cookS2Research(page: Page) {
  await enterResearchForEgg(page);
  await completeDoughStep(page);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  await (await chipOnTrayOrPin(page, /トマトソース/)).click();
  await paintSauceRing(page, 25, 16);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  const spot = await place(page, [[/モッツァレラ/, 2]], 0);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  await place(
    page,
    [
      [/バジル/, 1],
      [/マッシュルーム/, 1],
      [/たまご/, 1],
    ],
    spot,
  );
  await hold(page, 800);
  await bakeToTarget(page, FREE_COOK_BAKE_TARGET);
  await finishAfterBake(page);
  await page.waitForSelector(".result-panel--original");
}

async function cookMeatLoversFreely(page: Page, opts: { withQuantityNote?: boolean } = {}) {
  await page.locator(".cta-button--free-cook").first().click();
  await page.waitForSelector(".pizza-stage");
  await completeDoughStep(page);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  await (await chipOnTrayOrPin(page, /トマトソース/)).click();
  await paintSauceRing(page, 25, 16);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  const spot = await place(page, [[/モッツァレラ/, 2]], 0);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  await place(
    page,
    [
      [/ベーコン/, opts.withQuantityNote ? 3 : 2],
      [/ハム/, 1],
      [/ペパロニ/, 1],
      [/ソーセージ/, 2],
    ],
    spot,
  );
  await hold(page, 800);
  await bakeToTarget(page, { start: 60, end: 76 });
  await finishAfterBake(page);
  await page.waitForSelector('[data-testid="result-identified"]');
}

async function measureShortViewportLayout(page: Page) {
  return page.evaluate(() => {
    const screen = document.querySelector(".game-screen") as HTMLElement;
    const panel = document.querySelector(".result-panel") as HTMLElement;
    const pizza = document.querySelector(".pizza-dough") as HTMLElement | null;
    const nameEl = document.querySelector(".discovered-banner__name") as HTMLElement | null;
    const dexRow = document.querySelector('[data-testid="dex-registration-row"]') as HTMLElement | null;
    const actions = document.querySelector(".result-panel__actions") as HTMLElement | null;
    const actionButtons = Array.from(document.querySelectorAll(".result-panel__actions button")) as HTMLElement[];
    const chips = Array.from(document.querySelectorAll(".result-chips > *")) as HTMLElement[];
    const breakdown = document.querySelector(".score-breakdown-panel, .result-findings-panel") as HTMLElement | null;
    const breakdownRows = Array.from(document.querySelectorAll(".score-breakdown-panel__row")) as HTMLElement[];
    const breakdownNotes = document.querySelector('[data-testid="score-breakdown-panel-notes"]') as HTMLElement | null;

    const nonFixedChildren = Array.from(panel.children).filter(
      (el) => !el.classList.contains("result-panel__actions") && getComputedStyle(el).position !== "fixed",
    ) as HTMLElement[];
    const lastContentBottom = nonFixedChildren.reduce(
      (max, el) => Math.max(max, Math.round(el.getBoundingClientRect().bottom)),
      0,
    );
    const actionsTop = actions ? Math.round(actions.getBoundingClientRect().top) : null;
    const actionsBottom = actions ? Math.round(actions.getBoundingClientRect().bottom) : null;
    const actionsHeight = actions ? Math.round(actions.getBoundingClientRect().height) : 0;
    const gapToActions = actionsTop !== null ? actionsTop - lastContentBottom : null;
    const chipTops = chips.map((c) => Math.round(c.getBoundingClientRect().top));
    const chipRowCount = chipTops.length === 0 ? 0 : new Set(chipTops.map((t) => Math.round(t / 6))).size;

    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      overflow: screen.scrollHeight - screen.clientHeight,
      docOverflow: document.documentElement.scrollHeight - document.documentElement.clientHeight,
      horizOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      pizzaTop: pizza ? Math.round(pizza.getBoundingClientRect().top) : null,
      pizzaHeight: pizza ? Math.round(pizza.getBoundingClientRect().height) : null,
      nameFontSize: nameEl ? parseFloat(getComputedStyle(nameEl).fontSize) : null,
      dexRowHeight: dexRow ? Math.round(dexRow.getBoundingClientRect().height) : null,
      minActionBtnHeight:
        actionButtons.length > 0 ? Math.min(...actionButtons.map((b) => Math.round(b.getBoundingClientRect().height))) : null,
      chipRowCount,
      panelHeight: breakdown ? Math.round(breakdown.getBoundingClientRect().height) : null,
      panelOverflow: breakdown ? breakdown.scrollHeight - breakdown.clientHeight : null,
      breakdownRowBottoms: breakdownRows.map((r) => ({
        key: r.getAttribute("data-bar"),
        bottom: Math.round(r.getBoundingClientRect().bottom),
      })),
      breakdownNotesBottom: breakdownNotes ? Math.round(breakdownNotes.getBoundingClientRect().bottom) : null,
      lastContentBottom,
      actionsTop,
      actionsBottom,
      actionsHeight,
      gapToActions,
      totalUsedHeight: actionsBottom !== null ? lastContentBottom + actionsHeight : lastContentBottom,
    };
  });
}

function assertShortViewportFit(m: Awaited<ReturnType<typeof measureShortViewportLayout>>, label: string) {
  expect(m.overflow, `${label} .game-screen overflow`).toBeLessThanOrEqual(0);
  expect(m.docOverflow, `${label} docOverflow`).toBeLessThanOrEqual(0);
  expect(m.horizOverflow, `${label} horizOverflow`).toBeLessThanOrEqual(0);
  expect(m.pizzaTop, `${label} pizza top <= 60`).toBeLessThanOrEqual(60);
  expect(m.chipRowCount, `${label} chips on 1 row`).toBe(1);
  if (m.panelOverflow !== null) {
    expect(m.panelOverflow, `${label} panel no internal scroll`).toBeLessThanOrEqual(0);
  }
  expect(m.actionsTop, `${label} actions present`).not.toBeNull();
  expect(m.lastContentBottom, `${label} content clears actions by >= 8px`).toBeLessThanOrEqual(m.actionsTop! - 8);
  expect(m.gapToActions, `${label} gap <= 96px`).toBeLessThanOrEqual(96);
  expect(m.actionsBottom, `${label} actions within 667px viewport`).toBeLessThanOrEqual(SHORT_VIEWPORT.height + 1);
  expect(m.minActionBtnHeight, `${label} action CTA buttons >= 44px`).toBeGreaterThanOrEqual(44);
  for (const row of m.breakdownRowBottoms) {
    expect(row.bottom, `${label} breakdown row (${row.key}) fully above actions bar`).toBeLessThanOrEqual(m.actionsTop! - 8);
  }
  if (m.breakdownNotesBottom !== null) {
    expect(m.breakdownNotesBottom, `${label} breakdown notes fully above actions bar`).toBeLessThanOrEqual(m.actionsTop! - 8);
  }
}

test.describe("Issue #995: Short viewport (375x667) 1-screen fit for S1 / S2 / S3 result screens", () => {
  test.setTimeout(120_000);
  test.beforeEach(() => runOnlyOnWidth(test.info(), 390));

  test("S1 normal (no event slot) at 375x667: 1-screen fit without scroll, all breakdown rows visible", async ({ page }) => {
    await openShopHome(page, s1ShopSave(5));
    await cookBismarckFreely(page);
    await page.waitForTimeout(200);

    const m = await measureShortViewportLayout(page);
    console.log("[S1-normal 375x667]", JSON.stringify(m));
    await capture(page, "s1-normal-375x667");
    await hold(page, 2000);

    if (!STRICT) return;

    assertShortViewportFit(m, "S1-normal 375x667");
    expect(m.nameFontSize, "S1-normal 375x667 recipe name >= 22px").toBeGreaterThanOrEqual(22);
    expect(m.dexRowHeight, "S1-normal 375x667 Dex row touch target >= 44px").toBeGreaterThanOrEqual(44);
    expect(m.breakdownRowBottoms.map((r) => r.key)).toEqual(["sauce", "ingredients", "placement", "bake"]);
  });

  test("S1 with promotion event slot + breakdown note at 375x667: 1-screen fit without scroll, all rows + note visible", async ({
    page,
  }) => {
    await openShopHome(page, s1ShopSave(38));
    await cookBismarckFreely(page, { withQuantityNote: true });
    await page.waitForTimeout(200);

    const m = await measureShortViewportLayout(page);
    console.log("[S1-promotion-note 375x667]", JSON.stringify(m));
    await capture(page, "s1-promotion-375x667");
    await hold(page, 2200);

    if (!STRICT) return;

    await expect(page.getByTestId("result-event-slot")).toContainText("一人前（小さな店）に昇格！");
    await expect(page.getByTestId("score-breakdown-panel-notes")).toBeVisible();
    assertShortViewportFit(m, "S1-promotion-note 375x667");
    expect(m.nameFontSize, "S1-promotion-note 375x667 recipe name >= 22px").toBeGreaterThanOrEqual(22);
    expect(m.dexRowHeight, "S1-promotion-note 375x667 Dex row touch target >= 44px").toBeGreaterThanOrEqual(44);
    expect(m.breakdownRowBottoms.map((r) => r.key)).toEqual(["sauce", "ingredients", "placement", "bake"]);
    expect(m.breakdownNotesBottom, "S1-promotion-note 375x667 quantity note present").not.toBeNull();

    // Verify modal still opens cleanly from event slot on short viewport
    await page.getByTestId("result-event-slot").click();
    const dialog = page.getByRole("dialog", { name: "点数の内訳" });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('[data-breakdown-section="shop"]')).toBeVisible();
    await hold(page, 1400);
    await dialog.getByRole("button", { name: "閉じる" }).click();
    await expect(dialog).toHaveCount(0);
  });

  test("Issue #1016: S1 promotion fits the full standalone viewport including safe areas", async ({
    page,
    browserName,
  }) => {
    await openShopHome(page, s1ShopSave(38));
    const viewport = await ProfileDriver.create(page, browserName);
    await viewport.apply({
      id: "P390i",
      width: 402,
      height: 874,
      inset: browserName === "chromium" ? { top: 62, bottom: 34 } : null,
    });
    await cookBismarckFreely(page, { withQuantityNote: true });

    await expect(page.getByTestId("result-event-slot")).toBeVisible();
    await expect(page.getByTestId("score-breakdown-panel-notes")).toBeVisible();
    const layout = await measureShortViewportLayout(page);
    expect(layout.overflow).toBe(0);
    expect(layout.docOverflow).toBe(0);
    expect(layout.horizOverflow).toBe(0);
    expect(layout.chipRowCount).toBe(1);
    expect(layout.pizzaHeight).toBeGreaterThanOrEqual(176);
    expect(layout.breakdownRowBottoms.map((row) => row.key)).toEqual(["sauce", "ingredients", "placement", "bake"]);
    expect(layout.lastContentBottom).toBeLessThanOrEqual(layout.actionsTop! - 8);
    expect(layout.actionsBottom).toBeLessThanOrEqual(874);
    expect(layout.minActionBtnHeight).toBeGreaterThanOrEqual(44);
  });

  test("S2 research (未発見・研究中) at 375x667: 1-screen fit without scroll", async ({ page }) => {
    await openShopHome(page, s1ShopSave(5));
    await cookS2Research(page);
    await page.waitForTimeout(200);

    const m = await measureShortViewportLayout(page);
    console.log("[S2-research 375x667]", JSON.stringify(m));
    await capture(page, "s2-research-375x667");
    await hold(page, 1800);

    if (!STRICT) return;

    await expect(page.getByTestId("research-rows")).toBeVisible();
    assertShortViewportFit(m, "S2-research 375x667");
  });

  test("S3 identifiedAwaiting first time (判明・初回 + note) at 375x667: 1-screen fit without scroll, all rows + note visible", async ({
    page,
  }) => {
    await openShopHome(page, s3IdentifiedSave());
    await cookMeatLoversFreely(page, { withQuantityNote: true });
    await page.waitForTimeout(200);

    const m = await measureShortViewportLayout(page);
    console.log("[S3-first-note 375x667]", JSON.stringify(m));
    await capture(page, "s3-first-375x667");
    await hold(page, 1800);

    if (!STRICT) return;

    await expect(page.getByTestId("score-breakdown-panel-notes")).toBeVisible();
    assertShortViewportFit(m, "S3-first-note 375x667");
    expect(m.breakdownRowBottoms.map((r) => r.key)).toEqual(["sauce", "ingredients", "placement", "bake"]);
    expect(m.breakdownNotesBottom, "S3-first-note 375x667 quantity note present").not.toBeNull();
  });
});
