import { expect, test } from "@playwright/test";
import { DOUGH2_TEXT } from "../src/logic/dough2/dough2Readout";
import { completeDoughStep } from "./gestures";
import { startShopMargherita as startFreshMargherita } from "./support/shopMargherita";

/**
 * Issue #474 A-0/A-1: the DOUGH step's one-line status under the pizza. Runs in the 390x844 and
 * 360x800 projects (the viewport comes from the project). Real-mouse drags; checks the text per
 * state, that nothing moves when it changes, and that it sits inside the screen above the CTA bar.
 *
 * Phase 5 (Q11 wave 2, E3; K6, Issue #901 comment 7459228908): rewritten for Dough 2.0, the shop model's DOUGH step. The legacy radial
 * stretch (SMALL -> READY -> LARGE -> back, with a shrinking gesture) is gone; what is kept is the #474 contract -- one line of words
 * under the pizza, 「次へ」 closed until the dough is ready and described by the line, nothing moves when the line changes, the line
 * sits inside the screen above the CTA bar, and SAUCE has none. The words come from DOUGH2_TEXT (src/logic/dough2/dough2Readout.ts).
 */

const { press, ready } = DOUGH2_TEXT;

test("DOUGH status line: press -> ready, nothing moves, fits the screen", async ({ page }) => {
  await startFreshMargherita(page);
  const status = page.getByTestId("dough-size-status");
  const next = page.getByRole("button", { name: /^次へ/ });
  await expect(status).toBeVisible();
  await expect(status).toHaveText(press);
  await expect(next).toBeDisabled();
  await expect(next).toHaveAttribute("aria-describedby", "dough-size-status");

  const before = (await page.locator(".pizza-dough").boundingBox())!;
  const nextBefore = (await next.boundingBox())!;

  await completeDoughStep(page);
  await expect(status).toHaveText(ready);
  await expect(next).toBeEnabled();

  // The pizza and the CTA did not move at any point; the line is inside the screen, above the bar.
  const after = (await page.locator(".pizza-dough").boundingBox())!;
  const nextAfter = (await next.boundingBox())!;
  expect(after).toEqual(before);
  expect(nextAfter).toEqual(nextBefore);
  const line = (await status.boundingBox())!;
  const vp = page.viewportSize()!;
  expect(line.x).toBeGreaterThanOrEqual(0);
  expect(line.x + line.width).toBeLessThanOrEqual(vp.width);
  expect(line.y).toBeGreaterThanOrEqual(after.y + after.height - 1);
  expect(line.y + line.height).toBeLessThanOrEqual(nextAfter.y);
  const scroll = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  expect(scroll.sw).toBe(scroll.cw);
  // One line: the text is not truncated or wrapped.
  expect(await status.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test("DOUGH status line disappears with the DOUGH step (SAUCE has none)", async ({ page }) => {
  await startFreshMargherita(page);
  await completeDoughStep(page);
  await page.getByRole("button", { name: /^次へ/ }).click();
  await expect(page.getByTestId("dough-size-status")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /トマトソース/ })).toBeVisible();
});
