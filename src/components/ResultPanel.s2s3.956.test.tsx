import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { ResultPanel, RESEARCH_ORIGINAL_LEAD_COPY } from "./ResultPanel";
import { RESEARCH_UX_COPY } from "./researchUxCopy";
import { TARGETLESS_ORIGINAL_NOTE } from "../state/originalResultCopy";
import type { ScoreBreakdown } from "../logic/scoring";
import type { PitzCredit } from "../logic/pitzReward";
import type { CookingEfficiencyCredit } from "../logic/efficiency";
import type { DiscoveryOutcome } from "../logic/discovery/matcher";
import type { ResearchResultRow } from "../logic/discovery/researchResultRows";

/**
 * Issue #956 PR-3: S2 (unmatched / ORIGINAL) and S3 (identifiedAwaiting) result screen hierarchy,
 * findings panel frame, O-6 「？」 help popover, 2-row bottom CTA bar, O-5 shortened S3 copy,
 * ScoreBreakdownPanel + modal wiring on S3, and scope isolation (ALREADY_DISCOVERED / FAILED untouched).
 */

afterEach(cleanup);

const SCORE: ScoreBreakdown = {
  matchScore: 80,
  ingredientScore: 90,
  placementScore: 70,
  bakeScore: 60,
  total: 75,
  stars: 3,
};

const PITZ: PitzCredit = {
  baseReward: 100,
  multiplier: 0.83,
  earnedPitz: 83,
  discoveryBonusPitz: 0,
  balanceBefore: 50,
  balanceAfter: 133,
};

const EFFICIENCY: CookingEfficiencyCredit = {
  tier: "GOOD",
  bonusRate: 0.06,
  bonusPitz: 6,
  cookingTimeMs: 42_000,
};

const RESEARCH_ROWS: readonly ResearchResultRow[] = [
  { ingredientId: "tomato-sauce", category: "sauce", verdict: "POSITIVE" },
  { ingredientId: "mozzarella", category: "cheese", verdict: "POSITIVE" },
  { ingredientId: "basil", category: "topping", verdict: "NEGATIVE" },
];

function renderS2(overrides: Partial<Parameters<typeof ResultPanel>[0]> = {}) {
  const callbacks = {
    onRetrySameRecipe: vi.fn(),
    onBackToPizzaSelect: vi.fn(),
    onShowHint: vi.fn(),
    onOpenAttemptLog: vi.fn(),
  };
  const utils = render(
    <ResultPanel
      completion={{ status: "PASS" }}
      score={null}
      bakeState="perfect"
      bakeLevel5="just"
      sauceScore={null}
      headingJa="x"
      recipeNameJa="ROUND-SENTINEL"
      justDiscovered={false}
      justGotNewBest={false}
      pitzCredit={null}
      freeCook
      discovery={{ kind: "ORIGINAL", blockedTargetIds: [] }}
      usedIngredientIds={["tomato-sauce", "mozzarella", "basil", "egg"]}
      researchLabelJa="？？？ピザ（たまご）"
      researchRows={{ rows: RESEARCH_ROWS, toppingOverCap: false, knownIngredientIds: ["egg"] }}
      researchPointGain={{ earned: 1, stage: 1, balanceAfter: 3 }}
      {...callbacks}
      {...overrides}
    />,
  );
  return { ...utils, ...callbacks };
}

function renderS3(overrides: Partial<Parameters<typeof ResultPanel>[0]> = {}) {
  const callbacks = {
    onRetrySameRecipe: vi.fn(),
    onBackToPizzaSelect: vi.fn(),
    onOpenDex: vi.fn(),
    onOpenShop: vi.fn(),
  };
  const utils = render(
    <ResultPanel
      completion={{ status: "PASS" }}
      score={SCORE}
      bakeState="perfect"
      bakeLevel5="just"
      sauceScore={72}
      headingJa="いいできばえだね！"
      recipeNameJa="ミートラヴァーズ"
      justDiscovered={false}
      justGotNewBest={false}
      freeCook
      discovery={{ kind: "NEW_DISCOVERY", recipeId: "meat-lovers", targetId: "shipped:meat-lovers" }}
      identifiedAwaiting={{ recipeNameJa: "ミートラヴァーズ", chapter: 2, firstTime: true }}
      pitzCredit={PITZ}
      efficiencyCredit={EFFICIENCY}
      stepTimingRows={[
        { step: "DOUGH", elapsedMs: 8_000 },
        { step: "SAUCE", elapsedMs: 12_000 },
        { step: "TOPPING", elapsedMs: 22_000 },
      ]}
      researchPointGain={{ earned: 2, stage: 2, balanceAfter: 4 }}
      {...callbacks}
      {...overrides}
    />,
  );
  return { ...utils, ...callbacks };
}

describe("Issue #956 PR-3: S2 (未発見・試作の結果)", () => {
  it("renders 1-line header -> lead -> findings frame -> shortcut -> chips -> 2-row CTAs in order", () => {
    const { container } = renderS2();
    const panel = container.querySelector(".result-panel--s2") as HTMLElement;
    expect(panel).not.toBeNull();

    const selectors = [
      ".result-s2-header",
      ".original-pizza__lead",
      "[data-testid='result-findings-panel']",
      ".result-near-miss",
      "[data-testid='result-chips']",
      ".result-panel__actions",
    ];
    const all = Array.from(panel.querySelectorAll("*"));
    const positions = selectors.map((sel) => all.indexOf(panel.querySelector(sel)!));
    expect(positions.every((i) => i >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);

    expect(panel.querySelector(".result-s2-header")).toHaveTextContent("試作の結果");
    expect(panel.querySelector("[data-research-context]")).toHaveTextContent("研究中 ？？？ピザ（たまご）");
    expect(panel.querySelector(".original-pizza__lead")).toHaveTextContent(RESEARCH_ORIGINAL_LEAD_COPY);
    expect(panel.querySelector("[data-testid='score-breakdown-panel']")).toBeNull();
  });

  it("places research rows and compact used list inside the shared findings frame while keeping known ✓ outside research-rows", () => {
    renderS2();
    const frame = screen.getByTestId("result-findings-panel");
    expect(within(frame).getByText(/研究で分かったこと/)).toBeInTheDocument();
    const rows = within(frame).getByTestId("research-rows");
    const positiveChip = within(rows).getByLabelText("トマトソース、研究中ピザの材料");
    const negativeChip = within(rows).getByLabelText("バジル、研究中ピザの材料ではない");
    expect(positiveChip).toHaveTextContent("トマトソース");
    expect(positiveChip.querySelector('.research-rows__mark [data-ui-icon="circle"]')).not.toBeNull();
    expect(negativeChip).toHaveTextContent("バジル");
    expect(negativeChip.querySelector('.research-rows__mark [data-ui-icon="cross"]')).not.toBeNull();
    expect(rows.textContent).not.toMatch(/[○×]/);
    expect(rows.textContent).not.toContain("たまご");

    const used = within(frame).getByRole("list", { name: "使った材料" });
    expect(used).toHaveTextContent("たまご");
    expect(used.querySelector('[data-known-mark] [data-ui-icon="check"]')).not.toBeNull();
  });

  it("O-6: hides the explanation note until 「？」 is tapped and closes it on second tap or Escape", () => {
    renderS2();
    expect(screen.queryByTestId("original-help-popover")).toBeNull();
    expect(screen.queryByText(RESEARCH_UX_COPY.resultNote)).toBeNull();

    const btn = screen.getByTestId("original-help-btn");
    expect(btn).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(btn);
    expect(btn).toHaveAttribute("aria-expanded", "true");
    const popover = screen.getByTestId("original-help-popover");
    expect(popover).toHaveTextContent(RESEARCH_UX_COPY.resultNote);
    expect(popover).toHaveTextContent("所持 3");

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByTestId("original-help-popover")).toBeNull();
    expect(btn).toHaveAttribute("aria-expanded", "false");
  });

  it("targetless S2 renders used ingredients inside the findings frame and shows TARGETLESS_ORIGINAL_NOTE in 「？」 popover", () => {
    renderS2({ researchLabelJa: null, researchRows: null, usedIngredientIds: ["tomato-sauce", "basil"] });
    const frame = screen.getByTestId("result-findings-panel");
    expect(within(frame).getByText(/使った材料/)).toBeInTheDocument();
    expect(screen.queryByTestId("research-rows")).toBeNull();
    expect(within(frame).getByRole("list", { name: "使った材料" })).toHaveTextContent("トマトソース");
    expect(screen.queryByRole("button", { name: /試作ノート/ })).toBeNull();

    fireEvent.click(screen.getByTestId("original-help-btn"));
    expect(screen.getByTestId("original-help-popover")).toHaveTextContent(TARGETLESS_ORIGINAL_NOTE);
  });

  it("reduces Research bottom CTAs from 3 rows to 2 rows (もう一度試す + [試作ノート | レシピを選んで作る])", () => {
    const { onRetrySameRecipe, onOpenAttemptLog, onBackToPizzaSelect } = renderS2();
    const secondaryRow = document.querySelector(".result-panel__secondary-row") as HTMLElement;
    expect(secondaryRow).not.toBeNull();
    expect(within(secondaryRow).getByRole("button", { name: /試作ノート/ })).toBeInTheDocument();
    expect(within(secondaryRow).getByRole("button", { name: "レシピを選んで作る" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "もう一度試す" }));
    fireEvent.click(screen.getByRole("button", { name: /試作ノート/ }));
    fireEvent.click(screen.getByRole("button", { name: "レシピを選んで作る" }));
    expect(onRetrySameRecipe).toHaveBeenCalledTimes(1);
    expect(onOpenAttemptLog).toHaveBeenCalledTimes(1);
    expect(onBackToPizzaSelect).toHaveBeenCalledTimes(1);
  });

  it("preserves Anti-Oracle byte-identity across ORDINARY / AMBIGUOUS / INCOMPLETE_MATCH", () => {
    const outcomes: DiscoveryOutcome[] = [
      { kind: "ORIGINAL", blockedTargetIds: [] },
      { kind: "AMBIGUOUS", targetIds: ["shipped:a", "shipped:b"] },
      { kind: "INCOMPLETE_MATCH", recipeId: "bismarck", targetId: "shipped:bismarck" },
    ];
    const htmls = outcomes.map((discovery) => {
      const { container, unmount } = renderS2({ discovery });
      const html = container.innerHTML;
      unmount();
      return html;
    });
    expect(htmls[1]).toBe(htmls[0]);
    expect(htmls[2]).toBe(htmls[0]);
  });
});

describe("Issue #956 PR-3: S3 (判明・identifiedAwaiting)", () => {
  it("renders calm heading + O-5 short body -> ★/score -> chips -> ScoreBreakdownPanel -> 2-row CTAs without NEW MENU celebration", () => {
    const { container } = renderS3();
    const panel = container.querySelector(".result-panel--identified") as HTMLElement;
    expect(panel).not.toBeNull();
    expect(container.querySelector(".result-panel--discovery")).toBeNull();
    expect(container.querySelector(".discovered-banner--new-pizza")).toBeNull();

    const selectors = [
      "[data-testid='result-identified']",
      ".result-panel__headline--discovery",
      "[data-testid='result-chips']",
      "[data-testid='score-breakdown-panel']",
      ".result-panel__actions",
    ];
    const all = Array.from(panel.querySelectorAll("*"));
    const positions = selectors.map((sel) => all.indexOf(panel.querySelector(sel)!));
    expect(positions.every((i) => i >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);

    const header = screen.getByTestId("result-identified");
    expect(header).toHaveTextContent("ミートラヴァーズのレシピが判明した！");
    expect(header).toHaveTextContent("小さな店になったらメニューに載せよう！");
    expect(header.textContent).not.toContain("仕込みも設備も");

    // No Teto heading, no bake badge, no inline <details>
    expect(screen.queryByText("いいできばえだね！")).toBeNull();
    expect(panel.querySelector(".result-panel__bake-badge")).toBeNull();
    expect(panel.querySelector("details")).toBeNull();
  });

  it("shows Pitz (only when > 0) and 研究 chips, wires ScoreBreakdownPanel + modal without duplicating 総合", async () => {
    const { unmount } = renderS3();
    expect(screen.getByTestId("result-pitz")).toHaveTextContent("+89 Pitz");
    expect(screen.getByTestId("result-research-points")).toHaveTextContent("研究 +2");

    const detailsBtn = screen.getByTestId("score-breakdown-panel-details-btn");
    fireEvent.click(detailsBtn);
    const dialog = screen.getByRole("dialog", { name: "点数の内訳" });
    expect(dialog.querySelector('[data-breakdown-section="total"]')).toBeNull();
    expect(within(dialog).getByTestId("pitz-row-research-points")).toHaveTextContent("+2（所持 4）");

    fireEvent.click(within(dialog).getByRole("button", { name: "閉じる" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await Promise.resolve();
    expect(detailsBtn).toHaveFocus();
    unmount();

    // When earned Pitz is 0, Pitz chip is omitted ("入るものだけ")
    renderS3({ pitzCredit: { ...PITZ, earnedPitz: 0 }, efficiencyCredit: null });
    expect(screen.queryByTestId("result-pitz")).toBeNull();
    expect(screen.getByTestId("result-research-points")).toHaveTextContent("研究 +2");
  });

  it("uses 図鑑を見る primary on first time and レシピを選んで作る primary on repeat, with もう一度試す secondary", () => {
    const first = renderS3();
    const p1 = document.querySelector(".result-panel__actions .cta-button--primary") as HTMLButtonElement;
    const s1 = document.querySelector(".result-panel__actions .cta-button--secondary") as HTMLButtonElement;
    expect(p1).toHaveTextContent("図鑑を見る");
    expect(s1).toHaveTextContent("もう一度試す");
    fireEvent.click(p1);
    fireEvent.click(s1);
    expect(first.onOpenDex).toHaveBeenCalledTimes(1);
    expect(first.onRetrySameRecipe).toHaveBeenCalledTimes(1);
    first.unmount();

    const repeat = renderS3({
      identifiedAwaiting: { recipeNameJa: "ミートラヴァーズ", chapter: 2, firstTime: false },
      discovery: { kind: "ALREADY_DISCOVERED", recipeId: "meat-lovers", targetId: "shipped:meat-lovers" },
    });
    expect(screen.getByTestId("result-identified")).toHaveTextContent("ミートラヴァーズができた！（レシピ判明ずみ）");
    const p2 = document.querySelector(".result-panel__actions .cta-button--primary") as HTMLButtonElement;
    const s2 = document.querySelector(".result-panel__actions .cta-button--secondary") as HTMLButtonElement;
    expect(p2).toHaveTextContent("レシピを選んで作る");
    expect(s2).toHaveTextContent("もう一度試す");
    fireEvent.click(p2);
    expect(repeat.onBackToPizzaSelect).toHaveBeenCalledTimes(1);
  });

  it("routes ALREADY_DISCOVERED to .result-panel--known and FAILED to .result-panel--failed-free without leaking S3/S2 classes", () => {
    const known = renderS3({
      identifiedAwaiting: null,
      discovery: { kind: "ALREADY_DISCOVERED", recipeId: "bismarck", targetId: "shipped:bismarck" },
    });
    expect(screen.getByTestId("score-breakdown-panel")).toBeInTheDocument();
    expect(known.container.querySelector(".result-panel--known")).not.toBeNull();
    expect(known.container.querySelector(".result-panel--identified")).toBeNull();
    known.unmount();

    const failed = renderS2({
      completion: { status: "FAILED", reason: "UNDERBAKED", failures: [{ reason: "UNDERBAKED" }] },
      bakeState: "raw",
    });
    expect(failed.container.querySelector(".result-panel--failed")).not.toBeNull();
    expect(failed.container.querySelector(".result-panel--failed-free")).not.toBeNull();
    expect(failed.container.querySelector(".result-panel--s2")).toBeNull();
  });
});
