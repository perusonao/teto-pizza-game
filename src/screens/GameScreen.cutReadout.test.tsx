import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { GameScreen } from "./GameScreen";
import { gameReducer, type GameState } from "../state/gameReducer";
import { createGuidedInitialState } from "../state/testSupport/guidedRound";
import { withReferenceComposition } from "../state/testSupport/referenceComposition";
import { INITIAL_MISSION_STATE } from "../mission/lunchRush";
import { emptySauceMetrics } from "../logic/sauceField";
import { createIdealDoughShape } from "../logic/doughShape";
import { createDiameterCutLine, createGrooveCutLine } from "../logic/cut/fixtures";

/**
 * Issue #1036: the CUT progress readout must not tell the player 「切り終わったよ！」 when their
 * committed strokes stopped short of the rim (non-through grooves), while still keeping the confirm
 * CTA enabled at `requiredCutCount` so players can never be soft-locked at `cutLimit`.
 */

/** margherita at CUT. Its Reference sauce and pieces are on the pizza: since #320 a Guided pizza that fails on its composition
 *  skips CUT. */
function margheritaAtCut(): GameState {
  let state = createGuidedInitialState();
  state = gameReducer(state, { type: "BEGIN_PREPARE" });
  state = gameReducer(state, { type: "COMMIT_DOUGH_STRETCH", shape: createIdealDoughShape() });
  state = gameReducer(state, { type: "CONFIRM_MAKING_STEP" }); // DOUGH -> SAUCE
  state = gameReducer(state, { type: "CONFIRM_MAKING_STEP" }); // SAUCE -> CHEESE
  state = gameReducer(state, { type: "CONFIRM_MAKING_STEP" }); // CHEESE -> TOPPING
  state = withReferenceComposition(state);
  state = gameReducer(state, { type: "START_BAKE" });
  state = gameReducer(state, { type: "CONFIRM_BAKE", value: 70 });
  return state;
}

function renderCut(state: GameState) {
  return render(
    <GameScreen
      state={state}
      mission={INITIAL_MISSION_STATE}
      missionNow={0}
      missionDurationSeconds={180}
      missionBestAtStartOfRun={0}
      activeCategory="topping"
      selectedIngredientId={null}
      bakeProgress={state.pizza.bakeResult}
      referenceModeEnabled={false}
      referencePizza={null}
      isReferencePopoverOpen={false}
      isGlobalOverlayOpen={false}
      sauceMetrics={emptySauceMetrics()}
      sauceShadowScore={{ quantitySimilarity: 0, coverageSimilarity: 0, overall: 0 }}
      isDispensingSauce={false}
      pieceShadowMetrics={[]}
      showDoughShape
      doughShapeComplete
      onGoHome={() => {}}
      onBeginPrepare={() => {}}
      onResetPizza={() => {}}
      onUndoPlacement={() => {}}
      onConfirmMakingStep={() => {}}
      onStartBake={() => {}}
      onShowHint={() => {}}
      onChangeCategory={() => {}}
      onSelectIngredient={() => {}}
      onTapPizza={() => {}}
      onBakeTick={() => {}}
      onConfirmBake={() => {}}
      onRetrySameRecipe={() => {}}
      onBackToPizzaSelect={() => {}}
      onMissionServeNext={() => {}}
      onMissionSkipOrder={() => {}}
      onMissionStart={() => {}}
      onMissionExitToFree={() => {}}
      onMissionCloseIntro={() => {}}
      onShowRanking={() => {}}
      onReferencePopoverChange={() => {}}
      onDispenseProgress={() => {}}
      onDispenseCommit={() => {}}
      onDoughStretchProgress={() => {}}
      onDoughStretchCommit={() => {}}
      onAddCutLine={() => {}}
      onDoughElementChange={() => {}}
      resolvePhysicalDrop={() => null}
      onPhysicalDrop={() => {}}
    />,
  );
}

afterEach(cleanup);

describe("GameScreen CUT progress readout (#1036)", () => {
  it("shows 「切り終わったよ！」 when all 3 cuts run rim to rim", () => {
    let state = margheritaAtCut();
    for (const angle of [0, 60, 120]) {
      state = gameReducer(state, { type: "ADD_CUT_LINE", line: createDiameterCutLine(angle) });
    }
    const { container } = renderCut(state);
    expect(container.querySelector(".cut-progress-readout")).toHaveTextContent("3 / 3 本・切り終わったよ！");
    expect(screen.getByRole("button", { name: /切り終わる/ })).toBeEnabled();
  });

  it("warns 「端まで切れていないよ」 instead of 「切り終わったよ！」 when 3 strokes stopped short of the rim", () => {
    let state = margheritaAtCut();
    for (const angle of [0, 60, 120]) {
      state = gameReducer(state, { type: "ADD_CUT_LINE", line: createGrooveCutLine(angle, 12) });
    }
    const { container } = renderCut(state);
    const readout = container.querySelector(".cut-progress-readout");
    expect(readout).toHaveTextContent("3 / 3 本・端まで切れていないよ");
    expect(readout).not.toHaveTextContent("切り終わったよ！");
    // Confirm remains enabled to prevent soft-locking when cutLimit is reached.
    expect(screen.getByRole("button", { name: /切り終わる/ })).toBeEnabled();
  });

  it("reminds 「端まで切ろう」 during cutting when a stroke stopped short of the rim", () => {
    let state = margheritaAtCut();
    state = gameReducer(state, { type: "ADD_CUT_LINE", line: createGrooveCutLine(0, 12) });
    const { container } = renderCut(state);
    expect(container.querySelector(".cut-progress-readout")).toHaveTextContent("1 / 3 本・端まで切ろう（あと2本）");
    expect(screen.getByRole("button", { name: /切り終わる/ })).toBeDisabled();
  });
});
