import { expect, test } from "@playwright/test";
import { completeDoughStep, tapDoughPercent } from "./gestures";
import { pickResearchTargetIfPrompted, startTargetlessFreeCook } from "./support/startFreeCook";

test("Discovery explains missing selections and confirms baking without sauce when stock is short", async ({ page }) => {
  test.slow();
  await page.addInitScript(() => {
    localStorage.setItem("teto-pizza-save-v1", JSON.stringify({
      schemaVersion: 2,
      dex: [],
      ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "pesto"],
      inventory: { pesto: 0 },
    }));
  });
  await page.goto("./");
  await page.locator(".home-screen").waitFor();
  await startTargetlessFreeCook(page);
  await pickResearchTargetIfPrompted(page);
  await completeDoughStep(page);

  const stage = page.locator(".pizza-stage");
  const bar = page.locator(".prepare-bake-bar");
  const next = bar.getByRole("button", { name: /次へ/ });
  for (const material of ["ソース", "チーズ", "具材"]) {
    await next.click();
    if (material === "ソース") await expect(page.getByRole("button", { name: /ジェノベーゼソース/ })).toBeDisabled();
    await expect(stage.getByRole("status").filter({ hasText: /まず/ })).toHaveCount(0);
    await tapDoughPercent(page, 50, 50);
    await expect(stage.getByRole("status").filter({ hasText: `まず${material}を選んでね` })).toBeVisible();
  }

  const bake = bar.getByRole("button", { name: "焼く！" });
  await bake.click();
  const confirmation = page.getByRole("alertdialog", { name: "ソースを塗らずに焼きますか？" });
  await expect(confirmation).toContainText("在庫切れのソース：ジェノベーゼソース");
  await expect(confirmation.getByRole("button", { name: "調理に戻る" })).toBeFocused();
  await confirmation.getByRole("button", { name: "調理に戻る" }).click();
  await expect(bake).toBeFocused();
  await bake.click();
  await confirmation.getByRole("button", { name: "ソースなしで焼く" }).click();
  await expect(confirmation).toHaveCount(0);
  await expect(page.locator(".bake-overlay")).toBeVisible();
});
