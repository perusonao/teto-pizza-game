import { describe, expect, it } from "vitest";
import {
  ADVANCED_CUSTOMER_LINE_JA,
  ADVANCED_RIBBON_JA,
  ADVANCED_RULE_JA,
  advancedBonusHintJa,
  advancedCardView,
  advancedMaxBonusPitz,
  advancedMinBonusPitz,
  advancedResultView,
  advancedRewardBonusJa,
  isMemoryRound,
} from "./advancedOrdersView";
import { evaluateAdvancedCredit } from "./advancedOrders";
import { ADVANCED_BONUS_PITZ_BY_STARS } from "./advancedOrdersTuning";
import { orderStagePitzMultiplier } from "./orderBoard";
import { EMPTY_ADVANCED_ORDERS_SAVE, type AdvancedOrdersSaveState } from "./save/advancedOrdersSave";

const marked = (kind: "MEMORY" | "BAKE", orderId = "board-1"): AdvancedOrdersSaveState => ({
  ...EMPTY_ADVANCED_ORDERS_SAVE,
  onBoard: [{ kind, orderId }],
});

describe("advancedCardView (PR-3 board card)", () => {
  it("is null when the advanced orders are off, the order has no mark, or the mark is a newer build's kind", () => {
    expect(advancedCardView(null, "board-1", 1)).toBeNull();
    expect(advancedCardView(undefined, "board-1", 1)).toBeNull();
    expect(advancedCardView(EMPTY_ADVANCED_ORDERS_SAVE, "board-1", 1)).toBeNull();
    expect(advancedCardView(marked("MEMORY", "board-2"), "board-1", 1)).toBeNull();
    const foreign: AdvancedOrdersSaveState = { ...EMPTY_ADVANCED_ORDERS_SAVE, onBoard: [{ kind: "FOREIGN", orderId: "board-1", raw: { kind: "FUTURE" } }] };
    expect(advancedCardView(foreign, "board-1", 1)).toBeNull();
  });

  it("names what is hidden (A-22) and replaces the condition row for each kind", () => {
    const memory = advancedCardView(marked("MEMORY"), "board-1", 1)!;
    expect(memory.kind).toBe("MEMORY");
    expect(memory.ribbonJa).toBe("上級・見本なし");
    expect(memory.ruleJa).toBe("上級：見本を一度だけ見て作る");
    expect(memory.customerLineJa).toBe(ADVANCED_CUSTOMER_LINE_JA.MEMORY);
    expect(memory.rewardBonusJa).toBe("＋上級ボーナス 40〜90（★3以上）");
    const bake = advancedCardView(marked("BAKE"), "board-1", 1)!;
    expect(bake.ribbonJa).toBe("上級・目安なし");
    expect(bake.ruleJa).toBe("上級：焼きの目安が途中で消える");
    expect(bake.rewardBonusJa).toBe("＋上級ボーナス 40〜90（★3以上）");
    expect(ADVANCED_RIBBON_JA.MEMORY).not.toBe(ADVANCED_RIBBON_JA.BAKE);
    expect(ADVANCED_RULE_JA.MEMORY).not.toBe(ADVANCED_RULE_JA.BAKE);
  });

  it("the shown minimum and maximum bonuses match what ★3 and ★5 serves pay (same formula as evaluateAdvancedCredit)", () => {
    for (const stage of [1, 2, 3, 4, 5]) {
      expect(advancedMinBonusPitz(stage)).toBe(evaluateAdvancedCredit({ kind: "MEMORY", stars: 3, recipeStage: stage }).bonusPitz);
      expect(advancedMinBonusPitz(stage)).toBe(Math.round(ADVANCED_BONUS_PITZ_BY_STARS[2] * orderStagePitzMultiplier(stage)));
      expect(advancedMaxBonusPitz(stage)).toBe(evaluateAdvancedCredit({ kind: "MEMORY", stars: 5, recipeStage: stage }).bonusPitz);
      expect(advancedMaxBonusPitz(stage)).toBe(Math.round(ADVANCED_BONUS_PITZ_BY_STARS[4] * orderStagePitzMultiplier(stage)));
    }
    expect(advancedBonusHintJa(1)).toBe("★3 以上で +40〜");
    expect(advancedRewardBonusJa(1)).toBe("＋上級ボーナス 40〜90（★3以上）");
    expect(advancedRewardBonusJa(2)).toBe("＋上級ボーナス 44〜99（★3以上）");
  });
});

describe("advancedResultView (PR-3 result row)", () => {
  it("is null without a credit (flag OFF / not an advanced order)", () => {
    expect(advancedResultView(null, 4)).toBeNull();
    expect(advancedResultView(undefined, 4)).toBeNull();
  });

  it("met: the row says 達成 with the bonus; the breakdown row carries ★ and the stage multiplier; 見本と比べる only for MEMORY", () => {
    const credit = evaluateAdvancedCredit({ kind: "MEMORY", stars: 4, recipeStage: 2 });
    const v = advancedResultView(credit, 4)!;
    expect(v.met).toBe(true);
    expect(v.rowJa).toBe(`上級（見本なし）：達成！ +${credit.bonusPitz} Pitz・評判 +2`);
    expect(v.breakdownLabelJa).toBe(`上級ボーナス（★4、×${credit.stageMultiplier.toFixed(1)}）`);
    expect(v.breakdownValueJa).toBe(`+${credit.bonusPitz} Pitz・評判 +2`);
    expect(v.canCompare).toBe(true);
    expect(advancedResultView(evaluateAdvancedCredit({ kind: "BAKE", stars: 4, recipeStage: 2 }), 4)!.canCompare).toBe(false);
  });

  it("missed (★2 or less): basic reward notice, no breakdown row, no warning wording", () => {
    const v = advancedResultView(evaluateAdvancedCredit({ kind: "MEMORY", stars: 2, recipeStage: 1 }), 2)!;
    expect(v.met).toBe(false);
    expect(v.rowJa).toBe("上級（見本なし）：★3 以上で達成（基本報酬は入りました）");
    expect(v.breakdownLabelJa).toBeNull();
    expect(v.breakdownValueJa).toBeNull();
    expect(v.rowJa).not.toMatch(/失敗|ペナルティ|残念/);
  });
});

describe("isMemoryRound", () => {
  it("is true only for an active MEMORY order", () => {
    expect(isMemoryRound(null)).toBe(false);
    expect(isMemoryRound(undefined)).toBe(false);
    expect(isMemoryRound({ kind: "BAKE" })).toBe(false);
    expect(isMemoryRound({ kind: "MEMORY" })).toBe(true);
  });
});
