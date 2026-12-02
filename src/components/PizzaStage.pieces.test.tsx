import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { gameReducer, type GameState } from "../state/gameReducer";
import { createGuidedInitialState } from "../state/testSupport/guidedRound";
import { buildIdealMargheritaSauceFixture, MARGHERITA_REFERENCE } from "../data/referencePizza";
import { createIdealDoughShape } from "../logic/doughShape";
import { DOUGH_CENTER, DOUGH_RADIUS } from "../logic/pizzaCoordinates";
import type { CutLine } from "../logic/cut/types";
import { PIECE_CLIP_DEPTH } from "../logic/cut/pieces";
import { PizzaStage } from "./PizzaStage";

/**
 * Issue #418: a pizza cut rim to rim is drawn as pieces -- every layer of the pizza body (silhouette,
 * sauce heatmap + overflow canvases, toppings, bake look) is copied per piece, clipped to the piece
 * and nudged apart, instead of one pizza with lines on it. Same structure in CUT and RESULT.
 */

const [MOZZARELLA_GROUP, BASIL_GROUP] = MARGHERITA_REFERENCE.pieceGroups;

function bakedMargheritaAtCut(): GameState {
  let state: GameState = createGuidedInitialState();
  state = gameReducer(state, { type: "BEGIN_PREPARE" });
  state = gameReducer(state, { type: "CONFIRM_MAKING_STEP" });
  state = gameReducer(state, {
    type: "COMMIT_SAUCE_DISPENSE",
    ingredientId: "tomato-sauce",
    deposits: buildIdealMargheritaSauceFixture(),
  });
  state = gameReducer(state, { type: "CONFIRM_MAKING_STEP" });
  for (const p of MOZZARELLA_GROUP.positions) {
    state = gameReducer(state, { type: "PLACE_TOPPING", ingredientId: "mozzarella", x: p.x, y: p.y });
  }
  state = gameReducer(state, { type: "CONFIRM_MAKING_STEP" });
  for (const p of BASIL_GROUP.positions) {
    state = gameReducer(state, { type: "PLACE_TOPPING", ingredientId: "basil", x: p.x, y: p.y });
  }
  state = gameReducer(state, { type: "START_BAKE" });
  state = gameReducer(state, { type: "CONFIRM_BAKE", value: 70 });
  return state;
}

function through(angleDeg: number, offset = 0): CutLine {
  const a = (angleDeg * Math.PI) / 180;
  const nx = -Math.sin(a) * offset;
  const ny = Math.cos(a) * offset;
  const start = { x: DOUGH_CENTER + nx - Math.cos(a) * DOUGH_RADIUS, y: DOUGH_CENTER + ny - Math.sin(a) * DOUGH_RADIUS };
  const end = { x: DOUGH_CENTER + nx + Math.cos(a) * DOUGH_RADIUS, y: DOUGH_CENTER + ny + Math.sin(a) * DOUGH_RADIUS };
  return { start, end, path: [start, end] };
}
const partial: CutLine = {
  start: { x: 2, y: 50 },
  end: { x: 98, y: 50 },
  path: [{ x: 40, y: 20 }, { x: 55, y: 35 }],
};

export function stage(state: GameState, lines: CutLine[], makingStep: GameState["makingStep"], resultCompact = false) {
  return (
    <PizzaStage
      pizza={{ ...state.pizza, doughShape: createIdealDoughShape() }} // a finished dough, as in a real CUT
      recipe={state.recipe}
      interactive={false}
      activeIngredient={null}
      bakeProgress={state.pizza.bakeResult}
      placement={null}
      resultRevealed={false}
      referenceModeEnabled={false}
      resetToken={0}
      makingStepToken={state.makingStepToken}
      makingStep={makingStep}
      showDoughShape
      onTap={() => {}}
      onDispenseProgress={() => {}}
      onDispenseCommit={() => {}}
      onDoughStretchProgress={() => {}}
      onDoughStretchCommit={() => {}}
      cutState={{ ...state.cutState, lines }}
      onAddCutLine={() => {}}
      resultCompact={resultCompact}
    />
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("PizzaStage cut pieces", () => {
  const state = bakedMargheritaAtCut();
  const toppingCount = state.pizza.toppings.length;

  it("a cut that ends within the crust width of the edge parts the pizza; one that stops further in does not", () => {
    const nearlyThrough: CutLine = { start: { x: 8, y: 50 }, end: { x: 92, y: 50 }, path: [{ x: 8, y: 50 }, { x: 92, y: 50 }] }; // r = 42
    const clearlyPartial: CutLine = { start: { x: 14, y: 50 }, end: { x: 86, y: 50 }, path: [{ x: 14, y: 50 }, { x: 86, y: 50 }] }; // r = 36
    const a = render(stage(state, [nearlyThrough], "CUT"));
    expect(a.container.querySelectorAll(".pizza-piece")).toHaveLength(2);
    cleanup();
    const b = render(stage(state, [clearlyPartial], "CUT"));
    expect(b.container.querySelector(".pizza-pieces")).toBeNull();
    expect(b.container.querySelector(".pizza-cut-guide-lines")).toBeInTheDocument(); // no cut has parted it: guide stays
  });

  it("an uncut pizza (or only partial strokes) is rendered as one body, as before", () => {
    const { container, rerender } = render(stage(state, [], "CUT"));
    expect(container.querySelector(".pizza-pieces")).toBeNull();
    expect(container.querySelectorAll(".pizza-dough-shape")).toHaveLength(1);
    expect(container.querySelectorAll(".pizza-topping")).toHaveLength(toppingCount);
    rerender(stage(state, [partial], "CUT"));
    expect(container.querySelector(".pizza-pieces")).toBeNull();
    expect(container.querySelectorAll(".pizza-dough-shape")).toHaveLength(1);
  });

  it("three through cuts make six pieces, each a full copy of the body, pushed ~1.5px apart", () => {
    const lines = [through(0), through(60), through(120)];
    const { container } = render(stage(state, lines, "CUT"));
    const pieces = container.querySelectorAll<HTMLElement>(".pizza-piece");
    expect(pieces).toHaveLength(6);
    // every layer of the body is in every piece, including both sauce canvases (none is lost)
    expect(container.querySelectorAll(".pizza-dough-shape")).toHaveLength(6);
    expect(container.querySelectorAll(".pizza-sauce-heatmap")).toHaveLength(12);
    // nested clips: one per cut, per piece
    expect(container.querySelectorAll('.pizza-piece-clip[style*="clip-path"]')).toHaveLength(18);
    // #951: in a chain of a fixed depth (the rest plain wrappers), so a new cut never deepens a piece's tree
    for (const piece of pieces) expect(piece.querySelectorAll(".pizza-piece-clip")).toHaveLength(PIECE_CLIP_DEPTH);
    const offsets = [...pieces].map((p) => p.style.transform);
    for (const t of offsets) {
      const m = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(t)!;
      expect(Math.hypot(Number(m[1]), Number(m[2]))).toBeCloseTo(1.5, 1);
    }
    expect(new Set(offsets).size).toBe(6);
    // the unsplit pizza is not left behind the pieces to fill the gaps
    expect(container.querySelectorAll(".pizza-dough > .pizza-dough-shape")).toHaveLength(0);
  });

  it("#951: a cut piece draws no live canvas of its own -- its sauce layers are pictures; a new cut keeps the pieces already drawn", () => {
    const { container, rerender } = render(stage(state, [through(0), through(60)], "CUT"));
    expect(container.querySelectorAll(".pizza-pieces canvas")).toHaveLength(0);
    const before = [...container.querySelectorAll('.pizza-pieces img[data-layer-snapshot="true"]')];
    expect(before.length).toBeGreaterThan(0);
    rerender(stage(state, [through(0), through(60), through(120)], "CUT"));
    expect(container.querySelectorAll(".pizza-piece")).toHaveLength(6);
    expect(container.querySelectorAll(".pizza-pieces canvas")).toHaveLength(0);
    const after = [...container.querySelectorAll('.pizza-pieces img[data-layer-snapshot="true"]')];
    // the four pieces of two cuts stay (their pictures are the same elements); only the two new pieces' pictures are new
    expect(before.every((el) => el.isConnected && after.includes(el))).toBe(true);
    expect(after.length - before.length).toBe((before.length / 4) * 2);
  });

  it("each topping is whole in exactly one piece; a topping a cut slices also shows its part in the neighbour", () => {
    const lines = [through(0), through(90)];
    const { container } = render(stage(state, lines, "CUT"));
    expect(container.querySelectorAll(".pizza-topping")).toHaveLength(toppingCount);
    const ids = [...container.querySelectorAll(".pizza-topping")].map((e) => e.getAttribute("data-topping-id"));
    expect(new Set(ids).size).toBe(toppingCount);
    // a cut straight through the middle slices at least one of the reference toppings there
    expect(container.querySelectorAll(".pizza-topping-half").length).toBeGreaterThan(0);
  });

  it("CUT and RESULT draw the same pieces; cuts and the partial groove stay, the flash and guides do not", () => {
    const lines = [through(0), partial, through(90, 5)];
    const inCut = render(stage(state, lines, "CUT"));
    expect(inCut.container.querySelectorAll(".pizza-piece")).toHaveLength(4);
    expect(inCut.container.querySelector(".pizza-cut-flash")).toBeInTheDocument();
    expect(inCut.container.querySelector(".pizza-cut-guide-lines")).toBeNull(); // parted: the angle guide is gone
    cleanup();

    const inResult = render(stage(state, lines, null as unknown as GameState["makingStep"]));
    expect(inResult.container.querySelectorAll(".pizza-piece")).toHaveLength(4);
    expect(inResult.container.querySelectorAll(".pizza-cut-mark--through")).toHaveLength(2);
    expect(inResult.container.querySelector(".pizza-pieces-shade")).toBeNull();
    expect(inResult.container.querySelectorAll(".pizza-cut-mark--through .pizza-cut-line")).toHaveLength(0);
    expect(inResult.container.querySelectorAll(".pizza-cut-mark--partial")).toHaveLength(1); // the miss stays
    expect(inResult.container.querySelector(".pizza-cut-flash")).toBeNull();
    expect(inResult.container.querySelector(".pizza-cut-guide-lines")).toBeNull();
    expect(inResult.container.querySelector(".pizza-cut-hit-zone")).toBeNull();
  });

  it("D2: one lighting filter on the pieces container; uncut pizza has none; animated bake effects stay outside it", () => {
    const uncut = render(stage(state, [], "CUT"));
    expect(uncut.container.querySelector("[data-piece-relief]")).toBeNull();
    cleanup();
    const { container } = render(stage(state, [through(0), through(60)], "CUT"));
    const pieces = container.querySelector<HTMLElement>(".pizza-pieces")!;
    const id = container.querySelector("[data-piece-relief] filter")!.id;
    expect(id).not.toBe("");
    expect(container.querySelector("[data-piece-relief] feDiffuseLighting")).toBeInTheDocument();
    expect(pieces.style.filter).toMatch(new RegExp(`url\\("?#${id}"?\\)`));
    expect(container.querySelectorAll("[data-piece-relief]")).toHaveLength(1);
    expect(pieces.querySelector("[class*=smoke], .pizza-perfect-glow")).toBeNull();
  });
});

/**
 * #479 S3: which pieces show a sliced topping follows the topping's own drawn size and the dough's rendered width (the RESULT's small dough makes the
 * same topping a larger share of it), not a fixed 5%. Basil is class xl (x1.3 in production).
 */
describe("PizzaStage: a topping a cut slices shows its part in the neighbouring piece (#479 S3)", () => {
  const base = bakedMargheritaAtCut();
  /** the dough is `width` CSS px wide: what the stage measures to size a topping's footprint in dough-percent */
  function atDoughWidth(width: number) {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      () => ({ width, height: width, top: 0, left: 0, right: width, bottom: width, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect,
    );
  }
  const basilBelowTheCut = (distance: number): GameState => ({
    ...base,
    pizza: { ...base.pizza, toppings: [{ id: "basil-1", ingredientId: "basil", x: DOUGH_CENTER, y: DOUGH_CENTER + distance }] },
  });
  const copiesIn = (container: HTMLElement) => container.querySelectorAll('.pizza-topping-half[data-topping-id="basil-1"]').length;

  it("a basil 9% from a cut (past the old fixed 5%) shows its sliced part in the neighbour, at the CUT width and the RESULT width", () => {
    for (const width of [358, 328, 196]) {
      atDoughWidth(width);
      const { container } = render(stage(basilBelowTheCut(9), [through(0)], "CUT"));
      expect(copiesIn(container), `dough ${width}px`).toBe(1);
      cleanup();
      vi.restoreAllMocks();
    }
  });

  it("the same basil 14% from the cut is sliced on the RESULT's small dough but not on the CUT screen's larger one (its drawing does not reach there)", () => {
    atDoughWidth(196);
    const small = render(stage(basilBelowTheCut(14), [through(0)], null as unknown as GameState["makingStep"]));
    expect(copiesIn(small.container)).toBe(1);
    cleanup();
    vi.restoreAllMocks();
    atDoughWidth(358);
    const large = render(stage(basilBelowTheCut(14), [through(0)], "CUT"));
    expect(copiesIn(large.container)).toBe(0);
  });

  it("a basil far from every cut is whole in one piece and has no copies", () => {
    for (const width of [358, 196]) {
      atDoughWidth(width);
      const { container } = render(stage(basilBelowTheCut(30), [through(0)], "CUT"));
      expect(copiesIn(container)).toBe(0);
      expect(container.querySelectorAll(".pizza-topping")).toHaveLength(1);
      cleanup();
      vi.restoreAllMocks();
    }
  });

  it("an oblique cut (normal 22.5 degrees between two probe directions) still gives the neighbour its part", () => {
    atDoughWidth(196);
    const n = { x: Math.cos((22.5 * Math.PI) / 180), y: Math.sin((22.5 * Math.PI) / 180) };
    const state: GameState = {
      ...base,
      pizza: { ...base.pizza, toppings: [{ id: "basil-1", ingredientId: "basil", x: DOUGH_CENTER + n.x * 18, y: DOUGH_CENTER + n.y * 18 }] },
    };
    const { container } = render(stage(state, [through(112.5)], "CUT"));
    expect(copiesIn(container)).toBe(1);
  });
});

describe("PizzaStage cut pieces: a squeezed mayo stroke (Expansion Batch 13)", () => {
  /** A long mayo stroke across the pizza, anchored on its right half. A margherita fixture + the mayo piece appended (the stage draws what the pizza holds). */
  const base = bakedMargheritaAtCut();
  const trail = [{ x: 40, y: 40 }, { x: 50, y: 40 }, { x: 60, y: 40 }, { x: 70, y: 40 }, { x: 80, y: 40 }];
  const withMayo: GameState = { ...base, pizza: { ...base.pizza, toppings: [...base.pizza.toppings, { id: "mayo-1", ingredientId: "mayo", x: 60, y: 40, trail }] } };

  it("is drawn in every piece it crosses (each through its own clip), not only the piece round its anchor", () => {
    const { container } = render(stage(withMayo, [through(90)], "CUT")); // a vertical cut at x = 50
    const pieces = [...container.querySelectorAll<HTMLElement>(".pizza-piece")];
    expect(pieces).toHaveLength(2);
    const drawnIn = pieces.map((piece) => piece.querySelectorAll('svg.pizza-squeeze-trail[data-squeeze-trail-for="mayo-1"]').length);
    expect(drawnIn).toEqual([1, 1]); // left AND right
  });

  it("a stroke that stays on one side is drawn in that piece only", () => {
    const left = [{ x: 20, y: 40 }, { x: 30, y: 40 }, { x: 40, y: 40 }];
    const oneSide: GameState = { ...withMayo, pizza: { ...withMayo.pizza, toppings: [...base.pizza.toppings, { id: "mayo-2", ingredientId: "mayo", x: 30, y: 40, trail: left }] } };
    const { container } = render(stage(oneSide, [through(90)], "CUT"));
    const pieces = [...container.querySelectorAll<HTMLElement>(".pizza-piece")];
    const drawnIn = pieces.map((piece) => piece.querySelectorAll("svg.pizza-squeeze-trail").length);
    expect(drawnIn.reduce((a, b) => a + b, 0)).toBe(1);
  });

  it("a straight stroke of two far-apart samples is drawn in EVERY piece its segment crosses (not only the pieces round its two ends)", () => {
    const straight = [{ x: 21.2, y: 40 }, { x: 78.8, y: 40 }];
    const state2: GameState = { ...base, pizza: { ...base.pizza, toppings: [...base.pizza.toppings, { id: "mayo-3", ingredientId: "mayo", x: 50, y: 40, trail: straight }] } };
    const cuts = [30, 40, 60, 70].map((x) => ({ start: { x, y: 2 }, end: { x, y: 98 }, path: [{ x, y: 2 }, { x, y: 98 }] }) as CutLine);
    const { container } = render(stage(state2, cuts, "CUT"));
    const pieces = [...container.querySelectorAll<HTMLElement>(".pizza-piece")];
    expect(pieces).toHaveLength(5);
    const drawnIn = pieces.map((piece) => piece.querySelectorAll('svg.pizza-squeeze-trail[data-squeeze-trail-for="mayo-3"]').length);
    expect(drawnIn).toEqual([1, 1, 1, 1, 1]);
  });

  it("an uncut pizza draws it once, as before", () => {
    const { container } = render(stage(withMayo, [], "CUT"));
    expect(container.querySelectorAll("svg.pizza-squeeze-trail")).toHaveLength(1);
  });
});
