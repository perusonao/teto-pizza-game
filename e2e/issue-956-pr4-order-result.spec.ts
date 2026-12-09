import { mkdirSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";
import { startBoardOrder } from "./support/orderBoard";

/**
 * Issue #956 PR-4: the order (注文) result screen, aligned with the menu-development screens of PR-1..3
 * (`?progression=shop`, 390x844 and 360x800).
 *
 * Design doc: docs/design/TETO_ISSUE-956_MENU-DEV-RESULT-UI_DESIGN_2026-12-03.md §6 (always-visible 4-axis panel), §7.1
 * (practice buttons, case X), §3.5 (event slot), §4.2 (measurements). Owner decisions O-2 / O-8 / O-10 (2026-12-03).
 *
 * Env flags (same as the PR-2 / PR-3 specs):
 * - `HV_BEFORE=1`: capture-only baseline mode (run on `main` for the before screenshots, without PR-4 assertions)
 * - `HV_SCREENSHOT_DIR=<dir>`: save PNGs into `<dir>`
 * - `HV_VIDEO=1`: record a 390x844 video with human-readable pauses
 */

const SAVE_KEY = "teto-pizza-save-v1";
const MARGHERITA_BAKE = { start: 60, end: 80 }; // src/data/recipes.ts
const STRICT = !process.env.HV_BEFORE;

if (process.env.HV_VIDEO) {
  test.use({ video: { mode: "on", size: { width: 390, height: 844 } } });
}

const hold = (page: Page, ms = 1400) => page.waitForTimeout(process.env.HV_VIDEO ? ms : 0);

async function capture(page: Page, name: string) {
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${name}.png` });
}

const entry = (recipeId: string) => ({ recipeId, discovered: true, bestScore: 60, bestStars: 2, timesMade: 1 });

type Board = { v: 1; orders: { id: string; recipeId: string; condition: object | null }[]; nextSeq: number };

const board = (condition: object | null = null): Board => ({
  v: 1,
  orders: [
    { id: "board-1", recipeId: "margherita", condition },
    { id: "board-2", recipeId: "funghi", condition: null },
    { id: "board-3", recipeId: "bismarck", condition: null },
  ],
  nextSeq: 4,
});

/** Stage 1 menu (margherita / funghi / bismarck); `reputation` 39 is one ★3 order below 一人前（小さな店）. */
function shopSave(opts: { reputation?: number; condition?: object | null; awaiting?: string[] } = {}) {
  const awaiting = opts.awaiting ?? [];
  return {
    schemaVersion: 2,
    dex: [entry("margherita"), entry("funghi"), entry("bismarck"), ...awaiting.map(entry)],
    pitzBalance: 200,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
    missionBest: {},
    shopProgress: {
      reputation: opts.reputation ?? 5,
      grantedMenuRecipeIds: [],
      ...(awaiting.length > 0 ? { awaitingMenuRecipeIds: awaiting } : {}),
    },
    orderBoard: board(opts.condition ?? null),
  };
}

async function openShop(page: Page, save: object) {
  await page.goto("icons/icon-16.png");
  await page.evaluate(
    ([key, value]) => {
      localStorage.clear();
      localStorage.setItem(key, value);
    },
    [SAVE_KEY, JSON.stringify(save)] as const,
  );
  await page.goto("/");
  await page.waitForSelector(".app-frame");
}

/**
 * Scoring 3.0 S2 (Issue #176): the spread placement lands on ★4 under 3.0; the ★3 / ★4 condition pair clumps the toppings in one
 * corner (並べ方 low) so the same pizza is ★3 -- ★3 met, ★4 missed, as before.
 */
async function cookMargherita(page: Page, opts: { clumped?: boolean } = {}) {
  await completeDoughStep(page);
  await page.getByRole("button", { name: /次へ/ }).click();
  await page.getByRole("button", { name: /トマトソース/ }).click();
  await paintSauceRing(page, 25, 16);
  await page.getByRole("button", { name: /次へ/ }).click();
  await page.getByRole("button", { name: /モッツァレラ/ }).click();
  for (const [x, y] of opts.clumped
    ? ([
        [30, 30],
        [34, 32],
        [31, 36],
      ] as const)
    : ([
        [40, 50],
        [60, 50],
        [50, 30],
      ] as const))
    await tapDoughPercent(page, x, y);
  await page.getByRole("button", { name: /次へ/ }).click();
  await page.getByRole("button", { name: /バジル/ }).click();
  for (const [x, y] of opts.clumped
    ? ([
        [36, 28],
        [28, 34],
      ] as const)
    : ([
        [45, 60],
        [58, 42],
      ] as const))
    await tapDoughPercent(page, x, y);
  await hold(page, 600);
  await bakeToTarget(page, MARGHERITA_BAKE);
  if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
    await cutThreeLines(page);
    await page.getByRole("button", { name: /切り終わる/ }).click();
  }
  await page.waitForSelector(".result-panel--service");
  await page.waitForTimeout(250);
}

async function serveMargheritaOrder(page: Page, save: object, opts: { clumped?: boolean } = {}) {
  await openShop(page, save);
  await page.getByRole("button", { name: /注文を受ける/ }).click();
  await hold(page, 800);
  await startBoardOrder(page, "margherita");
  await page.waitForSelector(".pizza-stage");
  await cookMargherita(page, opts);
}

/** §4.2 measurements on the order result (Chromium `getBoundingClientRect`). */
async function measureServiceLayout(page: Page) {
  return page.evaluate(() => {
    const screen = document.querySelector(".game-screen") as HTMLElement;
    const panel = document.querySelector(".result-panel--service") as HTMLElement;
    const pizza = document.querySelector(".pizza-dough") as HTMLElement | null;
    const actions = panel.querySelector(".result-panel__actions") as HTMLElement | null;
    const chips = Array.from(document.querySelectorAll(".result-chips > *")) as HTMLElement[];
    const breakdown = panel.querySelector(".score-breakdown-panel") as HTMLElement | null;
    const actionButtons = actions ? (Array.from(actions.querySelectorAll("button")) as HTMLElement[]) : [];

    const nonFixedChildren = Array.from(panel.children).filter(
      (el) => !el.classList.contains("result-panel__actions") && getComputedStyle(el).position !== "fixed",
    ) as HTMLElement[];
    const lastContentBottom = nonFixedChildren.reduce((max, el) => Math.max(max, Math.round(el.getBoundingClientRect().bottom)), 0);
    const actionsTop = actions ? Math.round(actions.getBoundingClientRect().top) : null;
    const chipTops = chips.map((c) => Math.round(c.getBoundingClientRect().top));
    const buttonRows = new Set(actionButtons.map((b) => Math.round(b.getBoundingClientRect().top / 6))).size;
    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      overflow: screen.scrollHeight - screen.clientHeight,
      docOverflow: document.documentElement.scrollHeight - window.innerHeight,
      horizOverflow: document.documentElement.scrollWidth - window.innerWidth,
      pizzaTop: pizza ? Math.round(pizza.getBoundingClientRect().top) : null,
      lastContentBottom,
      actionsTop,
      actionsBottom: actions ? Math.round(actions.getBoundingClientRect().bottom) : null,
      gapToActions: actionsTop !== null ? actionsTop - lastContentBottom : null,
      chipRowCount: chipTops.length === 0 ? 0 : new Set(chipTops.map((t) => Math.round(t / 6))).size,
      breakdownHeight: breakdown ? Math.round(breakdown.getBoundingClientRect().height) : null,
      breakdownInnerOverflow: breakdown ? breakdown.scrollHeight - breakdown.clientHeight : null,
      actionButtonLabels: actionButtons.map((b) => (b.textContent ?? "").trim()),
      actionButtonRows: buttonRows,
      minButtonHeight: actionButtons.length ? Math.min(...actionButtons.map((b) => Math.round(b.getBoundingClientRect().height))) : null,
    };
  });
}

type Layout = Awaited<ReturnType<typeof measureServiceLayout>>;

function expectFits(m: Layout, tag: string) {
  expect(m.overflow, `${tag} .game-screen overflow`).toBeLessThanOrEqual(0);
  expect(m.docOverflow, `${tag} docOverflow`).toBeLessThanOrEqual(0);
  expect(m.horizOverflow, `${tag} horizOverflow`).toBeLessThanOrEqual(0);
  expect(m.pizzaTop, `${tag} pizza top <= 60`).toBeLessThanOrEqual(60);
  expect(m.actionsTop, `${tag} action bar present`).not.toBeNull();
  expect(m.lastContentBottom, `${tag} content clears the action bar by 8px`).toBeLessThanOrEqual(m.actionsTop! - 8);
  expect(m.gapToActions, `${tag} no large blank above the buttons (<= 96px)`).toBeLessThanOrEqual(96);
  expect(m.actionsBottom, `${tag} buttons end on screen`).toBeLessThanOrEqual(m.viewport.height);
  expect(m.minButtonHeight, `${tag} touch targets >= 44px`).toBeGreaterThanOrEqual(44);
  if (m.chipRowCount > 0) expect(m.chipRowCount, `${tag} chips on 1 row`).toBe(1);
}

/** The always-visible 4-axis panel (O-8): 2.0 labels (O-10), the order of #176's axes, no internal scroll. */
async function expectBreakdownPanel(page: Page, m: Layout, tag: string) {
  const panel = page.locator(".result-panel--service").getByTestId("score-breakdown-panel");
  await expect(panel).toBeVisible();
  await expect(panel.locator(".score-breakdown-panel__title")).toHaveText("点数の内訳");
  await expect(panel.locator(".score-breakdown-panel__subtitle")).toHaveText("各 100 点満点");
  const keys = await panel.locator(".score-breakdown-panel__row").evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.bar));
  expect(keys, `${tag} axis order`).toEqual(["sauce", "ingredients", "placement", "bake"]);
  await expect(panel.locator(".score-breakdown-panel__label-text")).toHaveText(["ソース", "具材の数", "並べ方", "焼き"]);
  expect(m.breakdownInnerOverflow, `${tag} panel does not scroll inside`).toBeLessThanOrEqual(0);
  expect(m.breakdownHeight!, `${tag} panel within 172px`).toBeLessThanOrEqual(172);
}

/** S1 / S2 / S3 are menu-development screens; an order result must never borrow them. */
async function expectOrderScreenOnly(page: Page) {
  await expect(page.locator(".result-panel--service")).toHaveCount(1);
  await expect(page.locator(".result-panel--discovery, .result-panel--s2, .result-panel--identified, .result-panel--known")).toHaveCount(0);
  await expect(page.locator(".result-panel")).not.toContainText("NEW MENU");
  await expect(page.locator(".result-panel")).not.toContainText("新メニューとして開発しました");
  await expect(page.locator(".result-panel")).not.toContainText("判明");
}

test.describe("Issue #956 PR-4: order result screen", () => {
  test("order: 4-axis panel always visible, 2-row buttons, 1 screen; 📊 くわしく opens the modal without 総合", async ({ page }, testInfo) => {
    test.setTimeout(150_000);
    const vp = testInfo.project.name.replace("iphone-", "");
    await serveMargheritaOrder(page, shopSave());
    await hold(page, 2000);
    const m = await measureServiceLayout(page);
    console.log(`[order ${vp}]`, JSON.stringify(m));
    await capture(page, `01-order-${vp}`);
    if (!STRICT) return;

    expectFits(m, `order ${vp}`);
    await expectBreakdownPanel(page, m, `order ${vp}`);
    await expectOrderScreenOnly(page);

    // O-2 (case X): 次の注文へ on its own row, then the two practice buttons side by side, told apart by verb.
    expect(m.actionButtonLabels).toEqual(["🧾 次の注文へ", "🔁 同じピザを練習", "📋 ほかのピザを練習"]);
    expect(m.actionButtonRows).toBe(2);
    await expect(page.getByRole("button", { name: /練習でもう一度つくる/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /メニューから選んで練習する/ })).toHaveCount(0);

    // The old 「📊 点数の内訳」 link is replaced by the panel's 「📊 くわしく」.
    await expect(page.locator(".result-panel--service .result-breakdown-open")).toHaveCount(0);
    const details = page.getByTestId("score-breakdown-panel-details-btn");
    await details.click();
    const dialog = page.getByRole("dialog", { name: "点数の内訳" });
    await expect(dialog).toBeVisible();
    await hold(page, 1600);
    await capture(page, `01-order-modal-${vp}`);
    await expect(dialog.locator('[data-breakdown-section="total"]')).toHaveCount(0);
    await expect(dialog.locator('[data-breakdown-section="reward"]')).toBeVisible();
    await expect(dialog.locator('[data-breakdown-section="cut"]')).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(details).toBeFocused();
    await hold(page, 800);

    // 「ほかのピザを練習」 still goes to the menu selection (behaviour unchanged).
    await page.getByRole("button", { name: "📋 ほかのピザを練習" }).click();
    await expect(page.locator(".pizza-select-screen")).toBeVisible();
    await hold(page, 1200);
  });

  for (const [minStars, met] of [
    [3, true],
    [4, false],
  ] as const) {
    test(`order with a ★${minStars} condition (${met ? "met" : "missed"}): chip row stays 1 line, still 1 screen`, async ({ page }, testInfo) => {
      test.setTimeout(150_000);
      const vp = testInfo.project.name.replace("iphone-", "");
      await serveMargheritaOrder(page, shopSave({ condition: { kind: "QUALITY", minStars } }), { clumped: true });
      await hold(page, 2500);
      const m = await measureServiceLayout(page);
      console.log(`[order-condition-${met ? "met" : "missed"} ${vp}]`, JSON.stringify(m));
      await capture(page, `02-order-condition-${met ? "met" : "missed"}-${vp}`);
      if (!STRICT) return;

      expectFits(m, `condition ${vp}`);
      await expectBreakdownPanel(page, m, `condition ${vp}`);
      await expect(page.getByTestId("result-condition-chip")).toHaveAttribute("data-condition-met", String(met));
    });
  }

  test("practice (same pizza again): practice note, no chips, same panel and 2 buttons", async ({ page }, testInfo) => {
    test.setTimeout(200_000);
    const vp = testInfo.project.name.replace("iphone-", "");
    await serveMargheritaOrder(page, shopSave());
    const retry = STRICT ? page.getByRole("button", { name: "🔁 同じピザを練習" }) : page.getByRole("button", { name: "練習でもう一度つくる" });
    await retry.click();
    await page.waitForSelector(".pizza-stage");
    await cookMargherita(page);
    await hold(page, 2000);
    const m = await measureServiceLayout(page);
    console.log(`[practice ${vp}]`, JSON.stringify(m));
    await capture(page, `03-practice-${vp}`);
    if (!STRICT) return;

    expectFits(m, `practice ${vp}`);
    await expectBreakdownPanel(page, m, `practice ${vp}`);
    await expectOrderScreenOnly(page);
    await expect(page.getByTestId("result-practice")).toBeVisible();
    await expect(page.getByTestId("result-chips")).toHaveCount(0);
    // A practice result offers no next order: the same two practice buttons, as the S1 two-CTA bar (primary over secondary).
    expect(m.actionButtonLabels).toEqual(["🔁 同じピザを練習", "📋 ほかのピザを練習"]);
    expect(m.actionButtonRows).toBe(2);
  });

  test("promotion: one event-slot line opens the modal's お店 section; still 1 screen", async ({ page }, testInfo) => {
    test.setTimeout(150_000);
    const vp = testInfo.project.name.replace("iphone-", "");
    await serveMargheritaOrder(page, shopSave({ reputation: 39, awaiting: ["tonno-e-cipolla"] }));
    await hold(page, 2000);
    const m = await measureServiceLayout(page);
    console.log(`[promotion ${vp}]`, JSON.stringify(m));
    await capture(page, `04-order-promotion-${vp}`);
    if (!STRICT) return;

    expectFits(m, `promotion ${vp}`);
    await expectBreakdownPanel(page, m, `promotion ${vp}`);
    await expectOrderScreenOnly(page);
    const slot = page.getByTestId("result-event-slot");
    await expect(slot).toBeVisible();
    await expect(page.getByTestId("result-rank-up")).toContainText("一人前（小さな店）に昇格！");
    const slotBox = await slot.boundingBox();
    expect(slotBox!.height, "event slot <= 48px (2 lines)").toBeLessThanOrEqual(48);
    // The promotion brought materials: the existing 「お店へ」 shortcut stays, on the same row as the event line.
    const shop = page.getByTestId("result-event-row").getByRole("button", { name: /お店へ/ });
    await expect(shop).toBeVisible();
    const shopBox = await shop.boundingBox();
    expect(Math.abs(shopBox!.y + shopBox!.height / 2 - (slotBox!.y + slotBox!.height / 2)), "same row").toBeLessThanOrEqual(2);
    expect(shopBox!.height, "touch target").toBeGreaterThanOrEqual(38);
    // The three detail lines moved to the modal (shown exactly once there, not on the main screen).
    await expect(page.locator(".result-panel--service > .result-reputation--promotion")).toHaveCount(0);
    await slot.click();
    const dialog = page.getByRole("dialog", { name: "点数の内訳" });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('[data-breakdown-section="shop"]')).toBeVisible();
    await expect(dialog.locator('[data-breakdown-section="total"]')).toHaveCount(0);
    await hold(page, 1800);
    await capture(page, `04-order-promotion-modal-${vp}`);
    await dialog.getByRole("button", { name: "閉じる" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(slot).toBeFocused();
  });
});
