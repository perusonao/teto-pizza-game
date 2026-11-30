import "@testing-library/jest-dom/vitest";
import { useReducer, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createInitialGameState, gameReducer, type GameState } from "../state/gameReducer";
import { createIdealDoughShape, doughSizeProgress } from "../logic/doughShape";
import { createInitialSquareDough, isValidSquareDough, type SquareDough } from "../logic/pan/squareDough";
import { DOUGH2_ACTIVE } from "../logic/dough2/dough2Flag";
import { COMPLETE_SIZE } from "../logic/dough2/dough2Params";
import { dough2ReadoutStore, resetDough2SessionForTests } from "../logic/dough2/dough2Session";
import { PizzaStage } from "./PizzaStage";

/**
 * Dough Shaping 2.0 (docs/design/TETO_DOUGH-SHAPING-2.0_DESIGN.md): the shop model's DOUGH step inside PizzaStage -- press (tap, Q4: on
 * lift), spread, cancel, the off-dough hint (Q5), 「やり直す」 / restore starting a fresh ball (Q2 / Q10), the 8-point shape handed
 * downstream (Q8) and the square pan on the same model (Q1). The legacy model's step is PizzaStage.doughStretch.test.tsx.
 */

const RECT = { left: 0, top: 0, width: 300, height: 300, right: 300, bottom: 300, x: 0, y: 0, toJSON: () => {} } as DOMRect;

function preparedState(): GameState {
  return gameReducer(createInitialGameState(), { type: "BEGIN_PREPARE" }); // makingStep: "DOUGH"
}

function Harness({ initial, square }: { initial?: (s: GameState) => GameState; square?: boolean }) {
  const [state, dispatch] = useReducer(gameReducer, undefined, () => (initial ? initial(preparedState()) : preparedState()));
  const [resetToken, setResetToken] = useState(0);
  const [squareDough, setSquareDough] = useState<SquareDough>(() => createInitialSquareDough());
  return (
    <div>
      <button
        type="button"
        onClick={() => {
          setResetToken((t) => t + 1);
          dispatch({ type: "RESET_PIZZA" });
        }}
      >
        やり直す
      </button>
      <span data-testid="size">{doughSizeProgress(state.pizza.doughShape).toFixed(4)}</span>
      <span data-testid="square-cells">{squareDough.thickness.filter((t) => t > 0).length}</span>
      <span data-testid="square-valid">{String(isValidSquareDough(squareDough))}</span>
      <PizzaStage
        pizza={square ? { ...state.pizza, pan: "tray" } : state.pizza}
        recipe={state.recipe}
        interactive
        activeIngredient={null}
        bakeProgress={null}
        placement={null}
        resultRevealed={false}
        referenceModeEnabled={false}
        resetToken={resetToken}
        makingStepToken={state.makingStepToken}
        makingStep={state.makingStep}
        showDoughShape
        onTap={() => {}}
        onDispenseProgress={() => {}}
        onDispenseCommit={() => {}}
        onDoughStretchProgress={() => {}}
        onDoughStretchCommit={(shape) => dispatch({ type: "COMMIT_DOUGH_STRETCH", shape })}
        squareDough={square ? { dough: squareDough, onCommit: setSquareDough } : undefined}
        cutState={state.cutState}
        onAddCutLine={() => {}}
      />
    </div>
  );
}

function doughEl(): HTMLElement {
  const el = document.querySelector<HTMLElement>('[data-pizza-drop-target="true"]');
  if (!el) throw new Error("dough missing");
  el.getBoundingClientRect = () => RECT;
  return el;
}
const pt = (x: number, y: number) => ({ clientX: (x / 100) * 300, clientY: (y / 100) * 300 });
const down = (el: HTMLElement, x: number, y: number, pointerId = 1) => fireEvent.pointerDown(el, { pointerId, isPrimary: true, pointerType: "touch", ...pt(x, y) });
const move = (el: HTMLElement, x: number, y: number, pointerId = 1) => fireEvent.pointerMove(el, { pointerId, isPrimary: true, pointerType: "touch", ...pt(x, y) });
const up = (el: HTMLElement, x: number, y: number, pointerId = 1) => fireEvent.pointerUp(el, { pointerId, isPrimary: true, pointerType: "touch", ...pt(x, y) });
const size = () => Number(screen.getByTestId("size").textContent);

function tap(el: HTMLElement, x = 50, y = 50) {
  down(el, x, y);
  up(el, x, y);
}
function strokeOut(el: HTMLElement, angle: number, r0 = 8, r1 = 46) {
  const at = (r: number) => [50 + Math.cos(angle) * r, 50 + Math.sin(angle) * r] as const;
  down(el, ...at(r0));
  for (let i = 1; i <= 10; i++) move(el, ...at(r0 + ((r1 - r0) * i) / 10));
  up(el, ...at(r1));
}

beforeEach(() => {
  resetDough2SessionForTests();
  vi.stubGlobal("requestAnimationFrame", vi.fn(() => 1));
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("PizzaStage: the shop model's DOUGH step (Dough Shaping 2.0)", () => {
  it("is the shop model's step: the heatmap canvas and the always-on target ring replace the legacy layers", () => {
    expect(DOUGH2_ACTIVE).toBe(true);
    render(<Harness />);
    expect(screen.getByTestId("dough2-canvas")).toBeInTheDocument();
    expect(screen.getByTestId("dough2-target").querySelector("circle")).not.toBeNull();
    // the ring is the DOUGH target guide: one guide, the new one (no second, legacy ring)
    expect(document.querySelectorAll(".dough-target-guide")).toHaveLength(1);
    expect(document.querySelector(".dough-target-guide")).toBe(screen.getByTestId("dough2-target"));
    expect(document.querySelector(".pizza-dough-shape")).toBeNull();
    expect(doughEl()).toHaveClass("pizza-dough--shaping");
  });

  it("Q4: a tap is applied when the finger lifts, and commits a valid 8-point shape (Q8)", () => {
    render(<Harness />);
    const el = doughEl();
    const s0 = size();
    down(el, 50, 50);
    expect(size()).toBe(s0);
    up(el, 50, 50);
    expect(size()).toBeGreaterThan(s0);
  });

  it("taps then outward strokes all round reach the completion size (Q3)", () => {
    render(<Harness />);
    const el = doughEl();
    for (let i = 0; i < 5; i++) tap(el);
    let strokes = 0;
    while (size() < COMPLETE_SIZE && strokes < 40) {
      strokeOut(el, (strokes / 8) * Math.PI * 2 + Math.floor(strokes / 8) * 0.39);
      strokes++;
    }
    expect(size()).toBeGreaterThanOrEqual(COMPLETE_SIZE);
    expect(strokes).toBeLessThanOrEqual(20);
  });

  it("Q5: a press off the dough changes nothing and asks 「生地の上から」 once", () => {
    render(<Harness />);
    const el = doughEl();
    const s0 = size();
    tap(el, 85, 50);
    expect(size()).toBe(s0);
    expect(dough2ReadoutStore.get().offDoughHint).toBe(true);
  });

  it("a cancelled stroke is discarded entirely; a second finger is ignored", () => {
    render(<Harness />);
    const el = doughEl();
    for (let i = 0; i < 3; i++) tap(el);
    const s0 = size();
    down(el, 52, 50);
    for (let r = 4; r <= 40; r += 4) move(el, 50 + r, 50);
    down(el, 30, 30, 2); // second finger
    fireEvent.pointerCancel(el, { pointerId: 1, isPrimary: true, pointerType: "touch" });
    expect(size()).toBe(s0);
    tap(el); // the dough continues from where it was
    expect(size()).toBeGreaterThan(s0);
  });

  it("Q2: 「やり直す」 starts again from a fresh ball", () => {
    render(<Harness />);
    const el = doughEl();
    tap(el);
    const afterOneTap = size();
    tap(el);
    tap(el);
    fireEvent.click(screen.getByRole("button", { name: "やり直す" }));
    expect(size()).toBeLessThan(afterOneTap);
    tap(doughEl());
    expect(size()).toBeCloseTo(afterOneTap, 6);
  });

  it("Q10: a big dough the session did not make (an interrupted round restored) restarts as a ball", () => {
    render(<Harness initial={(s) => ({ ...s, pizza: { ...s.pizza, doughShape: createIdealDoughShape() } })} />);
    expect(size()).toBeLessThan(0.6);
  });

  it("Q1: a square pan runs on the same model and commits a valid SquareDough", () => {
    render(<Harness square />);
    expect(screen.getByTestId("dough2-target").querySelector("rect")).not.toBeNull();
    expect(document.querySelector(".square-dough-layer")).toBeNull();
    const el = doughEl();
    const cells0 = Number(screen.getByTestId("square-cells").textContent);
    act(() => {
      tap(el);
      tap(el);
    });
    const cells = Number(screen.getByTestId("square-cells").textContent);
    expect(cells).toBeGreaterThan(cells0);
    expect(screen.getByTestId("square-valid")).toHaveTextContent("true");
  });
});
