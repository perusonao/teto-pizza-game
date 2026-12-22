import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ResultPanel } from "./ResultPanel";
import type { ScoreBreakdown } from "../logic/scoring";
import type { PitzCredit } from "../logic/pitzReward";
import type { ResultRegularView } from "../state/regularsView";

afterEach(cleanup);

const SCORE: ScoreBreakdown = {
  matchScore: 92,
  ingredientScore: 95,
  placementScore: 88,
  bakeScore: 100,
  total: 92,
  stars: 5,
};

const PITZ: PitzCredit = {
  earnedPitz: 120,
  baseReward: 100,
  multiplier: 1.2,
  discoveryBonusPitz: 0,
  balanceBefore: 200,
  balanceAfter: 320,
};

function renderWithRegular(regularResult: ResultRegularView) {
  return render(
    <ResultPanel
      completion={{ status: "PASS" }}
      score={SCORE}
      bakeState="perfect"
      bakeLevel5="just"
      sauceScore={40}
      headingJa="よし、完璧に焼けた！"
      recipeNameJa="マルゲリータ"
      justDiscovered={false}
      justGotNewBest={false}
      pitzCredit={PITZ}
      reputationGain={{ gained: 5, before: 100, after: 105, chapterBefore: 2, chapterAfter: 2, nextFloor: 110 }}
      regularResult={regularResult}
      onNextOrder={vi.fn()}
      onRetrySameRecipe={vi.fn()}
      onBackToPizzaSelect={vi.fn()}
    />,
  );
}

describe("ResultPanel regular UiIcon (Issue #1134)", () => {
  it("renders UiIcon heart/star/sparkle SVGs without raw ♥/⭐/🎉 when regular increases and meets request + milestone", () => {
    renderWithRegular({
      customerKey: "fumi",
      nameJa: "フミ",
      lineJa: "いつもの味、最高だったよ！",
      change: 4,
      untilNext: null,
      request: { met: true },
      milestones: [
        {
          level: 1,
          nameJa: "顔なじみ",
          reputation: 5,
          pitz: 50,
          lineJa: "また来るね！",
        },
      ],
    });

    const regular = screen.getByTestId("result-regular");
    expect(regular).toHaveAttribute("data-customer-key", "fumi");

    const sat = screen.getByTestId("result-regular-sat");
    expect(sat.textContent).not.toContain("♥");
    expect(sat.textContent).toContain("+4");
    const heartIcon = sat.querySelector('[data-ui-icon="heart"]');
    expect(heartIcon).not.toBeNull();
    expect(heartIcon).toHaveAttribute("aria-hidden", "true");
    expect(heartIcon?.querySelector("svg")).not.toBeNull();

    const req = screen.getByTestId("result-regular-request");
    expect(req).toHaveAttribute("data-request-met", "true");
    expect(req.textContent).not.toContain("⭐");
    expect(req.textContent).toContain("依頼成功！");
    const starIcon = req.querySelector('[data-ui-icon="star"]');
    expect(starIcon).not.toBeNull();
    expect(starIcon).toHaveAttribute("aria-hidden", "true");
    expect(starIcon?.querySelector("svg")).not.toBeNull();

    const milestone = screen.getByTestId("result-regular-milestone");
    expect(milestone).toHaveAttribute("aria-live", "polite");
    const milestoneItem = screen.getByTestId("result-regular-milestone-item");
    expect(milestoneItem).toHaveAttribute("data-milestone-level", "1");
    expect(milestoneItem.textContent).not.toContain("🎉");
    const sparkleIcon = milestoneItem.querySelector('[data-ui-icon="sparkle"]');
    expect(sparkleIcon).not.toBeNull();
    expect(sparkleIcon).toHaveAttribute("aria-hidden", "true");
    expect(sparkleIcon?.querySelector("svg")).not.toBeNull();
  });

  it("renders UiIcon heart SVG with --down modifier when regular satisfaction decreases and omits star when request missed", () => {
    renderWithRegular({
      customerKey: "fumi",
      nameJa: "フミ",
      lineJa: "ちょっと残念だったな",
      change: -2,
      untilNext: null,
      request: { met: false },
      milestones: [],
    });

    const sat = screen.getByTestId("result-regular-sat");
    expect(sat).toHaveClass("result-regular__sat--down");
    expect(sat.textContent).not.toContain("♥");
    expect(sat.textContent).toContain("−2");
    const heartIcon = sat.querySelector('[data-ui-icon="heart"]');
    expect(heartIcon).not.toBeNull();
    expect(heartIcon?.querySelector("svg")).not.toBeNull();

    const req = screen.getByTestId("result-regular-request");
    expect(req).toHaveAttribute("data-request-met", "false");
    expect(req.querySelector('[data-ui-icon="star"]')).toBeNull();
  });
});
