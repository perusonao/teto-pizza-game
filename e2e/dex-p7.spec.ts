import { test, expect, type Page } from "@playwright/test";
import { withPlayedShop } from "./support/playedShop";
import { pinLegacyShop } from "./support/legacyShop";

// 店の規模が本番 ON になった後も、旧ショップ画面・無限スターターを前提にしたこの spec は旧経路（?shopScale=off）で動かす。期待値は変えない。
test.beforeEach(async ({ page }) => {
  await pinLegacyShop(page);
});

/**
 * Phase 4 UI P7 (shop model Dex):
 * 1. Discovered cards render PizzaThumbnail; undiscovered cards render the pizza silhouette (no PizzaThumbnail).
 * 2. Undiscovered cards, Research cards and HintSheet show masked descriptions reflecting existing reveal state
 *    (longest-match, aliases, fixed 3-char 「？？？」, mysteryLock hidden, negative statements preserved).
 * 3. Legacy 「第○章」 headings are replaced by 「{称号}のメニュー」 (見習い..匠).
 * 4. Group tabs switch between the 5 stages (12 cards per tab, 60 total) with no horizontal overflow.
 * 5. Vocabulary in the Dex uses 「市場で買う」 / 「市場で買うと作れるかも」 (no 「お店を見る」, no 「仕入れ」; Issue #972).
 */

const SAVE_KEY = "teto-pizza-save-v1";
const STARTERS = ["tomato-sauce", "mozzarella", "basil"];

const SAVE = {
  schemaVersion: 2,
  dex: [
    { recipeId: "margherita", discovered: true, bestScore: 88, bestStars: 3, timesMade: 3 },
    { recipeId: "capricciosa", discovered: true, bestScore: 80, bestStars: 2, timesMade: 1 },
  ],
  pitzBalance: 300,
  ownedIngredientIds: [...STARTERS, "egg", "bacon", "ham", "pepperoni", "sausage"],
  unlockedForShopIngredientIds: [
    "egg",
    "bacon",
    "ham",
    "pepperoni",
    "sausage",
    "mushroom",
    "garlic",
    "oregano",
    "corn",
    "pineapple",
    "eggplant",
    "parmigiano",
    "olive-oil",
    "onion",
  ],
  inventory: { egg: 5, bacon: 5, ham: 5, pepperoni: 5, sausage: 5 },
  missionBest: {},
  shopProgress: {
    reputation: 45,
    grantedMenuRecipeIds: [],
    researchPointsEarned: 10,
    hintRevealsByRecipe: {
      bismarck: ["sauce"],
    },
  },
};

async function openShopHome(page: Page) {
  await page.goto("icons/icon-16.png");
  await page.evaluate(
    ([key, value]) => {
      localStorage.clear();
      localStorage.setItem(key, value);
    },
    [SAVE_KEY, JSON.stringify(withPlayedShop(SAVE, { setup: false }))] as const,
  );
  await page.goto("/");
  await page.waitForSelector(".home-screen");
}

async function noOverflow(page: Page, where: string) {
  const delta = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(delta, `${where}: horizontal overflow`).toBeLessThanOrEqual(0);
}

test.describe("Phase 4 UI P7: shop-mode Dex redesign", () => {
  test("thumbnails, silhouettes, masked descriptions, title tabs, and 市場で買う CTA", async ({ page }) => {
    await openShopHome(page);
    await page.getByRole("button", { name: /ピザ図鑑/ }).first().click();
    await page.waitForSelector(".dex-overlay--shop");
    await noOverflow(page, "Dex initial");

    // 1. Thumbnails on discovered card, silhouette only on undiscovered cards.
    await expect(page.locator(".dex-card--discovered .pizza-thumbnail")).toHaveCount(1);
    await expect(page.locator(".dex-overlay__chapter .dex-card--locked .generic-pizza-silhouette")).toHaveCount(11);
    await expect(page.locator(".dex-overlay__chapter .dex-card--locked .pizza-thumbnail")).toHaveCount(0);

    // 2. Masked descriptions: bismarck has sauce revealed + egg known from research -> 卵 appears, mozzarella masked.
    const maskedTexts = await page.getByTestId("dex-masked-description").allTextContents();
    expect(maskedTexts).toHaveLength(10); // 11 undiscovered minus 1 mysteryLock (fugazza)
    expect(maskedTexts).toContain("トマトソースと？？？の上に卵をのせて焼き上げる、まんなかがとろ〜り輝くピザ。");
    expect(maskedTexts).toContain("？？？と？？？、？？？だけ。チーズを使わない、ナポリ生まれの下町ピザ。");
    await expect(page.locator(".dex-overlay")).not.toContainText("アルゼンチン生まれ");

    // Research card also displays masked description.
    const researchMasked = await page.getByTestId("dex-research-masked-description").allTextContents();
    expect(researchMasked).toContain("トマトソースと？？？の上に卵をのせて焼き上げる、まんなかがとろ〜り輝くピザ。");

    // Buying a hint live-updates the masked description on bismarck (mozzarella revealed).
    const bismarckCard = page.locator(".dex-overlay__chapter .dex-card--locked").filter({
      hasText: "まんなかがとろ〜り輝くピザ",
    });
    const bismarckFold = bismarckCard.getByTestId("dex-shop-hint");
    await bismarckFold.locator("summary").click();
    await bismarckFold.getByRole("button", { name: /材料を1つ見る/ }).click();
    await expect(bismarckCard.getByTestId("dex-masked-description")).toHaveText(
      "トマトソースとモッツァレラの上に卵をのせて焼き上げる、まんなかがとろ〜り輝くピザ。",
    );

    // 3 & 4. Group tabs switch between all 5 stages (見習い..匠) with 「{称号}のメニュー」 headings and no 「第○章」.
    const expected: readonly [string, string][] = [
      ["見習い", "見習いのメニュー"],
      ["一人前", "一人前のメニュー"],
      ["職人", "職人のメニュー"],
      ["達人", "達人のメニュー"],
      ["匠", "匠のメニュー"],
    ];
    for (const [tabLabel, heading] of expected) {
      const tab = page.getByRole("tab", { name: new RegExp(`^${tabLabel}`) });
      await tab.click();
      await expect(tab).toHaveAttribute("aria-selected", "true");
      await expect(page.locator(".dex-overlay__chapter .dex-overlay__chapter-title")).toContainText(heading);
      await expect(page.locator(".dex-overlay__chapter .dex-card")).toHaveCount(12);
      await expect(page.locator(".dex-overlay")).not.toContainText(/第\d+章/);
      await noOverflow(page, `Dex tab ${tabLabel}`);
    }

    // 5. Vocabulary (Issue #972): 「市場で買うと作れるかも」 & 「市場で買う」 CTA opens the Shop overlay.
    await page.getByRole("tab", { name: /^見習い/ }).click();
    await expect(page.locator(".dex-overlay")).not.toContainText("お店の材料で作れるかも");
    await expect(page.locator(".dex-overlay")).not.toContainText("お店を見る");
    const shopSlot = page.locator('[data-dex-state="KNOWN_BUT_MISSING_MATERIAL"]').first();
    await expect(shopSlot).toContainText("市場で買うと作れるかも");
    await shopSlot.getByRole("button", { name: "市場で買う" }).click();
    await expect(page.getByRole("heading", { name: /市場/ })).toBeVisible();
  });

  test("#973: a stage tab tapped from deep in the list starts the next stage at its top", async ({ page }) => {
    await openShopHome(page);
    await page.getByRole("button", { name: /ピザ図鑑/ }).first().click();
    await page.waitForSelector(".dex-overlay--shop");
    const body = page.locator(".dex-overlay__body");
    const tabs = page.locator(".dex-overlay__tabs");
    const title = page.locator(".dex-overlay__chapter .dex-overlay__chapter-title");
    // How far the stage heading sits above the sticky tabs (positive: hidden behind / above them).
    const headingHidden = async () => (await tabs.boundingBox())!.y + (await tabs.boundingBox())!.height - (await title.boundingBox())!.y;

    for (const tabLabel of ["職人", "見習い"]) {
      await body.evaluate((el) => {
        el.scrollTop = el.scrollHeight - el.clientHeight - 200;
      });
      expect(await headingHidden(), "precondition: heading scrolled out").toBeGreaterThan(0);
      await page.getByRole("tab", { name: new RegExp(`^${tabLabel}`) }).click();
      await expect(title).toContainText(`${tabLabel}のメニュー`);
      expect(await headingHidden(), `${tabLabel}: heading below the tabs`).toBeLessThanOrEqual(1);
    }

    // Before the tabs stick (nothing of the stage hidden), switching tabs keeps the scroll position.
    await tabs.evaluate((el) => el.scrollIntoView({ block: "center" }));
    const before = await body.evaluate((el) => el.scrollTop);
    await page.getByRole("tab", { name: /^一人前/ }).click();
    await expect(title).toContainText("一人前のメニュー");
    expect(await body.evaluate((el) => el.scrollTop)).toBe(before);
  });

  test("#973: role sections are set apart and the hint fold is a 44px tap target", async ({ page }) => {
    await openShopHome(page);
    await page.getByRole("button", { name: /ピザ図鑑/ }).first().click();
    await page.waitForSelector(".dex-overlay--shop");
    // Space above a section's rule must be wider than the 10px between two cards of one list.
    for (const selector of [".dex-overlay__research", ".dex-overlay__collection-title"]) {
      const gap = await page.locator(selector).evaluate((el) => el.getBoundingClientRect().top - el.previousElementSibling!.getBoundingClientRect().bottom);
      expect(gap, `${selector}: gap above the section`).toBeGreaterThanOrEqual(16);
    }
    const summaries = page.locator(".dex-card__shop-hint summary");
    expect(await summaries.count()).toBeGreaterThan(0);
    expect((await summaries.first().boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await noOverflow(page, "Dex sections");
  });
});
