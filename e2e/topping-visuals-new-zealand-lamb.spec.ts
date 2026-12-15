import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { bakeToTarget, completeDoughStep, tapDoughPercent } from "./gestures";
import { pickResearchTargetIfPrompted, startTargetlessFreeCook } from "./support/startFreeCook";
import { shopResearchScene } from "../src/logic/testSupport/shopResearchScene";
import { openShopScene } from "./support/shopResearchSave";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 58 new-zealand-lamb-pizza): lamb and sweet potato are both "Legacy" materials (no Shop-menu recipe uses them), so the round is a
 * Menu Development (targetless Free Cook) round with the new-zealand-lamb-pizza ingredients at that recipe's reference positions (lamb x3, sweet-potato x2).
 * Placed lamb renders as a handful of three roast-lamb medallions and placed sweet potato as a tumble of four roasted chunks (both 30% of the dough), each rotated over
 * +/-180 degrees and responsive to bakeHeat, on the pizza and on RESULT. The tray chips keep the existing selection art (the emoji).
 *
 * Screenshots: attached to the Playwright report on CI; HV_SCREENSHOT_DIR also writes PNGs locally.
 */

async function shot(page: Page, testInfo: TestInfo, name: string) {
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (!process.env.CI && !dir) return;
  const file = `${name}-${testInfo.project.name}.png`;
  const body = await page.screenshot();
  if (dir) {
    mkdirSync(dir, { recursive: true });
    await page.screenshot({ path: `${dir}/${file}` });
  }
  await testInfo.attach(file, { body, contentType: "image/png" });
}

const SCENE = shopResearchScene("pesto-pollo");

async function pickChip(page: Page, name: RegExp) {
  const chip = page.locator(".ingredient-chip").filter({ hasText: name }).first();
  const next = page.getByRole("button", { name: "次のページ" });
  for (let i = 0; i < 6 && !(await chip.isVisible()); i += 1) {
    if (!(await next.isEnabled().catch(() => false))) break;
    await next.click();
  }
  await chip.click();
  return chip;
}

test.describe("Topping Visuals 2.0 (#824 Cycle 58 new-zealand-lamb-pizza): lamb and sweet potato", () => {
  test("placed and RESULT render bake-aware lamb medallions and sweet-potato chunks (30%) with dispersed rotation; tray keeps selection art", async ({ page }, testInfo) => {
    test.setTimeout(150_000);
    // Lamb and sweet potato are not reachable in the shop model, so the fixture save owns and stocks them directly.
    const legacy = ["lamb", "sweet-potato"];
    await openShopScene(page, { ...SCENE, owned: [...SCENE.owned, ...legacy] }, {
      stock: 30,
      extra: { inventory: Object.fromEntries([...SCENE.finite, ...legacy].map((id) => [id, 30])) },
    });
    await startTargetlessFreeCook(page);
    await pickResearchTargetIfPrompted(page);
    await page.waitForSelector(".pizza-stage");

    const lambSvg = 'svg[data-ingredient-visual="lamb-slices"][data-lamb-placed="true"]';
    const sweetSvg = 'svg[data-ingredient-visual="sweet-potato-chunks"][data-sweet-potato-placed="true"]';
    const bar = page.locator(".prepare-bake-bar");

    // DOUGH -> SAUCE (none) -> CHEESE (none) -> TOPPING
    await completeDoughStep(page);
    await bar.getByRole("button", { name: /次へ/ }).click();
    await bar.getByRole("button", { name: /次へ/ }).click();
    await bar.getByRole("button", { name: /次へ/ }).click();

    const lambChip = await pickChip(page, /ラム/);
    await expect(lambChip).toBeVisible();
    await shot(page, testInfo, "select");
    // The tray chip keeps its existing selection art (the emoji), not the placed drawing.
    await expect(lambChip.locator("svg[data-lamb-placed]")).toHaveCount(0);

    // NEW_ZEALAND_LAMB_PIZZA_REFERENCE positions.
    for (const [x, y] of [[76, 63], [25, 36], [50, 52]] as const) await tapDoughPercent(page, x, y);
    const sweetChip = await pickChip(page, /さつまいも/);
    await expect(sweetChip.locator("svg[data-sweet-potato-placed]")).toHaveCount(0);
    for (const [x, y] of [[58, 79], [22, 63]] as const) await tapDoughPercent(page, x, y);
    await page.waitForTimeout(350);
    await shot(page, testInfo, "placed");

    const lamb = page.locator(`.pizza-topping--lamb ${lambSvg}`);
    const sweet = page.locator(`.pizza-topping--sweet-potato ${sweetSvg}`);
    await expect(lamb).toHaveCount(3);
    await expect(sweet).toHaveCount(2);
    await expect(lamb.first()).toHaveAttribute("data-lamb-bake-state", "raw");
    await expect(sweet.first()).toHaveAttribute("data-sweet-potato-bake-state", "raw");
    for (const [locator, n] of [[lamb, 3], [sweet, 2]] as const) {
      const transforms = await locator.evaluateAll((svgs) => svgs.map((svg) => getComputedStyle(svg).transform));
      expect(transforms.every((t) => t !== "none")).toBe(true);
      expect(new Set(transforms).size).toBe(n);
    }
    for (const cls of ["lamb", "sweet-potato"]) {
      const ratio = () =>
        page
          .locator(`.pizza-topping--${cls} .ingredient-piece-visual__emoji`)
          .first()
          .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / el.closest(".pizza-dough")!.getBoundingClientRect().width);
      await expect.poll(ratio).toBeCloseTo(0.3, 2);
    }

    await bakeToTarget(page, { start: 58, end: 78 });
    await page.waitForSelector(".result-panel");
    await shot(page, testInfo, "result");
    await expect(lamb).toHaveCount(3);
    await expect(sweet).toHaveCount(2);
    await expect(lamb.first()).not.toHaveAttribute("data-lamb-bake-state", "raw");
    await expect(sweet.first()).not.toHaveAttribute("data-sweet-potato-bake-state", "raw");

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
