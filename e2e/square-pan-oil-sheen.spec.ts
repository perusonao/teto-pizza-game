import { expect, test, type Page } from "@playwright/test";
import { completeDoughStep, tapDoughPercent } from "./gestures";
import { base, SAVE_KEY } from "./support/familyTray";
import { pickResearchTargetIfPrompted, startTargetlessFreeCook } from "./support/startFreeCook";

/**
 * Olive oil's gloss layer (`.pizza-sauce-oil-sheen`, #159 P1) carries a bright inner ring "just inside the dough's own edge". On the
 * square pan it kept the round dough's `border-radius: 50%`, so the ring showed as a large white circle over the tray (Owner iPhone
 * screenshot, TOPPING step). This pins that the gloss takes the pan's own shape, and that the round pizza keeps the circle.
 * HV_SHOT_DIR (optional) writes the screenshots.
 */
const SHOT_DIR = process.env.HV_SHOT_DIR;

async function shot(page: Page, name: string) {
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/${test.info().project.name}-${name}.png` });
}

/** Free cooking with olive oil, three mozzarella and one garlic on the TOPPING step; `square` picks the □ tray first. */
async function cookToTopping(page: Page, square: boolean) {
  await page.goto("icons/icon-16.png");
  await page.evaluate(([k, v]) => {
    localStorage.clear();
    localStorage.setItem(k, v);
  }, [SAVE_KEY, JSON.stringify(base(["olive-oil", "mozzarella", "garlic"]))] as const);
  await page.goto("/?panSwitch=open");
  await page.waitForSelector(".app-frame");
  await startTargetlessFreeCook(page);
  await pickResearchTargetIfPrompted(page);
  await page.waitForSelector(".pizza-stage");
  if (square) await page.getByRole("radio", { name: "四角い生地" }).click();
  await completeDoughStep(page);
  await page.getByRole("button", { name: /次へ/ }).click();
  await page.getByRole("button", { name: /オリーブオイル/ }).click();
  for (const [x, y] of [[50, 50], [30, 30], [70, 30], [30, 70], [70, 70]]) await tapDoughPercent(page, x, y);
  await page.getByRole("button", { name: /次へ/ }).click();
  await page.getByRole("button", { name: /モッツァレラ/ }).click();
  for (const [x, y] of [[35, 35], [65, 40], [45, 68]]) await tapDoughPercent(page, x, y);
  await page.getByRole("button", { name: /次へ/ }).click();
  await page.getByRole("button", { name: /にんにく/ }).click();
  await tapDoughPercent(page, 62, 62);
  await expect(page.locator(".pizza-sauce-oil-sheen")).toHaveCount(1);
}

const sheenShape = (page: Page) =>
  page.evaluate(() => {
    const el = document.querySelector(".pizza-sauce-oil-sheen")!;
    const box = (node: Element) => {
      const r = node.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    };
    return { radius: getComputedStyle(el).borderTopLeftRadius, sheen: box(el), dough: box(document.querySelector(".pizza-dough")!) };
  });

test("square pan: the olive-oil gloss takes the pan's shape, not a circle", async ({ page }) => {
  await cookToTopping(page, true);
  await expect(page.locator(".pizza-dough")).toHaveClass(/pizza-dough--square-pan/);
  await shot(page, "square-topping");
  const shape = await sheenShape(page);
  expect(shape.radius).not.toBe("50%");
  // the pan's own box, 6% .. 94% of the dough's border box (SQUARE_PAN_GEOMETRY), as the plate and the sauce canvas use
  const { sheen, dough } = shape;
  expect(Math.abs(sheen.x - (dough.x + dough.w * 0.06))).toBeLessThanOrEqual(1);
  expect(Math.abs(sheen.y - (dough.y + dough.h * 0.06))).toBeLessThanOrEqual(1);
  expect(Math.abs(sheen.w - dough.w * 0.88)).toBeLessThanOrEqual(1.5);
  expect(Math.abs(sheen.h - dough.h * 0.88)).toBeLessThanOrEqual(1.5);
});

test("round pizza: the olive-oil gloss is still the dough's circle", async ({ page }) => {
  await cookToTopping(page, false);
  await shot(page, "round-topping");
  const shape = await sheenShape(page);
  expect(shape.radius).toBe("50%");
  expect(Math.abs(shape.sheen.w - shape.dough.w)).toBeLessThanOrEqual(1); // the whole dough box, as before
});
