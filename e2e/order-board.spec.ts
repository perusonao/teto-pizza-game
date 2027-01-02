import { test, expect, type Page } from "@playwright/test";
import { bakeToTarget, completeDoughStep, cutThreeLines, paintSauceRing, tapDoughPercent } from "./gestures";
import { pinLegacyShop } from "./support/legacyShop";

// 店の規模が本番 ON になった後も、旧ショップ画面・無限スターターを前提にしたこの spec は旧経路（?shopScale=off）で動かす。期待値は変えない。
test.beforeEach(async ({ page }) => {
  await pinLegacyShop(page);
});

/**
 * 注文ボード（Owner 2026-11-29, shop model only; docs/design/TETO_ORDER-BOARD_1.0_DESIGN_2026-11-29.md) through the real UI:
 * 「注文を受ける」 -> the board -> a short card's 「市場で買う」 -> the Shop highlights the material -> buy -> back on the board the card can
 * start -> serve an order -> RESULT -> 「次の注文へ」 opens the board again with only the served slot refilled.
 */

const MARGHERITA_BAKE = { start: 60, end: 80 }; // src/data/recipes.ts

const entry = (recipeId: string) => ({ recipeId, discovered: true, bestScore: 60, bestStars: 2, timesMade: 1 });

/** The first order (margherita) is already served; the menu is margherita / funghi / bismarck (stage 1). */
const SAVE = {
  schemaVersion: 2,
  dex: [entry("margherita"), entry("funghi"), entry("bismarck")],
  pitzBalance: 200,
  ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil"],
  missionBest: {},
  shopProgress: { reputation: 5, grantedMenuRecipeIds: [] },
};

async function open(page: Page, query: string, save: object | null) {
  await page.goto("/");
  await page.evaluate((text) => {
    localStorage.clear();
    if (text) localStorage.setItem("teto-pizza-save-v1", text);
  }, save ? JSON.stringify(save) : null);
  await page.goto(`/${query}`);
  await page.waitForSelector(".app-frame");
}

/**
 * Scoring 3.0 S2 (Issue #176): the spread placement lands on ★4 under 3.0, so the ★3 / ★4 condition pair cooks the same
 * margherita with its toppings clumped in one corner (並べ方 low) -- ★3 under 3.0, so ★3 is met and ★4 is missed.
 */
const CLUMPED_CHEESE = [
  [30, 30],
  [34, 32],
  [31, 36],
] as const;
const CLUMPED_BASIL = [
  [36, 28],
  [28, 34],
] as const;

async function cookMargherita(page: Page, opts: { clumped?: boolean } = {}) {
  await completeDoughStep(page);
  await page.getByRole("button", { name: /次へ/ }).click();
  await page.getByRole("button", { name: /トマトソース/ }).click();
  // Issue #1452: sparse sauce is gated harder, so the clumped ★3 fixture needs a fuller coat to stay on ★3.
  await paintSauceRing(page, 25, opts.clumped ? 36 : 16);
  await page.getByRole("button", { name: /次へ/ }).click();
  await page.getByRole("button", { name: /モッツァレラ/ }).click();
  for (const [x, y] of opts.clumped
    ? CLUMPED_CHEESE
    : ([
        [40, 50],
        [60, 50],
        [50, 30],
      ] as const))
    await tapDoughPercent(page, x, y);
  await page.getByRole("button", { name: /次へ/ }).click();
  await page.getByRole("button", { name: /バジル/ }).click();
  for (const [x, y] of opts.clumped
    ? CLUMPED_BASIL
    : ([
        [45, 60],
        [58, 42],
      ] as const))
    await tapDoughPercent(page, x, y);
  await bakeToTarget(page, MARGHERITA_BAKE);
  if (await page.getByRole("button", { name: /切り終わる/ }).count()) {
    await cutThreeLines(page);
    await page.getByRole("button", { name: /切り終わる/ }).click();
  }
}

const card = (page: Page, recipeId: string) => page.locator(`[data-testid="order-card"][data-recipe-id="${recipeId}"]`);

/** Every card's recipe, order id and condition text, in board order. */
async function boardSnapshot(page: Page) {
  return page.getByTestId("order-card").evaluateAll((els) =>
    els.map((el) => ({
      recipeId: (el as HTMLElement).dataset.recipeId,
      orderId: (el as HTMLElement).dataset.orderId,
      condition: el.querySelector('[data-testid="order-card-condition"]')?.textContent ?? null,
    })),
  );
}

test.describe("注文ボード (shop model)", () => {
  test("a new save keeps the margherita guidance (no board for the first order)", async ({ page }) => {
    await open(page, "", null);
    await page.getByRole("button", { name: /注文を受ける/ }).click();
    const dialogue = page.locator(".dialogue-area");
    await expect(dialogue.locator(".dialogue-box__name")).toHaveText(["ユイ", "てっちゃん"]);
    await expect(dialogue.getByRole("img", { name: "ユイ" })).toHaveAttribute("src", /customer-yui/);
    await expect(page.getByTestId("order-board")).toHaveCount(0);
  });

  test("board -> buy the missing material -> start -> serve -> the served slot alone is refilled", async ({ page }) => {
    test.setTimeout(150_000);
    await open(page, "", SAVE);
    await page.getByRole("button", { name: /注文を受ける/ }).click();
    await expect(page.getByTestId("order-board")).toBeVisible();
    await expect(page.getByTestId("order-card")).toHaveCount(3);

    // funghi lacks mushroom: no start button, the shortage and its cost, and a Shop link.
    const funghi = card(page, "funghi");
    await expect(funghi.getByText("見習いのメニュー", { exact: true })).toBeVisible();
    await expect(funghi).toHaveAttribute("data-readiness", "BUYABLE");
    await expect(funghi.getByRole("button", { name: /この注文を作る/ })).toHaveCount(0);
    await expect(funghi.locator('[data-ingredient-id="mushroom"]')).toHaveText(/マッシュルーム 不足 ×3/);
    await expect(funghi.getByTestId("order-card-shortage")).toContainText("不足分の購入 合計 60 Pitz");
    await funghi.getByRole("button", { name: /市場で買う/ }).click();

    // The Shop puts the order's material first and marks it.
    await expect(page.getByTestId("shop-order-need")).toContainText("マッシュルーム");
    const first = page.locator(".shop-item").first();
    await expect(first).toHaveAttribute("data-ingredient-id", "mushroom");
    await expect(first).toHaveAttribute("data-order-need", "true");
    await first.getByRole("button", { name: "買う" }).click();
    await page.getByRole("button", { name: /注文へ戻る/ }).click();

    // Back on the board, funghi can start now.
    await expect(card(page, "funghi")).toHaveAttribute("data-readiness", "READY");
    await expect(card(page, "funghi").getByRole("button", { name: /この注文を作る/ })).toBeVisible();

    const idsBefore = await page.getByTestId("order-card").evaluateAll((els) => els.map((el) => `${el.dataset.recipeId}:${el.dataset.orderId}`));
    const margheritaId = await card(page, "margherita").getAttribute("data-order-id");
    await card(page, "margherita").getByRole("button", { name: /この注文を作る/ }).click();
    await cookMargherita(page);

    await expect(page.getByTestId("result-pitz")).toContainText("Pitz");
    await page.getByRole("button", { name: /次の注文へ/ }).click();
    await expect(page.getByTestId("order-board")).toBeVisible();
    const idsAfter = await page.getByTestId("order-card").evaluateAll((els) => els.map((el) => `${el.dataset.recipeId}:${el.dataset.orderId}`));
    expect(idsAfter).toHaveLength(3);
    // Only the served slot changed (same position, a new order id); the other two orders are still there.
    const servedIndex = idsBefore.findIndex((x) => x.endsWith(`:${margheritaId}`));
    idsBefore.forEach((x, i) => {
      if (i === servedIndex) expect(idsAfter[i]).not.toBe(x);
      else expect(idsAfter[i]).toBe(x);
    });
  });

  test("all three cards and their actions fit in the first viewport with conditions and shortages", async ({ page }) => {
    const orderBoard = {
      v: 1,
      orders: ["funghi", "bismarck", "margherita"].map((recipeId, index) => ({
        id: `board-${index + 1}`,
        recipeId,
        condition: { kind: "QUALITY", minStars: 3 },
      })),
      nextSeq: 4,
    };
    await open(page, "", { ...SAVE, orderBoard });
    await page.getByRole("button", { name: /注文を受ける/ }).click();
    const cards = page.getByTestId("order-card");
    await expect(cards).toHaveCount(3);
    await expect(page.getByTestId("order-card-condition")).toHaveCount(3);
    await expect(card(page, "funghi").getByRole("button", { name: /市場で買う/ })).toBeInViewport({ ratio: 1 });
    await expect(card(page, "margherita").getByRole("button", { name: /この注文を作る/ })).toBeInViewport({ ratio: 1 });
    for (const order of await cards.all()) {
      await expect(order).toBeInViewport({ ratio: 1 });
    }
    const rankBar = page.getByTestId("order-board-rank-bar");
    await expect(rankBar).toBeInViewport({ ratio: 1 });
    const body = page.locator(".order-board__body");
    expect(await body.evaluate((el) => el.scrollTop)).toBe(0);
    expect(await body.evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0);
    // Issue #964: reward text stays on a single line even beside the CTA button.
    const rewardLineCounts = await page.getByTestId("order-card-reward").evaluateAll((els) =>
      els.map((el) => {
        const lh = parseFloat(getComputedStyle(el).lineHeight) || 18;
        return el.getBoundingClientRect().height / lh;
      }),
    );
    for (const lines of rewardLineCounts) {
      expect(lines).toBeLessThan(1.5);
    }
  });

  test("Issue #964: 3 ready cards fill the screen without lower-half blank space and keep 1-line reward text", async ({ page }) => {
    const orderBoard = {
      v: 1,
      orders: [
        { id: "board-1", recipeId: "fugazza", condition: null },
        { id: "board-2", recipeId: "marinara", condition: null },
        { id: "board-3", recipeId: "margherita", condition: null },
      ],
      nextSeq: 4,
    };
    const readySave = {
      ...SAVE,
      dex: [entry("margherita"), entry("marinara"), entry("fugazza")],
      ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "olive-oil", "onion", "oregano", "garlic"],
      inventory: { "olive-oil": 9, onion: 38, oregano: 9, garlic: 28 },
      shopProgress: { reputation: 25, grantedMenuRecipeIds: [] },
      orderBoard,
    };
    await open(page, "", readySave);
    await page.getByRole("button", { name: /注文を受ける/ }).click();
    const cards = page.getByTestId("order-card");
    await expect(cards).toHaveCount(3);
    const rankBar = page.getByTestId("order-board-rank-bar");
    await expect(rankBar).toBeInViewport({ ratio: 1 });
    await expect(rankBar).toContainText("駆け出し → 一人前");
    await expect(rankBar).toContainText("あと 15");

    for (const order of await cards.all()) {
      await expect(order).toBeInViewport({ ratio: 1 });
      // Issue #980: the customer's face and name are shown on every card (recipe-fixed: fugazza = ケンジ, marinara / margherita = フミさん).
      await expect(order.getByTestId("order-card-customer-name")).toBeInViewport({ ratio: 1 });
    }
    await expect(page.getByTestId("order-card-customer-name")).toHaveText(["ケンジ", "フミさん", "フミさん"]);
    const layout = await page.evaluate(() => {
      const screen = document.querySelector(".order-board-screen")!;
      const body = document.querySelector(".order-board__body")!;
      const cardEls = Array.from(document.querySelectorAll('[data-testid="order-card"]'));
      const lastCardRect = cardEls[cardEls.length - 1].getBoundingClientRect();
      const rankRect = document.querySelector('[data-testid="order-board-rank-bar"]')!.getBoundingClientRect();
      const avatarsLoaded = Array.from(document.querySelectorAll<HTMLImageElement>(".board-order-card__avatar")).every(
        (img) => img.complete && img.naturalWidth > 0,
      );
      const rewardSingleLine = Array.from(document.querySelectorAll('[data-testid="order-card-reward"]')).every((el) => {
        const lh = parseFloat(getComputedStyle(el).lineHeight) || 18;
        return el.getBoundingClientRect().height < lh * 1.5;
      });
      return {
        overflowY: body.scrollHeight - body.clientHeight,
        overflowX: screen.scrollWidth - screen.clientWidth,
        gapAboveRankBar: Math.round(rankRect.top - lastCardRect.bottom),
        avatarsLoaded,
        rewardSingleLine,
      };
    });
    expect(layout.overflowY).toBe(0);
    expect(layout.overflowX).toBe(0);
    expect(layout.gapAboveRankBar).toBeLessThanOrEqual(24);
    expect(layout.avatarsLoaded).toBe(true);
    expect(layout.rewardSingleLine).toBe(true);
  });

  // Issue #982 画面3: 1〜3 件のすべての状態で、最後のカード（空き枠の案内を含む）→ランクバーの連続空白が 120px 以下、
  // スクロールなし。375×667（Owner 実機の短い画面）でも 3 件の条件・報酬・ボタンまでランクバーに隠れない。
  const READY_SAVE = {
    ...SAVE,
    ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "olive-oil", "onion", "oregano", "garlic"],
    inventory: { "olive-oil": 9, onion: 38, oregano: 9, garlic: 28 },
    shopProgress: { reputation: 25, grantedMenuRecipeIds: [] },
  };
  const BOARD_STATES = {
    1: ["margherita"],
    2: ["marinara", "margherita"],
    3: ["fugazza", "marinara", "margherita"],
  } as const;

  async function boardLayout(page: Page) {
    return page.evaluate(() => {
      const body = document.querySelector(".order-board__body")!;
      const screen = document.querySelector(".order-board-screen")!;
      const blocks = Array.from(document.querySelectorAll('[data-testid="order-card"], [data-testid="order-board-empty-slot"]'));
      const bar = document.querySelector('[data-testid="order-board-rank-bar"]')!.getBoundingClientRect();
      const lastBottom = Math.max(...blocks.map((el) => el.getBoundingClientRect().bottom));
      const parts = Array.from(
        document.querySelectorAll('[data-testid="order-card-condition"], [data-testid="order-card-reward"], .board-order-card__cta'),
      );
      return {
        overflowY: body.scrollHeight - body.clientHeight,
        overflowX: screen.scrollWidth - screen.clientWidth,
        blankAboveRankBar: Math.round(bar.top - lastBottom),
        hiddenUnderRankBar: parts.filter((el) => el.getBoundingClientRect().bottom > bar.top + 0.5).length,
        partsCount: parts.length,
      };
    });
  }

  for (const [count, recipes] of Object.entries(BOARD_STATES)) {
    test(`Issue #982: ${count} card(s) — blank above the rank bar ≤ 120px, no scroll, faces kept`, async ({ page }) => {
      const orderBoard = {
        v: 1,
        orders: recipes.map((recipeId, i) => ({ id: `board-${i + 1}`, recipeId, condition: { kind: "QUALITY", minStars: 3 } })),
        nextSeq: 4,
      };
      await open(page, "", { ...READY_SAVE, dex: recipes.map(entry), orderBoard });
      await page.getByRole("button", { name: /注文を受ける/ }).click();
      await expect(page.getByTestId("order-card")).toHaveCount(Number(count));
      await expect(page.getByTestId("order-board-empty-slot")).toHaveCount(3 - Number(count));
      await expect(page.getByTestId("order-card-customer-name")).toHaveCount(Number(count));
      const layout = await boardLayout(page);
      expect(layout.overflowY).toBe(0);
      expect(layout.overflowX).toBe(0);
      expect(layout.blankAboveRankBar).toBeGreaterThanOrEqual(0);
      expect(layout.blankAboveRankBar).toBeLessThanOrEqual(120);
      expect(layout.hiddenUnderRankBar).toBe(0);
    });
  }

  for (const [label, save, recipes] of [
    ["ready", READY_SAVE, BOARD_STATES[3]],
    ["short of materials", SAVE, ["funghi", "bismarck", "margherita"]],
  ] as const) {
    test(`Issue #982: 375×667 — 3 ${label} cards show condition, reward and button above the rank bar without scrolling`, async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 667 });
      const orderBoard = {
        v: 1,
        orders: recipes.map((recipeId, i) => ({ id: `board-${i + 1}`, recipeId, condition: { kind: "QUALITY", minStars: 3 } })),
        nextSeq: 4,
      };
      await open(page, "", { ...save, dex: recipes.map(entry), orderBoard });
      await page.getByRole("button", { name: /注文を受ける/ }).click();
      const cards = page.getByTestId("order-card");
      await expect(cards).toHaveCount(3);
      for (const order of await cards.all()) {
        await expect(order).toBeInViewport({ ratio: 1 });
        await expect(order.getByTestId("order-card-customer-name")).toBeVisible();
        await expect(order.locator(".board-order-card__cta")).toBeInViewport({ ratio: 1 });
      }
      const layout = await boardLayout(page);
      expect(layout.partsCount).toBe(9);
      expect(layout.hiddenUnderRankBar).toBe(0);
      expect(layout.overflowY).toBe(0);
      expect(layout.overflowX).toBe(0);
      expect(layout.blankAboveRankBar).toBeGreaterThanOrEqual(0);
    });
  }

  test("a reload restores the same board (no reroll by reloading)", async ({ page }) => {
    // 4 menu recipes for 3 slots, so a redraw would be visible; the save carries the board once the board is opened.
    await open(page, "", { ...SAVE, dex: [...SAVE.dex, entry("marinara")] });
    await page.getByRole("button", { name: /注文を受ける/ }).click();
    await expect(page.getByTestId("order-card")).toHaveCount(3);
    const before = await boardSnapshot(page);
    await expect
      .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("teto-pizza-save-v1") ?? "{}").orderBoard?.orders?.length))
      .toBe(3);

    for (let i = 0; i < 3; i++) {
      await page.reload();
      await page.waitForSelector(".home-screen");
      await page.getByRole("button", { name: /注文を受ける/ }).click();
      await expect(page.getByTestId("order-card")).toHaveCount(3);
      expect(await boardSnapshot(page)).toEqual(before);
    }
  });

  test("a broken stored board does not break the game: a fresh board is drawn", async ({ page }) => {
    await open(page, "", { ...SAVE, orderBoard: { v: 1, orders: "broken", nextSeq: -4 } });
    await page.getByRole("button", { name: /注文を受ける/ }).click();
    await expect(page.getByTestId("order-card")).toHaveCount(3);
  });

  // Owner 2026-11-30 (P10 follow-up): a condition order says met / missed on the main RESULT screen as a small chip, and the
  // stage bonus row reads by title. The cooked (clumped) margherita lands on ★3, so ★3 is met and ★4 is missed.
  for (const [minStars, met] of [
    [3, true],
    [4, false],
  ] as const) {
    test(`a ★${minStars} condition order: the RESULT condition chip says ${met ? "met" : "missed"}; the 内訳 keeps the row`, async ({ page }) => {
      test.setTimeout(120_000);
      const board = {
        v: 1,
        orders: [
          { id: "board-1", recipeId: "margherita", condition: { kind: "QUALITY", minStars } },
          { id: "board-2", recipeId: "funghi", condition: null },
          { id: "board-3", recipeId: "bismarck", condition: null },
        ],
        nextSeq: 4,
      };
      await open(page, "", { ...SAVE, orderBoard: board });
      await page.getByRole("button", { name: /注文を受ける/ }).click();
      await card(page, "margherita").getByRole("button", { name: /この注文を作る/ }).click();
      await cookMargherita(page, { clumped: true });

      const stars = await page.locator('.result-panel__stars [data-ui-icon="star"]').count();
      expect(stars, "the helper's margherita is ★3").toBe(3);
      const chip = page.getByTestId("result-condition-chip");
      await expect(chip).toBeVisible();
      await expect(chip).toHaveText(met ? "条件達成" : "条件 未達");
      await expect(chip).toHaveAttribute("data-condition-met", String(met));
      // Inside the first viewport, above the fixed CTA bar; the result still fits without scrolling.
      const box = await chip.boundingBox();
      const bar = await page.locator(".result-panel__actions").boundingBox();
      expect(box!.y + box!.height).toBeLessThanOrEqual(bar!.y);
      const overflow = await page.evaluate(() => {
        const el = document.querySelector(".game-screen")!;
        return el.scrollHeight - el.clientHeight;
      });
      expect(overflow).toBeLessThanOrEqual(0);

      // Issue #956 PR-4: the modal opens from the always-visible 内訳 panel's 「📊 くわしく」.
      await page.getByTestId("score-breakdown-panel-details-btn").click();
      const dialog = page.getByRole("dialog", { name: "点数の内訳" });
      await expect(dialog.getByTestId("pitz-row-condition")).toContainText(`条件ボーナス「★${minStars} 以上で提供」（${met ? "達成" : "未達"}）`);
      await expect(dialog).not.toContainText(/第\d段階/);
    });
  }
});
