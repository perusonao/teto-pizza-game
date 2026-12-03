import { mkdirSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, completeEmptyFinishIfOffered, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";
import { chipOnTrayOrPin } from "./support/handPick";
import { RECIPES } from "../src/data/recipes";

/**
 * Issue #956 PR-3: S2 (unmatched / ORIGINAL) and S3 (identifiedAwaiting) result screen hierarchy & 1-screen fit
 * at 390x844 and 360x800 (`?progression=shop`).
 *
 * Design doc: docs/design/TETO_ISSUE-956_MENU-DEV-RESULT-UI_DESIGN_2026-12-03.md (§3.2, §3.3, §4.1–4.4, §6, §7.2)
 * Owner decisions: O-1..O-10 (2026-12-03) + PR #987 6 decisions (ALREADY_DISCOVERED is out of scope).
 *
 * Env flags:
 * - `HV_BEFORE=1`: capture-only baseline mode (for `main` before screenshots/metrics without PR-3 assertions)
 * - `HV_SCREENSHOT_DIR=<dir>`: save PNGs into `<dir>`
 * - `HV_VIDEO=1`: record 390x844 video with human-readable pauses
 */

const SAVE_KEY = "teto-pizza-save-v1";
const FREE_COOK_BAKE_TARGET = { start: 58, end: 78 };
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
  test.use({ video: { mode: "on", size: { width: 390, height: 844 } } });
}

const hold = (page: Page, ms = 1400) => page.waitForTimeout(process.env.HV_VIDEO ? ms : 0);

async function capture(page: Page, name: string) {
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${name}.png` });
}

async function openShopHome(page: Page, saveData: object) {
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

function s2ResearchSave() {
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

function s2TargetlessSave() {
  return {
    schemaVersion: 2,
    dex: [{ recipeId: "margherita", discovered: true, bestScore: 72, bestStars: 3, timesMade: 1 }],
    pitzBalance: 100,
    ownedIngredientIds: [...STARTERS],
    missionBest: {},
    inventory: {},
    starterGrantClaimedRecipeIds: [],
    unlockedForShopIngredientIds: [],
    shopProgress: { reputation: 5, grantedMenuRecipeIds: [] },
  };
}

function s3IdentifiedSave(alreadyAwaiting: boolean) {
  const dexIds = alreadyAwaiting ? [...MEAT_OTHERS, "meat-lovers"] : MEAT_OTHERS;
  return {
    schemaVersion: 2,
    dex: dexIds.map((recipeId) => ({ recipeId, discovered: true, bestScore: 60, bestStars: 1, timesMade: 1 })),
    pitzBalance: 50,
    ownedIngredientIds: [...STARTERS, ...MEAT],
    missionBest: {},
    inventory: { bacon: 4, ham: 2, pepperoni: 2, sausage: 4 },
    starterGrantClaimedRecipeIds: [],
    unlockedForShopIngredientIds: [...MEAT],
    shopProgress: {
      reputation: 39,
      grantedMenuRecipeIds: [],
      ...(alreadyAwaiting ? { awaitingMenuRecipeIds: ["meat-lovers"] } : {}),
    },
  };
}

async function cookS2Research(page: Page) {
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
  let spot = await place(page, [[/モッツァレラ/, 2]], 0);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  // Mix basil + mushroom + egg -> unmatched ORIGINAL while researching egg (bismarck)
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

async function cookS2Targetless(page: Page) {
  await page.locator(".cta-button--free-cook").first().click();
  await page.waitForSelector(".pizza-stage");
  await completeDoughStep(page);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  await (await chipOnTrayOrPin(page, /トマトソース/)).click();
  await paintSauceRing(page, 25, 16);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  // Skip cheese -> tomato-sauce + basil only -> unmatched ORIGINAL
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  await place(page, [[/バジル/, 2]], 0);
  await hold(page, 800);
  await bakeToTarget(page, FREE_COOK_BAKE_TARGET);
  await finishAfterBake(page);
  await page.waitForSelector(".result-panel--original");
}

async function cookMeatLoversFreely(page: Page) {
  await page.locator(".cta-button--free-cook").first().click();
  await page.waitForSelector(".pizza-stage");
  await completeDoughStep(page);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  await (await chipOnTrayOrPin(page, /トマトソース/)).click();
  await paintSauceRing(page, 25, 16);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  let spot = await place(page, [[/モッツァレラ/, 2]], 0);
  await bar(page).getByRole("button", { name: /次へ/ }).click();
  await place(
    page,
    [
      [/ベーコン/, 2],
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

async function measureResultLayout(page: Page) {
  return page.evaluate(() => {
    const screen = document.querySelector(".game-screen") as HTMLElement;
    const panel = document.querySelector(".result-panel") as HTMLElement;
    const pizza = document.querySelector(".pizza-dough") as HTMLElement | null;
    const actions = document.querySelector(".result-panel__actions") as HTMLElement | null;
    const chips = Array.from(document.querySelectorAll(".result-chips > *")) as HTMLElement[];
    const breakdown = document.querySelector(".score-breakdown-panel, .result-findings-panel") as HTMLElement | null;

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
      chipRowCount,
      panelHeight: breakdown ? Math.round(breakdown.getBoundingClientRect().height) : null,
      panelOverflow: breakdown ? breakdown.scrollHeight - breakdown.clientHeight : null,
      lastContentBottom,
      actionsTop,
      actionsBottom,
      actionsHeight,
      gapToActions,
      totalUsedHeight: actionsBottom !== null ? lastContentBottom + actionsHeight : lastContentBottom,
    };
  });
}

function assertLayoutFit(m: Awaited<ReturnType<typeof measureResultLayout>>, label: string, vp: { width: number; height: number }) {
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
  expect(m.actionsBottom, `${label} actions within viewport`).toBeLessThanOrEqual(vp.height + 1);
  if (vp.width >= 390) {
    expect(m.totalUsedHeight, `${label} total height <= 798`).toBeLessThanOrEqual(798);
    if (m.panelHeight !== null) expect(m.panelHeight, `${label} panel <= 172`).toBeLessThanOrEqual(172);
  } else {
    expect(m.totalUsedHeight, `${label} total height <= 762`).toBeLessThanOrEqual(762);
    if (m.panelHeight !== null) expect(m.panelHeight, `${label} panel <= 164`).toBeLessThanOrEqual(164);
  }
}

test.describe("Issue #956 PR-3: S2 (unmatched) & S3 (identifiedAwaiting) result screens", () => {
  test.setTimeout(120_000);

  test("S2 research (未発見・研究中): 1-screen fit, findings frame, ? popover (O-6), 2-row CTAs", async ({ page }) => {
    await openShopHome(page, s2ResearchSave());
    await cookS2Research(page);
    await page.waitForTimeout(200);

    const vp = page.viewportSize()!;
    const vpTag = `${vp.width}x${vp.height}`;
    const m = await measureResultLayout(page);
    console.log(`[S2-research ${vpTag}]`, JSON.stringify(m));
    await capture(page, `s2-research-${vpTag}`);
    await hold(page, 2200);

    if (!STRICT) return;

    assertLayoutFit(m, `S2-research ${vpTag}`, vp);

    const panel = page.locator(".result-panel--original");
    await expect(panel).toContainText("試作の結果");
    await expect(panel).toContainText("研究中 ？？？ピザ");
    await expect(panel).toContainText("まだ新しいレシピは見つかっていません");
    await expect(page.getByTestId("research-rows")).toBeVisible();
    await expect(page.getByTestId("result-research-points")).toContainText("研究 +1");

    // 2-row bottom bar: 試作ノート and レシピを選んで作る share the second row
    const nbBtn = panel.getByRole("button", { name: /試作ノート/ });
    const backBtn = panel.getByRole("button", { name: "レシピを選んで作る" });
    const nbBox = (await nbBtn.boundingBox())!;
    const backBox = (await backBtn.boundingBox())!;
    expect(Math.abs(nbBox.y - backBox.y)).toBeLessThanOrEqual(4);

    // O-6: explanation note hidden until ? button is tapped
    await expect(page.getByTestId("original-help-popover")).toHaveCount(0);
    await page.getByTestId("original-help-btn").click();
    const popover = page.getByTestId("original-help-popover");
    await expect(popover).toBeVisible();
    await expect(popover).toContainText("試作結果とノートを見て、次に試す材料を考えてみよう。");
    await capture(page, `s2-research-help-${vpTag}`);
    await hold(page, 1800);
    await page.getByTestId("original-help-btn").click();
    await expect(page.getByTestId("original-help-popover")).toHaveCount(0);

    // Open and close Trial Notebook from the 2nd row button
    await nbBtn.click();
    await expect(page.locator("[data-trial-notebook]")).toBeVisible();
    await hold(page, 1200);
    await page.locator("[data-trial-notebook]").getByRole("button", { name: /結果にもどる/ }).click();
    await expect(page.locator("[data-trial-notebook]")).toHaveCount(0);
  });

  test("S2 targetless (未発見・研究なし): 1-screen fit, used-ingredients frame, ? popover (O-6)", async ({ page }) => {
    await openShopHome(page, s2TargetlessSave());
    await cookS2Targetless(page);
    await page.waitForTimeout(200);

    const vp = page.viewportSize()!;
    const vpTag = `${vp.width}x${vp.height}`;
    const m = await measureResultLayout(page);
    console.log(`[S2-targetless ${vpTag}]`, JSON.stringify(m));
    await capture(page, `s2-targetless-${vpTag}`);
    await hold(page, 2200);

    if (!STRICT) return;

    assertLayoutFit(m, `S2-targetless ${vpTag}`, vp);

    const panel = page.locator(".result-panel--original");
    await expect(panel).toContainText("試作の結果");
    await expect(panel).not.toContainText("研究中");
    await expect(page.getByTestId("research-rows")).toHaveCount(0);
    await expect(panel.getByRole("list", { name: "使った材料" })).toBeVisible();

    await page.getByTestId("original-help-btn").click();
    const popover = page.getByTestId("original-help-popover");
    await expect(popover).toBeVisible();
    await expect(popover).toContainText("ヒントを見ながら、次に試す材料を考えてみよう。");
    await hold(page, 1200);
    await page.getByTestId("original-help-btn").click();
    await expect(page.getByTestId("original-help-popover")).toHaveCount(0);
  });

  test("S3 identifiedAwaiting first time (判明・初回): 1-screen fit, short copy (O-5), panel, modal, Dex CTA", async ({ page }) => {
    await openShopHome(page, s3IdentifiedSave(false));
    await cookMeatLoversFreely(page);
    await page.waitForTimeout(200);

    const vp = page.viewportSize()!;
    const vpTag = `${vp.width}x${vp.height}`;
    const m = await measureResultLayout(page);
    console.log(`[S3-first ${vpTag}]`, JSON.stringify(m));
    await capture(page, `s3-first-${vpTag}`);
    await hold(page, 2200);

    if (!STRICT) return;

    assertLayoutFit(m, `S3-first ${vpTag}`, vp);

    // No NEW MENU celebration
    await expect(page.locator(".result-panel--discovery")).toHaveCount(0);
    await expect(page.locator(".discovered-banner--new-pizza")).toHaveCount(0);

    // O-5: short body
    const identified = page.getByTestId("result-identified");
    await expect(identified).toContainText("ミートラヴァーズのレシピが判明した！");
    await expect(identified).toContainText("小さな店になったらメニューに載せよう！");
    await expect(identified).not.toContainText("仕込みも設備も");

    // ScoreBreakdownPanel + modal
    await expect(page.getByTestId("score-breakdown-panel")).toBeVisible();
    await page.getByTestId("score-breakdown-panel-details-btn").click();
    const dialog = page.getByRole("dialog", { name: "点数の内訳" });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('[data-breakdown-section="total"]')).toHaveCount(0);
    await expect(dialog.locator('[data-breakdown-section="reward"]')).toBeVisible();
    await capture(page, `s3-first-modal-${vpTag}`);
    await hold(page, 1800);
    await dialog.getByRole("button", { name: "閉じる" }).click();
    await expect(dialog).toHaveCount(0);

    // Primary CTA opens Dex overlay
    const primary = page.locator(".result-panel__actions .cta-button--primary");
    await expect(primary).toContainText("図鑑を見る");
    await primary.click();
    await expect(page.locator(".dex-overlay")).toBeVisible();
    await hold(page, 1200);
    await page.locator(".dex-overlay__header").getByRole("button", { name: "閉じる" }).click();
    await expect(page.locator(".dex-overlay")).toHaveCount(0);
  });

  test("S3 identifiedAwaiting repeat (判明・2回目以降): 1-screen fit, repeat heading, back primary CTA", async ({ page }) => {
    await openShopHome(page, s3IdentifiedSave(true));
    await cookMeatLoversFreely(page);
    await page.waitForTimeout(200);

    const vp = page.viewportSize()!;
    const vpTag = `${vp.width}x${vp.height}`;
    const m = await measureResultLayout(page);
    console.log(`[S3-repeat ${vpTag}]`, JSON.stringify(m));
    await capture(page, `s3-repeat-${vpTag}`);
    await hold(page, 2000);

    if (!STRICT) return;

    assertLayoutFit(m, `S3-repeat ${vpTag}`, vp);

    const identified = page.getByTestId("result-identified");
    await expect(identified).toContainText("ミートラヴァーズができた！（レシピ判明ずみ）");
    await expect(identified).toContainText("小さな店になったらメニューに載せよう！");
    await expect(page.locator(".result-panel__actions .cta-button--primary")).toHaveText("レシピを選んで作る");
    await expect(page.locator(".result-panel__actions .cta-button--secondary")).toHaveText("もう一度試す");
  });
});
