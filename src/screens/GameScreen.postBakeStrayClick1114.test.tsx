import "@testing-library/jest-dom/vitest";
import { useReducer, type ComponentProps } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { GameScreen } from "./GameScreen";
import { gameReducer, type GameAction, type GameState } from "../state/gameReducer";
import { atBake } from "../state/testSupport/confirmBakeMatrix";
import { INITIAL_MISSION_STATE } from "../mission/lunchRush";
import { emptySauceMetrics } from "../logic/sauceField";
import { requiredCutCount } from "../logic/cut/evaluation";
import { resolveRequestedSliceCount } from "../logic/cut/types";
import { DOUGH_RADIUS } from "../logic/pizzaCoordinates";

const R = DOUGH_RADIUS;

/**
 * Issue #1114: the CUT step's 「切り終わる」 must not take a click that did not start on it (the 「取り出す！」 click / a second tap
 * landing on the freshly mounted button at the same place). Real clicks (pointerdown on the button first), keyboard clicks (detail 0)
 * and programmatic clicks still work.
 */
function props(state: GameState, dispatch: (a: GameAction) => void): ComponentProps<typeof GameScreen> {
  const noop = () => {};
  return {
    state, mission: INITIAL_MISSION_STATE, missionNow: 0, missionDurationSeconds: 180, missionBestAtStartOfRun: 0, activeCategory: "topping",
    selectedIngredientId: null, bakeProgress: null, referenceModeEnabled: true, referencePizza: null, isReferencePopoverOpen: false,
    isGlobalOverlayOpen: false, sauceMetrics: emptySauceMetrics(), sauceShadowScore: { quantitySimilarity: 0, coverageSimilarity: 0, overall: 0 },
    isDispensingSauce: false, pieceShadowMetrics: [], showDoughShape: true, doughShapeComplete: true,
    onGoHome: noop, onBeginPrepare: noop, onResetPizza: noop, onUndoPlacement: noop,
    onConfirmMakingStep: () => dispatch({ type: "CONFIRM_MAKING_STEP" }),
    onStartBake: noop, onShowHint: noop, onCloseHint: noop, onChangeCategory: noop, onSelectIngredient: noop, onTapPizza: noop, onBakeTick: noop,
    onConfirmBake: noop, onRetrySameRecipe: noop, onBackToPizzaSelect: noop, onMissionServeNext: noop, onMissionSkipOrder: noop, onMissionStart: noop,
    onMissionExitToFree: noop, onMissionCloseIntro: noop, onShowRanking: noop, onReferencePopoverChange: noop, onDispenseProgress: noop,
    onDispenseCommit: noop, onDoughStretchProgress: noop, onDoughStretchCommit: noop, onAddCutLine: noop, onDoughElementChange: noop,
    resolvePhysicalDrop: () => null, onPhysicalDrop: noop,
  } as ComponentProps<typeof GameScreen>;
}
function Harness({ initial }: { initial: GameState }) {
  const [state, dispatch] = useReducer(gameReducer, initial);
  return (
    <>
      <span data-testid="phase">{state.phase}</span>
      <GameScreen {...props(state, dispatch)} />
    </>
  );
}

/** A margherita round at the CUT step with every required line already drawn (the button is enabled). */
function cutReady(): GameState {
  let state = gameReducer(atBake("guided", "margherita"), { type: "CONFIRM_BAKE", value: 70, now: 1 });
  expect(state.phase).toBe("POST_BAKE");
  expect(state.makingStep).toBe("CUT");
  const need = requiredCutCount(resolveRequestedSliceCount(state.cutState.config));
  for (let i = 0; i < need; i += 1) {
    const a = (i / need) * Math.PI;
    state = gameReducer(state, { type: "ADD_CUT_LINE", line: {
      start: { x: 50 - R * Math.cos(a), y: 50 - R * Math.sin(a) },
      end: { x: 50 + R * Math.cos(a), y: 50 + R * Math.sin(a) },
    } });
  }
  return state;
}

const cutButton = () => screen.getByRole("button", { name: /切り終わる/ });
afterEach(cleanup);

describe("Issue #1114: 「切り終わる」 ignores a click that did not start on it", () => {
  it("fixture sanity: the button is enabled and a keyboard / programmatic click (detail 0) confirms", () => {
    const initial = cutReady();
    expect(initial.cutState.lines.length).toBeGreaterThan(0);
    render(<Harness initial={initial} />);
    const btn = cutButton();
    expect(btn).toBeEnabled();
    expect(btn.textContent).not.toContain("→");
    expect(btn.querySelector('[data-ui-icon="arrowRight"][aria-hidden="true"] svg')).not.toBeNull();
    fireEvent.click(btn, { detail: 0 });
    expect(screen.getByTestId("phase")).toHaveTextContent("RESULT");
  });

  it("a stray pointer click (detail 1, no pointerdown on the button) is dropped", () => {
    const initial = cutReady();
    expect(initial.cutState.lines.length).toBeGreaterThan(0);
    render(<Harness initial={initial} />);
    fireEvent.click(cutButton(), { detail: 1 });
    expect(screen.getByTestId("phase")).toHaveTextContent("POST_BAKE");
  });

  it("a cancelled touch cannot authorize a stray click, but the next fresh press works", () => {
    render(<Harness initial={cutReady()} />);
    fireEvent.pointerDown(cutButton(), { pointerType: "touch" });
    fireEvent.pointerCancel(cutButton(), { pointerType: "touch" });
    fireEvent.click(cutButton(), { detail: 1 });
    expect(screen.getByTestId("phase")).toHaveTextContent("POST_BAKE");

    fireEvent.pointerDown(cutButton(), { pointerType: "touch" });
    fireEvent.click(cutButton(), { detail: 1 });
    expect(screen.getByTestId("phase")).toHaveTextContent("RESULT");
  });

  it("a real click (pointerdown on the button, then click) confirms", () => {
    const initial = cutReady();
    expect(initial.cutState.lines.length).toBeGreaterThan(0);
    render(<Harness initial={initial} />);
    fireEvent.pointerDown(cutButton());
    fireEvent.click(cutButton(), { detail: 1 });
    expect(screen.getByTestId("phase")).toHaveTextContent("RESULT");
  });

  it("with no cut drawn the button is disabled and no click confirms", () => {
    const state = gameReducer(atBake("guided", "margherita"), { type: "CONFIRM_BAKE", value: 70, now: 1 });
    render(<Harness initial={state} />);
    expect(cutButton()).toBeDisabled();
    fireEvent.pointerDown(cutButton());
    fireEvent.click(cutButton(), { detail: 1 });
    expect(screen.getByTestId("phase")).toHaveTextContent("POST_BAKE");
  });
});
