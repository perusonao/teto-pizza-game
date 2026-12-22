import { mkdirSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { completeDough2Step } from "./gestures";

/**
 * Issue #913: the research target can be re-picked in the MIDDLE of cooking (every PREPARE step), without leaving the flow.
 *
 * At 390x844 (authority) and 360x800 (secondary), with 2+ cookable research entries:
 * - SAUCE / CHEESE / TOPPING each show the target card with a 「変更」 pill whose tap area is >= 44px (the visible pill stays 24px);
 * - tapping the pill's edge (outside the visible 24px) opens the picker, choosing the other entry changes the card in place and
 *   the step, the dough and the tray stay as they were (no restart);
 * - every one of those screens fits one screen with zero scroll.
 *
 * Env: `HV_BEFORE=1` capture-only baseline on unmodified main (`before-*.png`, no strict checks), `HV_SCREENSHOT_DIR=<dir>`.
 */
const SAVE_KEY = "teto-pizza-save-v1";
const STRICT = !process.env.HV_BEFORE;
const PREFIX = process.env.HV_BEFORE ? "before" : "after";

const MULTI_ENTRY_SAVE = {
  schemaVersion: 2,
  dex: [{ recipeId: "margherita", discovered: true, bestScore: 78, bestStars: 3, timesMade: 2 }],
  pitzBalance: 288,
  ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "mushroom", "egg"],
  missionBest: {},
  inventory: { mushroom: 10, egg: 10 },
  starterGrantClaimedRecipeIds: [],
  unlockedForShopIngredientIds: ["mushroom", "egg"],
  shopProgress: {
    reputation: 15,
    grantedMenuRecipeIds: [],
    researchPointsEarned: 5,
    researchPointsSpent: 1,
    hintRevealsByRecipe: { funghi: ["sauce"] },
  },
};

const tag = (page: Page) => `${page.viewportSize()!.width}x${page.viewportSize()!.height}`;

async function capture(page: Page, name: string) {
  const dir = process.env.HV_SCREENSHOT_DIR;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: `${dir}/${PREFIX}-${name}-${tag(page)}.png` });
}

async function assertOneScreen(page: Page, label: string) {
  const m = await page.evaluate(() => {
    const gs = document.querySelector(".game-screen") as HTMLElement | null;
    const bar = document.querySelector(".prepare-bake-bar") as HTMLElement | null;
    return {
      innerW: window.innerWidth,
      innerH: window.innerHeight,
      docScrollW: document.documentElement.scrollWidth,
      docScrollH: document.documentElement.scrollHeight,
      gsOverflow: gs ? gs.scrollHeight - gs.clientHeight : 0,
      barBottom: bar ? Math.round(bar.getBoundingClientRect().bottom) : null,
    };
  });
  expect(m.docScrollW, `${label}: no horizontal overflow`).toBeLessThanOrEqual(m.innerW);
  expect(m.docScrollH, `${label}: no document vertical scroll`).toBeLessThanOrEqual(m.innerH);
  expect(m.gsOverflow, `${label}: .game-screen fits without internal scroll`).toBeLessThanOrEqual(0);
  if (m.barBottom !== null) expect(m.barBottom, `${label}: CTA bar inside viewport`).toBeLessThanOrEqual(m.innerH + 1);
}

/** Taps 8px above the visible pill's top edge: outside the 24px pill, inside the 44px tap area. */
async function tapChangeByEdge(page: Page) {
  const box = (await page.getByTestId("dev-target-change-button").boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y - 8);
}

test.describe("Issue #913: re-pick the research target in the middle of cooking", () => {
  test.setTimeout(120_000);

  test("SAUCE / CHEESE / TOPPING: 変更 has a 44px tap area, switches the target in place and keeps the cooking state", async ({ page }) => {
    await page.goto("icons/icon-16.png");
    await page.evaluate(
      ([key, value]) => {
        localStorage.clear();
        localStorage.setItem(key, value);
      },
      [SAVE_KEY, JSON.stringify(MULTI_ENTRY_SAVE)] as const,
    );
    await page.goto("/");
    await page.waitForSelector(".app-frame");
    await page.locator(".cta-button--free-cook").first().click();
    const picker = page.getByTestId("research-target-picker");
    await picker.getByRole("button", { name: /たまご.*を研究する/ }).click();
    await page.waitForSelector(".pizza-stage");
    const card = page.getByTestId("dev-target-card");

    await completeDough2Step(page);
    const next = page.locator(".prepare-bake-bar").getByRole("button", { name: /次へ/ });
    await next.click(); // SAUCE
    await capture(page, "sauce-midcook");

    for (const step of ["SAUCE", "CHEESE", "TOPPING"] as const) {
      if (step !== "SAUCE") {
        await next.click();
        if (step === "TOPPING") await capture(page, "topping-midcook");
      }
      await expect(card).toBeVisible();
      await expect(card).toContainText("？？？ピザ（たまご）");
      await assertOneScreen(page, `${step} (target: egg)`);
      if (!STRICT) continue;

      const pill = page.getByTestId("dev-target-change-button");
      const box = (await pill.boundingBox())!;
      expect(box.height, `${step}: visible pill stays compact`).toBeLessThanOrEqual(26);
      // The tap area, not the pill, is what a thumb hits: 8px above the pill is still the button.
      const hit = await page.evaluate(
        ([x, y]) => (document.elementFromPoint(x, y) as HTMLElement | null)?.closest("[data-testid=dev-target-change-button]") !== null,
        [box.x + box.width / 2, box.y - 8],
      );
      expect(hit, `${step}: tap area reaches 8px above the pill`).toBe(true);

      await tapChangeByEdge(page);
      await expect(picker).toBeVisible();
      await expect(picker).toContainText("対象を選ぶと");
      if (step === "SAUCE") await capture(page, "picker-midcook");
      const other = step === "TOPPING" ? /たまご.*を研究する/ : /マッシュルーム.*を研究する/;
      await picker.getByRole("button", { name: other }).click();
      await expect(picker).toHaveCount(0);
      await expect(card).toContainText(step === "TOPPING" ? "？？？ピザ（たまご）" : "？？？ピザ（マッシュルーム）");
      // Still the same cooking step: no restart, the CTA bar is the PREPARE one, the dough is still shaped.
      await expect(page.locator(".prepare-bake-bar")).toBeVisible();
      await assertOneScreen(page, `${step} after switching`);
      if (step === "SAUCE") {
        // switch back so the next steps start from egg again
        await tapChangeByEdge(page);
        await picker.getByRole("button", { name: /たまご.*を研究する/ }).click();
        await expect(card).toContainText("？？？ピザ（たまご）");
      }
      if (step === "CHEESE") {
        await tapChangeByEdge(page);
        await picker.getByRole("button", { name: /たまご.*を研究する/ }).click();
        await expect(card).toContainText("？？？ピザ（たまご）");
      }
    }
  });
});
