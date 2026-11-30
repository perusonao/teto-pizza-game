import { expect, type Locator, type Page } from "@playwright/test";

/**
 * P10 (result screen hierarchy): on an order / practice / guided result every detail -- the 4 score axes, the CUT
 * evaluation, the reward math, the condition bonus and the per-step times -- lives in the 「点数の内訳」 modal, closed by
 * default. The free-cook (menu development) result keeps its own `<details>` blocks and has no such button.
 */
export function breakdownDialog(page: Page): Locator {
  return page.getByRole("dialog", { name: "点数の内訳" });
}

export async function openScoreBreakdown(page: Page): Promise<Locator> {
  await page.getByRole("button", { name: /点数の内訳/ }).click();
  const dialog = breakdownDialog(page);
  await expect(dialog).toBeVisible();
  return dialog;
}

export async function closeScoreBreakdown(page: Page): Promise<void> {
  await breakdownDialog(page).getByRole("button", { name: "閉じる" }).click();
  await expect(breakdownDialog(page)).toHaveCount(0);
}

export const breakdownSection = (dialog: Locator, id: "total" | "cut" | "reward") =>
  dialog.locator(`[data-breakdown-section="${id}"]`);

/** The CUT evaluation on any result: a free-cook result's own `.cut-evaluation-summary`, or the カット section of the
 *  「点数の内訳」 (opened here) on an order / practice / guided result. */
export async function cutEvaluationCard(page: Page): Promise<Locator> {
  const inline = page.locator(".cut-evaluation-summary");
  if (await inline.count()) return inline;
  return breakdownSection(await openScoreBreakdown(page), "cut");
}
