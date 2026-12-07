import { expect, test, type Page } from "@playwright/test";
import { completeDoughStep, enterBakePaused, landNeedleAndTakeOut, tapDoughPercent } from "./gestures";
import { startShopMargherita as startFreshMargherita } from "./support/shopMargherita";

/**
 * Phase 5 (Q11 wave 2, E3; K6, Issue #901 comment 7459228908): on the shop model, whose DOUGH step is Dough 2.0. The first case (STEP 1: the
 * legacy `square-dough-canvas`'s floor / shadow pixels, which exist only in the legacy square-dough layer) is deleted; the cases about what
 * the tray looks like AFTER the dough (the wall frame, the RESULT) and that a round pizza is unchanged are kept and run on the shop.
 *
 * Square-Pan Dough D2-b2 (#537, Epic #532): how the square dough LOOKS on its tray -- render only. The production start (a small ball) is pulled to the four corners and along the
 * sides: the dough's canvas now carries the pan's floor, the dough's shadow on it and the dough's own side, so an uncovered patch reads as the tray's floor and not as a gouge. After
 * 「次へ」 the tray's wall frames the plate. Nothing about scoring, completion, the save or CUT is touched, so the layer's own numbers (`data-coverage`, `data-corners`) are read here
 * and must be what the drags did. The viewport comes from the project (390x844 / 360x800). HV_SHOT_DIR (optional) writes screenshots.
 */
const LUMPY = "?pan=square&squareStart=lumpy";
const SHOT_DIR = process.env.HV_SHOT_DIR;

async function shot(page: Page, name: string) {
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/${test.info().project.name}-${name}.png` });
}

test.describe("D2-b2 square dough: the tray's floor, the dough's shadow and side", () => {
  test("after 「次へ」 the tray's wall frames the plate: the pan's own box, above the sauce, never in the way of a touch; SAUCE still reaches the corners", async ({ page }) => {
    test.setTimeout(90_000);
    await startFreshMargherita(page, LUMPY);
    await page.waitForSelector('[data-testid="dough2-canvas"]');
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /トマトソース/ }).click();
    await shot(page, "4-sauce-empty");
    const wall = await page.locator(".pizza-dough").evaluate((el) => {
      const dough = el.getBoundingClientRect();
      const style = getComputedStyle(el, "::after");
      const border = parseFloat(getComputedStyle(el).borderTopWidth);
      return {
        border,
        box: dough.width, // the border box
        content: style.content,
        position: style.position,
        events: style.pointerEvents,
        // `left` / `top` / `width` of an absolutely positioned pseudo-element are used values, from the padding box
        left: parseFloat(style.left) + border,
        top: parseFloat(style.top) + border,
        width: parseFloat(style.width),
        height: parseFloat(style.height),
        radius: style.borderTopLeftRadius,
        shadow: style.boxShadow,
      };
    });
    expect(wall.content).not.toBe("none");
    expect(wall.position).toBe("absolute");
    expect(wall.events).toBe("none");
    expect(Math.abs(wall.left - wall.box * 0.06), "left edge = the pan's").toBeLessThanOrEqual(1.5);
    expect(Math.abs(wall.top - wall.box * 0.06), "top edge = the pan's").toBeLessThanOrEqual(1.5);
    expect(Math.abs(wall.width - wall.box * 0.88), "width = the pan's").toBeLessThanOrEqual(1.5);
    expect(Math.abs(wall.height - wall.box * 0.88), "height = the pan's").toBeLessThanOrEqual(1.5);
    expect(wall.shadow).toContain("inset");
    // a touch goes through the frame: the four corners take sauce, as before
    for (const [x, y] of [[9, 9], [91, 9], [91, 91], [9, 91]]) await tapDoughPercent(page, x, y);
    const alpha = await page.evaluate(() => {
      const canvas = document.querySelector("canvas.pizza-sauce-heatmap.square-sauce-canvas") as HTMLCanvasElement;
      const ctx = canvas.getContext("2d")!;
      return [[18, 18], [182, 18], [182, 182], [18, 182]].map(([x, y]) => ctx.getImageData(x, y, 1, 1).data[3]);
    });
    for (const a of alpha) expect(a).toBeGreaterThan(40);
    await shot(page, "4-sauce-corners");
  });

  test("RESULT of a square pizza: the pan's wall is on, the plate is the pan's square, CUT is still off", async ({ page }) => {
    test.setTimeout(90_000);
    await startFreshMargherita(page, LUMPY);
    await page.waitForSelector('[data-testid="dough2-canvas"]');
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /トマトソース/ }).click();
    for (const [x, y] of [[9, 9], [91, 9], [91, 91], [9, 91], [50, 50]]) await tapDoughPercent(page, x, y);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /モッツァレラ/ }).click();
    await tapDoughPercent(page, 50, 30);
    await page.getByRole("button", { name: /次へ/ }).click();
    await enterBakePaused(page);
    await page.clock.runFor(1200);
    await landNeedleAndTakeOut(page, { start: 60, end: 80 });
    await expect(page.locator(".pizza-stage--result")).toBeVisible();
    await page.waitForTimeout(900);
    await shot(page, "5-result");
    await expect(page.getByRole("button", { name: /切り終わる/ })).toHaveCount(0);
    expect(await page.locator(".pizza-dough").evaluate((el) => getComputedStyle(el, "::after").content)).not.toBe("none");
    const dough = await page.locator(".pizza-dough").boundingBox();
    expect(Math.abs(dough!.width - dough!.height)).toBeLessThanOrEqual(1);
  });

  test("a round pizza is unchanged: no tray wall, no pan-shaped pseudo-element", async ({ page }) => {
    test.setTimeout(90_000);
    await startFreshMargherita(page);
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /トマトソース/ }).click();
    await expect(page.locator(".pizza-dough")).not.toHaveClass(/pizza-dough--square-pan/);
    expect(await page.locator(".pizza-dough").evaluate((el) => getComputedStyle(el, "::after").content)).toBe("none");
    expect(await page.locator('[data-testid="square-dough-canvas"]').count()).toBe(0);
  });
});
