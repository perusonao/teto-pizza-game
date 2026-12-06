import { describe, expect, it } from "vitest";
import {
  buildResultBreakdownSections,
  CUT_REFERENCE_NOTE_JA,
  CUT_SEPARATE_NOTE_JA,
  EFFICIENCY_BONUS_NOTE_JA,
  orderStageBonusLabelJa,
  orderStageTitleJa,
  resultTotalPitz,
} from "./resultBreakdownSections";
import type { ScoreBreakdown } from "./scoring";
import type { CutEvaluation } from "./cut/types";
import type { PitzCredit } from "./pitzReward";
import type { OrderCredit } from "../state/orderBoard";

/** P10: the 「点数の内訳」 sections are plain data -- the modal renders whatever this returns. */

const SCORE: ScoreBreakdown = { matchScore: 80, ingredientScore: 90, placementScore: 53, bakeScore: 100, total: 60, stars: 3 };
const CUT: CutEvaluation = {
  requestedSliceCount: 6,
  completedCutCount: 3,
  actualPieceCount: 5,
  pieceAreas: [],
  countCorrectness: 0.5,
  completeness: 1,
  centerAccuracy: 0.9,
  uniformity: 0.75,
  cutScore: 80,
};
const PITZ: PitzCredit = { earnedPitz: 80, baseReward: 100, multiplier: 0.8, discoveryBonusPitz: 0, balanceBefore: 200, balanceAfter: 280 };

describe("buildResultBreakdownSections", () => {
  it("総合: 4 axes ソース／具材の数／並べ方／焼き with the total as headline", () => {
    const [total] = buildResultBreakdownSections({ score: SCORE, sauceScore: 38 });
    expect(total.id).toBe("total");
    expect(total.headlineJa).toBe("60点");
    expect(total.bars!.map((b) => [b.labelJa, b.value])).toEqual([
      ["ソース", 38],
      ["具材の数", 83],
      ["並べ方", 53],
      ["焼き", 100],
    ]);
  });

  it("omits the ソース bar when Scoring 2.0's sauce is unavailable (never fabricated)", () => {
    const [total] = buildResultBreakdownSections({ score: SCORE, sauceScore: null });
    expect(total.bars!.map((b) => b.key)).toEqual(["ingredients", "placement", "bake"]);
  });

  it("カット: 4 elements + both notes, always; the CUT score is its own headline (not the total)", () => {
    const sections = buildResultBreakdownSections({ score: SCORE, sauceScore: 38, cutEvaluation: CUT });
    const cut = sections.find((s) => s.id === "cut")!;
    expect(cut.headlineJa).toBe("80点");
    expect(cut.rows!.map((r) => [r.labelJa, r.valueJa])).toEqual([
      ["ピースの数", "5等分／目標 6等分（50点）"],
      ["均等さ", "75"],
      ["中心", "90"],
      ["切り分け", "100"],
    ]);
    expect(cut.notesJa).toEqual([CUT_SEPARATE_NOTE_JA, CUT_REFERENCE_NOTE_JA]);
    expect(sections.find((s) => s.id === "total")!.headlineJa).toBe("60点");
  });

  it("カット (#1036): shows actual slice count first and marks countCorrectness with 点 (matched 6-slice and 0-through 1-slice)", () => {
    const matched = buildResultBreakdownSections({
      score: SCORE,
      sauceScore: 38,
      cutEvaluation: {
        ...CUT,
        actualPieceCount: 6,
        requestedSliceCount: 6,
        countCorrectness: 1,
        uniformity: 1,
        centerAccuracy: 1,
        completeness: 1,
        cutScore: 100,
      },
    }).find((s) => s.id === "cut")!;
    expect(matched.rows![0]).toEqual({ key: "count", labelJa: "ピースの数", valueJa: "6等分（100点）" });

    // Exact values produced by evaluateCut when 0 lines cut through (target 6): countCorrectness = 1/6 -> 17点, cutScore = 3.33 -> 3点.
    const zeroThrough = buildResultBreakdownSections({
      score: SCORE,
      sauceScore: 38,
      cutEvaluation: {
        ...CUT,
        actualPieceCount: 1,
        requestedSliceCount: 6,
        countCorrectness: 1 / 6,
        uniformity: 0,
        centerAccuracy: 0,
        completeness: 0,
        cutScore: 100 / 30,
      },
    }).find((s) => s.id === "cut")!;
    expect(zeroThrough.headlineJa).toBe("3点");
    expect(zeroThrough.rows!.map((r) => [r.labelJa, r.valueJa])).toEqual([
      ["ピースの数", "1等分／目標 6等分（17点）"],
      ["均等さ", "0"],
      ["中心", "0"],
      ["切り分け", "0"],
    ]);
  });

  it("報酬: base / multiplier / 手際 (with its note) / condition / 合計 / 評判, in that order", () => {
    const order: OrderCredit = {
      recipeStage: 1,
      stageMultiplier: 1,
      stageBonusPitz: 0,
      condition: { kind: "QUALITY", minStars: 3 },
      conditionMet: true,
      conditionBonusPitz: 30,
      conditionReputation: 1,
    } as OrderCredit;
    const input = {
      score: SCORE,
      sauceScore: 38,
      pitzCredit: PITZ,
      efficiencyCredit: { tier: "GOOD" as const, bonusRate: 0.03, bonusPitz: 3, cookingTimeMs: 42_000 },
      orderCredit: order,
      reputationGain: { gained: 4, before: 5, after: 9, chapterBefore: 1, chapterAfter: 1, nextFloor: null },
    };
    const reward = buildResultBreakdownSections(input).find((s) => s.id === "reward")!;
    const keys = reward.rows!.map((r) => r.key);
    expect(keys).toEqual(["base", "multiplier", "efficiency", "cooking-time", "condition", "total", "balance", "reputation"]);
    const row = (k: string) => reward.rows!.find((r) => r.key === k)!;
    expect(row("base").valueJa).toBe("100 Pitz");
    expect(row("multiplier").valueJa).toBe("×0.80");
    expect(row("efficiency").valueJa).toBe("+3 Pitz");
    expect(row("efficiency").noteJa).toBe(EFFICIENCY_BONUS_NOTE_JA);
    expect(row("condition").valueJa).toBe("+30 Pitz・評判 +1");
    expect(row("total").valueJa).toBe("+113 Pitz");
    expect(resultTotalPitz(input)).toBe(113);
    expect(row("balance").valueJa).toBe("200 → 313");
    expect(row("reputation").valueJa).toBe("+4（5 → 9）");
  });

  it("the 手際 note stays even when the bonus is 0 or replaced by a time condition", () => {
    const zero = buildResultBreakdownSections({
      score: SCORE,
      sauceScore: null,
      pitzCredit: PITZ,
      efficiencyCredit: { tier: "SLOW", bonusRate: 0, bonusPitz: 0, cookingTimeMs: 200_000 },
    }).find((s) => s.id === "reward")!;
    expect(zero.rows!.find((r) => r.key === "efficiency")).toMatchObject({ valueJa: "+0 Pitz", noteJa: EFFICIENCY_BONUS_NOTE_JA });
    const replaced = buildResultBreakdownSections({
      score: SCORE,
      sauceScore: null,
      pitzCredit: PITZ,
      efficiencyCredit: { tier: "GOOD", bonusRate: 0, bonusPitz: 0, cookingTimeMs: 20_000, replacedByTimeCondition: true },
    }).find((s) => s.id === "reward")!;
    expect(replaced.rows!.find((r) => r.key === "efficiency")).toMatchObject({ valueJa: "時間条件に置き換え", noteJa: EFFICIENCY_BONUS_NOTE_JA });
  });

  it("leaves out empty sections: no CUT without an evaluation, no 報酬 without a Pitz credit (practice / special order)", () => {
    expect(buildResultBreakdownSections({ score: SCORE, sauceScore: 38 }).map((s) => s.id)).toEqual(["total"]);
    expect(buildResultBreakdownSections({ score: null, sauceScore: null })).toEqual([]);
  });
});

describe("Owner 2026-11-30: the stage bonus reads by title", () => {
  it("stage 1-5 -> 見習い / 一人前 / 職人 / 達人 / 匠", () => {
    expect([1, 2, 3, 4, 5].map(orderStageTitleJa)).toEqual(["見習い", "一人前", "職人", "達人", "匠"]);
    expect(orderStageBonusLabelJa(2, 1.1)).toBe("一人前のメニュー ×1.10");
  });

  it("the stage row of the 報酬 section shows the title and the multiplier, never 「第N段階」", () => {
    for (const [stage, title] of [[1, "見習い"], [2, "一人前"], [3, "職人"], [4, "達人"], [5, "匠"]] as const) {
      const reward = buildResultBreakdownSections({
        score: SCORE,
        sauceScore: null,
        pitzCredit: PITZ,
        orderCredit: {
          recipeStage: stage,
          stageMultiplier: 1 + stage / 10,
          stageBonusPitz: 8,
          condition: null,
          conditionMet: null,
          conditionBonusPitz: 0,
          conditionReputation: 0,
        },
      }).find((s) => s.id === "reward")!;
      const row = reward.rows!.find((r) => r.key === "stage")!;
      expect(row.labelJa).toBe(`${title}のメニュー ×${(1 + stage / 10).toFixed(2)}`);
      expect(row.valueJa).toBe("+8 Pitz");
      expect(reward.rows!.map((r) => r.labelJa).join("|")).not.toMatch(/第\d段階/);
    }
  });
});

describe("Issue #956 PR-2: researchPointGain row and promotion お店 section", () => {
  it("appends 研究ポイント with balance and usage note to the 報酬 section (with or without Pitz)", () => {
    const withPitz = buildResultBreakdownSections({
      score: SCORE,
      sauceScore: 38,
      pitzCredit: PITZ,
      researchPointGain: { earned: 2, balanceAfter: 9 },
    }).find((s) => s.id === "reward")!;
    const row = withPitz.rows!.find((r) => r.key === "research-points")!;
    expect(row).toMatchObject({
      labelJa: "研究ポイント",
      valueJa: "+2（所持 9）",
      noteJa: "ピザ図鑑やヒント画面で、ヒントと交換できます",
      testId: "pitz-row-research-points",
    });

    const withoutPitz = buildResultBreakdownSections({
      score: SCORE,
      sauceScore: null,
      researchPointGain: { earned: 1, balanceAfter: 3 },
    }).find((s) => s.id === "reward")!;
    expect(withoutPitz.rows!.map((r) => r.key)).toEqual(["research-points"]);
  });

  it("adds the お店 section when stageOpening has items and omits it when empty/null", () => {
    const sections = buildResultBreakdownSections({
      score: SCORE,
      sauceScore: 38,
      pitzCredit: PITZ,
      promotedRankLabelJa: "一人前（小さな店）",
      stageOpening: {
        newRecipeCount: 8,
        waitingRecipeCount: 4,
        waitingArrivalReputations: [275],
        materialNamesJa: ["アンチョビ", "ツナ"],
        enteredRecipeNamesJa: ["ミートラヴァーズ"],
      },
      menuEntries: { bonusPitz: 50, reputation: 3 },
    });
    expect(sections.map((s) => s.id)).toEqual(["total", "shop", "reward"]);
    const shop = sections.find((s) => s.id === "shop")!;
    expect(shop.titleJa).toBe("お店");
    expect(shop.headlineJa).toBe("一人前（小さな店）に昇格");
    expect(shop.notesJa).toEqual([
      "🍕 新しいメニューを開発できるようになった：8品／あと4品は材料の入荷待ち（評判275で入荷）",
      "🧺 新しい材料が入荷：アンチョビ・ツナ",
      "📋 お店が大きくなって、メニューに追加：ミートラヴァーズ（メニュー開発ボーナス +50 Pitz・評判 +3）",
    ]);

    const none = buildResultBreakdownSections({
      score: SCORE,
      sauceScore: null,
      stageOpening: { newRecipeCount: 0, waitingRecipeCount: 0, waitingArrivalReputations: [], materialNamesJa: [], enteredRecipeNamesJa: [] },
    });
    expect(none.find((s) => s.id === "shop")).toBeUndefined();
  });
});
