import { mkdirSync } from "node:fs";
import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { bakeToTarget, completeDoughStep, paintSauceRing, tapDoughPercent } from "./gestures";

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

async function startPescatore(page: Page) {
  const discoveredRecipes = ["margherita", "funghi", "marinara", "bismarck", "pescatore"];
  const save = {
    schemaVersion: 2,
    dex: discoveredRecipes.map((recipeId) => ({
      recipeId,
      discovered: true,
      bestScore: 95,
      bestStars: 3,
      timesMade: 1,
    })),
    pitzBalance: 1000,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "shrimp", "clam", "mussel", "garlic", "parsley"],
    missionBest: {},
    inventory: { "tomato-sauce": 99, mozzarella: 99, shrimp: 99, clam: 99, mussel: 99, garlic: 99, parsley: 99 },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    // The recipe sits in the fourth menu stage (reputation 210+).
    shopProgress: { reputation: 250, servedOrders: 30 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /ペスカトーレ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 45 pescatore): mussel", () => {
  test("reference, pizza and result use a bake-aware half shell while the tray keeps its icon", async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await startPescatore(page);

    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    await expect(dialog).toBeVisible();
    await shot(page, testInfo, "reference");
    const shell = 'svg[data-ingredient-visual="mussel-shell"][data-mussel-placed]';
    await expect(reference.locator(shell)).toHaveCount(1);
    await expect(dialog.locator(shell)).toHaveAttribute("data-mussel-state", "raw");
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /トマトソース/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 14, 10);
    await paintSauceRing(page, 28, 18);
    await page.getByRole("button", { name: /次へ/ }).click();
    await page.getByRole("button", { name: /モッツァレラ/ }).click();
    await tapDoughPercent(page, 50, 24);
    await tapDoughPercent(page, 50, 52);
    await page.getByRole("button", { name: /次へ/ }).click();

    const tray = page.locator(".ingredient-tray");
    const musselChip = tray.getByRole("button", { name: /ムール貝/ }).first();
    await expect(musselChip).toBeVisible();
    await shot(page, testInfo, "select");
    await expect(musselChip.locator("svg[data-mussel-placed]")).toHaveCount(0);

    const put = async (name: RegExp, at: readonly [number, number][]) => {
      await tray.getByRole("button", { name }).first().click();
      for (const [x, y] of at) await tapDoughPercent(page, x, y);
    };
    await put(/エビ/, [[73, 36], [25, 36]]);
    await put(/あさり/, [[76, 63]]);
    await put(/ムール貝/, [[58, 79]]);
    await put(/にんにく/, [[38, 79]]);
    await put(/パセリ/, [[22, 63]]);
    await shot(page, testInfo, "placed");

    const placed = page.locator(`.pizza-topping--mussel ${shell}`);
    await expect(placed).toHaveAttribute("data-mussel-state", "raw");
    const ratio = () => placed.evaluate((svg) =>
      parseFloat(getComputedStyle(svg).width) / svg.closest(".pizza-dough")!.getBoundingClientRect().width);
    await expect.poll(ratio).toBeCloseTo(0.26, 2);

    await bakeToTarget(page, { start: 58, end: 78 });
    await page.waitForSelector(".result-panel");
    await shot(page, testInfo, "result");

    await expect(placed).toHaveAttribute("data-mussel-state", /warmed|cooked/);
    await expect.poll(ratio).toBeCloseTo(0.26, 2);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
