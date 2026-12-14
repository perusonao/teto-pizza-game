import { describe, expect, it } from "vitest";
import { MENU_CATALOG } from "../../data/menuCatalog";
import { EMPTY_SHOP_PROGRESS } from "../../logic/progression/shopProgress";
import type { RankUpStatus } from "../../logic/progression/rankUpConditions";
import { duePurchaseAutoPrompt, FIRST_PAID_RANK_FLOOR, purchaseWaitingCount, rankUpNeedsFullGame, type PurchaseAutoPromptInputs } from "./purchaseView";

/** 本編購入 1.0 PR-4（§7・D-8）: 購入画面の「判明している n 品」、未購入の昇格ボタン、自動表示 2 回。 */

const ofChapter = (chapter: number) => MENU_CATALOG.filter((e) => e.chapter === chapter).map((e) => e.recipeId as string);

function status(targetRank: number | null, conditionsMet: boolean): RankUpStatus {
  return { targetRank, rows: [], conditionsMet, fee: targetRank === null ? null : 800, feeMet: true };
}

const base: PurchaseAutoPromptInputs = {
  purchaseEnabled: true,
  fullGame: false,
  savedRank: 3,
  reputation: 60,
  rankUpStatus: status(4, false),
  shown: [],
};

describe("purchaseWaitingCount", () => {
  it("counts only the chapter 2+ recipes that the purchase would put on the menu now", () => {
    const [c1] = ofChapter(1);
    const [c2a, c2b] = ofChapter(2);
    const [c3] = ofChapter(3);
    const shop = { ...EMPTY_SHOP_PROGRESS, reputation: 45, awaitingMenuRecipeIds: [c1, c2a, c2b, c3] };
    // 第1章は無料でも入る、第3章は評判 110 までは段階が開かない。数えるのは第2章の 2 品だけ。
    expect(purchaseWaitingCount(shop, Number.POSITIVE_INFINITY)).toBe(2);
  });

  it("is 0 with nothing waiting, and when the stage is not open yet", () => {
    expect(purchaseWaitingCount(EMPTY_SHOP_PROGRESS, Number.POSITIVE_INFINITY)).toBe(0);
    const [c2] = ofChapter(2);
    expect(purchaseWaitingCount({ ...EMPTY_SHOP_PROGRESS, reputation: 20, awaitingMenuRecipeIds: [c2] }, Number.POSITIVE_INFINITY)).toBe(0);
  });

  it("follows the stage cap of the saved rank", () => {
    const [c2] = ofChapter(2);
    const shop = { ...EMPTY_SHOP_PROGRESS, reputation: 60, awaitingMenuRecipeIds: [c2] };
    expect(purchaseWaitingCount(shop, 39)).toBe(0);
    expect(purchaseWaitingCount(shop, 40)).toBe(1);
  });
});

describe("rankUpNeedsFullGame", () => {
  it("is true only without the full game and with a target above 一人前", () => {
    expect(rankUpNeedsFullGame(status(4, true), false)).toBe(true);
    expect(rankUpNeedsFullGame(status(5, false), false)).toBe(true);
    expect(rankUpNeedsFullGame(status(3, true), false)).toBe(false);
    expect(rankUpNeedsFullGame(status(4, true), true)).toBe(false);
    expect(rankUpNeedsFullGame(status(null, false), false)).toBe(false);
    expect(rankUpNeedsFullGame(null, false)).toBe(false);
  });
});

describe("duePurchaseAutoPrompt (D-8)", () => {
  it("the craftsman's reputation floor is 110", () => {
    expect(FIRST_PAID_RANK_FLOOR).toBe(110);
  });

  it("nothing below 110 and with the conditions unmet", () => {
    expect(duePurchaseAutoPrompt(base)).toBeNull();
  });

  it("1st: the reputation reaches 110", () => {
    expect(duePurchaseAutoPrompt({ ...base, reputation: 110 })).toEqual({ prompt: "reputation", markShown: ["reputation"] });
    expect(duePurchaseAutoPrompt({ ...base, reputation: 110, shown: ["reputation"] })).toBeNull();
  });

  it("2nd: the craftsman's conditions are met", () => {
    const due = duePurchaseAutoPrompt({ ...base, reputation: 130, rankUpStatus: status(4, true), shown: ["reputation"] });
    expect(due).toEqual({ prompt: "conditions", markShown: ["conditions"] });
    expect(duePurchaseAutoPrompt({ ...base, reputation: 130, rankUpStatus: status(4, true), shown: ["reputation", "conditions"] })).toBeNull();
  });

  it("both at once: only the conditions one shows, and both count as shown (at most 2 in total)", () => {
    expect(duePurchaseAutoPrompt({ ...base, reputation: 130, rankUpStatus: status(4, true) })).toEqual({
      prompt: "conditions",
      markShown: ["reputation", "conditions"],
    });
  });

  it("never with the purchase feature off, with the full game, or past 一人前 / without a saved rank", () => {
    const ready = { ...base, reputation: 130, rankUpStatus: status(4, true) };
    expect(duePurchaseAutoPrompt({ ...ready, purchaseEnabled: false })).toBeNull();
    expect(duePurchaseAutoPrompt({ ...ready, fullGame: true })).toBeNull();
    expect(duePurchaseAutoPrompt({ ...ready, savedRank: 4 })).toBeNull();
    expect(duePurchaseAutoPrompt({ ...ready, savedRank: null })).toBeNull();
  });

  it("the conditions one is only for the promotion to 職人", () => {
    expect(duePurchaseAutoPrompt({ ...base, rankUpStatus: status(3, true) })).toBeNull();
  });
});
