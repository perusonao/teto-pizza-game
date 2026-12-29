import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { ResultPanel } from "./ResultPanel";
import { SCORE_BREAKDOWN_PANEL_SUBTITLE_V2_JA, SCORE_BREAKDOWN_PANEL_SUBTITLE_V3_JA } from "./ScoreBreakdownPanel";
import type { ScoreBreakdown } from "../logic/scoring";
import type { ResultScoringV3 } from "../logic/resultBreakdownSections";

afterEach(cleanup);

const SCORE: ScoreBreakdown = {
  matchScore: 80,
  ingredientScore: 91,
  placementScore: 80,
  bakeScore: 100,
  total: 79,
  stars: 4,
};

const SCORING_V3: ResultScoringV3 = {
  available: true,
  weightProfile: "STANDARD",
  axisPoints: { dough: 14, sauce: 12, count: 18, layout: 15, bake: 20 },
  cut: { applied: false, points: 0 },
};

function renderMenuDev(overrides: Partial<Parameters<typeof ResultPanel>[0]> = {}) {
  return render(
    <ResultPanel
      completion={{ status: "PASS" }}
      score={SCORE}
      bakeState="perfect"
      bakeLevel5="just"
      sauceScore={49}
      scoringV3={SCORING_V3}
      headingJa="いいできばえだね！"
      recipeNameJa="フンギ"
      justDiscovered={false}
      justGotNewBest={false}
      freeCook
      pitzCredit={null}
      onRetrySameRecipe={vi.fn()}
      onBackToPizzaSelect={vi.fn()}
      onOpenDex={vi.fn()}
      onOpenShop={vi.fn()}
      onResearchNext={vi.fn()}
      {...overrides}
    />,
  );
}

describe("Scoring 3.0 5-axis consistency across Menu Development result screens", () => {
  it("S1 (NEW MENU / FIRST_DISCOVERY) renders 5 Scoring 3.0 axes", () => {
    renderMenuDev({
      justDiscovered: true,
      discovery: { kind: "NEW_DISCOVERY", recipeId: "funghi", targetId: "shipped:funghi" },
    });
    const panel = screen.getByTestId("score-breakdown-panel");
    expect(within(panel).getByText(SCORE_BREAKDOWN_PANEL_SUBTITLE_V3_JA)).toBeInTheDocument();
    expect(within(panel).getByTestId("score-breakdown-value-dough")).toHaveTextContent("14/15");
    expect(within(panel).getByTestId("score-breakdown-value-sauce")).toHaveTextContent("12/25");
    expect(within(panel).getByTestId("score-breakdown-value-count")).toHaveTextContent("18/20");
    expect(within(panel).getByTestId("score-breakdown-value-layout")).toHaveTextContent("15/20");
    expect(within(panel).getByTestId("score-breakdown-value-bake")).toHaveTextContent("20/20");
  });

  it("S3 (identifiedAwaiting) renders 5 Scoring 3.0 axes", () => {
    renderMenuDev({
      discovery: { kind: "ALREADY_DISCOVERED", recipeId: "funghi", targetId: "shipped:funghi" },
      identifiedAwaiting: { recipeNameJa: "フンギ", chapter: 2, firstTime: true },
    });
    const panel = screen.getByTestId("score-breakdown-panel");
    expect(within(panel).getByText(SCORE_BREAKDOWN_PANEL_SUBTITLE_V3_JA)).toBeInTheDocument();
    expect(within(panel).getByTestId("score-breakdown-value-dough")).toHaveTextContent("14/15");
    expect(within(panel).getByTestId("score-breakdown-value-sauce")).toHaveTextContent("12/25");
    expect(within(panel).getByTestId("score-breakdown-value-count")).toHaveTextContent("18/20");
    expect(within(panel).getByTestId("score-breakdown-value-layout")).toHaveTextContent("15/20");
    expect(within(panel).getByTestId("score-breakdown-value-bake")).toHaveTextContent("20/20");
  });

  it("ALREADY_DISCOVERED renders 5 Scoring 3.0 axes", () => {
    renderMenuDev({ discovery: { kind: "ALREADY_DISCOVERED", recipeId: "funghi", targetId: "shipped:funghi" } });
    const panel = screen.getByTestId("score-breakdown-panel");
    expect(within(panel).getByText(SCORE_BREAKDOWN_PANEL_SUBTITLE_V3_JA)).toBeInTheDocument();
    expect(within(panel).getByTestId("score-breakdown-value-dough")).toHaveTextContent("14/15");
    expect(within(panel).getByTestId("score-breakdown-value-sauce")).toHaveTextContent("12/25");
    expect(within(panel).getByTestId("score-breakdown-value-count")).toHaveTextContent("18/20");
    expect(within(panel).getByTestId("score-breakdown-value-layout")).toHaveTextContent("15/20");
    expect(within(panel).getByTestId("score-breakdown-value-bake")).toHaveTextContent("20/20");
  });

  it("keeps Scoring 2.0 4-axis display when scoringV3 is null (e.g. square-pan Grandma Pizza per O-6)", () => {
    renderMenuDev({ scoringV3: null, discovery: { kind: "ALREADY_DISCOVERED", recipeId: "funghi", targetId: "shipped:funghi" } });
    const panel = screen.getByTestId("score-breakdown-panel");
    expect(within(panel).getByText(SCORE_BREAKDOWN_PANEL_SUBTITLE_V2_JA)).toBeInTheDocument();
    expect(within(panel).queryByTestId("score-breakdown-value-dough")).toBeNull();
    expect(within(panel).getByTestId("score-breakdown-value-sauce")).toHaveTextContent("49");
    expect(within(panel).getByTestId("score-breakdown-value-ingredients")).toBeInTheDocument();
    expect(within(panel).getByTestId("score-breakdown-value-placement")).toHaveTextContent("80");
    expect(within(panel).getByTestId("score-breakdown-value-bake")).toHaveTextContent("100");
  });
});
