import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { ResultPanel } from "./ResultPanel";
import { RESEARCH_UX_COPY } from "./researchUxCopy";
import { buildMaterialUnlockNotice } from "../state/materialEntitlement";
import type { ScoreBreakdown } from "../logic/scoring";
import type { PitzCredit } from "../logic/pitzReward";
import type { CookingEfficiencyCredit } from "../logic/efficiency";
import type { ResearchResultRow } from "../logic/discovery/researchResultRows";
import type { StageOpeningView } from "../logic/progression/shopStageView";

/**
 * Issue #956: ALREADY_DISCOVERED (既知) and freeCook FAILED (失敗) result screen hierarchy,
 * ScoreBreakdownPanel + modal wiring without duplicating 「総合」, S2-aligned findings frame,
 * 1-row chips, 2-row bottom CTA bar, wording preservation, and non-freeCook FAILED isolation.
 */

afterEach(cleanup);

const SCORE: ScoreBreakdown = {
  matchScore: 84,
  ingredientScore: 90,
  placementScore: 76,
  bakeScore: 82,
  total: 81,
  stars: 4,
};

const PITZ: PitzCredit = {
  baseReward: 100,
  multiplier: 0.85,
  earnedPitz: 85,
  discoveryBonusPitz: 0,
  balanceBefore: 100,
  balanceAfter: 185,
};

const EFFICIENCY: CookingEfficiencyCredit = {
  tier: "GOOD",
  bonusRate: 0.06,
  bonusPitz: 6,
  cookingTimeMs: 36_000,
};

const RESEARCH_ROWS: readonly ResearchResultRow[] = [
  { ingredientId: "tomato-sauce", category: "sauce", verdict: "POSITIVE" },
  { ingredientId: "mozzarella", category: "cheese", verdict: "POSITIVE" },
  { ingredientId: "basil", category: "topping", verdict: "NEGATIVE" },
];

const STAGE_OPENING: StageOpeningView = {
  newRecipeCount: 5,
  waitingRecipeCount: 0,
  waitingArrivalReputations: [],
  materialNamesJa: ["アンチョビ", "ツナ"],
  enteredRecipeNamesJa: ["ミートラヴァーズ"],
};

function renderKnown(overrides: Partial<Parameters<typeof ResultPanel>[0]> = {}) {
  const callbacks = {
    onRetrySameRecipe: vi.fn(),
    onBackToPizzaSelect: vi.fn(),
    onOpenDex: vi.fn(),
    onOpenShop: vi.fn(),
    onShowHint: vi.fn(),
  };
  const utils = render(
    <ResultPanel
      completion={{ status: "PASS" }}
      score={SCORE}
      bakeState="perfect"
      bakeLevel5="just"
      sauceScore={78}
      headingJa="いいできばえだね！"
      recipeNameJa="マルゲリータ"
      justDiscovered={false}
      justGotNewBest={false}
      freeCook
      discovery={{ kind: "ALREADY_DISCOVERED", recipeId: "margherita", targetId: "shipped:margherita" }}
      pitzCredit={PITZ}
      efficiencyCredit={EFFICIENCY}
      stepTimingRows={[
        { step: "DOUGH", elapsedMs: 6_000 },
        { step: "SAUCE", elapsedMs: 10_000 },
        { step: "TOPPING", elapsedMs: 20_000 },
      ]}
      reputationGain={{ gained: 2, before: 10, after: 12, chapterBefore: 1, chapterAfter: 1, nextFloor: 40 }}
      researchPointGain={{ earned: 1, stage: 1, balanceAfter: 5 }}
      {...callbacks}
      {...overrides}
    />,
  );
  return { ...utils, ...callbacks };
}

function renderFailed(overrides: Partial<Parameters<typeof ResultPanel>[0]> = {}) {
  const callbacks = {
    onRetrySameRecipe: vi.fn(),
    onBackToPizzaSelect: vi.fn(),
    onShowHint: vi.fn(),
    onOpenAttemptLog: vi.fn(),
  };
  const utils = render(
    <ResultPanel
      completion={{ status: "FAILED", reason: "UNDERBAKED", failures: [{ reason: "UNDERBAKED" }] }}
      score={null}
      bakeState="raw"
      bakeLevel5="raw"
      sauceScore={null}
      headingJa="x"
      recipeNameJa="ROUND-SENTINEL"
      justDiscovered={false}
      justGotNewBest={false}
      pitzCredit={null}
      freeCook
      discovery={null}
      usedIngredientIds={["tomato-sauce", "mozzarella", "basil"]}
      researchLabelJa="？？？ピザ（たまご）"
      researchRows={{ rows: RESEARCH_ROWS, toppingOverCap: false }}
      researchPointGain={{ earned: 1, stage: 1, balanceAfter: 4 }}
      {...callbacks}
      {...overrides}
    />,
  );
  return { ...utils, ...callbacks };
}

describe("Issue #956: ALREADY_DISCOVERED (既知) result screen", () => {
  it("renders known heading -> ★/score -> 1-row chips -> near-miss (slot #6) -> ScoreBreakdownPanel -> 2-row CTAs in order", () => {
    const { container } = renderKnown({
      justGotNewBest: true,
      nearMiss: { kind: "ADD_ONE", textJa: "あと1種類たすと新しいピザになりそう！" },
    });
    const panel = container.querySelector(".result-panel--known") as HTMLElement;
    expect(panel).not.toBeNull();
    expect(container.querySelector(".result-panel--discovery")).toBeNull();
    expect(container.querySelector(".dex-registration-row")).toBeNull();

    const selectors = [
      "[data-testid='result-known']",
      ".result-panel__headline--discovery",
      "[data-testid='result-chips']",
      ".result-near-miss",
      "[data-testid='score-breakdown-panel']",
      ".result-panel__actions",
    ];
    const all = Array.from(panel.querySelectorAll("*"));
    const positions = selectors.map((sel) => all.indexOf(panel.querySelector(sel)!));
    expect(positions.every((i) => i >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);

    const header = screen.getByTestId("result-known");
    expect(header).toHaveTextContent("📖 マルゲリータができた！（メニューにあります）");
    expect(header).toHaveTextContent("🌟 NEW BEST!");

    // No Teto heading, no bake badge, no inline <details>
    expect(screen.queryByText("いいできばえだね！")).toBeNull();
    expect(panel.querySelector(".result-panel__bake-badge")).toBeNull();
    expect(panel.querySelector("details")).toBeNull();
  });

  it("unifies Pitz / 評判 / 研究 into one chip row and opens ScoreBreakdownModal without duplicating 総合", async () => {
    renderKnown({ quantityNoteJa: "モッツァレラがお手本より多め（4個／お手本3個）" });
    const chips = screen.getByTestId("result-chips");
    expect([...chips.children].map((c) => c.getAttribute("data-testid"))).toEqual([
      "result-pitz",
      "result-reputation",
      "result-research-points",
    ]);
    expect(screen.getByTestId("result-pitz")).toHaveTextContent("+91 Pitz");
    expect(screen.getByTestId("result-reputation")).toHaveTextContent("評判 +2");
    expect(screen.getByTestId("result-research-points")).toHaveTextContent("研究 +1");

    const panel = screen.getByTestId("score-breakdown-panel");
    expect(within(panel).getByTestId("score-breakdown-value-sauce")).toHaveTextContent("78");
    expect(within(panel).getByTestId("score-breakdown-panel-notes")).toHaveTextContent("モッツァレラがお手本より多め");

    const detailsBtn = screen.getByTestId("score-breakdown-panel-details-btn");
    fireEvent.click(detailsBtn);
    const dialog = screen.getByRole("dialog", { name: "点数の内訳" });
    expect(dialog.querySelector('[data-breakdown-section="total"]')).toBeNull();
    const reward = dialog.querySelector('[data-breakdown-section="reward"]') as HTMLElement;
    expect(reward).toHaveTextContent("基本報酬");
    expect(reward).toHaveTextContent("調理時間");
    expect(within(reward).getByTestId("pitz-row-reputation")).toHaveTextContent("+2（10 → 12）");
    expect(within(reward).getByTestId("pitz-row-research-points")).toHaveTextContent("+1（所持 5）");

    fireEvent.click(within(dialog).getByRole("button", { name: "閉じる" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await Promise.resolve();
    expect(detailsBtn).toHaveFocus();
  });

  it("wires the shared §3.5 event slot (promotion > material unlock) and keeps 2-row CTAs", () => {
    const { onRetrySameRecipe, onBackToPizzaSelect, unmount } = renderKnown({
      reputationGain: { gained: 3, before: 38, after: 41, chapterBefore: 1, chapterAfter: 2, nextFloor: 110 },
      stageOpening: STAGE_OPENING,
      menuEntries: { recipeIds: ["meat-lovers" as never], bonusPitz: 50, reputation: 3 },
      materialUnlockNotice: buildMaterialUnlockNotice(["anchovy", "tuna"]),
    });
    const slot = screen.getByTestId("result-event-slot");
    expect(slot).toHaveTextContent("一人前（小さな店）に昇格！");
    fireEvent.click(slot);
    expect(screen.getByRole("dialog", { name: "点数の内訳" }).querySelector('[data-breakdown-section="shop"]')).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "もう一度試す" }));
    fireEvent.click(screen.getByRole("button", { name: "レシピを選んで作る" }));
    expect(onRetrySameRecipe).toHaveBeenCalledTimes(1);
    expect(onBackToPizzaSelect).toHaveBeenCalledTimes(1);
    unmount();

    const mat = renderKnown({
      reputationGain: null,
      materialUnlockNotice: buildMaterialUnlockNotice(["anchovy", "tuna"]),
    });
    const matSlot = screen.getByTestId("result-event-slot");
    expect(matSlot).toHaveTextContent("新しい材料が入荷：アンチョビ・ツナ");
    fireEvent.click(matSlot);
    expect(mat.onOpenShop).toHaveBeenCalledTimes(1);
  });
});

describe("Issue #956: freeCook FAILED (失敗) S2-aligned layout", () => {
  it("Research FAILED: renders 1-line header + reason -> findings frame (+ kept note) -> hint -> chips -> +0 Pitz -> 2-row CTAs", () => {
    const { container, onRetrySameRecipe, onOpenAttemptLog, onBackToPizzaSelect } = renderFailed();
    const panel = container.querySelector(".result-panel--failed.result-panel--failed-free") as HTMLElement;
    expect(panel).not.toBeNull();

    const selectors = [
      ".result-failed-header",
      ".result-panel__failed-reason",
      "[data-testid='result-findings-panel']",
      ".result-near-miss",
      "[data-testid='result-chips']",
      ".pitz-credit-summary--failed",
      ".result-panel__actions",
    ];
    const all = Array.from(panel.querySelectorAll("*"));
    const positions = selectors.map((sel) => all.indexOf(panel.querySelector(sel)!));
    expect(positions.every((i) => i >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);

    // Exact copy preserved (§3.4: 文言は変えない)
    expect(panel.querySelector(".result-panel__heading--failed")).toHaveTextContent("失敗");
    expect(panel.querySelector("[data-research-context]")).toHaveTextContent("研究中 ？？？ピザ（たまご）");
    expect(panel.querySelector(".result-panel__failed-reason")).toHaveTextContent("生焼けで提供できません");
    expect(screen.getByTestId("research-failed-kept")).toHaveTextContent(RESEARCH_UX_COPY.failedKept);
    expect(screen.getByTestId("result-research-points")).toHaveTextContent("研究 +1");
    expect(panel.querySelector(".result-chips .result-panel__bake-badge")).toHaveTextContent("焼き加減: 生焼け");
    expect(panel.querySelector(".pitz-credit-summary--failed")).toHaveTextContent("今回の獲得 +0 Pitz");
    expect(panel.querySelector(".pitz-credit-summary--failed")).toHaveTextContent(
      "今回は料理として成立しなかったため、提供できませんでした。",
    );

    // 2-row bottom CTA bar matching S2
    const secondaryRow = panel.querySelector(".result-panel__secondary-row") as HTMLElement;
    expect(secondaryRow).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "もう一度試す" }));
    fireEvent.click(within(secondaryRow).getByRole("button", { name: /試作ノート/ }));
    fireEvent.click(within(secondaryRow).getByRole("button", { name: "レシピを選んで作る" }));
    expect(onRetrySameRecipe).toHaveBeenCalledTimes(1);
    expect(onOpenAttemptLog).toHaveBeenCalledTimes(1);
    expect(onBackToPizzaSelect).toHaveBeenCalledTimes(1);
  });

  it("Targetless FAILED: omits research findings frame & Notebook button while keeping S2-aligned chips and 2-row CTAs", () => {
    const { container } = renderFailed({ researchLabelJa: null, researchRows: null });
    const panel = container.querySelector(".result-panel--failed.result-panel--failed-free") as HTMLElement;
    expect(panel).not.toBeNull();
    expect(screen.queryByTestId("result-findings-panel")).toBeNull();
    expect(screen.queryByTestId("research-failed-kept")).toBeNull();
    expect(screen.queryByRole("button", { name: /試作ノート/ })).toBeNull();
    expect(screen.getByRole("button", { name: /ヒントを見る/ })).toBeInTheDocument();
    expect(screen.getByTestId("result-research-points")).toHaveTextContent("研究 +1");
    expect(panel.querySelector(".result-panel__secondary-row")).toBeNull();
  });

  it("Non-freeCook FAILED (Guided / Order) stays untouched", () => {
    const onNextOrder = vi.fn();
    const { container } = renderFailed({
      freeCook: false,
      researchLabelJa: null,
      researchRows: null,
      researchPointGain: null,
      onNextOrder,
    });
    expect(container.querySelector(".result-panel--failed")).not.toBeNull();
    expect(container.querySelector(".result-panel--failed-free")).toBeNull();
    expect(screen.queryByRole("button", { name: /ヒントを見る/ })).toBeNull();
    expect(screen.getByRole("button", { name: /次の注文へ/ })).toBeInTheDocument();
  });
});
