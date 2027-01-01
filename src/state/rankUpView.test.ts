import { describe, expect, it } from "vitest";
import { MENU_CATALOG } from "../data/menuCatalog";
import { rankUpStatus, type RankUpInputs } from "../logic/progression/rankUpConditions";
import { DEFAULT_SHOP_GROWTH_SAVE, type ShopGrowthSaveState } from "./save/shopGrowthSave";
import { homeRankUpView, orderBoardRankUpView, rankUpConfirmJa, resultRankUpLine } from "./rankUpView";

/** #1002 PR-C: the screens' wording (design §6.1-§6.4). */

const growth = (over: Partial<ShopGrowthSaveState> = {}): ShopGrowthSaveState => ({ ...DEFAULT_SHOP_GROWTH_SAVE, ...over });

function status(over: Partial<RankUpInputs> = {}, onMenu: readonly string[] = []) {
  return rankUpStatus({
    growth: growth({ rank: 3 }),
    reputation: 0,
    pitzBalance: 0,
    isKeyPizzaOnMenu: (id) => onMenu.includes(id),
    dinnerClearedMissionIds: [],
    regularMilestoneLevels: null,
    ...over,
  });
}

const kinds = (n: number) => MENU_CATALOG.slice(0, n).map((e) => e.recipeId as string);

describe("homeRankUpView (§6.1)", () => {
  it("職人の手前: the bar from 一人前's floor to 職人's, and only the unmet rows in the table's order", () => {
    const s = status({ reputation: 105, growth: growth({ rank: 3, servedOrderRecipeIds: kinds(9) }) });
    const view = homeRankUpView(s, 3, 105, 650);
    expect(view.kind).toBe("PROGRESS");
    if (view.kind !== "PROGRESS") return;
    expect(view.rank.title).toBe("一人前");
    expect(view.targetJa).toBe("次は 職人（人気店）");
    expect(view.bar).toEqual({ from: 40, to: 110, current: 105, percent: 93, met: false });
    expect(view.rows).toEqual([
      { kind: "DINNER", labelJa: "特別注文をクリア", countJa: "0/1 種類" },
      { kind: "SERVED_KINDS", labelJa: "提供したピザの種類", countJa: "9/10 種" },
    ]);
    expect(view.button).toBeNull();
  });

  it("PR-E: the regulars row in the regulars book's words, after the others (職人 = 顔なじみ, 達人 = 常連)", () => {
    const tenLevels = (...reached: number[]) => [...reached, ...Array<number>(10 - reached.length).fill(0)];
    const shokunin = homeRankUpView(
      status({ reputation: 105, growth: growth({ rank: 3, servedOrderRecipeIds: kinds(9) }), regularMilestoneLevels: tenLevels(1) }),
      3,
      105,
      650,
    );
    if (shokunin.kind !== "PROGRESS") throw new Error(shokunin.kind);
    expect(shokunin.rows).toEqual([
      { kind: "DINNER", labelJa: "特別注文をクリア", countJa: "0/1 種類" },
      { kind: "SERVED_KINDS", labelJa: "提供したピザの種類", countJa: "9/10 種" },
      { kind: "REGULARS", labelJa: "顔なじみの常連", countJa: "1/2 人" },
    ]);
    const tatsujin = homeRankUpView(
      status({ reputation: 300, growth: growth({ rank: 4, lunchRushBestServed: 9 }), dinnerClearedMissionIds: ["dm-a", "dm-b"], regularMilestoneLevels: tenLevels(2, 1) }),
      4,
      300,
      0,
    );
    if (tatsujin.kind !== "PROGRESS") throw new Error(tatsujin.kind);
    expect(tatsujin.rows).toEqual([{ kind: "REGULARS", labelJa: "常連のお客さん", countJa: "1/2 人" }]);
    expect(tatsujin.button).toBeNull();
  });

  it("a met row disappears; bar stays below 100% while another condition remains unmet (#1447)", () => {
    const s = status({ reputation: 128, growth: growth({ rank: 3, servedOrderRecipeIds: kinds(10) }) });
    const view = homeRankUpView(s, 3, 128, 0);
    if (view.kind !== "PROGRESS") throw new Error(view.kind);
    expect(view.bar).toMatchObject({ current: 110, met: true });
    expect(view.bar.percent).toBeLessThan(100);
    expect(view.rows.map((r) => r.kind)).toEqual(["DINNER"]);
  });

  it("key pizzas: one line with structured met flags (for dedicated check SVG) and the count", () => {
    const s = status({ growth: growth({ rank: 2 }), reputation: 30 }, ["bismarck"]);
    const view = homeRankUpView(s, 2, 30, 0);
    if (view.kind !== "PROGRESS") throw new Error(view.kind);
    expect(view.rows).toEqual([
      {
        kind: "KEY_PIZZAS",
        labelJa: "キーピザ：ビスマルク・フンギ・ペパロニ（1/3）",
        countJa: "",
        keyPizzas: [
          { recipeId: "bismarck", nameJa: "ビスマルク", met: true },
          { recipeId: "funghi", nameJa: "フンギ", met: false },
          { recipeId: "pepperoni", nameJa: "ペパロニ", met: false },
        ],
        keyPizzaProgress: { current: 1, target: 3 },
      },
    ]);
  });

  it("every condition met: the button instead of the rows; short of Pitz it is disabled with 「あと N Pitz」", () => {
    const ready = status({ reputation: 120, growth: growth({ rank: 3, servedOrderRecipeIds: kinds(10) }), dinnerClearedMissionIds: ["dm-a"] });
    const short = homeRankUpView(ready, 3, 120, 650);
    if (short.kind !== "PROGRESS") throw new Error(short.kind);
    expect(short.rows).toEqual([]);
    expect(short.button).toEqual({
      labelJa: "職人に昇格する（拡張費 800 Pitz）",
      fee: 800,
      affordable: false,
      shortBy: 150,
      shortJa: "拡張費 800 Pitz（あと 150 Pitz）",
    });
    const enough = homeRankUpView(ready, 3, 120, 800);
    if (enough.kind !== "PROGRESS") throw new Error(enough.kind);
    expect(enough.button).toMatchObject({ affordable: true, shortBy: 0, shortJa: null });
  });

  it("匠: one line; 見習い: the reputation countdown to 駆け出し (it comes by itself)", () => {
    expect(homeRankUpView(status({ growth: growth({ rank: 6 }), reputation: 500 }), 6, 500, 0)).toMatchObject({
      kind: "TOP",
      lineJa: "最高ランク 匠（伝説の店）",
    });
    expect(homeRankUpView(status({ growth: growth({ rank: 1 }), reputation: 9 }), 1, 9, 0)).toMatchObject({ kind: "AUTO", remaining: 6 });
  });

  it("never more than 3 rows (§4.1)", () => {
    for (const rank of [2, 3, 4, 5]) {
      const view = homeRankUpView(status({ growth: growth({ rank }) }), rank, 0, 0);
      if (view.kind !== "PROGRESS") throw new Error(view.kind);
      expect(view.rows.length).toBeLessThanOrEqual(3);
    }
  });
});

describe("rankUpConfirmJa (§6.3)", () => {
  it("names the fee and the rank", () => {
    expect(rankUpConfirmJa(4, 800)).toBe("拡張費 800 Pitz を払って、職人（人気店）に昇格しますか？");
  });
});

describe("orderBoardRankUpView (§6.2)", () => {
  it("reputation short / reached with conditions left / ready / 匠", () => {
    expect(orderBoardRankUpView(status({ reputation: 98 }), 3, 98)).toMatchObject({ textJa: "職人の評判まで あと 12", rightJa: "一人前 → 職人" });
    const left = orderBoardRankUpView(status({ reputation: 110 }), 3, 110);
    expect(left).toMatchObject({ textJa: "職人の条件 あと 2 つ（ホームで確認）" });
    expect(left.percent).toBeLessThan(100);
    const ready = status({ reputation: 120, growth: growth({ rank: 3, servedOrderRecipeIds: kinds(10) }), dinnerClearedMissionIds: ["dm-a"] });
    expect(orderBoardRankUpView(ready, 3, 120)).toMatchObject({ textJa: "ホームで職人に昇格できます", percent: 100 });
    expect(orderBoardRankUpView(status({ growth: growth({ rank: 6 }), reputation: 400 }), 6, 400)).toMatchObject({ textJa: "最高ランク 匠", top: true });
  });
});

describe("resultRankUpLine (§6.4)", () => {
  const ready = status({ reputation: 120, growth: growth({ rank: 3, servedOrderRecipeIds: kinds(10) }), dinnerClearedMissionIds: ["dm-a"] });

  it("READY with lastRankUpReady", () => {
    expect(resultRankUpLine(ready, { targetRank: 4, fee: 800 }, 115, 120)).toEqual({
      kind: "READY",
      textJa: "🎉 職人に昇格できます！ ホームで拡張しよう（拡張費 800 Pitz）",
    });
  });

  it("the reputation reached the floor this round, other conditions remain", () => {
    expect(resultRankUpLine(status({ reputation: 112 }), null, 104, 112)).toEqual({
      kind: "REPUTATION_REACHED",
      textJa: "⭐ 評判が職人の目安に届きました（のこりの条件 2 つ・ホームで確認）",
    });
    // Reached in an earlier round: nothing new to say.
    expect(resultRankUpLine(status({ reputation: 115 }), null, 112, 115)).toBeNull();
  });

  it("otherwise the reputation still missing", () => {
    expect(resultRankUpLine(status({ reputation: 100 }), null, 95, 100)).toEqual({ kind: "REMAINING", textJa: "職人の評判まで あと 10" });
  });

  it("nothing at 匠 / 見習い / without a check, or when ready without the notice", () => {
    expect(resultRankUpLine(null, null, 0, 1)).toBeNull();
    expect(resultRankUpLine(status({ growth: growth({ rank: 6 }), reputation: 400 }), null, 390, 400)).toBeNull();
    expect(resultRankUpLine(ready, null, 115, 120)).toBeNull();
  });
});
