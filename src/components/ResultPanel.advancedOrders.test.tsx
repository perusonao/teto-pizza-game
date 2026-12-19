import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { ResultPanel } from "./ResultPanel";
import { buildResultBreakdownSections, resultTotalPitz } from "../logic/resultBreakdownSections";
import type { ScoreBreakdown } from "../logic/scoring";
import type { PitzCredit } from "../logic/pitzReward";
import type { OrderCredit } from "../state/orderBoard";
import { evaluateAdvancedCredit } from "../state/advancedOrders";

/**
 * 上級注文 1.0 PR-3（設計書 §9.4・A-18）: 結果画面の上級の行・内訳の行・「見本と比べる」。
 * `advancedCredit` が無ければ（フラグ OFF・上級でない注文）結果画面は従来どおり。
 */

afterEach(cleanup);

const SCORE4: ScoreBreakdown = { matchScore: 85, ingredientScore: 90, placementScore: 80, bakeScore: 100, total: 80, stars: 4 };
const SCORE2: ScoreBreakdown = { matchScore: 50, ingredientScore: 50, placementScore: 40, bakeScore: 100, total: 45, stars: 2 };
const PITZ: PitzCredit = { earnedPitz: 80, baseReward: 100, multiplier: 0.8, discoveryBonusPitz: 0, balanceBefore: 200, balanceAfter: 280 };
const ORDER: OrderCredit = {
  recipeStage: 2,
  stageMultiplier: 1.1,
  stageBonusPitz: 8,
  condition: null,
  conditionMet: null,
  conditionBonusPitz: 0,
  conditionReputation: 0,
};

function result(overrides: Partial<Parameters<typeof ResultPanel>[0]> = {}) {
  return render(
    <ResultPanel
      completion={{ status: "PASS" }}
      score={SCORE4}
      bakeState="perfect"
      bakeLevel5="just"
      sauceScore={38}
      headingJa="よし、完璧に焼けた！"
      recipeNameJa="マルゲリータ"
      justDiscovered={false}
      justGotNewBest={false}
      pitzCredit={PITZ}
      orderCredit={ORDER}
      reputationGain={{ gained: 5, before: 5, after: 10, chapterBefore: 1, chapterAfter: 1, nextFloor: null }}
      onNextOrder={vi.fn()}
      onRetrySameRecipe={vi.fn()}
      onBackToPizzaSelect={vi.fn()}
      {...overrides}
    />,
  );
}

describe("ResultPanel: 上級の行 (PR-3)", () => {
  it("no advancedCredit: no row, no compare button (unchanged)", () => {
    result();
    expect(screen.queryByTestId("result-advanced-row")).toBeNull();
    expect(screen.queryByTestId("result-advanced-compare")).toBeNull();
  });

  it("MEMORY met: the 達成 row with the bonus, and 見本と比べる opens the comparison", () => {
    const onCompare = vi.fn();
    const credit = evaluateAdvancedCredit({ kind: "MEMORY", stars: 4, recipeStage: 2 });
    result({ advancedCredit: credit, onCompareAdvancedReference: onCompare });
    const row = screen.getByTestId("result-advanced-row");
    expect(row).toHaveAttribute("data-advanced-met", "true");
    const textEl = within(row).getByTestId("result-advanced-text");
    expect(textEl).toHaveTextContent(`上級（見本なし）：達成！ +${credit.bonusPitz} Pitz・評判 +2`);
    expect(textEl.textContent).not.toContain("\u{1F393}");
    const icon = textEl.querySelector('[data-ui-icon="gradCap"]');
    expect(icon).not.toBeNull();
    expect(icon?.getAttribute("aria-hidden")).toBe("true");
    expect(icon?.querySelector("svg")).not.toBeNull();
    fireEvent.click(within(row).getByTestId("result-advanced-compare"));
    expect(onCompare).toHaveBeenCalledTimes(1);
  });

  it("MEMORY missed (★2): the gentle row — basic reward notice, no warning class", () => {
    result({
      score: SCORE2,
      advancedCredit: evaluateAdvancedCredit({ kind: "MEMORY", stars: 2, recipeStage: 2 }),
      onCompareAdvancedReference: vi.fn(),
    });
    const row = screen.getByTestId("result-advanced-row");
    expect(row).toHaveAttribute("data-advanced-met", "false");
    expect(row).toHaveTextContent("上級（見本なし）：★3 以上で達成（基本報酬は入りました）");
    expect(row.className).not.toMatch(/warn|error|danger/);
    expect(screen.getByTestId("result-advanced-compare")).toBeInTheDocument();
  });

  it("BAKE kind has the row but no 見本と比べる (the bake words are its own answer check)", () => {
    result({ advancedCredit: evaluateAdvancedCredit({ kind: "BAKE", stars: 4, recipeStage: 2 }), onCompareAdvancedReference: vi.fn() });
    expect(screen.getByTestId("result-advanced-text")).toHaveTextContent("上級（目安なし）：達成！");
    expect(screen.queryByTestId("result-advanced-compare")).toBeNull();
  });

  it("practice never shows the row (no reward in practice)", () => {
    result({
      practice: true,
      pitzCredit: null,
      orderCredit: null,
      reputationGain: null,
      advancedCredit: evaluateAdvancedCredit({ kind: "MEMORY", stars: 4, recipeStage: 1 }),
    });
    expect(screen.queryByTestId("result-advanced-row")).toBeNull();
  });
});

describe("上級ボーナスの内訳・合計 (PR-3)", () => {
  const input = (advancedCredit: ReturnType<typeof evaluateAdvancedCredit> | null) => ({
    score: SCORE4,
    sauceScore: 38,
    pitzCredit: PITZ,
    orderCredit: ORDER,
    advancedCredit,
    advancedStars: 4,
  });

  it("met: a breakdown row, and the total / balance include the bonus (matches what the reducer pays)", () => {
    const credit = evaluateAdvancedCredit({ kind: "MEMORY", stars: 4, recipeStage: 2 });
    expect(credit.bonusPitz).toBe(66);
    const reward = buildResultBreakdownSections(input(credit)).find((s) => s.id === "reward")!;
    const row = reward.rows!.find((r) => r.key === "advanced")!;
    expect(row.labelJa).toBe("上級ボーナス（★4、×1.1）");
    expect(row.valueJa).toBe("+66 Pitz・評判 +2");
    expect(row.testId).toBe("pitz-row-advanced");
    const base = resultTotalPitz(input(null))!;
    expect(resultTotalPitz(input(credit))).toBe(base + 66);
    expect(reward.rows!.find((r) => r.key === "total")!.valueJa).toBe(`+${base + 66} Pitz`);
    expect(reward.rows!.find((r) => r.key === "balance")!.valueJa).toBe(`200 → ${280 + 8 + 66}`);
  });

  it("missed or absent: no row, totals unchanged", () => {
    const missed = evaluateAdvancedCredit({ kind: "MEMORY", stars: 2, recipeStage: 2 });
    for (const credit of [missed, null]) {
      const reward = buildResultBreakdownSections(input(credit)).find((s) => s.id === "reward")!;
      expect(reward.rows!.some((r) => r.key === "advanced")).toBe(false);
      expect(resultTotalPitz(input(credit))).toBe(resultTotalPitz(input(null)));
    }
  });
});

describe("ResultPanel: てっちゃんの一言（PR-5・§9.5）", () => {
  it("MEMORY met / missed: the answer-check line replaces the one-line verdict under the pizza", () => {
    result({ advancedCredit: evaluateAdvancedCredit({ kind: "MEMORY", stars: 4, recipeStage: 2 }), onCompareAdvancedReference: vi.fn() });
    expect(screen.getByText("ちゃんと覚えてたね。見本とよく似てるよ")).toBeInTheDocument();
    expect(screen.queryByText("よし、完璧に焼けた！")).toBeNull();
    cleanup();
    result({ score: SCORE2, advancedCredit: evaluateAdvancedCredit({ kind: "MEMORY", stars: 2, recipeStage: 2 }), onCompareAdvancedReference: vi.fn() });
    expect(screen.getByText("おしいね。もう一度見本を見て、次はいっしょに思い出そう")).toBeInTheDocument();
  });

  it("BAKE and normal rounds keep the ordinary verdict line", () => {
    result({ advancedCredit: evaluateAdvancedCredit({ kind: "BAKE", stars: 4, recipeStage: 2 }) });
    expect(screen.getByText("よし、完璧に焼けた！")).toBeInTheDocument();
    cleanup();
    result();
    expect(screen.getByText("よし、完璧に焼けた！")).toBeInTheDocument();
  });

  it("a FAILED BAKE-advanced card shows the gentle failure line; without it nothing extra renders", () => {
    const failed = { status: "FAILED", reason: "UNDERBAKED", failures: [{ reason: "UNDERBAKED" }] } as never;
    result({ completion: failed, score: null, advancedFailedTetoJa: "焼き加減、むずかしかったね。色が変わるところを見ながら、もう一回やってみよう" });
    expect(screen.getByTestId("advanced-failed-teto")).toHaveTextContent("焼き加減、むずかしかったね");
    cleanup();
    result({ completion: failed, score: null });
    expect(screen.queryByTestId("advanced-failed-teto")).toBeNull();
  });
});
