import { expect, type Locator, type Page } from "@playwright/test";

/**
 * P10 (result screen hierarchy): on an order / practice / guided result the details -- the CUT evaluation, the reward math,
 * the condition bonus and the per-step times -- live in the 「点数の内訳」 modal, closed by default.
 *
 * Issue #956 PR-4 (O-8): the 4 score axes are the always-visible panel on the result (`scoreBreakdownPanel`), and the modal
 * opens from that panel's 「📊 くわしく」 (without the 総合 section). The special order (Dinner) result keeps its
 * 「📊 点数の内訳」 button, so the helper uses whichever the screen has.
 */
export function breakdownDialog(page: Page): Locator {
  return page.getByRole("dialog", { name: "点数の内訳" });
}

/** Issue #956 PR-4: the always-visible 「点数の内訳」 panel (総合 4 axes + the quantity note). */
export function scoreBreakdownPanel(page: Page): Locator {
  return page.locator(".result-panel").getByTestId("score-breakdown-panel");
}

export async function openScoreBreakdown(page: Page): Promise<Locator> {
  const details = page.getByTestId("score-breakdown-panel-details-btn");
  if (await details.count()) await details.evaluate((el) => (el as HTMLElement).click()); // WebKit: 5-axis panel makes click scroll hang
  else await page.getByRole("button", { name: /点数の内訳/ }).click();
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
