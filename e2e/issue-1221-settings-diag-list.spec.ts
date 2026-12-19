import { expect, test, type Page } from "@playwright/test";

/**
 * Issue #1221: 設定タブ「保存の記録」の一覧（.settings-overlay__save-attempts）にはCSSが無く、
 * ブラウザ既定の 16px・黒丸で、ほかの説明文（12.5px）より大きく見えていた。
 * 説明文と同じ小ささ・黒丸なしにそろえたことと、ページ全体がスクロールしない（本文だけが内側で
 * スクロールする）ことを、390×844 / 360×800 で確かめる。セーブ・スコアには触れない。
 */
const SAVE_KEY = "teto-pizza-save-v1";
const SEED_DOCUMENT = "icons/icon-16.png";

const slotNow = () => Math.floor((Date.now() + 9 * 3600e3) / (3 * 3600e3));
const SAVE = {
  schemaVersion: 2,
  dex: [{ recipeId: "margherita", discovered: true, bestScore: 70, bestStars: 3, timesMade: 1 }],
  pitzBalance: 150,
  ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
  missionBest: {},
  shopGrowth: {
    v: 1,
    rank: 1,
    starterLedger: { "tomato-sauce": { in: 10, out: 0 }, mozzarella: { in: 30, out: 0 }, basil: { in: 20, out: 0 } },
    starterRefill: { lastSlot: slotNow() },
    grants: ["starter-initial"],
  },
};

async function openSettings(page: Page) {
  await page.goto(SEED_DOCUMENT);
  await page.evaluate(([k, v]) => { localStorage.clear(); localStorage.setItem(k, v); }, [SAVE_KEY, JSON.stringify(SAVE)] as const);
  await page.goto("/");
  await page.waitForSelector(".app-frame");
  await page.getByTestId("home-tab-bar").last().getByRole("button", { name: "設定" }).click();
  await expect(page.getByTestId("settings-save-diagnostics")).toBeVisible();
}

test("設定の「保存の記録」一覧は説明文と同じ小ささで、黒丸が付かず、ページはスクロールしない", async ({ page }) => {
  await openSettings(page);
  const items = page.getByTestId("settings-save-diagnostics").locator("li");
  await expect(items.first()).toBeVisible();

  const m = await page.evaluate(() => {
    const li = document.querySelector('[data-testid="settings-save-diagnostics"] li') as HTMLElement;
    const desc = document.querySelector('[data-testid="settings-save-diagnostics"] .settings-overlay__section-desc') as HTMLElement;
    const d = document.documentElement;
    return {
      liSize: parseFloat(getComputedStyle(li).fontSize),
      descSize: parseFloat(getComputedStyle(desc).fontSize),
      listStyle: getComputedStyle(li.parentElement as HTMLElement).listStyleType,
      pageOverflowY: d.scrollHeight - innerHeight,
      pageOverflowX: d.scrollWidth - innerWidth,
    };
  });
  expect(m.liSize).toBeLessThanOrEqual(m.descSize);
  expect(m.listStyle).toBe("none");
  expect(m.pageOverflowY).toBeLessThanOrEqual(0);
  expect(m.pageOverflowX).toBeLessThanOrEqual(0);

  // 一覧の各行がカードの右端からはみ出さない。
  const card = await page.getByTestId("settings-save-diagnostics").boundingBox();
  const n = await items.count();
  for (let i = 0; i < n; i++) {
    const box = await items.nth(i).boundingBox();
    expect(box!.x + box!.width).toBeLessThanOrEqual(card!.x + card!.width + 0.5);
  }
});
