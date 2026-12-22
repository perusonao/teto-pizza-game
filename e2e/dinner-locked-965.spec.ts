import { expect, test, type Page } from "@playwright/test";
import { expectNoUndiscoveredIdentity } from "./support/antiSpoiler";
import { DM_A, openDinnerDetail, openWithSave } from "./support/dinner";

/**
 * Issue #965: Special Order (locked) screen -- eliminate the >60% bottom void with menu-development
 * progress + next-unlock preview, separate 「作るピザ」 vs 「解放条件」, keep unlocked state intact,
 * and fit cleanly within one screen on 390x844 and 360x800 without vertical or horizontal scroll.
 */

const SHOP = "";

function shopSave(discovered: readonly string[], reputation = 10) {
  return {
    schemaVersion: 2,
    dex: discovered.map((recipeId) => ({
      recipeId,
      discovered: true,
      bestScore: 80,
      bestStars: 4,
      timesMade: 1,
    })),
    pitzBalance: 500,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "egg", "bacon", "mushroom", "eggplant", "parmigiano"],
    unlockedForShopIngredientIds: ["egg", "bacon", "mushroom", "eggplant", "parmigiano"],
    inventory: { egg: 5, bacon: 5, mushroom: 5, eggplant: 5, parmigiano: 5 },
    missionBest: {},
    shopProgress: { reputation },
  };
}

async function expectOneScreenNoOverflow(page: Page, label: string) {
  const m = await page.evaluate(() => {
    const screen = document.querySelector<HTMLElement>(".dinner-screen");
    const body = document.querySelector<HTMLElement>(".dinner-screen__body");
    const preview = document.querySelector<HTMLElement>('[data-testid="dinner-next-preview"]');
    const footer = document.querySelector<HTMLElement>(".dinner-progress-footer");
    const previewBottom = preview?.getBoundingClientRect().bottom ?? 0;
    const footerTop = footer?.getBoundingClientRect().top ?? 0;
    const footerBottom = footer?.getBoundingClientRect().bottom ?? 0;
    return {
      docScrollH: document.documentElement.scrollHeight,
      winH: window.innerHeight,
      docScrollW: document.documentElement.scrollWidth,
      winW: window.innerWidth,
      screenScrollH: screen?.scrollHeight ?? 0,
      screenClientH: screen?.clientHeight ?? 0,
      screenScrollW: screen?.scrollWidth ?? 0,
      screenClientW: screen?.clientWidth ?? 0,
      bodyBottom: body?.getBoundingClientRect().bottom ?? 0,
      previewBottom,
      footerTop,
      footerBottom,
      previewToScreenBottom: window.innerHeight - previewBottom,
      previewToFooter: footerTop - previewBottom,
    };
  });
  expect(m.docScrollH, `${label}: document must not vertically scroll`).toBeLessThanOrEqual(m.winH + 1);
  expect(m.docScrollW, `${label}: document must not horizontally overflow`).toBeLessThanOrEqual(m.winW + 1);
  expect(m.screenScrollH, `${label}: .dinner-screen must fit one screen`).toBeLessThanOrEqual(m.screenClientH + 1);
  expect(m.screenScrollW, `${label}: .dinner-screen must not overflow width`).toBeLessThanOrEqual(m.screenClientW + 1);
  return m;
}

test.describe("Issue #965 / #982: Special Order locked screen layout, fill and per-mission progress", () => {
  test("all locked initial (1/12): per-mission 1/4 + あと3品, blank below Next Unlock <= 120px, zero leaks", async ({ page }) => {
    const discovered = ["margherita"];
    await openWithSave(page, shopSave(discovered, 10), SHOP);
    await page.getByRole("button", { name: /特別注文/ }).click();
    await expect(page.locator(".dinner-screen")).toBeVisible();

    const lockedCards = page.locator(".dinner-mission-card--locked");
    await expect(lockedCards).toHaveCount(2);
    for (let i = 0; i < 2; i += 1) {
      const progress = lockedCards.nth(i).getByTestId("dinner-mission-progress");
      await expect(progress).toContainText("メニュー入り 1/4品");
      await expect(progress).toContainText("あと3品");
    }

    const m = await expectOneScreenNoOverflow(page, "all-locked initial 1/12");
    expect(m.previewToScreenBottom, "blank below Next Unlock card to screen bottom <= 120px").toBeLessThanOrEqual(120);
    expect(m.previewToFooter, "continuous blank between Next Unlock card and footer <= 120px").toBeLessThanOrEqual(120);

    await expectNoUndiscoveredIdentity(page, discovered, "Issue #982 locked initial screen");
  });

  test("all locked (5/12 developed): distinct per-mission progress, blank below Next Unlock <= 120px, zero leaks", async ({ page }) => {
    const discovered = ["margherita", "funghi", "bismarck", "marinara", "pepperoni"];
    await openWithSave(page, shopSave(discovered, 25), SHOP);
    await page.getByRole("button", { name: /特別注文/ }).click();
    await expect(page.locator(".dinner-screen")).toBeVisible();

    const lockedCards = page.locator(".dinner-mission-card--locked");
    await expect(lockedCards).toHaveCount(2);
    await expect(page.locator(".dinner-mission-card--locked button")).toHaveCount(0);

    await expect(lockedCards.nth(0).locator(".dinner-mission-card__spec-label").nth(0)).toHaveText("作るピザ");
    await expect(lockedCards.nth(0).locator(".dinner-mission-card__count")).toHaveText("ピザ 4 種類");
    await expect(lockedCards.nth(0).locator(".dinner-mission-card__spec-label").nth(1)).toHaveText("解放条件");
    await expect(lockedCards.nth(0).locator(".dinner-mission-card__lock")).toHaveText("あと1品メニュー開発すると解放");
    await expect(lockedCards.nth(0).getByTestId("dinner-mission-progress")).toContainText("メニュー入り 3/4品");
    await expect(lockedCards.nth(0).getByTestId("dinner-mission-progress")).toContainText("あと1品");

    await expect(lockedCards.nth(1).locator(".dinner-mission-card__lock")).toHaveText("あと2品メニュー開発すると解放");
    await expect(lockedCards.nth(1).getByTestId("dinner-mission-progress")).toContainText("メニュー入り 2/4品");
    await expect(lockedCards.nth(1).getByTestId("dinner-mission-progress")).toContainText("あと2品");

    const panel = page.getByTestId("dinner-locked-progress");
    await expect(panel).toBeVisible();
    await expect(panel).toContainText("メニュー開発の進み具合");
    await expect(panel).toContainText("5 / 12品");
    await expect(panel).toContainText("見習いのメニュー");
    await expect(panel.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "5");
    await expect(panel.getByRole("progressbar")).toHaveAttribute("aria-valuemax", "12");
    await expect(page.getByTestId("dinner-next-unlock-pill")).toContainText("あと1品で特別注文 1が解放");
    await expect(page.getByTestId("dinner-next-preview")).toContainText("次の解放：特別注文 1");

    const m = await expectOneScreenNoOverflow(page, "all-locked 5/12");
    expect(m.footerBottom, "goal area reaches into the lower half of the viewport").toBeGreaterThan(m.winH * 0.72);
    expect(m.previewToScreenBottom, "blank below Next Unlock card to screen bottom <= 120px").toBeLessThanOrEqual(120);
    expect(m.previewToFooter, "continuous blank between Next Unlock card and footer <= 120px").toBeLessThanOrEqual(120);

    await expectNoUndiscoveredIdentity(page, discovered, "Issue #965 / #982 locked screen");
  });

  test("one unlocked + one locked: unlocked card opens Detail and progress targets 特別注文 2 in 1 screen", async ({ page }) => {
    await openWithSave(page, shopSave([...DM_A], 30), SHOP);
    await page.getByRole("button", { name: /特別注文/ }).click();

    const unlockedCard = page.getByRole("button", { name: /特別注文 1/ });
    await expect(unlockedCard).toContainText("くわしく見る");
    await expect(unlockedCard.locator('.dinner-mission-card__cta [data-ui-icon="arrowRight"] svg')).toBeVisible();
    const lockedCards = page.locator(".dinner-mission-card--locked");
    await expect(lockedCards).toHaveCount(1);
    await expect(lockedCards.nth(0).getByTestId("dinner-mission-progress")).toContainText("メニュー入り 2/4品");
    await expect(lockedCards.nth(0).getByTestId("dinner-mission-progress")).toContainText("あと2品");
    await expect(page.getByTestId("dinner-next-unlock-pill")).toContainText("あと2品で特別注文 2が解放");

    const m = await expectOneScreenNoOverflow(page, "one-unlocked + one-locked");
    expect(m.previewToScreenBottom, "blank below Next Unlock card to screen bottom <= 120px").toBeLessThanOrEqual(120);
    expect(m.previewToFooter, "continuous blank between Next Unlock card and footer <= 120px").toBeLessThanOrEqual(120);

    await page.getByRole("button", { name: /特別注文 1/ }).click();
    await expect(page.locator(".dinner-detail")).toBeVisible();
    await expect(page.locator(".dinner-detail")).toContainText("06:00");
    await expect(page.getByRole("button", { name: /スタート/ })).toBeEnabled();
  });

  test("all unlocked: existing unlocked list and Detail are preserved without the locked progress panel", async ({ page }) => {
    await openWithSave(page, shopSave([...DM_A, "melanzane-pizza", "parmigiana-pizza"], 35), SHOP);
    await openDinnerDetail(page, /特別注文 1/);
    await expect(page.locator(".dinner-detail")).toContainText("06:00");
    await page.getByRole("button", { name: /もどる/ }).click();
    await expect(page.getByTestId("dinner-locked-progress")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /特別注文 1/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /特別注文 2/ })).toBeVisible();
  });
});
