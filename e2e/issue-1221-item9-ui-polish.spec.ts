import { expect, test, type Page } from "@playwright/test";

/**
 * Issue #1221 item 9 (non-overlapping with items 1-8):
 *   1. HOME rank-up promotion buttons (🏠 / 🏪) and condition rows (☐) render dedicated UiIcon SVGs.
 *   2. Narrow completed cooking step tabs keep their step names visible (stacked under ✓) instead of collapsing to ✓ alone.
 *   3. RegularsBook detail sheet shows a visible touch explanation for unknown (？) recipes and lets players tap chips to see names/notes.
 *
 * Verified at 390x844, 375x667, and 360x800.
 */

const SAVE_KEY = "teto-pizza-save-v1";
const HARNESS = "e2e/harness/cs4-tabs.html";
const FULL = "DOUGH,SAUCE,CHEESE,TOPPING";

async function seedPromotionPreset(page: Page, preset: string) {
  await page.goto("./");
  await page.waitForSelector(".app-frame");
  await page.evaluate(
    async ({ p, key }) => {
      localStorage.clear();
      const mod = await import(/* @vite-ignore */ `${location.pathname}src/preview/promotionPreview.ts`);
      if (!mod.applyPromotionPreset(p, localStorage)) throw new Error("preset not stored");
      const save = JSON.parse(localStorage.getItem(key) ?? "{}");
      save.shopSetup = { ...(save.shopSetup ?? {}), starterGrantNoticed: true };
      localStorage.setItem(key, JSON.stringify(save));
    },
    { p: preset, key: SAVE_KEY },
  );
}

async function dismissStarterIfPresent(page: Page) {
  const notice = page.getByTestId("starter-initial-grant-notice");
  if ((await notice.count()) > 0 && (await notice.isVisible())) {
    await notice.getByRole("button", { name: "確認した" }).click();
  }
}

function defineSuite(label: string, viewport?: { width: number; height: number }) {
  test.describe(`Issue #1221 item 9 (${label})`, () => {
    if (viewport) {
      test.use({ viewport });
    }

    test("HOME rank-up rows and promotion buttons use dedicated SVG icons without emoji", async ({ page }) => {
      await seedPromotionPreset(page, "shokunin-one-order");
      await page.goto("./");
      await expect(page.getByTestId("home-rank-up-rows")).toBeVisible();
      await dismissStarterIfPresent(page);
      const rows = page.getByTestId("home-rank-up-rows");
      expect(await rows.locator('[data-ui-icon="checkbox"] svg').count()).toBeGreaterThan(0);
      expect(await rows.textContent()).not.toContain("\u{2610}");

      await seedPromotionPreset(page, "shokunin-ready-short");
      await page.goto("./");
      await expect(page.getByTestId("home-rank-up-button")).toBeVisible();
      await dismissStarterIfPresent(page);
      const promoteBtn = page.getByTestId("home-rank-up-button");
      await expect(promoteBtn.locator('[data-ui-icon="home"] svg')).toHaveCount(1);
      expect(await promoteBtn.textContent()).not.toContain("\u{1F3E0}");

      await seedPromotionPreset(page, "shokunin-ready-short");
      await page.goto("./?purchasePreview=on");
      await page.waitForSelector(".app-frame");
      await dismissStarterIfPresent(page);
      const laterBtn = page.getByTestId("purchase-sheet-later");
      if ((await laterBtn.count()) > 0 && (await laterBtn.isVisible())) {
        await laterBtn.click();
      }
      const purchaseBtn = page.getByTestId("home-rank-up-purchase");
      await expect(purchaseBtn).toBeVisible();
      await expect(purchaseBtn.locator('[data-ui-icon="shop"] svg')).toHaveCount(1);
      expect(await purchaseBtn.textContent()).not.toContain("\u{1F3EA}");
    });

    test("narrow 7-tab completed cooking steps keep visible step names without clipping or growing tab height", async ({
      page,
    }) => {
      const vw = page.viewportSize()!.width;
      await page.goto(`${HARNESS}?pre=${FULL}&post=FINISH,CUT&step=FINISH&phase=POST_BAKE`);
      await expect(page.locator(".making-step-tabs")).toBeVisible();

      const tabs = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>(".making-step-tabs > *")].map((tab) => {
          const inner = tab.querySelector<HTMLElement>(".making-step-tab__inner")!;
          const text = tab.querySelector<HTMLElement>(".making-step-tab__text")!;
          const rect = tab.getBoundingClientRect();
          const textRect = text.getBoundingClientRect();
          return {
            name: tab.getAttribute("aria-label") ?? "焼く",
            completed: tab.className.includes("making-step-tab--completed"),
            textDisplay: getComputedStyle(text).display,
            textWidth: textRect.width,
            textContent: (text.textContent ?? "").trim(),
            clipped: inner.scrollWidth > inner.clientWidth + 1,
            height: rect.height,
            right: rect.right,
          };
        }),
      );

      expect(tabs).toHaveLength(7);
      const completed = tabs.filter((t) => t.completed);
      expect(completed).toHaveLength(5);
      for (const tab of completed) {
        expect(tab.textDisplay, `${tab.name} label must stay visible`).not.toBe("none");
        expect(tab.textWidth, `${tab.name} label must render non-zero width`).toBeGreaterThan(0);
        expect(tab.textContent.length, `${tab.name} label text must be present`).toBeGreaterThan(0);
        expect(tab.clipped, `${tab.name} must not be clipped`).toBe(false);
        expect(tab.height, `${tab.name} keeps 40px tab height`).toBeLessThanOrEqual(41);
        expect(tab.right).toBeLessThanOrEqual(vw + 1);
      }
    });

    test("RegularsBook detail sheet explains unknown (?) recipes on touch and fits viewport without scrolling", async ({
      page,
    }) => {
      const vp = page.viewportSize()!;
      await page.goto("./");
      await page.evaluate((key) => {
        localStorage.clear();
        localStorage.setItem(
          key,
          JSON.stringify({
            schemaVersion: 2,
            dex: [{ recipeId: "margherita", discovered: true, bestScore: 60, bestStars: 2, timesMade: 1 }],
            pitzBalance: 200,
            ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
            missionBest: {},
            shopProgress: { reputation: 5, grantedMenuRecipeIds: [] },
          }),
        );
      }, SAVE_KEY);

      await page.goto("./?regularsPreview=on&regularsPreset=fumi-28");
      await dismissStarterIfPresent(page);
      await page.getByTestId("home-open-regulars-book").click();
      await expect(page.getByTestId("regulars-book")).toBeVisible();
      await page.locator('[data-testid="regulars-book-cell"][data-customer-key="fumi"]').click();

      const sheet = page.getByTestId("regulars-book-detail");
      await expect(sheet).toBeVisible();
      const note = sheet.getByTestId("regulars-book-recipes-note");
      await expect(note).toBeVisible();
      await expect(note).toContainText("「？」はまだメニューに入っていないピザです");

      // Tap an unknown (?) chip -> detailed touch explanation appears
      const unknownBtn = sheet.locator('[data-testid="regulars-book-recipe"][data-in-menu="false"] button').first();
      await unknownBtn.click();
      await expect(unknownBtn).toHaveAttribute("aria-pressed", "true");
      await expect(note).toContainText("？：まだメニューにないピザ（メニュー開発で増えます）");

      // Tap known pizza chip -> recipe name appears
      const knownBtn = sheet.locator('[data-testid="regulars-book-recipe"][data-in-menu="true"] button').first();
      await knownBtn.click();
      await expect(knownBtn).toHaveAttribute("aria-pressed", "true");
      await expect(note).toContainText("マルゲリータ");

      // Fits inside the viewport without scrolling
      const box = (await sheet.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
      expect(await sheet.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    });
  });
}

defineSuite("project-viewport");
defineSuite("375x667", { width: 375, height: 667 });
