import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ResultPanel } from "./ResultPanel";
import type { ScoreBreakdown } from "../logic/scoring";
import type { PitzCredit } from "../logic/pitzReward";
import type { ResultRankUpLine } from "../state/rankUpView";

/** #1002 PR-C (design §6.4): the order result's rank-up line while the promotion is active; absent, the panel is unchanged. */

afterEach(cleanup);

const SCORE: ScoreBreakdown = { matchScore: 80, ingredientScore: 90, placementScore: 53, bakeScore: 100, total: 60, stars: 3 };
const PITZ: PitzCredit = { earnedPitz: 80, baseReward: 100, multiplier: 0.8, discoveryBonusPitz: 0, balanceBefore: 200, balanceAfter: 280 };

function order(overrides: Partial<Parameters<typeof ResultPanel>[0]> = {}) {
  return render(
    <ResultPanel
      completion={{ status: "PASS" }}
      score={SCORE}
      bakeState="perfect"
      bakeLevel5="just"
      sauceScore={38}
      headingJa="よし、完璧に焼けた！"
      recipeNameJa="マルゲリータ"
      justDiscovered={false}
      justGotNewBest={false}
      pitzCredit={PITZ}
      reputationGain={{ gained: 4, before: 100, after: 104, chapterBefore: 2, chapterAfter: 2, nextFloor: 110 }}
      onNextOrder={vi.fn()}
      onRetrySameRecipe={vi.fn()}
      onBackToPizzaSelect={vi.fn()}
      {...overrides}
    />,
  );
}

const READY: ResultRankUpLine = { kind: "READY", textJa: "🎉 職人に昇格できます！ ホームで拡張しよう（拡張費 800 Pitz）" };
const REACHED: ResultRankUpLine = { kind: "REPUTATION_REACHED", textJa: "⭐ 評判が職人の目安に届きました（のこりの条件 2 つ・ホームで確認）" };

describe("ResultPanel rank-up line", () => {
  it("READY / REPUTATION_REACHED take the event slot", () => {
    order({ rankUpLine: READY });
    expect(screen.getByTestId("result-rank-up-line")).toHaveTextContent(READY.textJa);
    expect(screen.getByTestId("result-rank-up-line")).toHaveAttribute("data-rank-up-line", "READY");
    expect(screen.getByTestId("result-service")).toHaveClass("result-panel--service-has-event");
    cleanup();
    order({ rankUpLine: REACHED });
    expect(screen.getByTestId("result-rank-up-line")).toHaveTextContent(REACHED.textJa);
  });

  it("REMAINING adds no row; no line without the prop, or on practice", () => {
    order({ rankUpLine: { kind: "REMAINING", textJa: "職人の評判まで あと 10" } });
    expect(screen.queryByTestId("result-rank-up-line")).toBeNull();
    cleanup();
    order();
    expect(screen.queryByTestId("result-rank-up-line")).toBeNull();
    cleanup();
    order({ rankUpLine: READY, practice: true });
    expect(screen.queryByTestId("result-rank-up-line")).toBeNull();
  });

  it("by expansion: crossing 職人's floor announces no 「昇格！」; the rank-up line takes the slot", () => {
    order({ rankUpByExpansion: true, rankUpLine: READY, reputationGain: { gained: 4, before: 108, after: 112, chapterBefore: 2, chapterAfter: 3, nextFloor: 210 } });
    expect(screen.queryByTestId("result-rank-up")).toBeNull();
    expect(screen.getByTestId("result-rank-up-line")).toHaveTextContent(READY.textJa);
    cleanup();
    // Off (N-5): the reputation's promotion is announced as before.
    order({ reputationGain: { gained: 4, before: 108, after: 112, chapterBefore: 2, chapterAfter: 3, nextFloor: 210 } });
    expect(screen.getByTestId("result-rank-up")).toHaveTextContent("職人（人気店）に昇格！");
  });

  it("by expansion: 駆け出し still comes by itself (and only 駆け出し, even past 一人前's floor); it keeps the slot", () => {
    order({ rankUpByExpansion: true, rankUpLine: READY, reputationGain: { gained: 4, before: 12, after: 16, chapterBefore: 1, chapterAfter: 1, nextFloor: 40 } });
    expect(screen.getByTestId("result-rank-up")).toHaveTextContent("駆け出し（屋台）に昇格！");
    expect(screen.queryByTestId("result-rank-up-line")).toBeNull();
    cleanup();
    order({ rankUpByExpansion: true, reputationGain: { gained: 35, before: 10, after: 45, chapterBefore: 1, chapterAfter: 1, nextFloor: 40 } });
    expect(screen.getByTestId("result-rank-up")).toHaveTextContent("駆け出し（屋台）に昇格！");
  });
});
