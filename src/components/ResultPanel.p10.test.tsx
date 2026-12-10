import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { ResultPanel } from "./ResultPanel";
import { DinnerAttemptResultPanel } from "./DinnerGameUi";
import { buildResultBreakdownSections } from "../logic/resultBreakdownSections";
import type { ScoreBreakdown } from "../logic/scoring";
import type { PitzCredit } from "../logic/pitzReward";
import type { CutEvaluation } from "../logic/cut/types";
import type { OrderCredit } from "../state/orderBoard";

/**
 * P10 (UI review §5.4): the order / practice / special-order result hierarchy and the 「点数の内訳」 modal. Shop model (the
 * production default). The free-cook (menu development) result is covered by its own suites and must not use this layout.
 */

afterEach(cleanup);

const SCORE: ScoreBreakdown = { matchScore: 80, ingredientScore: 90, placementScore: 53, bakeScore: 100, total: 60, stars: 3 };
const PITZ: PitzCredit = { earnedPitz: 80, baseReward: 100, multiplier: 0.8, discoveryBonusPitz: 0, balanceBefore: 200, balanceAfter: 280 };
const CUT: CutEvaluation = {
  requestedSliceCount: 6,
  completedCutCount: 3,
  actualPieceCount: 6,
  pieceAreas: [],
  countCorrectness: 1,
  completeness: 1,
  centerAccuracy: 1,
  uniformity: 1,
  cutScore: 100,
};
const ORDER: OrderCredit = {
  recipeStage: 1,
  stageMultiplier: 1,
  stageBonusPitz: 0,
  condition: { kind: "QUALITY", minStars: 3 },
  conditionMet: true,
  conditionBonusPitz: 30,
  conditionReputation: 1,
};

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
      efficiencyCredit={{ tier: "GOOD", bonusRate: 0.03, bonusPitz: 3, cookingTimeMs: 42_000 }}
      orderCredit={ORDER}
      cutEvaluation={CUT}
      reputationGain={{ gained: 4, before: 5, after: 9, chapterBefore: 1, chapterAfter: 1, nextFloor: null }}
      onNextOrder={vi.fn()}
      onRetrySameRecipe={vi.fn()}
      onBackToPizzaSelect={vi.fn()}
      {...overrides}
    />,
  );
}

describe("P10 main screen (order)", () => {
  it("Teto line -> ★ + total -> chips (評判 / Pitz) -> bake badge + cooking time -> the 内訳 panel (Issue #956 PR-4), in that order", () => {
    const { container } = order();
    const panel = container.querySelector(".result-panel--service") as HTMLElement;
    expect(within(panel).getByRole("img", { name: "てっちゃん" })).toBeInTheDocument();
    expect(screen.getByTestId("result-teto")).toHaveTextContent("よし、完璧に焼けた！");
    expect(screen.getByRole("img", { name: "星3個 / 5個" })).toBeInTheDocument();
    expect(panel.querySelector(".result-panel__score")).toHaveTextContent("60点");
    expect(screen.getByTestId("result-reputation")).toHaveTextContent("評判 +4");
    expect(screen.getByTestId("result-pitz")).toHaveTextContent("+113 Pitz");
    expect(screen.getByTestId("result-cooking-time")).toHaveTextContent("調理時間 0:42");
    const positions: number[] = [".result-teto", ".result-panel__headline--hero", ".result-chips", ".result-badges", "[data-testid='score-breakdown-panel']", ".result-panel__actions"].map(
      (sel): number => Array.prototype.indexOf.call(panel.querySelectorAll("*"), panel.querySelector(sel)),
    );
    expect(positions.every((i) => i >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it("shows no 「次のランクまで」, no inline detail blocks, and NEW BEST! only when set", () => {
    const { container, unmount } = order();
    expect(screen.queryByText(/次のランクまで/)).toBeNull();
    for (const sel of [".pitz-credit-summary", ".cut-evaluation-summary", ".cooking-timing-summary", ".result-panel__details", "[data-testid='result-order-condition']"])
      expect(container.querySelector(sel)).toBeNull();
    expect(screen.queryByText(/NEW BEST!/)).toBeNull();
    unmount();
    order({ justGotNewBest: true });
    expect(screen.getByText(/NEW BEST!/)).toBeInTheDocument();
  });

  // Issue #956 PR-4 (O-8, design §6.1): 総合 is the always-visible panel; its 「📊 くわしく」 opens the modal with カット / 報酬.
  it("the 内訳 panel shows 総合 on screen; 「くわしく」 opens one modal with カット / 報酬; every note is shown without another tap; it closes and returns focus", () => {
    order();
    const panel = screen.getByTestId("score-breakdown-panel");
    expect(within(panel).getByText("具材の数")).toBeVisible();
    expect(within(panel).getByText("並べ方")).toBeVisible();
    const opener = within(panel).getByRole("button", { name: /くわしく/ });
    fireEvent.click(opener);
    const dialog = screen.getByRole("dialog", { name: "点数の内訳" });
    expect([...dialog.querySelectorAll("[data-breakdown-section]")].map((s) => s.getAttribute("data-breakdown-section"))).toEqual([
      "cut",
      "reward",
    ]);
    expect(within(dialog).getByText("※総合スコアとは別の評価です")).toBeVisible();
    expect(within(dialog).getByText("切り分けの上手さの参考スコア。ピースが均等なほど高くなります")).toBeVisible();
    expect(within(dialog).getByText("調理が速いと付くボーナス（最大+10）。出来栄えが高いほど効きます")).toBeVisible();
    expect(dialog.querySelector("details")).toBeNull();
    expect(within(dialog).getByTestId("pitz-row-condition")).toHaveTextContent("条件ボーナス「★3 以上で提供」（達成）");
    expect(within(dialog).getByTestId("pitz-row-total")).toHaveTextContent("+113 Pitz");
    expect(within(dialog).getByTestId("pitz-row-reputation")).toHaveTextContent("+4（5 → 9）");
    fireEvent.click(within(dialog).getByRole("button", { name: "閉じる" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  // Codex review (PR #942): a keyboard user must not reach the CTAs behind the modal.
  it("keeps focus inside the modal and makes the result behind it inert while open", () => {
    order();
    const opener = screen.getByTestId("score-breakdown-panel-details-btn");
    fireEvent.click(opener);
    const dialog = screen.getByRole("dialog", { name: "点数の内訳" });
    const close = within(dialog).getByRole("button", { name: "閉じる" });
    expect(close).toHaveFocus();
    // The cycle is 「閉じる」 -> the scrolling body (focusable, so the keyboard can scroll it) -> 「閉じる」, both ways.
    const body = screen.getByTestId("score-breakdown-body");
    expect(body).toHaveAttribute("tabindex", "0");
    fireEvent.keyDown(window, { key: "Tab", shiftKey: true });
    expect(body).toHaveFocus();
    fireEvent.keyDown(window, { key: "Tab" });
    expect(close).toHaveFocus();
    body.focus();
    fireEvent.keyDown(window, { key: "Tab" });
    expect(close).toHaveFocus();
    // Everything outside the dialog -- the CTAs included -- is inert.
    const next = screen.getByRole("button", { name: /次の注文へ/, hidden: true });
    expect(next.closest("[inert]")).not.toBeNull();
    expect(dialog.closest("[inert]")).toBeNull();
    // Closing removes every inert it set.
    fireEvent.click(close);
    expect(document.querySelector("[inert]")).toBeNull();
    expect(screen.getByRole("button", { name: /次の注文へ/ })).toBeInTheDocument();
  });

  it("Escape closes the modal", () => {
    order();
    fireEvent.click(screen.getByTestId("score-breakdown-panel-details-btn"));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  // #1002 PR-D: RESULT announces only 駆け出し (until PR-D a 30 -> 50 gain announced 一人前 here).
  it("a promotion stays on the main screen", () => {
    order({ reputationGain: { gained: 10, before: 10, after: 20, chapterBefore: 1, chapterAfter: 1, nextFloor: 40 } });
    expect(screen.getByTestId("result-rank-up")).toBeInTheDocument();
  });
});

describe("Owner 2026-11-30: the condition chip on the main screen", () => {
  it("met: 「🎯 条件達成」 in the chip row, after the 評判 / Pitz chips", () => {
    order();
    const chips = screen.getByTestId("result-chips");
    expect(within(chips).getByTestId("result-condition-chip")).toHaveTextContent("条件達成");
    expect([...chips.children].map((c) => c.getAttribute("data-testid"))).toEqual(["result-reputation", "result-pitz", "result-condition-chip"]);
  });

  it("missed: a muted 「🎯 条件 未達」 chip", () => {
    order({ orderCredit: { ...ORDER, conditionMet: false, conditionBonusPitz: 0, conditionReputation: 0 } });
    expect(screen.getByTestId("result-condition-chip")).toHaveTextContent("条件 未達");
    expect(screen.getByTestId("result-condition-chip")).toHaveClass("result-chip--condition-missed");
  });

  it("no chip for an order without a condition, for practice, or for a special order", () => {
    const { unmount } = order({ orderCredit: { ...ORDER, condition: null, conditionMet: null, conditionBonusPitz: 0, conditionReputation: 0 } });
    expect(screen.queryByTestId("result-condition-chip")).toBeNull();
    unmount();
    const practice = order({ practice: true, pitzCredit: null, efficiencyCredit: null, reputationGain: null });
    expect(screen.queryByTestId("result-condition-chip")).toBeNull();
    practice.unmount();
    render(
      <DinnerAttemptResultPanel
        view={{ category: "TARGET_PASS", recipeId: "margherita" as never, nameJa: "マルゲリータ", stars: 3, minimumStars: 1 }}
        completed={1}
        total={4}
        onNext={vi.fn()}
        score={SCORE}
      />,
    );
    expect(screen.queryByTestId("result-condition-chip")).toBeNull();
  });

  it("the 内訳's condition bonus row is unchanged", () => {
    order();
    fireEvent.click(screen.getByTestId("score-breakdown-panel-details-btn"));
    expect(screen.getByTestId("pitz-row-condition")).toHaveTextContent("条件ボーナス「★3 以上で提供」（達成）+30 Pitz・評判 +1");
  });
});

describe("P10 main screen (practice)", () => {
  it("says practice earns nothing; no 評判 / Pitz chips; the modal has no 報酬 section", () => {
    order({ practice: true, pitzCredit: null, efficiencyCredit: null, orderCredit: null, reputationGain: null, cookingTimeMs: 31_000 });
    expect(screen.getByTestId("result-practice")).toHaveTextContent("練習なので、Pitz・評判は入りません");
    expect(screen.queryByTestId("result-chips")).toBeNull();
    expect(screen.getByTestId("result-cooking-time")).toHaveTextContent("0:31");
    expect(screen.getByTestId("score-breakdown-panel")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("score-breakdown-panel-details-btn"));
    const dialog = screen.getByRole("dialog", { name: "点数の内訳" });
    expect(dialog.querySelector("[data-breakdown-section='reward']")).toBeNull();
  });
});

describe("P10 menu development result is untouched", () => {
  it("a free-cook result keeps its own layout (no P10 service panel, no Teto line, uses ScoreBreakdownPanel)", () => {
    const { container } = order({
      freeCook: true,
      discovery: { kind: "ALREADY_DISCOVERED" } as never,
      orderCredit: null,
      onNextOrder: undefined,
    });
    expect(container.querySelector(".result-panel--service")).toBeNull();
    expect(container.querySelector(".result-panel--known")).not.toBeNull();
    expect(screen.queryByTestId("result-teto")).toBeNull();
    expect(screen.queryByRole("button", { name: /点数の内訳/ })).toBeNull();
    expect(screen.getByTestId("score-breakdown-panel")).toBeInTheDocument();
  });
});

describe("P10 special order (Dinner) result", () => {
  const sections = buildResultBreakdownSections({ score: SCORE, sauceScore: 38, cutEvaluation: CUT });

  it("a passed target: Teto line, ★ + total, progress chip, bake badge, 内訳 (総合 / カット only)", () => {
    render(
      <DinnerAttemptResultPanel
        view={{ category: "TARGET_PASS", recipeId: "margherita" as never, nameJa: "マルゲリータ", stars: 3, minimumStars: 1 }}
        completed={1}
        total={4}
        onNext={vi.fn()}
        score={SCORE}
        breakdownSections={sections}
        bakeState="perfect"
        bakeLevel5="just"
      />,
    );
    const panel = screen.getByTestId("dinner-attempt-result");
    expect(within(panel).getByTestId("result-teto")).toHaveTextContent("マルゲリータ完成！");
    expect(within(panel).getByRole("img", { name: "星3個 / 5個" })).toBeInTheDocument();
    expect(panel).toHaveTextContent("60点");
    expect(panel).toHaveTextContent("完成 1 / 4");
    fireEvent.click(within(panel).getByRole("button", { name: /点数の内訳/ }));
    const dialog = screen.getByRole("dialog", { name: "点数の内訳" });
    expect([...dialog.querySelectorAll("[data-breakdown-section]")].map((s) => s.getAttribute("data-breakdown-section"))).toEqual([
      "total",
      "cut",
    ]);
  });

  it("an unnamed ORIGINAL shows no ★, no total and no 内訳", () => {
    render(
      <DinnerAttemptResultPanel view={{ category: "ORIGINAL" }} completed={0} total={4} onNext={vi.fn()} score={SCORE} breakdownSections={sections} />,
    );
    const panel = screen.getByTestId("dinner-attempt-result");
    expect(within(panel).queryByRole("img", { name: /星/ })).toBeNull();
    expect(panel).not.toHaveTextContent("60点");
    expect(within(panel).queryByRole("button", { name: /点数の内訳/ })).toBeNull();
  });
});
