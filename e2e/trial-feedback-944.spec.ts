import { mkdirSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { test } from "./support/failureEvidence"; // #394: DOM / waiting location on failure
import { bakeToTarget, completeDoughStep, tapDoughPercent } from "./gestures";
import { openShopScene } from "./support/shopResearchSave";
import { shopResearchScene } from "../src/logic/testSupport/shopResearchScene";
import { chipOnTrayOrPin } from "./support/handPick";
import { pickResearchTargetIfPrompted, startTargetlessFreeCook } from "./support/startFreeCook";

/**
 * Issue #944 Phase 3 (Contract 2.2 §16; Owner decisions F-1..F-10, 2026-12-10): the L1 line, played for real.
 *
 * Each of the four adopted recipes with a way of cooking is the only research entry of its shop scene. Its exact ingredients
 * are cooked the DEFAULT way (round pan, every piece before the bake, nothing seared): the trial is an ORIGINAL, and the
 * RESULT's shortcut row is the one fixed L1 line + 💡 ヒントを見る. The line names no axis, ingredient or recipe and is the same
 * for all four; the pan / sear notices step aside (design §3.5). A retry of the same combination keeps L1 next to 試作#1.
 *
 * Optional output: HV_SCREENSHOT_DIR (screenshots), HV_VIDEO=1 (Playwright video, 390x844; delivered directly, never committed).
 */
/** `HOW_LAYER_LINE_JA` (src/components/ResultPanel.tsx; importing the panel here pulls in its images). Pinned equal by
 *  src/state/trialFeedback944.phase1a.test.tsx. */
export const HOW_LAYER_LINE_E2E = '\u{1F90F} 材料はそろっているみたい。違いは"作り方"のほうにありそう。';

if (process.env.HV_VIDEO) test.use({ video: { mode: "on", size: { width: 390, height: 844 } } });
const hold = (page: Page, ms = 1500) => page.waitForTimeout(process.env.HV_VIDEO ? ms : 0);
async function capture(page: Page, name: string) {
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${name}-${test.info().project.name.replace("iphone-", "")}.png` });
}

const SPOTS: [number, number][] = [[50, 24], [73, 36], [76, 63], [58, 79], [38, 79], [24, 63], [27, 36], [50, 50], [62, 50]];
const bar = (page: Page) => page.locator(".prepare-bake-bar");
const next = (page: Page) => bar(page).getByRole("button", { name: /次へ/ });

/** One hand-painted pass of concentric rings (clears the Completion Gate's sauce floor). */
async function paintRings(page: Page, radii: readonly number[], msPerRing = 600) {
  const b = (await page.locator(".pizza-dough--interactive").boundingBox())!;
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;
  const at = (r: number, a: number) => ({ x: cx + Math.cos(a) * (r / 100) * b.width, y: cy + Math.sin(a) * (r / 100) * b.height });
  const start = at(radii[0], 0);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  for (const r of radii) {
    for (let i = 0; i <= 24; i += 1) {
      const p = at(r, (i / 24) * Math.PI * 2);
      await page.mouse.move(p.x, p.y);
      await page.waitForTimeout(msPerRing / 24);
    }
  }
  await page.mouse.up();
  await page.waitForTimeout(200);
}

interface Plan {
  id: string;
  sauces: RegExp[];
  cheese: [RegExp, number][];
  toppings: [RegExp, number][];
}

/** The exact ingredients of each recipe (`minCount` pieces), every piece before the bake. */
const PLANS: Plan[] = [
  { id: "grandma-pizza", sauces: [/トマトソース/, /オリーブオイル/], cheese: [[/モッツァレラ/, 3]], toppings: [[/にんにく/, 2]] },
  { id: "salsiccia", sauces: [/トマトソース/], cheese: [[/モッツァレラ/, 2]], toppings: [[/ソーセージ/, 3]] },
  {
    id: "yuzu-shrimp-pizza",
    sauces: [/(?:^|[^ぁ-んァ-ヶー一-龠])柚子胡椒(?![ァ-ヶー一-龠])/],
    cheese: [[/モッツァレラ/, 2]],
    toppings: [[/エビ/, 3], [/大葉/, 1]],
  },
  { id: "ikura-salmon-pizza", sauces: [], cheese: [[/クリームチーズ/, 2]], toppings: [[/サーモン/, 3], [/いくら/, 2], [/大葉/, 1]] },
];

async function place(page: Page, chip: RegExp, count: number, spot: number) {
  await (await chipOnTrayOrPin(page, chip)).click();
  for (let i = 0; i < count; i += 1) await tapDoughPercent(page, ...SPOTS[(spot + i) % SPOTS.length]);
  return spot + count;
}

/** DOUGH (round) -> SAUCE -> CHEESE -> TOPPING -> BAKE -> (FINISH: 完成 with nothing) -> RESULT. */
async function cook(page: Page, plan: Plan) {
  await page.waitForSelector(".pizza-stage");
  await completeDoughStep(page);
  await next(page).click();
  await expect(page.getByRole("tab", { name: "ソース", selected: true })).toBeVisible();
  for (const [i, sauce] of plan.sauces.entries()) {
    await (await chipOnTrayOrPin(page, sauce)).click();
    await expect(page.locator(".pizza-dough--interactive")).toBeVisible();
    await paintRings(page, i === 0 ? [10, 20, 30, 38] : [14, 26, 36]);
  }
  await next(page).click();
  let spot = 0;
  for (const [chip, n] of plan.cheese) spot = await place(page, chip, n, spot);
  await next(page).click();
  for (const [chip, n] of plan.toppings) spot = await place(page, chip, n, spot);
  await bakeToTarget(page, { start: 58, end: 76 });
  await page.waitForSelector(".result-panel");
}

async function expectL1(page: Page, where: string) {
  const card = page.locator(".result-panel--original");
  await expect(card, where).toBeVisible();
  const line = page.getByTestId("result-how-layer");
  // Issue #1134 (slice 46): the leading 🤏 is rendered as the decorative pinch UiIcon SVG, so only the text remains.
  await expect(line, where).toHaveText(HOW_LAYER_LINE_E2E.replace(/^\u{1F90F}\s*/u, ""));
  await expect(line.locator('[data-ui-icon="pinch"]'), where).toHaveCount(1);
  await expect(page.locator(".result-near-miss__text"), where).toHaveCount(1);
  await expect(line.locator("xpath=..").getByRole("button", { name: /ヒントを見る/ }), where).toBeVisible();
  // One shortcut: the pan / sear notices step aside; no near/far wording, no axis.
  await expect(page.getByTestId("sear-trial-notice"), where).toHaveCount(0);
  await expect(page.locator(".original-pizza__pan-notice"), where).toHaveCount(0);
  // Outside the L2 line (one fixed sentence for every target, Phase 4) nothing names a way of cooking.
  const text = await card.evaluate((el) => {
    const copy = el.cloneNode(true) as HTMLElement;
    copy.querySelector("[data-testid=result-how-layer-methods]")?.remove();
    return copy.textContent ?? "";
  });
  expect(text, where).not.toMatch(/おしい|あと少し|焼いた後|天板|炙/);
  const d = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(d, `${where}: horizontal overflow`).toBeLessThanOrEqual(0);
  return (await line.locator("xpath=..").evaluate((el) => el.outerHTML)) as string;
}

test.describe("Issue #944 Phase 3: L1 on the research trial", () => {
  test.setTimeout(240_000);

  const html: string[] = [];
  for (const plan of PLANS) {
    test(`${plan.id}: the exact ingredients cooked the default way show L1 + the hint CTA`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      await openShopScene(page, shopResearchScene(plan.id));
      await startTargetlessFreeCook(page);
      await pickResearchTargetIfPrompted(page);
      await cook(page, plan);
      await page.getByTestId("result-how-layer").scrollIntoViewIfNeeded();
      await capture(page, `${plan.id}-l1`);
      await hold(page, 2500);
      html.push(await expectL1(page, plan.id));
      await expect(page.getByTestId("result-how-layer-methods")).toHaveCount(0); // first time: L1 only
      expect(errors).toEqual([]);
    });
  }

  test("the L1 row is the same DOM for every recipe (N-INV-6)", () => {
    test.skip(html.length < PLANS.length, "runs after the four recipe tests in the same worker");
    expect(new Set(html).size).toBe(1);
  });

  test("grandma-pizza: a retry of the same combination keeps L1 next to the 試作#1 notice and adds the L2 line", async ({ page }) => {
    const plan = PLANS[0];
    await openShopScene(page, shopResearchScene(plan.id));
    await startTargetlessFreeCook(page);
    await pickResearchTargetIfPrompted(page);
    await cook(page, plan);
    await expectL1(page, "first");
    await page.locator(".result-panel--original").getByRole("button", { name: "もう一度試す" }).click();
    await pickResearchTargetIfPrompted(page);
    await cook(page, plan);
    await page.getByTestId("result-how-layer").scrollIntoViewIfNeeded();
    await expectL1(page, "retry");
    await expect(page.locator(".original-pizza__trial-notice")).toContainText("試作#1");
    // Phase 4 (L2, F-6): the second time for the same target and combination adds the fixed list of the ways of cooking the
    // player can use (player state only: the FINISH step is always on here; the tray / sear items follow this save).
    await expect(page.getByTestId("result-how-layer-methods")).toContainText(/^作り方には、.*焼いたあとにのせる.* などがあるよ。$/);
    await capture(page, `${plan.id}-l1-retry`);
    await hold(page, 2500);
  });
});

test.describe("Issue #944 Phase 5 (F-8): the FINISH tray marks the post-bake ingredients already uncovered by hints", () => {
  test.setTimeout(240_000);

  // Every hint item of ikura-salmon-pizza bought (the ids a full purchase run stores); いくら is the label's own clue.
  const REVEALS = { "ikura-salmon-pizza": ["shape", "method", "sauce", "ing:cream-cheese", "ing:shiso", "ing:salmon", "count"] };

  test("ikura-salmon-pizza with its hints bought: いくら and 大葉 carry 「後乗せ」 in FINISH, other chips do not", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await openShopScene(page, shopResearchScene("ikura-salmon-pizza"), { shopProgress: { hintRevealsByRecipe: REVEALS } });
    await startTargetlessFreeCook(page);
    await pickResearchTargetIfPrompted(page);
    await page.waitForSelector(".pizza-stage");
    await completeDoughStep(page);
    await next(page).click(); // SAUCE: none
    await next(page).click();
    let spot = await place(page, /クリームチーズ/, 2, 0);
    await next(page).click();
    spot = await place(page, /サーモン/, 3, spot);
    await bakeToTarget(page, { start: 58, end: 76 }, { finish: false });
    await expect(page.getByTestId("finish-bar")).toBeVisible();
    const basil = await chipOnTrayOrPin(page, /バジル/);
    await expect(basil.getByTestId("finish-known-late")).toHaveCount(0);
    for (const name of [/大葉/, /いくら/]) {
      const chip = await chipOnTrayOrPin(page, name); // pages the tray to the chip (the capture below shows いくら's page)
      await expect(chip.getByTestId("finish-known-late"), String(name)).toHaveText("後乗せ");
    }
    const d = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(d, "horizontal overflow").toBeLessThanOrEqual(0);
    await capture(page, "ikura-finish-known-late");
    await hold(page, 2500);
    expect(errors).toEqual([]);
  });
});
