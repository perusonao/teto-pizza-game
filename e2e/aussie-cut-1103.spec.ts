import { test, expect } from "@playwright/test";
import { bakeToTarget, completeDoughStep, cutThreeLines, tapDoughPercent } from "./gestures";
import { seedShopOrderSave, takeShopOrder } from "./support/orderBoard";
import { cutEvaluationCard } from "./support/resultBreakdown";

/**
 * Issue #1103 regression: Aussie pizza (オージーピザ, no-sauce round pizza) in shop mode
 * must enter the standard 6-slice POST_BAKE CUT step after BAKE instead of jumping straight
 * to RESULT, and show the CUT evaluation on RESULT with zero horizontal overflow.
 */
test.describe("Issue #1103: Aussie pizza enters 6-slice CUT step after BAKE", () => {
  test("shop order -> DOUGH -> CHEESE -> TOPPING -> BAKE -> CUT (3 lines / 6 slices) -> RESULT", async ({ page }) => {
    test.setTimeout(30_000);
    await seedShopOrderSave(page, {
      discovered: ["margherita", "aussie"],
      materials: ["bacon", "egg", "onion"],
      reputation: 40,
      board: ["aussie"],
    });
    await page.goto("/");
    await takeShopOrder(page, "aussie");

    // Step strip has no SAUCE tab (NO_SAUCE) and includes the CUT tab.
    await expect(page.getByRole("tab", { name: "生地" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "ソース" })).toHaveCount(0);
    await expect(page.getByRole("tab", { name: "チーズ" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "具材" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "カット" })).toBeVisible();

    // DOUGH -> CHEESE (mozzarella x2) -> TOPPING (bacon x2, egg x1, onion x2)
    await completeDoughStep(page);
    await page.getByRole("button", { name: /次へ/ }).click();

    await page.getByRole("button", { name: /モッツァレラ/ }).click();
    await tapDoughPercent(page, 50, 24);
    await tapDoughPercent(page, 73, 36);
    await page.getByRole("button", { name: /次へ/ }).click();

    await page.locator(".ingredient-tray").getByRole("button", { name: /ベーコン/ }).first().click();
    await tapDoughPercent(page, 76, 63);
    await tapDoughPercent(page, 58, 79);

    await page.locator(".ingredient-tray").getByRole("button", { name: /たまご/ }).first().click();
    await tapDoughPercent(page, 38, 79);

    await page.locator(".ingredient-tray").getByRole("button", { name: /たまねぎ/ }).first().click();
    await tapDoughPercent(page, 22, 63);
    await tapDoughPercent(page, 25, 36);

    // BAKE inside Aussie's target window (40-80) -> POST_BAKE / CUT.
    await bakeToTarget(page, { start: 40, end: 80 });

    const confirmCut = page.getByRole("button", { name: /切り終わる/ });
    await expect(confirmCut).toBeVisible();
    await expect(confirmCut).toBeDisabled();

    await cutThreeLines(page);
    await expect(page.locator(".pizza-cut-mark")).toHaveCount(3);
    await expect(confirmCut).toBeEnabled();
    await confirmCut.click();

    await expect(page.locator(".result-panel")).toBeVisible();
    const cutCard = await cutEvaluationCard(page);
    await expect(cutCard).toBeVisible();
    await expect(cutCard).toContainText("カット");

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
