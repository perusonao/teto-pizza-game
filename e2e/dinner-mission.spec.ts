import { expect, test, type Page } from "@playwright/test";
import { expectNoUndiscoveredIdentity } from "./support/antiSpoiler";
import { getDinnerRewardTable, SHOP_DINNER_REWARD_TABLE_ID } from "../src/mission/dinner/dinnerReward";
import { SHOP_DINNER_TIME_LIMIT_SECONDS } from "../src/mission/dinner/dinnerShopBalance";
import { cookDinnerPizza, DM_A, dinnerSave, nextDinnerPizza, openDinnerDetail, openWithSave, readSave } from "./support/dinner";
import { pinLegacyShop } from "./support/legacyShop";

// 店の規模が本番 ON になった後も、旧ショップ画面・無限スターターを前提にしたこの spec は旧経路（?shopScale=off）で動かす。期待値は変えない。
test.beforeEach(async ({ page }) => {
  await pinLegacyShop(page);
});

/**
 * Dinner Mission DM-3 (Issue #242, ported from PR #243) / DM-3R-2 (Issue #250): the playable
 * recipe-free Dinner loop on real browsers, at 390x844 and 360x800 (both Chromium projects; WebKit
 * in CI). START lands straight on cooking; every finished pizza is judged by the DM-3R-1 result
 * detection; nothing is declared. Duration and S come from `?dinnerDuration=` / `?dinnerMinStars=`
 * -- the DEV/Preview-only injection (OD-DM3-1 / OD-R2; the dev server is a DEV build). S=1 keeps
 * the real-gesture target pizzas deterministic (their ★ depends on hand placement); S=5 forces the
 * quality gate.
 */

const mmss = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
/** The shop Dinner's fixed limit as the HUD shows it right after START (the clock has run for at most a second or two). */
const LIMIT_CLOCK_NOW = new RegExp(`${mmss(SHOP_DINNER_TIME_LIMIT_SECONDS)}|${mmss(SHOP_DINNER_TIME_LIMIT_SECONDS - 1)}|${mmss(SHOP_DINNER_TIME_LIMIT_SECONDS - 2)}`);

const RUN = `?dinnerDuration=900&dinnerMinStars=1`;

function noPageScroll(page: Page) {
  return page.evaluate(() => ({
    v: document.documentElement.scrollHeight <= window.innerHeight + 1,
    h: document.documentElement.scrollWidth <= window.innerWidth + 1,
  }));
}

async function start(page: Page, save: unknown, query = RUN) {
  await openWithSave(page, save, query);
  await openDinnerDetail(page, /特別注文 1/);
  await page.getByRole("button", { name: /スタート/ }).click();
  await expect(page.getByTestId("dinner-target-row")).toBeVisible();
}

const result = (page: Page) => page.getByTestId("dinner-attempt-result");
const overlay = (page: Page) => page.getByRole("dialog", { name: "特別注文の結果" });

test.describe("Dinner Mission DM-3R-2", () => {
  test("HOME entry; with nothing unlocked, locked cards leak no target identity", async ({ page }) => {
    await openWithSave(page, dinnerSave(["margherita"]), RUN);
    const entry = page.getByTestId("home-actions").getByRole("button", { name: "特別注文", exact: true });
    await expect(entry).toBeEnabled();
    expect(await noPageScroll(page)).toEqual({ v: true, h: true });
    await entry.click();
    const locked = page.locator(".dinner-mission-card--locked");
    await expect(locked).toHaveCount(2);
    // 案Bでは解放条件はホームのボタンではなく、特別注文一覧の各カードに表示する。
    await expect(locked.locator(".dinner-mission-card__lock")).toHaveText([
      "あと3品メニュー開発すると解放",
      "あと3品メニュー開発すると解放",
    ]);
    await expectNoUndiscoveredIdentity(page, ["margherita"], "Dinner Mission Select, all locked");
    await expect(page.locator(".dinner-mission-card--locked button")).toHaveCount(0);
  });

  test("a shortage disables START, lists need / have, and offers the Shop", async ({ page }) => {
    await openWithSave(page, dinnerSave([...DM_A], { egg: 1 }), RUN);
    await openDinnerDetail(page, /特別注文 1/);
    await expect(page.getByRole("alert")).toContainText("たまご 必要 2 / 所持 1");
    await expect(page.getByRole("button", { name: /スタート/ })).toBeDisabled();
    await page.getByRole("button", { name: /市場で補充する/ }).click();
    await expect(page.locator(".shop-overlay__balance")).toBeVisible();
  });

  test("shop model: the Dinner time limit is fixed by the mission, so START is enabled without any injected duration", async ({ page }) => {
    await openWithSave(page, dinnerSave([...DM_A]), "");
    await openDinnerDetail(page, /特別注文 1/);
    await expect(page.locator(".dinner-detail")).not.toContainText("調整中");
    await expect(page.getByRole("button", { name: /スタート/ })).toBeEnabled();
    await page.getByRole("button", { name: /スタート/ }).click();
    await expect(page.getByTestId("dinner-hud")).toContainText(LIMIT_CLOCK_NOW);
  });

  test("R1/R27/R21/R22: START -> cooking with no declaration; a chip opens the reference only; no Shop / hint", async ({ page }) => {
    // This also cooks a full pizza, like the other single-pizza cases below.
    test.setTimeout(120_000);
    await start(page, dinnerSave([...DM_A]));
    const row = page.getByTestId("dinner-target-row");
    await expect(row).toContainText("0/4");
    await expect(page.locator(".dinner-board, .order-card")).toHaveCount(0); // no Target Board, no recipe card
    await expect(page.getByRole("button", { name: "ヒント" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /お店|市場/ })).toHaveCount(0);
    expect(await noPageScroll(page)).toEqual({ v: true, h: true });
    await row.locator(".dinner-chip__name").filter({ hasText: "ビスマルク" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.getByTestId("dinner-chip-bismarck").click();
    const popover = page.getByRole("dialog", { name: /ビスマルクの見本/ });
    await expect(popover).toBeVisible();
    await popover.getByRole("button", { name: /閉じる/ }).click();
    await expect(popover).toHaveCount(0);
    // Looking at bismarck selected nothing: funghi made next is judged as funghi.
    await cookDinnerPizza(page, "funghi");
    await expect(result(page)).toHaveAttribute("data-category", "TARGET_PASS");
    await expect(result(page)).toContainText("フンギ完成！");
    await expect(page.getByTestId("dinner-hud")).toHaveCount(1);
  });

  test("R3/R4/R19/R23/R24: any order to CLEAR by detection alone; no Dex / Pitz change; retry", async ({ page }) => {
    test.setTimeout(300_000);
    await openWithSave(page, dinnerSave([...DM_A]), RUN);
    const before = await readSave(page);
    await openDinnerDetail(page, /特別注文 1/);
    await page.getByRole("button", { name: /スタート/ }).click();
    const order: [keyof typeof import("./support/dinner").PIZZAS, string][] = [
      ["breakfast-pizza", "ブレックファストピザ"],
      ["margherita", "マルゲリータ"],
      ["funghi", "フンギ"],
      ["bismarck", "ビスマルク"],
    ];
    for (const [i, [id, name]] of order.entries()) {
      await cookDinnerPizza(page, id);
      if (i < order.length - 1) {
        await expect(result(page)).toContainText(`${name}完成！`);
        await expect(result(page)).toContainText(`完成 ${i + 1} / 4`);
        // A double tap on the CTA lands on one fresh round.
        await page.getByRole("button", { name: /次のピザを作る/ }).dblclick();
        await expect(page.getByTestId(`dinner-chip-${id}`)).toHaveClass(/dinner-chip--done/);
        await expect(page.getByTestId("dinner-target-row")).toContainText(`${i + 1}/4`);
      }
    }
    await expect(overlay(page)).toContainText("特別注文クリア！");
    await expect(overlay(page)).toContainText("4 / 4");
    // OD-DUI-3a: the last pizza by name and ★, not a result headline.
    await expect(page.getByTestId("dinner-result-last")).toHaveText(new RegExp(`^最後のピザ：${order[order.length - 1][1]} ★[1-5]$`));
    const after = await readSave(page);
    expect(after.dex).toEqual(before.dex);
    // Shop model: no pizza pays Pitz on its own; the only movement is the run's settlement (the shop reward table's first clear).
    const record = after.dinnerMissionRecords["dm-a"];
    const payout = getDinnerRewardTable(SHOP_DINNER_REWARD_TABLE_ID)!.pitz!.firstClear;
    expect(after.pitzBalance).toBe(before.pitzBalance + payout.clear + (record.bestTier ? payout.tierBonus[record.bestTier as "GOLD" | "SILVER" | "BRONZE"] : 0));
    expect(after.inventory.egg).toBe(before.inventory.egg - 2);
    await overlay(page).getByRole("button", { name: "もう一度" }).click();
    await expect(page.getByTestId("dinner-target-row")).toContainText("0/4");
  });

  test("R6/R18: the same target twice -> DUPLICATE, then the shared egg is gone -> INFEASIBLE", async ({ page }) => {
    test.setTimeout(180_000);
    await start(page, dinnerSave([...DM_A], { egg: 2 }));
    await cookDinnerPizza(page, "bismarck");
    await expect(result(page)).toContainText("ビスマルク完成！");
    await nextDinnerPizza(page);
    await cookDinnerPizza(page, "bismarck");
    await expect(overlay(page)).toContainText("材料が足りなくなりました");
    await expect(overlay(page)).toContainText("最後のピザ：ビスマルク");
    await expect(overlay(page)).not.toContainText("これはもう完成済み！");
    await expect(overlay(page)).toContainText("たまご 必要 1 / 所持 0");
    expect((await readSave(page)).inventory.egg).toBe(0); // nothing refunded
    await expect(overlay(page).getByRole("button", { name: "もう一度" })).toBeDisabled();
  });

  test("R7/R8/R13: a discovered non-target is named; an undiscovered one is an anonymous ORIGINAL; no match has no CUT", async ({ page }) => {
    test.setTimeout(240_000);
    await start(page, dinnerSave([...DM_A, "marinara"]));
    await cookDinnerPizza(page, "marinara");
    await expect(result(page)).toHaveAttribute("data-category", "NON_TARGET");
    await expect(result(page)).toContainText("マリナーラができた！");
    await nextDinnerPizza(page);
    // OD-R6 / OD-R4: the undiscovered identity never reaches the DOM -- not while baking, not in the result.
    // Shop model: a recipe that is not on the player's menu is anonymous (generic window, no CUT step).
    await cookDinnerPizza(page, "hawaiian", {
      noCut: true,
      onStep: async (step) => {
        if (step === "bake") {
          await expectNoUndiscoveredIdentity(page, [...DM_A, "marinara"], `Dinner ${step} of an undiscovered recipe`);
        }
      },
    });
    await expect(result(page)).toHaveAttribute("data-category", "ORIGINAL");
    await expect(result(page)).toContainText("オリジナルピザ！");
    await expectNoUndiscoveredIdentity(page, [...DM_A, "marinara"], "Dinner ORIGINAL result (hawaiian undiscovered)");
    await nextDinnerPizza(page);
    await cookDinnerPizza(page, "funghi-egg"); // no CUT step expected by the helper
    await expect(result(page)).toHaveAttribute("data-category", "ORIGINAL");
    await expect(page.getByTestId("dinner-target-row")).toHaveCount(0);
    await expect(result(page)).toContainText("完成 0 / 4");
  });

  // Shop model: S is fixed by the mission and a pizza that passes the Completion Gate always reaches it, so the old "★ below S -> QUALITY_FAIL" half cannot be built in a browser (reported to the Owner; the reducer side is covered in gameReducer.dinner.test with a raised S).
  test("R9: a raw pizza -> INVALID_PIZZA; the targets stay open", async ({ page }) => {
    test.setTimeout(180_000);
    await start(page, dinnerSave([...DM_A], { egg: 5 }));
    await cookDinnerPizza(page, "bismarck", { underbake: true });
    await expect(result(page)).toHaveAttribute("data-category", "INVALID_PIZZA");
    await expect(result(page)).toContainText("生焼け");
    // Issue #256: the bake failed the Completion Gate, so no CUT step came before the result.
    await expect(page.getByRole("button", { name: /切り終わる/ })).toHaveCount(0);
    await expect(result(page)).toContainText("完成 0 / 4");
    expect((await readSave(page)).inventory.egg).toBe(4);
  });

  // bismarck's band ends at 85, so the helper's burnt take-out (97-99) is far from the edge.
  test("#256: a burnt bismarck (identified CUT recipe) gets INVALID_PIZZA at 取り出す, with no CUT", async ({ page }) => {
    test.setTimeout(120_000);
    await start(page, dinnerSave([...DM_A], { egg: 3 }));
    await cookDinnerPizza(page, "bismarck", { overbake: true });
    await expect(result(page)).toHaveAttribute("data-category", "INVALID_PIZZA");
    await expect(result(page)).toContainText("焦げてしまいました");
    await expect(page.getByRole("button", { name: /切り終わる/ })).toHaveCount(0);
    await expect(result(page)).toContainText("完成 0 / 4");
    // Not stuck: the next pizza starts.
    await nextDinnerPizza(page);
  });

  test("R20: the clock reaching 0 -> 時間切れ", async ({ page }) => {
    await page.clock.install();
    await openWithSave(page, dinnerSave([...DM_A]), "");
    await openDinnerDetail(page, /特別注文 1/);
    await page.getByRole("button", { name: /スタート/ }).click();
    await expect(page.getByTestId("dinner-hud")).toContainText(LIMIT_CLOCK_NOW);
    await page.clock.fastForward((SHOP_DINNER_TIME_LIMIT_SECONDS + 1) * 1000);
    await expect(overlay(page)).toContainText("時間切れ！");
    await expect(overlay(page)).toContainText("0 / 4");
    await overlay(page).getByRole("button", { name: /ホーム/ }).click();
    await expect(page.getByRole("button", { name: /特別注文/ })).toBeVisible();
  });

  test("R26: HOME asks in-app; 続ける keeps the run; やめる abandons and keeps consumption", async ({ page }) => {
    test.setTimeout(120_000);
    page.on("dialog", () => {
      throw new Error("browser confirm must not be used for Dinner");
    });
    await start(page, dinnerSave([...DM_A], { egg: 5 }));
    await cookDinnerPizza(page, "bismarck");
    await nextDinnerPizza(page);
    await page.getByRole("button", { name: /ホーム/ }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText("特別注文をやめますか？");
    await dialog.getByRole("button", { name: "続ける" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByTestId("dinner-target-row")).toContainText("1/4");
    await page.getByRole("button", { name: /ホーム/ }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "やめる" }).click();
    await expect(page.getByRole("button", { name: /特別注文/ })).toBeVisible();
    expect((await readSave(page)).inventory.egg).toBe(4);
  });

  test("R25: a reload drops the run and lands on HOME, with no resume offer", async ({ page }) => {
    await start(page, dinnerSave([...DM_A]));
    await page.reload();
    await page.waitForSelector(".app-frame");
    await expect(page.getByTestId("dinner-target-row")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /特別注文/ })).toBeVisible();
    await expect(page.locator("body")).not.toContainText("再開");
  });
});
