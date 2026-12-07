import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, paintSauceRing, tapDoughPercent } from "./gestures";

/**
 * Topping Visuals 2.0 (Issue #824, Cycle 20 brazilian-calabresa): on Brazilian Calabresa pizza
 * (tomato-sauce x1, sausage x3, onion x2, black-olive x2, oregano x1; no cheese), placed sausage
 * uses dedicated diagonal-cut smoked sausage medallions scaled to SAUSAGE_GLYPH_DIAMETER_RATIO (27%)
 * with 180deg rotation dispersion, tight per-slice grounding shadows (no detached icon floor shadow),
 * and bakeHeat progression (raw -> roasted) across reference thumbnail, reference dialog, placed,
 * baked, and RESULT in harmony with onion (34%), black-olive (17%), and oregano (34%).
 * Selection icons in the tray stay untouched. Real browser, 390x844 and 360x800; final visual
 * judgement is the Owner's iPhone HV.
 */
const ONION_EMOJI = "\u{1F9C5}";
const BLACK_OLIVE_EMOJI = "\u{26AB}";

async function startBrazilianCalabresaPizza(page: Page) {
  const discoveredRecipes = [
    "margherita",
    "funghi",
    "marinara",
    "bismarck",
    "genovese",
    "quattro-formaggi",
    "fugazza",
    "salsiccia",
    "pepperoni",
    "napoletana",
    "tonno-e-cipolla",
    "pizza-bianca",
    "breakfast-pizza",
    "capricciosa",
    "meat-lovers",
    "pizza-portuguesa",
    "brazilian-calabresa",
  ];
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
    ownedIngredientIds: ["tomato-sauce", "sausage", "onion", "black-olive", "oregano"],
    missionBest: {},
    inventory: { sausage: 99, onion: 99, "black-olive": 99, oregano: 99 },
    starterGrantClaimedRecipeIds: discoveredRecipes,
    shopProgress: { reputation: 80, servedOrders: 10 },
  };
  await page.addInitScript((raw) => localStorage.setItem("teto-pizza-save-v1", JSON.stringify(raw)), save);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByRole("button", { name: /ピザ図鑑を開く/ }).click();
  await page.getByRole("button", { name: /メニューから選んで練習する/ }).click();
  const card = page.getByRole("button", { name: /ブラジリアン・カラブレーザ、/ }).first();
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.getByRole("button", { name: /このピザを作る/ }).click();
  await page.waitForSelector(".pizza-stage");
}

test.describe("Topping Visuals 2.0 (#824 Cycle 20 brazilian-calabresa): smoked sausage medallions & no-cheese balance", () => {
  test("reference, placed, baked, and RESULT render 27% bake-aware sausage medallions without icon floor shadow; tray icons stay untouched", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await startBrazilianCalabresaPizza(page);

    // Reference thumbnail and expanded dialog render placed sausage medallions alongside onion, black-olive, oregano.
    const reference = page.getByRole("button", { name: /の見本を拡大表示/ });
    const refSausageThumb = reference.locator('svg[data-ingredient-visual="sausage-slices"]');
    await expect(refSausageThumb).toHaveCount(3);
    await expect(refSausageThumb.first()).toHaveAttribute("data-sausage-bake-state", "raw");

    await reference.click();
    const dialog = page.getByRole("dialog", { name: /の見本/ });
    const refSausageDialog = dialog.locator('svg[data-ingredient-visual="sausage-slices"]');
    await expect(refSausageDialog).toHaveCount(3);
    await expect(refSausageDialog.first()).toHaveAttribute("data-sausage-bake-state", "raw");
    // Detached selection-icon floor shadow ellipse must not appear on placed sausage.
    await expect(dialog.locator('svg[data-ingredient-visual="sausage-slices"] ellipse[cy="57"]')).toHaveCount(0);
    await expect(dialog.locator('svg[data-ingredient-visual="onion-slices"]')).toHaveCount(2);
    await expect(dialog.locator('svg[data-ingredient-visual="black-olive-rings"]')).toHaveCount(2);
    await expect(dialog.locator('svg[data-ingredient-visual="oregano-scatter"]')).toHaveCount(1);
    await dialog.getByRole("button", { name: /閉じる/ }).click();

    // DOUGH -> SAUCE (tomato-sauce) -> TOPPING (no CHEESE step for brazilian-calabresa)
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();

    await page.getByRole("button", { name: /トマトソース/ }).click();
    await tapDoughPercent(page, 50, 50);
    await paintSauceRing(page, 14, 10);
    await paintSauceRing(page, 28, 18);
    await page.getByRole("button", { name: /次へ/ }).click();

    // Selection representations in the tray stay untouched.
    const sausageChip = page.locator(".ingredient-tray").getByRole("button", { name: /ソーセージ/ }).first();
    await expect(sausageChip.locator('svg[data-ingredient-visual="sausage-slices"]')).toHaveCount(1);
    // Selection chip keeps the original IngredientGlyph (no data-sausage-bake-state attribute).
    await expect(sausageChip.locator("svg[data-sausage-bake-state]")).toHaveCount(0);

    const onionChip = page.locator(".ingredient-tray").getByRole("button", { name: /たまねぎ/ }).first();
    await expect(onionChip).toContainText(ONION_EMOJI);
    await expect(onionChip.locator("svg")).toHaveCount(0);

    const oliveChip = page.locator(".ingredient-tray").getByRole("button", { name: /ブラックオリーブ/ }).first();
    await expect(oliveChip).toContainText(BLACK_OLIVE_EMOJI);
    await expect(oliveChip.locator("svg")).toHaveCount(0);

    const oreganoChip = page.locator(".ingredient-tray").getByRole("button", { name: /オレガノ/ }).first();
    await expect(oreganoChip.locator('svg[data-ingredient-visual="oregano-flakes"]')).toHaveCount(1);

    // Place BRAZILIAN_CALABRESA_REFERENCE coordinates: sausage x3, onion x2, black-olive x2, oregano x1.
    await sausageChip.click();
    await tapDoughPercent(page, 50, 24);
    await tapDoughPercent(page, 73, 36);
    await tapDoughPercent(page, 76, 63);

    await onionChip.click();
    await tapDoughPercent(page, 58, 79);
    await tapDoughPercent(page, 38, 79);

    await oliveChip.click();
    await tapDoughPercent(page, 22, 63);
    await tapDoughPercent(page, 25, 36);

    await oreganoChip.click();
    await tapDoughPercent(page, 50, 52);

    const placedSausage = page.locator('.pizza-topping--sausage svg[data-ingredient-visual="sausage-slices"]');
    await expect(placedSausage).toHaveCount(3);
    await expect(placedSausage.first()).toHaveAttribute("data-sausage-bake-state", "raw");
    await expect(placedSausage.locator('ellipse[cy="57"]')).toHaveCount(0);

    const sausageDoughRatio = () =>
      placedSausage.first().evaluate(
        (svg) => parseFloat(getComputedStyle(svg).width) / svg.closest(".pizza-dough")!.getBoundingClientRect().width,
      );
    await expect.poll(sausageDoughRatio).toBeCloseTo(0.27, 2);

    await expect(page.locator('.pizza-topping--onion svg[data-ingredient-visual="onion-slices"]')).toHaveCount(2);
    await expect(
      page.locator('.pizza-topping--black-olive svg[data-ingredient-visual="black-olive-rings"]'),
    ).toHaveCount(2);
    await expect(page.locator('.pizza-topping--oregano svg[data-ingredient-visual="oregano-scatter"]')).toHaveCount(1);

    // BAKE to brazilian-calabresa bakeTarget (48-88 -> center 68) -> RESULT (no CUT step).
    await bakeToTarget(page, { start: 48, end: 88 });
    await page.waitForSelector(".result-panel");

    const bakedSausage = page.locator('.pizza-topping--sausage svg[data-ingredient-visual="sausage-slices"]');
    await expect(bakedSausage).toHaveCount(3);
    await expect(bakedSausage.first()).toHaveAttribute("data-sausage-bake-state", "roasted");
    await expect.poll(sausageDoughRatio).toBeCloseTo(0.27, 2);

    await expect(page.locator('.pizza-topping--onion svg[data-ingredient-visual="onion-slices"]').first()).toHaveAttribute(
      "data-onion-bake-state",
      "toasted",
    );

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
