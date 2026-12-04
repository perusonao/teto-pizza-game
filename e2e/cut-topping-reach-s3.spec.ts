import { expect, test, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, cutThreeLines, cutThroughCentre, paintSauceRing, startFreshMargherita, tapDoughPercent } from "./gestures";

/**
 * #479 S3: sliced toppings appear across the cut according to the drawn footprint. Basil now keeps its relative
 * size at CUT and RESULT, so the in-range pieces are sliced in both views and the distant piece stays whole.
 * With CUT_REACH_CAPTURE_DIR set it also saves a crop of the cut area (Before / After evidence for the PR; not a regression check).
 */
const OUT = process.env.CUT_REACH_CAPTURE_DIR;
test.use({ deviceScaleFactor: OUT ? 3 : 1 });

/** the basil's dough-percent position and its distance (dough-percent) from the nearest cut */
const ON_THE_GAME_CUTS = [
  { x: 14, y: 50, d: 0 },
  { x: 86, y: 59, d: 9 },
  { x: 15, y: 63, d: 13 },
  { x: 89, y: 27, d: 23 },
];
/** for cuts through the centre at 22.5 / 82.5 / 142.5 degrees: along the 22.5-degree cut by `t`, off it by `d` (its normal sits halfway between two probe directions) */
const along = (t: number, d: number) => {
  const a = (22.5 * Math.PI) / 180;
  return { x: 50 + t * Math.cos(a) - d * Math.sin(a), y: 50 + t * Math.sin(a) + d * Math.cos(a), d };
};
const ON_OBLIQUE_CUTS = [along(34, 0), along(-34, 9), along(34, 13), along(-40, -22.5)].map((p) => ({ ...p, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 }));

async function playToCut(page: Page, basils: { x: number; y: number }[]) {
  await startFreshMargherita(page);
  await completeDoughStep(page);
  await page.getByRole("button", { name: /次へ/ }).click();
  await page.getByRole("button", { name: /トマトソース/ }).click();
  await paintSauceRing(page, 25, 16);
  await page.getByRole("button", { name: /次へ/ }).click();
  await page.getByRole("button", { name: /モッツァレラ/ }).click();
  await tapDoughPercent(page, 40, 20);
  await tapDoughPercent(page, 60, 20);
  await page.getByRole("button", { name: /次へ/ }).click();
  await page.getByRole("button", { name: /バジル/ }).click();
  for (const b of basils) await tapDoughPercent(page, b.x, b.y);
  await page.waitForTimeout(500);
  await bakeToTarget(page, { start: 60, end: 80 });
}

/** the left (dough-percent, rounded) of every basil that has a copy in a neighbouring piece */
async function slicedBasils(page: Page): Promise<number[]> {
  return page.evaluate(() => {
    const whole = new Map<string, number>();
    for (const el of document.querySelectorAll<HTMLElement>(".pizza-topping--basil[data-topping-id]")) whole.set(el.dataset.toppingId!, Math.round(parseFloat(el.style.left)));
    const ids = new Set([...document.querySelectorAll<HTMLElement>(".pizza-topping-half[data-topping-id]")].map((el) => el.dataset.toppingId!));
    return [...ids].filter((id) => whole.has(id)).map((id) => whole.get(id)!).sort((a, b) => a - b);
  });
}

async function crop(page: Page, name: string) {
  if (!OUT) return;
  const db = (await page.locator(".pizza-dough").first().boundingBox())!;
  await page.screenshot({ path: `${OUT}/${name}.png`, clip: { x: db.x, y: db.y, width: db.width, height: db.height } });
}

test.describe("S3: cut toppings keep their slice in the neighbouring piece", () => {
  test("the game's three cuts (0 / 60 / 120 degrees): CUT screen and RESULT", async ({ page }, info) => {
    test.setTimeout(120_000);
    await playToCut(page, ON_THE_GAME_CUTS);
    await cutThreeLines(page);
    await page.waitForTimeout(500);
    const atCut = await slicedBasils(page);
    await crop(page, `${info.project.name}-three-cuts-1-cut-screen`);
    // The first three toppings reach a cut; the fourth sits beyond the footprint.
    expect.soft(atCut).toEqual([14, 15, 86]);
    await page.getByRole("button", { name: /切り終わる/ }).click();
    await page.waitForTimeout(700);
    await crop(page, `${info.project.name}-three-cuts-2-result`);
    expect.soft(await slicedBasils(page)).toEqual([14, 15, 86]);
  });

  test("cuts at 22.5 / 82.5 / 142.5 degrees (the normal halfway between two probe directions): CUT screen and RESULT", async ({ page }, info) => {
    test.setTimeout(120_000);
    await playToCut(page, ON_OBLIQUE_CUTS);
    for (const deg of [22.5, 82.5, 142.5]) await cutThroughCentre(page, deg);
    await page.waitForTimeout(500);
    const atCut = await slicedBasils(page);
    await crop(page, `${info.project.name}-oblique-1-cut-screen`);
    const left = (i: number) => Math.round(ON_OBLIQUE_CUTS[i].x);
    const planned = ON_OBLIQUE_CUTS.slice(0, 3).map((_, i) => left(i)).sort((a, b) => a - b);
    expect.soft(atCut).toHaveLength(planned.length);
    for (const [i, x] of atCut.entries()) expect.soft(Math.abs(x - planned[i])).toBeLessThanOrEqual(1);
    await page.getByRole("button", { name: /切り終わる/ }).click();
    await page.waitForTimeout(700);
    await crop(page, `${info.project.name}-oblique-2-result`);
    // a tap lands on whole device pixels, so the stored left can differ from the planned one by a rounding step (WebKit 360: 24 for 25)
    const atResult = await slicedBasils(page);
    expect.soft(atResult).toHaveLength(planned.length);
    atResult.forEach((x, i) => expect.soft(Math.abs(x - planned[i])).toBeLessThanOrEqual(1));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  });
});
