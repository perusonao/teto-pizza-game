import { test, expect, type Page } from "@playwright/test";

/**
 * Issue #1070: Lunch Rush dedicated screen integrating start confirmation + weekly ranking (no modal).
 *
 * Acceptance criteria verified across 390×844 and 360×800 (Chromium & WebKit):
 * 1. HOME ランチラッシュ -> transitions to dedicated `.lunch-rush-screen` (no `.mission-overlay`,
 *    no `.dex-overlay.ranking-overlay`, no 「ランキングを見る」 button).
 * 2. Even with an in-progress / waiting order state in the app, opening Lunch Rush does NOT render
 *    `.game-screen` behind it (no order screen bleeding through).
 * 3. Heading (`⏱ ランチラッシュ`), rule text, personal bests (`ミッション BEST` & `今週のベスト`),
 *    and Start button (`スタート`) are all visible without scrolling; zero page/horizontal scroll.
 * 4. When the ranking list is long (10+ entries), ONLY the ranking list area scrolls while the
 *    header, my-best cards, and Start button stay pinned in place.
 * 5. Back button (`🏠 ホーム`) and browser Back (`page.goBack()`) both return cleanly to HOME.
 * 6. Clicking `スタート` launches Lunch Rush into GAME, and RESULT's 「🏆 ランキングを見る」
 *    still opens `WeeklyRankingOverlay` (out-of-scope regression check).
 */

const SAVE_KEY = "teto-pizza-save-v1";

async function openSeededHome(page: Page, query = "") {
  await page.goto("icons/icon-16.png");
  await page.evaluate(
    ([key, value]) => {
      localStorage.clear();
      localStorage.setItem(key, value);
    },
    [
      SAVE_KEY,
      JSON.stringify({
        schemaVersion: 2,
        dex: [
          { recipeId: "margherita", discovered: true, bestScore: 88, bestStars: 3, timesMade: 4 },
          { recipeId: "funghi", discovered: true, bestScore: 76, bestStars: 2, timesMade: 1 },
        ],
        pitzBalance: 250,
        ownedIngredientIds: ["tomato-sauce", "mozzarella", "basil", "mushroom"],
        missionBest: { "lunch-rush": 1480 },
        inventory: { mushroom: 10 },
        shopProgress: { reputation: 12, grantedMenuRecipeIds: [] },
      }),
    ] as const,
  );
  await page.goto(`./${query}`);
  await page.waitForSelector(".home-screen");
}

test.describe("Issue #1070: Lunch Rush integrated dedicated screen", () => {
  test("transitions cleanly without modal or underlying order screen, fits above fold, and scrolls only the ranking list", async ({
    page,
  }) => {
    await openSeededHome(page);

    // Open an order into GAME first (so an active/waiting order exists in state), then return HOME
    await page.getByRole("button", { name: /注文を受ける/ }).click();
    await expect(page.getByTestId("order-board")).toBeVisible();
    await page.locator('[data-testid="order-card"][data-readiness="READY"]').first().getByRole("button", { name: /この注文を作る/ }).click();
    await expect(page.locator(".game-screen--order")).toBeVisible();
    await page.locator(".game-screen--order").getByRole("button", { name: /ホーム/ }).click();
    await expect(page.locator(".home-screen")).toBeVisible();

    // Navigate to Lunch Rush dedicated screen
    await page.getByRole("button", { name: /ランチラッシュ/ }).click();
    const screen = page.getByTestId("lunch-rush-screen");
    await expect(screen).toBeVisible();

    // No modal overlay, no underlying GameScreen / order screen bleeding through, no 「ランキングを見る」
    await expect(page.locator(".mission-overlay")).toHaveCount(0);
    await expect(page.locator(".dex-overlay")).toHaveCount(0);
    await expect(page.locator(".game-screen")).toHaveCount(0);
    await expect(page.locator(".order-board-screen")).toHaveCount(0);
    await expect(screen.getByRole("button", { name: /ランキングを見る/ })).toHaveCount(0);

    // Required content present (including one of the 3 verbatim Yui & Teto banter pairs)
    // The ⏱ in the title is an SVG icon since PR #1141 (aria-hidden), so the heading's name is the text alone.
    const title = screen.getByRole("heading", { level: 1, name: /ランチラッシュ/ });
    await expect(title).toBeVisible();
    await expect(title.locator('.ui-icon[data-ui-icon="stopwatch"][aria-hidden="true"]')).toHaveCount(1);
    const dialogue = screen.getByTestId("lunch-rush-dialogue");
    await expect(dialogue).toBeVisible();
    await expect(dialogue.locator(".dialogue-box__name")).toHaveText(["ユイ", "てっちゃん"]);
    await expect(dialogue.getByRole("img", { name: "ユイ" })).toBeVisible();
    await expect(dialogue.getByRole("img", { name: "てっちゃん" })).toBeVisible();
    const dialogueLines = await dialogue.locator(".dialogue-box__text").allTextContents();
    expect([
      ["わあ、もう行列ができてるよ！", "ありがとう。みんなの分、ていねいに焼くね"],
      ["てっちゃん、今日もがんばって！", "ありがとう！ おいしいピザをたくさん焼くね"],
      ["今日のピザも楽しみにしてたんだ", "うれしいな。焼きたてを届けるね"],
    ]).toContainEqual(dialogueLines);

    await expect(screen.getByText("制限時間3分以内に、できるだけ多くのピザを提供しよう！")).toBeVisible();
    await expect(screen.getByTestId("lunch-rush-mission-best")).toContainText("1,480");
    await expect(screen.getByTestId("lunch-rush-weekly-best")).toContainText("今週のベスト");
    const startBtn = screen.getByRole("button", { name: "スタート" });
    await expect(startBtn).toBeVisible();
    await expect(startBtn).toBeEnabled();
    await expect(screen.getByRole("heading", { level: 2, name: /週間ランキング/ })).toBeVisible();

    // Viewport check: zero page scroll & zero horizontal overflow, heading/dialogue/best/start all above fold
    const vp = page.viewportSize()!;
    const pageMetrics = await page.evaluate(() => ({
      scrollH: document.documentElement.scrollHeight,
      scrollW: document.documentElement.scrollWidth,
      innerH: window.innerHeight,
      innerW: window.innerWidth,
    }));
    expect(pageMetrics.scrollH).toBeLessThanOrEqual(pageMetrics.innerH + 1);
    expect(pageMetrics.scrollW).toBeLessThanOrEqual(pageMetrics.innerW + 1);

    const headingBox = (await screen.getByRole("heading", { level: 1 }).boundingBox())!;
    const dialogueBox = (await dialogue.boundingBox())!;
    const bestBox = (await screen.getByTestId("lunch-rush-my-best").boundingBox())!;
    const startBox = (await startBtn.boundingBox())!;
    for (const box of [headingBox, dialogueBox, bestBox, startBox]) {
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
    }

    // Inject 12 real-markup ranking rows (plus outside-top row) to verify ONLY the ranking list scrolls
    await page.evaluate(() => {
      const body = document.querySelector<HTMLElement>('[data-testid="lunch-rush-ranking-body"]')!;
      const rows = Array.from({ length: 12 }, (_, idx) => {
        const rank = idx + 1;
        const isYou = rank === 4;
        const medal = rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : `${rank}位`;
        return `<li class="ranking-overlay__row${isYou ? " ranking-overlay__row--you" : ""}">
          <span class="ranking-overlay__rank">${medal}</span>
          <div class="ranking-overlay__identity">
            <span class="ranking-overlay__name">プレイヤー${rank}</span>
            <span class="ranking-overlay__achieved-at">12/07 14:${String(10 + rank).padStart(2, "0")}</span>
          </div>
          <span class="ranking-overlay__score">${(1800 - idx * 75).toLocaleString("ja-JP")}</span>
          ${isYou ? '<span class="ranking-overlay__you-badge">あなた</span>' : ""}
        </li>`;
      }).join("");
      body.innerHTML = `<ol class="ranking-overlay__list">${rows}</ol>`;
    });

    const scrollStats = await page.evaluate(() => {
      const body = document.querySelector<HTMLElement>('[data-testid="lunch-rush-ranking-body"]')!;
      const beforeScroll = body.scrollTop;
      body.scrollTop = 240;
      return {
        beforeScroll,
        afterScroll: body.scrollTop,
        scrollHeight: body.scrollHeight,
        clientHeight: body.clientHeight,
        docScrollH: document.documentElement.scrollHeight,
        docScrollW: document.documentElement.scrollWidth,
        innerH: window.innerHeight,
        innerW: window.innerWidth,
      };
    });
    expect(scrollStats.scrollHeight).toBeGreaterThan(scrollStats.clientHeight);
    expect(scrollStats.afterScroll).toBeGreaterThan(0);
    expect(scrollStats.docScrollH).toBeLessThanOrEqual(scrollStats.innerH + 1);
    expect(scrollStats.docScrollW).toBeLessThanOrEqual(scrollStats.innerW + 1);

    // Header, banter, my-best, and Start button stayed pinned at the exact same y coordinates after list scroll
    const headingBoxAfter = (await screen.getByRole("heading", { level: 1 }).boundingBox())!;
    const dialogueBoxAfter = (await dialogue.boundingBox())!;
    const bestBoxAfter = (await screen.getByTestId("lunch-rush-my-best").boundingBox())!;
    const startBoxAfter = (await startBtn.boundingBox())!;
    expect(Math.abs(headingBoxAfter.y - headingBox.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(dialogueBoxAfter.y - dialogueBox.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(bestBoxAfter.y - bestBox.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(startBoxAfter.y - startBox.y)).toBeLessThanOrEqual(1);

    // Header back button returns cleanly to HOME
    await screen.getByRole("button", { name: /ホーム/ }).click();
    await expect(page.locator(".home-screen")).toBeVisible();
    await expect(page.getByTestId("lunch-rush-screen")).toHaveCount(0);

    // Browser Back also returns cleanly from Lunch Rush screen to HOME
    await page.getByRole("button", { name: /ランチラッシュ/ }).click();
    await expect(page.getByTestId("lunch-rush-screen")).toBeVisible();
    await page.goBack();
    await expect(page.locator(".home-screen")).toBeVisible();
    await expect(page.getByTestId("lunch-rush-screen")).toHaveCount(0);
  });

  test("Start button goes straight to PREPARE (no pre-order dialogue) and RESULT ranking sheet still works", async ({
    page,
  }) => {
    // #394: the run must not expire on its own while the PREPARE assertions below are still running. With the former
    // `?missionDuration=2` (real time) a slow WebKit runner reached RESULT first, which removes only `.mission-hud`.
    // The clock is installed before the app loads (so the mission interval is a fake timer) and the run is ended explicitly.
    await page.clock.install();
    await openSeededHome(page, "?missionDuration=120");

    await page.getByRole("button", { name: /ランチラッシュ/ }).click();
    await expect(page.getByTestId("lunch-rush-screen")).toBeVisible();
    await page.getByRole("button", { name: "スタート" }).click();

    // Transitions directly into PREPARE (cooking screen) with no pre-order conversation screen
    await expect(page.getByTestId("lunch-rush-screen")).toHaveCount(0);
    await expect(page.locator(".game-screen--lunch")).toBeVisible();
    await expect(page.locator(".making-step-tabs")).toBeVisible();
    await expect(page.locator(".order-card")).toBeVisible();
    await expect(page.locator(".mission-hud")).toBeVisible();
    await expect(page.locator(".dialogue-area")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "ピザを作る！" })).toHaveCount(0);

    // Timer runs after entering cooking screen and reaches Lunch Rush RESULT
    await page.clock.fastForward(120_000);
    await page.waitForSelector(".mission-result__stats", { timeout: 8000 });

    // Out-of-scope regression check: RESULT's 「🏆 ランキングを見る」 still opens WeeklyRankingOverlay
    await page.getByRole("button", { name: /ランキングを見る/ }).click();
    await expect(page.locator(".ranking-overlay__panel")).toBeVisible();
    await page.getByRole("button", { name: "閉じる", exact: true }).click();
    await expect(page.locator(".ranking-overlay__panel")).toHaveCount(0);
    await expect(page.locator(".mission-result__stats")).toBeVisible();
  });
});

test("#1115: desktop keeps the same centered play area through start and reload", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openSeededHome(page);
  const bounds = (selector: string) => page.locator(selector).evaluate((element) => {
    const { x, width } = element.getBoundingClientRect();
    return { x, width };
  });
  const home = await bounds(".home-screen");
  expect(home.width).toBeGreaterThan(0);
  expect(home.x * 2 + home.width).toBe(1440);
  await page.getByRole("button", { name: /ランチラッシュ/ }).click();
  expect(await bounds(".lunch-rush-screen")).toEqual(home);
  await page.getByRole("button", { name: "スタート" }).click();
  await expect(page.locator(".mission-hud")).toBeVisible();
  expect(await bounds(".game-screen")).toEqual(home);
  await page.reload();
  await expect(page.locator(".home-screen")).toBeVisible();
  expect(await bounds(".home-screen")).toEqual(home);
});
