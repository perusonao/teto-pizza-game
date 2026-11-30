import { describe, expect, it } from "vitest";
import {
  buildResultBreakdownSections,
  CUT_REFERENCE_NOTE_JA,
  CUT_SEPARATE_NOTE_JA,
  EFFICIENCY_BONUS_NOTE_JA,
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
      ["ピースの数", "50（5等分（目標 6等分））"],
      ["均等さ", "75"],
      ["中心", "90"],
      ["切り分け", "100"],
    ]);
    expect(cut.notesJa).toEqual([CUT_SEPARATE_NOTE_JA, CUT_REFERENCE_NOTE_JA]);
    expect(sections.find((s) => s.id === "total")!.headlineJa).toBe("60点");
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
