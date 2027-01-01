import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { ResultPanel } from "./ResultPanel";
import { buildCompletionFailureRemedy } from "../data/completionMessages";
import type { PizzaCompletionFailed } from "../logic/completionGate";
import type { ScoreBreakdown } from "../logic/scoring";
import type { ResultScoringV3 } from "../logic/resultBreakdownSections";

afterEach(cleanup);

const SCORE: ScoreBreakdown = {
  matchScore: 90,
  ingredientScore: 85,
  placementScore: 80,
  bakeScore: 10,
  total: 62,
  stars: 2,
};

const SCORING_V3: ResultScoringV3 = {
  available: true,
  weightProfile: "STANDARD",
  axisPoints: {
    dough: 12,
    sauce: 20,
    count: 18,
    layout: 14,
    bake: 0,
  },
};

function renderOrderFailed(
  completion: PizzaCompletionFailed,
  overrides: Partial<Parameters<typeof ResultPanel>[0]> = {},
) {
  return render(
    <ResultPanel
      completion={completion}
      score={SCORE}
      bakeState="raw"
      bakeLevel5="raw"
      sauceScore={80}
      scoringV3={SCORING_V3}
      headingJa="x"
      recipeNameJa="マルゲリータ"
      justDiscovered={false}
      justGotNewBest={false}
      pitzCredit={null}
      freeCook={false}
      discovery={null}
      onRetrySameRecipe={vi.fn()}
      onBackToPizzaSelect={vi.fn()}
      onNextOrder={vi.fn()}
      {...overrides}
    />,
  );
}

describe("Issue #1439: FAILED result shows score breakdown and one-line reason", () => {
  it("renders ScoreBreakdownPanel and one-line reason on an order FAILED screen without stars or passing score", () => {
    const { container } = renderOrderFailed({
      status: "FAILED",
      reason: "UNDERBAKED",
      failures: [{ reason: "UNDERBAKED" }],
    });
    const panel = container.querySelector(".result-panel--failed.result-panel--failed-has-breakdown");
    expect(panel).not.toBeNull();
    expect(screen.getByRole("alert")).toHaveTextContent("生焼けで提供できません");
    expect(screen.getByTestId("failed-remedy")).toHaveTextContent("焼き時間が短すぎたよ。緑ゾーンまで焼こう。");

    const breakdown = screen.getByTestId("score-breakdown-panel");
    expect(within(breakdown).getByText("点数の内訳")).toBeInTheDocument();
    expect(within(breakdown).getByTestId("score-breakdown-value-bake")).toHaveTextContent("0/20");
    expect(within(breakdown).getByTestId("score-breakdown-value-sauce")).toHaveTextContent("20/25");

    // Never shows passing stars or total score headline on FAILED
    expect(container.querySelector(".result-panel__score")).toBeNull();
    expect(container.querySelector(".result-panel__stars")).toBeNull();
    expect(screen.getByText("+0 Pitz")).toBeInTheDocument();
  });

  it("provides a concise one-line remedy for every Completion Gate failure reason", () => {
    const reasons: PizzaCompletionFailed["reason"][] = [
      "UNDERBAKED",
      "OVERBAKED",
      "INSUFFICIENT_SAUCE",
      "MISSING_REQUIRED_INGREDIENT",
      "INSUFFICIENT_REQUIRED_AMOUNT",
      "UNEXPECTED_INGREDIENT",
      "UNDERSEARED",
      "OVERSEARED",
    ];
    for (const reason of reasons) {
      const remedy = buildCompletionFailureRemedy({
        status: "FAILED",
        reason,
        ingredientId: "tomato-sauce",
        failures: [{ reason }],
      });
      expect(remedy).toBeTruthy();
      expect(remedy!.length).toBeGreaterThan(5);
    }
  });

  it("keeps Research FAILED Anti-Oracle clean (no ScoreBreakdownPanel and no extra remedy)", () => {
    render(
      <ResultPanel
        completion={{ status: "FAILED", reason: "UNDERBAKED", failures: [{ reason: "UNDERBAKED" }] }}
        score={SCORE}
        bakeState="raw"
        bakeLevel5="raw"
        sauceScore={80}
        scoringV3={SCORING_V3}
        headingJa="x"
        recipeNameJa="ROUND-SENTINEL"
        justDiscovered={false}
        justGotNewBest={false}
        pitzCredit={null}
        freeCook
        discovery={null}
        usedIngredientIds={["tomato-sauce", "mozzarella"]}
        researchLabelJa="？？？ピザ（たまご）"
        researchRows={{
          rows: [{ ingredientId: "tomato-sauce", category: "sauce", verdict: "POSITIVE" }],
          toppingOverCap: false,
        }}
        onRetrySameRecipe={vi.fn()}
        onBackToPizzaSelect={vi.fn()}
      />,
    );
    expect(screen.queryByTestId("score-breakdown-panel")).toBeNull();
    expect(screen.queryByTestId("failed-remedy")).toBeNull();
  });
});
