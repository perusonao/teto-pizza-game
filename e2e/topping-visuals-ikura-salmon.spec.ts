import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { getReferencePizza } from "../src/data/referencePizza";
import { bakeToTarget, completeDoughStep, tapDoughPercent } from "./gestures";
import { chipOnTrayOrPin } from "./support/handPick";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 54 ikura-salmon-pizza): on the Ikura and Salmon pizza
 * (cream-cheese x2, salmon x3 before the bake; salmon-roe x2 and shiso x1 POST_BAKE; NO_SAUCE, no CUT),
 * the placed shiso renders as one whole flat-lying serrated leaf (26% of the dough, ~6 cm) with a midrib,
 * lateral veins and a short stalk instead of the tiny upright `shiso-leaf` icon (`xs`, fixed 0 deg, floor
 * oval) -- laid in the FINISH step after the bake, rotated over +/-180 degrees, and shown the same way on
 * the reference and RESULT. The tray chip keeps its selection art.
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

async function startIkuraSalmon(page: Page) {
  const owned = ["cream-cheese", "salmon", "salmon-roe", "shiso", "mozzarella", "basil", "tomato-sauce"];
  const discoveredRecipes = ["margherita", "funghi", "marinara", "bismarck", "ikura-salmon-pizza"];
  const save = {
    schemaVersion: 2,
    dex: discoveredRecipes.map((recipeId) => ({ recipeId, discovered: true, bestScore: 95, bestStars: 3, timesMade: 1 })),
    pitzBalance: 1000,
    ownedIngredientIds: owned,
    missionBest: {},
    inventory: Object.fromEntries(owned.map((id) => [id, 99])),
    starterGrantClaimedRecipeIds: discoveredRecipes,
    shopProgress: { reputation: 400, servedOrders: 50 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /いくらとサーモンのピザ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 54 ikura-salmon-pizza): shiso", () => {
  test("reference, FINISH placement and RESULT render a whole 26% shiso leaf with dispersed rotation; tray keeps selection art", async ({ page }, testInfo) => {
    test.setTimeout(150_000);
    const ref = getReferencePizza("ikura-salmon-pizza")!;
    const positionsOf = (id: string) => ref.pieceGroups.find((g) => g.ingredientId === id)!.positions;
    await startIkuraSalmon(page);

    const shisoSvg = 'svg[data-ingredient-visual="shiso-leaf"][data-shiso-placed="true"]';

    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    await expect(dialog).toBeVisible();
    await shot(page, testInfo, "reference");
    await expect(dialog.locator(shisoSvg)).toHaveCount(1);
    const refRatio = await dialog
      .locator(".reference-mini-pizza__topping--shiso")
      .first()
      .evaluate((el) => (el as HTMLElement).offsetWidth / el.closest(".reference-mini-pizza, .player-reference-mini-pizza")!.clientWidth);
    expect(refRatio).toBeGreaterThan(0.22);
    expect(refRatio).toBeLessThan(0.3);
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> (NO_SAUCE) -> CHEESE (cream-cheese) -> TOPPING (salmon)
    await completeDoughStep(page);
    for (let i = 0; i < 6 && !(await page.getByRole("tab", { name: "チーズ", selected: true }).isVisible().catch(() => false)); i += 1) {
      await page.getByRole("button", { name: /次へ/ }).click();
    }
    const place = async (chip: RegExp, id: string) => {
      const el = await chipOnTrayOrPin(page, chip);
      await el.click();
      for (const p of positionsOf(id)) await tapDoughPercent(page, p.x, p.y);
    };
    await place(/クリームチーズ/, "cream-cheese");
    for (let i = 0; i < 3 && !(await page.getByRole("tab", { name: "具材", selected: true }).isVisible().catch(() => false)); i += 1) {
      await page.getByRole("button", { name: /次へ/ }).click();
    }
    await place(/サーモン/, "salmon");
    for (let i = 0; i < 3 && !(await page.getByRole("button", { name: /焼く/ }).isVisible().catch(() => false)); i += 1) {
      await page.getByRole("button", { name: /次へ/ }).click();
    }

    // BAKE (generic window), then the FINISH garnish.
    await bakeToTarget(page, { start: 58, end: 78 }, { finish: false });
    await expect(page.getByTestId("finish-dock")).toBeVisible();

    const shisoChip = await chipOnTrayOrPin(page, /(?:^|[^ぁ-んァ-ヶー一-龠])大葉(?![ァ-ヶー一-龠])/);
    await shot(page, testInfo, "select");
    await expect(shisoChip.locator("svg[data-shiso-placed]")).toHaveCount(0);
    await expect(shisoChip.locator('svg[data-ingredient-visual="shiso-leaf"]')).toHaveCount(1);
    await shisoChip.click();
    for (const p of positionsOf("shiso")) await tapDoughPercent(page, p.x, p.y);
    const roeChip = await chipOnTrayOrPin(page, /いくら/);
    await roeChip.click();
    for (const p of positionsOf("salmon-roe")) await tapDoughPercent(page, p.x, p.y);
    await page.waitForTimeout(350);
    await shot(page, testInfo, "placed");

    const placed = page.locator(`.pizza-stage ${shisoSvg}`);
    await expect(placed).toHaveCount(1);
    const transform = await placed.first().evaluate((svg) => getComputedStyle(svg).transform);
    expect(transform).not.toBe("none");
    await expect(shisoChip.locator("svg[data-shiso-placed]")).toHaveCount(0);

    const ratio = () =>
      page
        .locator(".pizza-topping--shiso .ingredient-piece-visual__emoji")
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / el.closest(".pizza-stage")!.querySelector(".pizza-dough")!.getBoundingClientRect().width);
    await expect.poll(ratio).toBeCloseTo(0.26, 2);

    await page.getByTestId("finish-complete").click();
    await page.waitForSelector(".result-panel");
    await shot(page, testInfo, "result");
    await expect(placed).toHaveCount(1);
    await expect.poll(ratio).toBeCloseTo(0.26, 2);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
