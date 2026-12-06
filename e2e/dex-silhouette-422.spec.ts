import { test, expect, type Page } from "@playwright/test";
import { shopCohortScene, shopResearchCohorts, openStageReputations, type ShopResearchScene } from "../src/logic/testSupport/shopResearchScene";
import { reachedFiniteMaterialIds } from "../src/logic/testSupport/shopReach";
import { activeShopCatalog, catalogChapterOf, catalogRecipes } from "../src/logic/progression/shopProgression";
import { STARTER_INGREDIENT_IDS } from "../src/data/ingredients";
import { openShopScene } from "./support/shopResearchSave";

/**
 * #422 PR-A: the Dex's undiscovered slots carry one generic silhouette. Real-browser layout checks at
 * the two iPhone widths: no horizontal overflow, the silhouette is the same 40px disc on every locked
 * slot and stays inside the panel, the close button and every locked-slot CTA are >= 44x44, and the
 * list scrolls to its last row and the footer CTA. `HV_SCREENSHOT_DIR` (optional) receives screenshots.
 *
 * Phase 5 (Q11 wave 2, E5): the shop model. The three saves are a new shop (reputation 0, nothing developed), the onion cohort's
 * scene (the legacy mid-ladder save: every other recipe of the open stages developed) and every adopted recipe developed at the top
 * stage. The shop Dex shows one stage at a time (tabs): the mid save opens the onion cohort's stage tab, the others run on the stage
 * the Dex opens on. The shop Dex draws its silhouette at its own size (App.css `.dex-overlay--shop .generic-pizza-silhouette`, 56px;
 * the legacy Dex's is 40px): every locked slot still carries the same disc. The legacy dev opt-out of the Hint 5.0 ladder is not set
 * (K8: the shop model has no such ladder).
 */

const TOP = Math.max(...openStageReputations());
const ONION = shopResearchCohorts().find((c) => c.unlockId === "onion")!;
/** The shop Dex's silhouette disc (App.css `.dex-overlay--shop .generic-pizza-silhouette`). */
const SHOP_SILHOUETTE_PX = 56;
/** The stage tab a save opens on before the checks (1-based; none = the Dex's own choice). */
const STAGE_TAB: Record<string, number | undefined> = { "mid-onion-cohort": catalogChapterOf(ONION.members[0], activeShopCatalog())! };
const SCENES: Record<string, ShopResearchScene> = {
  "0-discovered": { reputation: 0, finite: [], owned: [...STARTER_INGREDIENT_IDS], discovered: [] },
  "mid-onion-cohort": shopCohortScene(ONION),
  "all-discovered": {
    reputation: TOP,
    finite: reachedFiniteMaterialIds(TOP),
    owned: [...STARTER_INGREDIENT_IDS, ...reachedFiniteMaterialIds(TOP)],
    discovered: catalogRecipes(activeShopCatalog()).map((r) => r.id),
  },
};

async function openDex(page: Page, scene: ShopResearchScene) {
  await openShopScene(page, scene, { pitzBalance: 999 });
  await page.getByRole("button", { name: /ピザ図鑑/ }).click();
  await page.waitForSelector(".dex-overlay");
}

for (const [name, save] of Object.entries(SCENES)) {
  test(`Dex silhouette layout: ${name}`, async ({ page }, testInfo) => {
    const dir = process.env.HV_SCREENSHOT_DIR;
    const shot = async (suffix: string) => {
      if (dir) await page.screenshot({ path: `${dir}/dex-${name}-${suffix}-${testInfo.project.name}.png` });
    };
    await openDex(page, save);
    const tab = STAGE_TAB[name];
    if (tab !== undefined) {
      await page.locator(".dex-overlay").getByRole("tab").nth(tab - 1).click();
      await expect(page.locator(".dex-overlay").getByRole("tab").nth(tab - 1)).toHaveAttribute("aria-selected", "true");
    }
    const vw = page.viewportSize()!.width;
    const noOverflow = async () => {
      const o = await page.evaluate(() => {
        const body = document.querySelector<HTMLElement>(".dex-overlay__body")!;
        return {
          page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          body: body.scrollWidth - body.clientWidth,
        };
      });
      expect(o.page).toBeLessThanOrEqual(0);
      expect(o.body).toBeLessThanOrEqual(0);
    };
    await noOverflow();
    await shot("top");

    // close button: >= 44x44
    const close = await page.locator(".dex-overlay__close").boundingBox();
    expect(close!.width).toBeGreaterThanOrEqual(44);
    expect(close!.height).toBeGreaterThanOrEqual(44);

    const lockedCount = await page.locator(".anonymous-lock").count();
    expect(await page.locator(".generic-pizza-silhouette").count()).toBe(lockedCount);
    if (name === "all-discovered") expect(lockedCount).toBe(0);
    else expect(lockedCount).toBeGreaterThan(0);

    // every silhouette: the same disc (the shop Dex's size), fully inside the viewport width (measured as it scrolls by)
    const sil = page.locator(".generic-pizza-silhouette");
    for (let i = 0; i < lockedCount; i++) {
      const el = sil.nth(i);
      await el.scrollIntoViewIfNeeded();
      const b = (await el.boundingBox())!;
      expect(Math.round(b.width)).toBe(SHOP_SILHOUETTE_PX);
      expect(Math.round(b.height)).toBe(SHOP_SILHOUETTE_PX);
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(vw);
    }

    // every locked-slot CTA: >= 44x44
    const ctas = page.locator(".dex-card--locked .dex-card__tag-cta");
    for (let i = 0; i < (await ctas.count()); i++) {
      await ctas.nth(i).scrollIntoViewIfNeeded();
      const b = (await ctas.nth(i).boundingBox())!;
      expect(b.width).toBeGreaterThanOrEqual(44);
      expect(b.height).toBeGreaterThanOrEqual(44);
    }

    // scroll to the end: the last slot and the footer CTA are fully visible inside the panel
    await page.evaluate(() => {
      const body = document.querySelector<HTMLElement>(".dex-overlay__body")!;
      body.scrollTop = body.scrollHeight;
    });
    const lastCard = await page.locator(".dex-overlay__chapter .dex-card").last().boundingBox();
    const footerBtn = await page.locator(".dex-overlay__footer .cta-button").boundingBox();
    const vh = page.viewportSize()!.height;
    expect(footerBtn!.y + footerBtn!.height).toBeLessThanOrEqual(vh);
    expect(lastCard!.y + lastCard!.height).toBeLessThanOrEqual(footerBtn!.y);
    await noOverflow();
    await shot("bottom");
  });
}
