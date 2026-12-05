import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { ORDER_OTHER_PRACTICE_LABEL_JA, ORDER_RETRY_PRACTICE_LABEL_JA, ResultPanel } from "./ResultPanel";
import { buildResultBreakdownSections, ingredientFeedbackScore } from "../logic/resultBreakdownSections";
import { buildMaterialUnlockNotice } from "../state/materialEntitlement";
import type { ScoreBreakdown } from "../logic/scoring";
import type { PitzCredit } from "../logic/pitzReward";
import type { CutEvaluation } from "../logic/cut/types";
import type { StageOpeningView } from "../logic/progression/shopStageView";

/**
 * Issue #956 PR-4: the order (注文) / practice result, aligned with the menu-development screens of PR-1..3 (shop model, the
 * production default). Design doc §6 (always-visible 4-axis panel), §7.1 (practice buttons, case X), §3.5 (event slot);
 * Owner decisions O-2 / O-8 / O-10. Display only: every number on the panel is the builder's 「総合」 section.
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
const PROMOTION = { gained: 5, before: 38, after: 43, chapterBefore: 1, chapterAfter: 2, nextFloor: 110 };
const OPENING: StageOpeningView = {
  newRecipeCount: 11,
  waitingRecipeCount: 0,
  waitingArrivalReputations: [],
  materialNamesJa: ["アンチョビ", "ツナ"],
  enteredRecipeNamesJa: [],
};

function order(overrides: Partial<Parameters<typeof ResultPanel>[0]> = {}) {
  const callbacks = { onNextOrder: vi.fn(), onRetrySameRecipe: vi.fn(), onBackToPizzaSelect: vi.fn() };
  const utils = render(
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
      cutEvaluation={CUT}
      reputationGain={{ gained: 4, before: 5, after: 9, chapterBefore: 1, chapterAfter: 1, nextFloor: null }}
      {...callbacks}
      {...overrides}
    />,
  );
  return { ...utils, ...callbacks };
}

describe("O-8: the 4-axis 「点数の内訳」 panel is always on the order result", () => {
  it("shows the builder's 総合 bars (2.0 labels, #176 axis order, 「各 100 点満点」) without a tap", () => {
    order();
    const panel = screen.getByTestId("score-breakdown-panel");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(within(panel).getByRole("heading", { name: "点数の内訳" })).toBeInTheDocument();
    expect(within(panel).getByText("各 100 点満点")).toBeInTheDocument();
    expect([...panel.querySelectorAll("[data-bar]")].map((el) => el.getAttribute("data-bar"))).toEqual([
      "sauce",
      "ingredients",
      "placement",
      "bake",
    ]);
    expect([...panel.querySelectorAll(".score-breakdown-panel__label-text")].map((el) => el.textContent)).toEqual([
      "ソース",
      "具材の数",
      "並べ方",
      "焼き",
    ]);
    // The same numbers as the builder (and as the modal's 総合 section used to show): nothing is recomputed.
    const total = buildResultBreakdownSections({ score: SCORE, sauceScore: 38 }).find((s) => s.id === "total")!;
    for (const bar of total.bars!) expect(within(panel).getByTestId(`score-breakdown-value-${bar.key}`)).toHaveTextContent(String(bar.value));
    expect(within(panel).getByTestId("score-breakdown-value-ingredients")).toHaveTextContent(String(Math.round(ingredientFeedbackScore(SCORE))));
    // Under Scoring 2.0 the axes do not add up to the total, so no denominator is shown (design §6.2).
    expect(panel).not.toHaveTextContent("/");
    // The old 「📊 点数の内訳」 link is gone; the panel's 「📊 くわしく」 is the only way into the modal.
    expect(document.querySelector(".result-breakdown-open")).toBeNull();
    expect(screen.getAllByRole("button", { name: /くわしく/ })).toHaveLength(1);
  });

  it("「くわしく」 opens the modal without the duplicate 総合 section and returns focus to it on close", async () => {
    order();
    const details = screen.getByTestId("score-breakdown-panel-details-btn");
    fireEvent.click(details);
    const dialog = screen.getByRole("dialog", { name: "点数の内訳" });
    expect(dialog.querySelector('[data-breakdown-section="total"]')).toBeNull();
    expect([...dialog.querySelectorAll("[data-breakdown-section]")].map((s) => s.getAttribute("data-breakdown-section"))).toEqual([
      "cut",
      "reward",
    ]);
    fireEvent.click(within(dialog).getByRole("button", { name: "閉じる" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await Promise.resolve();
    expect(details).toHaveFocus();
  });

  it("no sauce score: 3 rows, never a fabricated ソース", () => {
    order({ sauceScore: null });
    const panel = screen.getByTestId("score-breakdown-panel");
    expect(panel.querySelectorAll("[data-bar]")).toHaveLength(3);
    expect(panel.querySelector('[data-bar="sauce"]')).toBeNull();
  });

  it("the quantity note is the panel's last line", () => {
    order({ quantityNoteJa: "バジルがお手本より少なめ（1個／お手本2個）" });
    expect(screen.getByTestId("score-breakdown-panel-notes")).toHaveTextContent("バジルがお手本より少なめ（1個／お手本2個）");
  });

  it("a practice result shows the same panel; its modal has no 報酬 section", () => {
    order({ practice: true, pitzCredit: null, efficiencyCredit: null, reputationGain: null });
    expect(screen.getByTestId("score-breakdown-panel")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("score-breakdown-panel-details-btn"));
    expect(screen.getByRole("dialog", { name: "点数の内訳" }).querySelector('[data-breakdown-section="reward"]')).toBeNull();
  });
});

describe("O-2 (§7.1 case X): the practice buttons", () => {
  it("order: 「次の注文へ」 alone on the first row, then 「同じピザを練習」 / 「ほかのピザを練習」 side by side; handlers unchanged", () => {
    const { onNextOrder, onRetrySameRecipe, onBackToPizzaSelect } = order();
    const bar = document.querySelector(".result-panel__actions") as HTMLElement;
    expect([...bar.querySelectorAll("button")].map((b) => b.textContent)).toEqual([
      "🧾 次の注文へ",
      ORDER_RETRY_PRACTICE_LABEL_JA,
      ORDER_OTHER_PRACTICE_LABEL_JA,
    ]);
    expect(ORDER_RETRY_PRACTICE_LABEL_JA).toBe("🔁 同じピザを練習");
    expect(ORDER_OTHER_PRACTICE_LABEL_JA).toBe("📋 ほかのピザを練習");
    const row = bar.querySelector(".result-panel__secondary-row") as HTMLElement;
    expect([...row.querySelectorAll("button")].map((b) => b.textContent)).toEqual([ORDER_RETRY_PRACTICE_LABEL_JA, ORDER_OTHER_PRACTICE_LABEL_JA]);
    expect(within(bar).getByRole("button", { name: /次の注文へ/ })).toHaveClass("cta-button--primary");
    for (const b of row.querySelectorAll("button")) expect(b).toHaveClass("cta-button--secondary");
    fireEvent.click(within(bar).getByRole("button", { name: /次の注文へ/ }));
    fireEvent.click(within(bar).getByRole("button", { name: ORDER_RETRY_PRACTICE_LABEL_JA }));
    fireEvent.click(within(bar).getByRole("button", { name: ORDER_OTHER_PRACTICE_LABEL_JA }));
    expect(onNextOrder).toHaveBeenCalledTimes(1);
    expect(onRetrySameRecipe).toHaveBeenCalledTimes(1);
    expect(onBackToPizzaSelect).toHaveBeenCalledTimes(1);
    // The old, look-alike labels are gone.
    expect(screen.queryByRole("button", { name: /練習でもう一度つくる|メニューから選んで練習する|もう一度練習する/ })).toBeNull();
  });

  it("practice: no 「次の注文へ」; 「同じピザを練習」 (primary) over 「ほかのピザを練習」", () => {
    order({ practice: true, pitzCredit: null, efficiencyCredit: null, reputationGain: null });
    const bar = document.querySelector(".result-panel__actions") as HTMLElement;
    expect([...bar.querySelectorAll("button")].map((b) => b.textContent)).toEqual([ORDER_RETRY_PRACTICE_LABEL_JA, ORDER_OTHER_PRACTICE_LABEL_JA]);
    expect(within(bar).getByRole("button", { name: ORDER_RETRY_PRACTICE_LABEL_JA })).toHaveClass("cta-button--primary");
    expect(within(bar).getByRole("button", { name: ORDER_OTHER_PRACTICE_LABEL_JA })).toHaveClass("cta-button--secondary");
    expect(bar.querySelector(".result-panel__secondary-row")).toBeNull();
  });
});

describe("§3.5: a promotion on the order result is one event-slot line", () => {
  it("one line with what opened; tapping it opens the modal's お店 section; focus returns to the line", async () => {
    const onOpenShop = vi.fn();
    order({
      reputationGain: PROMOTION,
      stageOpening: OPENING,
      materialUnlockNotice: buildMaterialUnlockNotice(["anchovy", "tuna"]),
      onOpenShop,
    });
    expect(screen.getByTestId("result-rank-up")).toHaveTextContent("一人前（小さな店）に昇格！ 新メニュー 11品・入荷 2品");
    // The detail list is not on the main screen any more (it is in the modal, once).
    expect(screen.queryByTestId("result-stage-opening")).toBeNull();
    expect(screen.queryByText(/アンチョビ/)).toBeNull();
    // The Shop shortcut stays beside the line.
    fireEvent.click(within(screen.getByTestId("result-event-row")).getByRole("button", { name: /お店へ/ }));
    expect(onOpenShop).toHaveBeenCalledTimes(1);

    const slot = screen.getByTestId("result-event-slot");
    expect(slot.tagName).toBe("BUTTON");
    fireEvent.click(slot);
    const dialog = screen.getByRole("dialog", { name: "点数の内訳" });
    const shop = dialog.querySelector('[data-breakdown-section="shop"]') as HTMLElement;
    expect(shop).toHaveTextContent("一人前（小さな店）に昇格");
    expect(shop).toHaveTextContent("新しいメニューを開発できるようになった：11品");
    expect(shop).toHaveTextContent("新しい材料が入荷：アンチョビ・ツナ");
    expect(dialog.querySelector('[data-breakdown-section="total"]')).toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: "閉じる" }));
    await Promise.resolve();
    expect(slot).toHaveFocus();
  });

  it("no お店へ beside the line when nothing arrived or there is no Shop to open", () => {
    const { unmount } = order({ reputationGain: PROMOTION, stageOpening: { ...OPENING, materialNamesJa: [] }, onOpenShop: vi.fn() });
    expect(within(screen.getByTestId("result-event-row")).queryByRole("button", { name: /お店へ/ })).toBeNull();
    unmount();
    order({ reputationGain: PROMOTION, stageOpening: OPENING, materialUnlockNotice: buildMaterialUnlockNotice(["anchovy"]) });
    expect(within(screen.getByTestId("result-event-row")).queryByRole("button", { name: /お店へ/ })).toBeNull();
  });

  it("no promotion: no event line", () => {
    order();
    expect(screen.queryByTestId("result-event-slot")).toBeNull();
    expect(screen.queryByTestId("result-rank-up")).toBeNull();
  });

  it("a practice round never shows a promotion (it earns no reputation)", () => {
    order({ practice: true, pitzCredit: null, efficiencyCredit: null, reputationGain: PROMOTION, stageOpening: OPENING });
    expect(screen.queryByTestId("result-event-slot")).toBeNull();
  });
});

describe("S1 / S2 / S3 stay menu-development screens; the order result never borrows them", () => {
  it("an order (not free cooking) keeps the order screen even if a discovery outcome or an identification is passed", () => {
    const { container } = order({
      discovery: { kind: "NEW_DISCOVERY", recipeId: "bismarck", targetId: "shipped:bismarck" },
      identifiedAwaiting: { recipeNameJa: "ミートラヴァーズ", chapter: 3, firstTime: true },
    });
    expect(container.querySelector(".result-panel--service")).not.toBeNull();
    for (const cls of ["result-panel--discovery", "result-panel--s2", "result-panel--identified", "result-panel--known"])
      expect(container.querySelector(`.${cls}`)).toBeNull();
    expect(container).not.toHaveTextContent("NEW MENU");
    expect(container).not.toHaveTextContent("判明");
    expect(container).not.toHaveTextContent("新メニューとして開発しました");
  });

  it("S1 (free cooking, NEW_DISCOVERY): the NEW MENU screen, not the order screen", () => {
    const { container } = order({
      freeCook: true,
      onNextOrder: undefined,
      discovery: { kind: "NEW_DISCOVERY", recipeId: "bismarck", targetId: "shipped:bismarck" },
    });
    expect(container.querySelector(".result-panel--discovery")).not.toBeNull();
    expect(container.querySelector(".result-panel--service")).toBeNull();
    expect(container).toHaveTextContent("NEW MENU!");
    expect(screen.queryByRole("button", { name: ORDER_RETRY_PRACTICE_LABEL_JA })).toBeNull();
  });

  it("S2 (free cooking, no match): the trial screen, no score and no order buttons", () => {
    const { container } = order({
      freeCook: true,
      onNextOrder: undefined,
      score: null,
      pitzCredit: null,
      discovery: { kind: "ORIGINAL", blockedTargetIds: [] },
      usedIngredientIds: ["tomato-sauce", "mozzarella"],
      researchLabelJa: "？？？ピザ（たまご）",
      researchRows: { rows: [], toppingOverCap: false, knownIngredientIds: [] },
      onOpenAttemptLog: vi.fn(),
    });
    expect(container.querySelector(".result-panel--s2")).not.toBeNull();
    expect(container.querySelector(".result-panel--service")).toBeNull();
    expect(screen.queryByRole("button", { name: /次の注文へ|同じピザを練習|ほかのピザを練習/ })).toBeNull();
  });

  it("S3 (free cooking, exact match before its stage opens): 判明, not NEW MENU and not the order screen", () => {
    const { container } = order({
      freeCook: true,
      onNextOrder: undefined,
      discovery: { kind: "NEW_DISCOVERY", recipeId: "meat-lovers", targetId: "shipped:meat-lovers" },
      identifiedAwaiting: { recipeNameJa: "ミートラヴァーズ", chapter: 3, firstTime: true },
    });
    expect(container.querySelector(".result-panel--identified")).not.toBeNull();
    expect(container.querySelector(".result-panel--discovery")).toBeNull();
    expect(container.querySelector(".result-panel--service")).toBeNull();
    expect(container).toHaveTextContent("判明");
    expect(container).not.toHaveTextContent("NEW MENU");
  });
});

describe("unchanged on the order result", () => {
  it("chips (評判 / Pitz), the bake badge + cooking time, NEW BEST! only when set", () => {
    const { unmount } = order();
    expect(screen.getByTestId("result-reputation")).toHaveTextContent("評判 +4");
    expect(screen.getByTestId("result-pitz")).toHaveTextContent("+83 Pitz");
    expect(screen.getByTestId("result-cooking-time")).toHaveTextContent("調理時間 0:42");
    expect(screen.queryByText(/NEW BEST!/)).toBeNull();
    unmount();
    order({ justGotNewBest: true });
    expect(screen.getByText(/NEW BEST!/)).toBeInTheDocument();
  });

  it("a material arrival without a promotion keeps its notice and 「お店へ」 (legacy's discovery ladder)", () => {
    const onOpenShop = vi.fn();
    order({ materialUnlockNotice: buildMaterialUnlockNotice(["egg"]), onOpenShop });
    expect(document.querySelector(".material-unlock-notice__message")).toHaveTextContent("新しい材料が入荷：たまご");
    fireEvent.click(screen.getByRole("button", { name: /お店へ/ }));
    expect(onOpenShop).toHaveBeenCalledTimes(1);
  });
});
