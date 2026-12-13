import { mkdirSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { playFullMargheritaRound, startFreshMargherita } from "./gestures";

/**
 * Issue #1172: on the result screen's 「点数の内訳」 panel the axis label 「レイアウト」 was clipped to 「レイア…」
 * (the label column was too narrow for icon + 5 full-width kana, and `.score-breakdown-panel__label-text` ellipsised).
 * Every axis label must be shown in full at 390x844 and 360x800 (the `iphone-*` projects), without breaking the
 * RESULT 1-screen contract (no `.game-screen` overflow, panel stays inside the viewport).
 */
test("結果画面の内訳ラベルが全文表示される（見切れ・省略なし）/ 1画面契約を保つ", async ({ page }) => {
  test.setTimeout(60_000);
  await startFreshMargherita(page);
  await playFullMargheritaRound(page);
  await page.waitForTimeout(200);

  const panel = page.locator(".result-panel").getByTestId("score-breakdown-panel");
  await expect(panel).toBeVisible();

  // Human Verification evidence: `HV_SCREENSHOT_DIR=<dir> HV_TAG=before|after` saves the full result screen per viewport.
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (dir) {
    mkdirSync(dir, { recursive: true });
    const vp0 = page.viewportSize()!;
    await page.screenshot({ path: `${dir}/${process.env.HV_TAG ?? "after"}-${vp0.width}x${vp0.height}.png` });
  }

  const metrics = await panel.locator(".score-breakdown-panel__label").evaluateAll((labels) =>
    labels.map((label) => {
      const text = label.querySelector<HTMLElement>(".score-breakdown-panel__label-text")!;
      const labelBox = label.getBoundingClientRect();
      const textRange = document.createRange();
      textRange.selectNodeContents(text);
      const textBox = textRange.getBoundingClientRect();
      const row = label.closest(".score-breakdown-panel__row")!;
      return {
        text: text.textContent ?? "",
        clippedByOverflow: text.scrollWidth - text.clientWidth,
        textRight: textBox.right,
        labelRight: labelBox.right,
        trackLeft: row.querySelector(".score-breakdown-panel__track")!.getBoundingClientRect().left,
        ellipsis: getComputedStyle(text).textOverflow === "ellipsis" && text.scrollWidth > text.clientWidth,
      };
    }),
  );

  expect(metrics.map((m) => m.text)).toContain("レイアウト");
  for (const m of metrics) {
    expect(m.clippedByOverflow, `${m.text} must not be clipped`).toBeLessThanOrEqual(0);
    expect(m.ellipsis, `${m.text} must not be ellipsised`).toBe(false);
    expect(m.textRight, `${m.text} must end inside its label column`).toBeLessThanOrEqual(m.labelRight + 0.5);
    expect(m.labelRight, `${m.text} must not touch the bar`).toBeLessThanOrEqual(m.trackLeft);
  }

  const vp = page.viewportSize()!;
  const overflow = await page.evaluate(() => {
    const el = document.querySelector(".game-screen")!;
    return el.scrollHeight - el.clientHeight;
  });
  expect(overflow, "RESULT 1-screen contract: no .game-screen overflow").toBeLessThanOrEqual(0);
  const box = (await panel.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 0.5);
  expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 1);
});
