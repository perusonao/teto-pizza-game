import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useReducer, type ComponentProps } from "react";
import { GameScreen, HINT_NO_NEW_JA, hintDisabledReason } from "./GameScreen";
import { gameReducer, type GameAction, type GameState, type MakingStep } from "../state/gameReducer";
import { createGuidedInitialState } from "../state/testSupport/guidedRound";
import { INITIAL_MISSION_STATE } from "../mission/lunchRush";
import { emptySauceMetrics } from "../logic/sauceField";
import { buildHintLine } from "../data/hints";
import { dough2NextDisabledReason } from "../logic/dough2/dough2Readout";
import { dough2ReadoutStore, resetDough2SessionForTests, type Dough2Readout } from "../logic/dough2/dough2Session";
import { buildResultBreakdownSections, cutDeductionReasonJa, type ResultScoringV3 } from "../logic/resultBreakdownSections";
import { ScoreBreakdownPanel } from "../components/ScoreBreakdownPanel";
import type { CutEvaluation } from "../logic/cut/types";
import type { ScoreBreakdown } from "../logic/scoring";

function baseReadout(overrides: Partial<Dough2Readout> = {}): Dough2Readout {
  return {
    active: true,
    square: false,
    size: 0.3,
    roundness: 0.9,
    cornersReached: 0,
    cornerReach: 0,
    coverage: 0.3,
    holeCells: 0,
    offDoughHint: false,
    gathering: false,
    roundnessUp: false,
    holding: false,
    ...overrides,
  };
}

function makeScreenProps(
  state: GameState,
  dispatch: (action: GameAction) => void,
  doughShapeComplete = false,
): ComponentProps<typeof GameScreen> {
  return {
    state,
    mission: INITIAL_MISSION_STATE,
    missionNow: 0,
    missionDurationSeconds: 180,
    missionBestAtStartOfRun: 0,
    activeCategory: "sauce",
    selectedIngredientId: null,
    bakeProgress: null,
    referenceModeEnabled: true,
    referencePizza: null,
    isReferencePopoverOpen: false,
    isGlobalOverlayOpen: false,
    sauceMetrics: emptySauceMetrics(),
    sauceShadowScore: { quantitySimilarity: 0, coverageSimilarity: 0, overall: 0 },
    isDispensingSauce: false,
    pieceShadowMetrics: [],
    showDoughShape: true,
    doughShapeComplete,
    onGoHome: () => {},
    onBeginPrepare: () => {},
    onResetPizza: () => {},
    onUndoPlacement: () => {},
    onConfirmMakingStep: () => {},
    onStartBake: () => {},
    onShowHint: () => dispatch({ type: "SHOW_HINT" }),
    onCloseHint: () => dispatch({ type: "CLOSE_HINT" }),
    onChangeCategory: () => {},
    onSelectIngredient: () => {},
    onTapPizza: () => {},
    onBakeTick: () => {},
    onConfirmBake: () => {},
    onRetrySameRecipe: () => {},
    onBackToPizzaSelect: () => {},
    onMissionServeNext: () => {},
    onMissionSkipOrder: () => {},
    onMissionStart: () => {},
    onMissionExitToFree: () => {},
    onMissionCloseIntro: () => {},
    onShowRanking: () => {},
    onReferencePopoverChange: () => {},
    onDispenseProgress: () => {},
    onDispenseCommit: () => {},
    onDoughStretchProgress: () => {},
    onDoughStretchCommit: () => {},
    onAddCutLine: () => {},
    onDoughElementChange: () => {},
    resolvePhysicalDrop: () => null,
    onPhysicalDrop: () => {},
  };
}

function Harness({ initial, doughShapeComplete = false }: { initial: GameState; doughShapeComplete?: boolean }) {
  const [state, dispatch] = useReducer(gameReducer, initial);
  return <GameScreen {...makeScreenProps(state, dispatch, doughShapeComplete)} />;
}

function orderAt(step: MakingStep, pizza?: Partial<GameState["pizza"]>): GameState {
  const begun = gameReducer(createGuidedInitialState("margherita"), { type: "BEGIN_PREPARE" });
  const state: GameState = { ...begun, makingStep: step, pizza: { ...begun.pizza, ...pizza } };
  return { ...state, hint: buildHintLine(state.recipe, state.pizza, step, false, state.preDiscoveryFreeCookAttempts) };
}

beforeEach(() => resetDough2SessionForTests());
afterEach(() => {
  cleanup();
  resetDough2SessionForTests();
});

describe("Issue #1440 (1): cut deduction reason display", () => {
  const cutEval = (overrides: Partial<CutEvaluation> = {}): CutEvaluation => ({
    requestedSliceCount: 6,
    completedCutCount: 3,
    actualPieceCount: 6,
    pieceAreas: [],
    countCorrectness: 1,
    completeness: 1,
    centerAccuracy: 1,
    uniformity: 1,
    cutScore: 100,
    ...overrides,
  });

  const v3 = (cut: ResultScoringV3["cut"]): ResultScoringV3 => ({
    available: true,
    weightProfile: "STANDARD",
    axisPoints: { dough: 14, sauce: 22, count: 20, layout: 18, bake: 20 },
    cut,
  });

  const score: ScoreBreakdown = {
    total: 88,
    stars: 4,
    matchScore: 100,
    ingredientScore: 100,
    placementScore: 90,
    bakeScore: 100,
  };

  it("returns null when there is no cut deduction (0 points or unapplied)", () => {
    expect(cutDeductionReasonJa(cutEval(), v3({ applied: true, points: 0, breakdown: { uniformity: 0, completeness: 0, countCorrectness: 0, centerAccuracy: 0 } }))).toBeNull();
    expect(cutDeductionReasonJa(cutEval(), v3({ applied: false, points: 0 }))).toBeNull();
  });

  it("formats top 1-2 deduction causes from scoringV3.cut.breakdown and renders them in ScoreBreakdownPanel", () => {
    const scoringV3 = v3({
      applied: true,
      points: 6,
      breakdown: { uniformity: 3.5, completeness: 1.5, countCorrectness: 0, centerAccuracy: 0.2 },
    });
    const sections = buildResultBreakdownSections({ score, sauceScore: 88, scoringV3, cutEvaluation: cutEval({ uniformity: 0.4, completeness: 0.5 }) });
    const total = sections.find((s) => s.id === "total")!;
    const cut = sections.find((s) => s.id === "cut")!;
    const cutBar = total.bars!.find((b) => b.key === "cutDeduction")!;
    expect(cutBar.reasonJa).toBe("減点理由：大きさがばらばら・端まで切れていない");
    expect(cut.notesJa).toContain("減点理由：大きさがばらばら・端まで切れていない");

    render(<ScoreBreakdownPanel bars={total.bars!} />);
    expect(screen.getByTestId("cut-deduction-reason")).toHaveTextContent("減点理由：大きさがばらばら・端まで切れていない");
  });

  it("falls back to cutEvaluation signals when breakdown is omitted", () => {
    const reason = cutDeductionReasonJa(cutEval({ actualPieceCount: 4, countCorrectness: 0.6 }), v3({ applied: true, points: 2 }));
    expect(reason).toBe("減点理由：目標の枚数とちがう");
  });
});

describe("Issue #1440 (2): hint disabled reason display", () => {
  it("shows 「表示済み」 on the hint button immediately after pressing ヒント once", () => {
    render(<Harness initial={orderAt("SAUCE")} doughShapeComplete />);
    const btn = screen.getByRole("button", { name: "ヒント" });
    expect(screen.queryByTestId("hint-disabled-reason")).toBeNull();

    fireEvent.click(btn);
    expect(btn).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByTestId("hint-disabled-reason")).toHaveTextContent("表示済み");

    fireEvent.click(btn);
    expect(screen.getByTestId("hint-no-new-note")).toHaveTextContent("ヒント表示済み");
    expect(screen.getByTestId("hint-no-new-note")).toHaveTextContent(HINT_NO_NEW_JA);
  });

  it("shows 「工程完了」 on the hint button when the step's required items are already satisfied", () => {
    const doneSauce = orderAt("SAUCE", { sauceIds: ["tomato-sauce"] });
    expect(hintDisabledReason(doneSauce, false, false)?.kind).toBe("STEP_DONE");
    render(<Harness initial={doneSauce} doughShapeComplete />);
    expect(screen.getByTestId("hint-disabled-reason")).toHaveTextContent("工程完了");
  });
});

describe("Issue #1440 (3): dough Next disabled reason display", () => {
  it("computes specific reasons for round and square dough when incomplete, and null when complete", () => {
    expect(dough2NextDisabledReason(baseReadout({ size: 0.3 }), false)).toContain("大きさが足りない");
    expect(dough2NextDisabledReason(baseReadout({ size: 0.72 }), false)).toContain("あともう少しリングまで");
    expect(dough2NextDisabledReason(baseReadout({ size: 0.9 }), true)).toBeNull();

    expect(dough2NextDisabledReason(baseReadout({ square: true, size: 0.4, cornersReached: 0 }), false)).toContain("押し広げる");
    expect(dough2NextDisabledReason(baseReadout({ square: true, size: 0.75, cornersReached: 2 }), false)).toContain("四すみがあと2か所足りない");
    expect(dough2NextDisabledReason(baseReadout({ square: true, size: 0.85, cornersReached: 4, coverage: 0.75 }), false)).toContain("すき間");
    expect(dough2NextDisabledReason(baseReadout({ square: true, size: 0.95, cornersReached: 4, coverage: 0.95 }), true)).toBeNull();
  });

  it("renders dough-next-disabled-reason in DOUGH when 次へ is disabled, and hides it once ready", () => {
    dough2ReadoutStore.set(baseReadout({ size: 0.3 }));
    const { rerender } = render(<GameScreen {...makeScreenProps(orderAt("DOUGH"), () => {}, false)} />);
    expect(screen.getByRole("button", { name: /次へ/ })).toBeDisabled();
    expect(screen.getByTestId("dough-next-disabled-reason")).toHaveTextContent("大きさが足りない");

    rerender(<GameScreen {...makeScreenProps(orderAt("DOUGH"), () => {}, true)} />);
    expect(screen.getByRole("button", { name: /次へ/ })).toBeEnabled();
    expect(screen.queryByTestId("dough-next-disabled-reason")).toBeNull();
  });
});
