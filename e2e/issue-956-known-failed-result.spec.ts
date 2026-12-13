import { mkdirSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, completeEmptyFinishIfOffered, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";
import { chipOnTrayOrPin } from "./support/handPick";
import { runOnlyOnWidth } from "./support/projectGuard";

/**
 * Issue #956: ALREADY_DISCOVERED (既知) and FAILED (失敗) result screens — UI alignment with PR-1..PR-3
 * (ScoreBreakdownPanel, 1-row chips, S2 findings frame, 2-row bottom CTA bar) & 1-screen fit at
 * 390x844, 360x800, and 375x667 (Issue #995 height adaptation).
 *
 * Design doc: docs/design/TETO_ISSUE-956_MENU-DEV-RESULT-UI_DESIGN_2026-12-03.md (§3.4, §4.1–4.3, §6, §7.2)
 *
 * Env flags:
 * - `HV_BEFORE=1`: capture-only baseline mode (for `main` before screenshots/metrics without strict assertions)
 * - `HV_SCREENSHOT_DIR=<dir>`: save PNGs into `<dir>`
 * - `HV_VIDEO=1`: record 390x844 video with human-readable pauses
 */

const SAVE_KEY = "teto-pizza-save-v1";
const FREE_COOK_BAKE_TARGET = { start: 58, end: 78 };
const RAW_BAKE = { start: 20, end: 30 };
const SHORT_VIEWPORT = { width: 375, height: 667 } as const;
const STRICT = !process.env.HV_BEFORE;

const STARTERS = ["tomato-sauce", "mozzarella", "basil"];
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

async function openShopHome(page: Page, saveData: object, viewport?: { width: number; height: number }) {
  if (viewport) await page.setViewportSize(viewport);
  await page.goto("icons/icon-16.png");
  await page.evaluate(
    ([key, value]) => {
      localStorage.clear();
      localStorage.setItem(key, value);
    },
    [SAVE_KEY, JSON.stringify(saveData)] as const,
  );
  await page.goto("/");
  await page.waitForSelector(".app-frame");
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

function knownSave(bestScore: number, bestStars: 1 | 2 | 3 | 4 | 5) {
  return {
    schemaVersion: 2,
    dex: [{ recipeId: "margherita", discovered: true, bestScore, bestStars, timesMade: 1 }],
    pitzBalance: 100,
    ownedIngredientIds: [...STARTERS],
    missionBest: {},
    inventory: {},
    starterGrantClaimedRecipeIds: [],
    unlockedForShopIngredientIds: [],
    shopProgress: { reputation: 5, grantedMenuRecipeIds: [] },
  };
}

function researchFailedSave() {
  return {
    schemaVersion: 2,
    dex: [{ recipeId: "margherita", discovered: true, bestScore: 72, bestStars: 3, timesMade: 1 }],
    pitzBalance: 100,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "egg", "mushroom"],
    missionBest: {},
    inventory: { egg: 5, mushroom: 5 },
    starterGrantClaimedRecipeIds: [],
    unlockedForShopIngredientIds: ["egg", "mushroom"],
    shopProgress: { reputation: 5, grantedMenuRecipeIds: [] },
  };
}

async function cookKnownMargherita(page: Page, opts: { withQuantityNote?: boolean } = {}) {
  await page.locator(".cta-button--free-cook").first().click();
  await page.waitForSelector(".pizza-stage");
  await completeDoughStep(page);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  await (await chipOnTrayOrPin(page, /トマトソース/)).click();
  await paintSauceRing(page, 25, 16);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  const spot = await place(page, [[/モッツァレラ/, opts.withQuantityNote ? 4 : 3]], 0);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  await place(page, [[/バジル/, 2]], spot);
  await hold(page, 800);
  await bakeToTarget(page, FREE_COOK_BAKE_TARGET);
  await finishAfterBake(page);
  await page.waitForSelector(".result-panel");
}

async function cookFailedResearch(page: Page) {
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
  await bakeToTarget(page, RAW_BAKE);
  await page.waitForSelector(".result-panel--failed");
}

async function cookFailedTargetless(page: Page) {
  await page.locator(".cta-button--free-cook").first().click();
  await page.waitForSelector(".pizza-stage");
  await completeDoughStep(page);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  await (await chipOnTrayOrPin(page, /トマトソース/)).click();
  await paintSauceRing(page, 25, 16);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  await place(page, [[/バジル/, 2]], 0);
  await hold(page, 800);
  await bakeToTarget(page, RAW_BAKE);
  await page.waitForSelector(".result-panel--failed");
}

async function measureResultLayout(page: Page) {
  return page.evaluate(() => {
    const screen = document.querySelector(".game-screen") as HTMLElement;
    const panel = document.querySelector(".result-panel") as HTMLElement;
    const pizza = document.querySelector(".pizza-dough") as HTMLElement | null;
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
    // 行の数え方: 上端が 6px 以内のチップは同じ行（旧: `Math.round(top / 6)` のバケット。バケット境界をまたぐ 1px のずれで、1 行のチップが 2 行と数えられていた）。
    const sortedTops = [...chipTops].sort((x, y) => x - y);
    const chipRowCount = sortedTops.length === 0 ? 0 : sortedTops.filter((t, i) => i === 0 || t - sortedTops[i - 1] > 6).length;

    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      overflow: screen.scrollHeight - screen.clientHeight,
      docOverflow: document.documentElement.scrollHeight - document.documentElement.clientHeight,
      horizOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      pizzaTop: pizza ? Math.round(pizza.getBoundingClientRect().top) : null,
      pizzaHeight: pizza ? Math.round(pizza.getBoundingClientRect().height) : null,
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

function assertLayoutFit(
  m: Awaited<ReturnType<typeof measureResultLayout>>,
  label: string,
  vp: { width: number; height: number },
  opts: { minGap?: number; shortViewport?: boolean } = {},
) {
  const minGap = opts.minGap ?? 8;
  expect(m.overflow, `${label} .game-screen overflow`).toBeLessThanOrEqual(0);
  expect(m.docOverflow, `${label} docOverflow`).toBeLessThanOrEqual(0);
  expect(m.horizOverflow, `${label} horizOverflow`).toBeLessThanOrEqual(0);
  expect(m.pizzaTop, `${label} pizza top <= 60`).toBeLessThanOrEqual(60);
  expect(m.chipRowCount, `${label} chips on 1 row`).toBe(1);
  if (m.panelOverflow !== null) {
    expect(m.panelOverflow, `${label} panel no internal scroll`).toBeLessThanOrEqual(0);
  }
  expect(m.actionsTop, `${label} actions present`).not.toBeNull();
  expect(m.lastContentBottom, `${label} content clears actions by >= ${minGap}px`).toBeLessThanOrEqual(m.actionsTop! - minGap);
  expect(m.gapToActions, `${label} gap <= 96px`).toBeLessThanOrEqual(96);
  expect(m.actionsBottom, `${label} actions within viewport`).toBeLessThanOrEqual(vp.height + 1);
  expect(m.minActionBtnHeight, `${label} action CTA buttons >= 44px`).toBeGreaterThanOrEqual(44);
  for (const row of m.breakdownRowBottoms) {
    expect(row.bottom, `${label} breakdown row (${row.key}) fully above actions bar`).toBeLessThanOrEqual(m.actionsTop! - 8);
  }
  if (m.breakdownNotesBottom !== null) {
    expect(m.breakdownNotesBottom, `${label} breakdown notes fully above actions bar`).toBeLessThanOrEqual(m.actionsTop! - 8);
  }
  if (!opts.shortViewport) {
    if (vp.width >= 390) {
      expect(m.totalUsedHeight, `${label} total height <= 798`).toBeLessThanOrEqual(798);
      if (m.panelHeight !== null) expect(m.panelHeight, `${label} panel <= 172`).toBeLessThanOrEqual(172);
    } else {
      expect(m.totalUsedHeight, `${label} total height <= 762`).toBeLessThanOrEqual(762);
      if (m.panelHeight !== null) expect(m.panelHeight, `${label} panel <= 164`).toBeLessThanOrEqual(164);
    }
  }
}

test.describe("Issue #956: ALREADY_DISCOVERED (既知) & FAILED (失敗) result screens", () => {
  test.setTimeout(120_000);

  test("KNOWN normal (既知・通常): 1-screen fit, chips, ScoreBreakdownPanel, modal, 2-row CTAs", async ({ page }) => {
    await openShopHome(page, knownSave(95, 5));
    await cookKnownMargherita(page);
    await page.waitForTimeout(200);

    const vp = page.viewportSize()!;
    const vpTag = `${vp.width}x${vp.height}`;
    const m = await measureResultLayout(page);
    console.log(`[known-normal ${vpTag}]`, JSON.stringify(m));
    await capture(page, `known-normal-${vpTag}`);
    await hold(page, 2200);

    if (!STRICT) return;

    assertLayoutFit(m, `known-normal ${vpTag}`, vp);

    const panel = page.locator(".result-panel--known");
    await expect(panel).toBeVisible();
    await expect(page.locator(".result-panel--discovery")).toHaveCount(0);
    await expect(panel.locator(".free-cook-known")).toHaveText("マルゲリータができた！（メニューにあります）");
    await expect(panel.locator(".discovered-banner--best")).toHaveCount(0);
    await expect(page.getByTestId("result-pitz")).toContainText("Pitz");
    await expect(page.getByTestId("result-research-points")).toContainText("研究 +1");

    // ScoreBreakdownPanel + modal without duplicate total section
    await expect(page.getByTestId("score-breakdown-panel")).toBeVisible();
    await page.getByTestId("score-breakdown-panel-details-btn").click();
    const dialog = page.getByRole("dialog", { name: "点数の内訳" });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('[data-breakdown-section="total"]')).toHaveCount(0);
    await expect(dialog.locator('[data-breakdown-section="reward"]')).toBeVisible();
    await expect(dialog.getByTestId("pitz-row-research-points")).toContainText("研究ポイント");
    await capture(page, `known-normal-modal-${vpTag}`);
    await hold(page, 1800);
    await dialog.getByRole("button", { name: "閉じる" }).click();
    await expect(dialog).toHaveCount(0);

    await expect(panel.locator(".result-panel__actions .cta-button--primary")).toHaveText("もう一度試す");
    await expect(panel.locator(".result-panel__actions .cta-button--secondary")).toHaveText("レシピを選んで作る");
  });

  // Scoring 3.0 S2 (Issue #176, O-12): menu development has no score, so a known recipe made there never takes a NEW BEST
  // (the save's low BEST is left as it is). The quantity note and the 1-screen fit are unchanged.
  test("KNOWN + quantity note (既知、メニュー開発は NEW BEST なし): 1-screen fit with breakdown note", async ({ page }) => {
    await openShopHome(page, knownSave(10, 1));
    await cookKnownMargherita(page, { withQuantityNote: true });
    await page.waitForTimeout(200);

    const vp = page.viewportSize()!;
    const vpTag = `${vp.width}x${vp.height}`;
    const m = await measureResultLayout(page);
    console.log(`[known-new-best ${vpTag}]`, JSON.stringify(m));
    await capture(page, `known-new-best-${vpTag}`);
    await hold(page, 2200);

    if (!STRICT) return;

    assertLayoutFit(m, `known-new-best ${vpTag}`, vp);

    const panel = page.locator(".result-panel--known");
    await expect(panel).toBeVisible();
    await expect(panel.locator(".free-cook-known")).toHaveText("マルゲリータができた！（メニューにあります）");
    await expect(panel.locator(".discovered-banner--best")).toHaveCount(0);
    await expect(page.getByTestId("score-breakdown-panel-notes")).toBeVisible();
  });

  test("FAILED research (失敗・研究中): 1-screen fit, S2 findings frame, kept note, 1-row chips, 2-row CTAs", async ({ page }) => {
    await openShopHome(page, researchFailedSave());
    await cookFailedResearch(page);
    await page.waitForTimeout(200);

    const vp = page.viewportSize()!;
    const vpTag = `${vp.width}x${vp.height}`;
    const m = await measureResultLayout(page);
    console.log(`[failed-research ${vpTag}]`, JSON.stringify(m));
    await capture(page, `failed-research-${vpTag}`);
    await hold(page, 2200);

    if (!STRICT) return;

    assertLayoutFit(m, `failed-research ${vpTag}`, vp, { minGap: 16 });

    const panel = page.locator(".result-panel--failed.result-panel--failed-free");
    await expect(panel).toBeVisible();
    await expect(panel.locator(".result-panel__heading--failed")).toHaveText("失敗");
    await expect(panel.locator("[data-research-context]")).toContainText("研究中 ？？？ピザ");
    await expect(panel.locator(".result-panel__failed-reason")).toHaveText("生焼けで提供できません");
    await expect(page.getByTestId("research-rows")).toBeVisible();
    await expect(page.getByTestId("research-failed-kept")).toHaveText("使った材料の○×は残ったよ");
    await expect(panel.getByRole("button", { name: /ヒントを見る/ })).toBeVisible();
    await expect(page.getByTestId("result-research-points")).toContainText("研究 +1");
    await expect(panel.locator(".pitz-credit-summary--failed")).toContainText("+0 Pitz");

    // 2-row bottom CTA bar: 試作ノート & レシピを選んで作る share the 2nd row
    const nbBtn = panel.getByRole("button", { name: /試作ノート/ });
    const backBtn = panel.getByRole("button", { name: "レシピを選んで作る" });
    const nbBox = (await nbBtn.boundingBox())!;
    const backBox = (await backBtn.boundingBox())!;
    expect(Math.abs(nbBox.y - backBox.y)).toBeLessThanOrEqual(4);

    // Open & close Trial Notebook
    await nbBtn.click();
    await expect(page.locator("[data-trial-notebook]")).toBeVisible();
    await hold(page, 1200);
    await page.locator("[data-trial-notebook]").getByRole("button", { name: /結果にもどる/ }).click();
    await expect(page.locator("[data-trial-notebook]")).toHaveCount(0);
  });

  test("FAILED targetless (失敗・研究なし): 1-screen fit, chips, +0 Pitz, 2-row CTAs", async ({ page }) => {
    await openShopHome(page, knownSave(72, 3));
    await cookFailedTargetless(page);
    await page.waitForTimeout(200);

    const vp = page.viewportSize()!;
    const vpTag = `${vp.width}x${vp.height}`;
    const m = await measureResultLayout(page);
    console.log(`[failed-targetless ${vpTag}]`, JSON.stringify(m));
    await capture(page, `failed-targetless-${vpTag}`);
    await hold(page, 2000);

    if (!STRICT) return;

    assertLayoutFit(m, `failed-targetless ${vpTag}`, vp, { minGap: 16 });

    const panel = page.locator(".result-panel--failed.result-panel--failed-free");
    await expect(panel).toBeVisible();
    await expect(panel.locator(".result-panel__heading--failed")).toHaveText("失敗");
    await expect(panel.locator("[data-research-context]")).toHaveCount(0);
    await expect(panel.locator(".result-panel__failed-reason")).toHaveText("生焼けで提供できません");
    await expect(page.getByTestId("research-rows")).toHaveCount(0);
    await expect(page.getByTestId("research-failed-kept")).toHaveCount(0);
    await expect(panel.getByRole("button", { name: /ヒントを見る/ })).toBeVisible();
    await expect(page.getByTestId("result-research-points")).toContainText("研究 +1");
    await expect(panel.locator(".pitz-credit-summary--failed")).toContainText("+0 Pitz");
    await expect(panel.getByRole("button", { name: /試作ノート/ })).toHaveCount(0);
  });
});

test.describe("Issue #956 + #995: Short viewport (375x667) 1-screen fit for KNOWN & FAILED", () => {
  test.setTimeout(120_000);
  test.beforeEach(() => runOnlyOnWidth(test.info(), 390));

  test("KNOWN NEW BEST + quantity note at 375x667: 1-screen fit, all breakdown rows + note visible", async ({ page }) => {
    await openShopHome(page, knownSave(10, 1), SHORT_VIEWPORT);
    await cookKnownMargherita(page, { withQuantityNote: true });
    await page.waitForTimeout(200);

    const m = await measureResultLayout(page);
    console.log("[known-new-best 375x667]", JSON.stringify(m));
    await capture(page, "known-new-best-375x667");
    await hold(page, 1800);

    if (!STRICT) return;

    await expect(page.getByTestId("score-breakdown-panel-notes")).toBeVisible();
    assertLayoutFit(m, "known-new-best 375x667", SHORT_VIEWPORT, { shortViewport: true });
    expect(m.breakdownRowBottoms.map((r) => r.key)).toEqual(["sauce", "ingredients", "placement", "bake"]);
    expect(m.breakdownNotesBottom, "known-new-best 375x667 quantity note present").not.toBeNull();
  });

  test("FAILED research at 375x667: 1-screen fit without scroll, ○× + kept note + +0 Pitz above 2-row actions", async ({ page }) => {
    await openShopHome(page, researchFailedSave(), SHORT_VIEWPORT);
    await cookFailedResearch(page);
    await page.waitForTimeout(200);

    const m = await measureResultLayout(page);
    console.log("[failed-research 375x667]", JSON.stringify(m));
    await capture(page, "failed-research-375x667");
    await hold(page, 1800);

    if (!STRICT) return;

    await expect(page.getByTestId("research-rows")).toBeVisible();
    await expect(page.getByTestId("research-failed-kept")).toBeVisible();
    assertLayoutFit(m, "failed-research 375x667", SHORT_VIEWPORT, { minGap: 16, shortViewport: true });
  });
});
