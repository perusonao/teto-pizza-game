import { describe, expect, it } from "vitest";
import { HOLD_START_MS, MOVE_SLOP_PX, STROKE_MODE_DECIDE_PX } from "./dough2Params";
import { IDLE_DOUGH2_GESTURE, stepDough2Gesture, strokeModeFor, type Dough2Effect, type Dough2Event, type Dough2GestureState } from "./doughGesture";

/** Dough Shaping 2.0 gesture machine (design §2.1, Q4 / Q5): every event carries its own time, so these replay exactly. */

const C = { x: 50, y: 50 };
function run(events: Dough2Event[], from: Dough2GestureState = IDLE_DOUGH2_GESTURE) {
  let state = from;
  const effects: Dough2Effect[] = [];
  for (const e of events) {
    const step = stepDough2Gesture(state, e);
    state = step.state;
    effects.push(...step.effects);
  }
  return { state, effects, kinds: effects.map((e) => e.kind) };
}
const down = (t = 0, point = C, onDough = true, clientX = 200, clientY = 400): Dough2Event => ({ type: "down", pointerId: 1, t, clientX, clientY, point, onDough });
const move = (t: number, dxPx: number, dyPx: number, point: { x: number; y: number }): Dough2Event => ({ type: "move", pointerId: 1, t, clientX: 200 + dxPx, clientY: 400 + dyPx, point });

describe("Dough Shaping 2.0 gesture", () => {
  it("Q4: a tap is applied when the finger lifts, not when it lands", () => {
    const pressed = run([down()]);
    expect(pressed.kinds).toEqual([]);
    const lifted = run([down(), { type: "up", pointerId: 1, t: 60 }]);
    expect(lifted.kinds).toEqual(["tap", "commit"]);
    expect(lifted.state).toEqual(IDLE_DOUGH2_GESTURE);
  });

  it("a still finger becomes a hold after HOLD_START_MS; the hold is applied per tick and committed on lift, never a tap too", () => {
    const r = run([down(), { type: "tick", t: HOLD_START_MS - 1 }, { type: "tick", t: HOLD_START_MS + 100 }, { type: "tick", t: HOLD_START_MS + 250 }, { type: "up", pointerId: 1, t: HOLD_START_MS + 260 }]);
    expect(r.kinds).toEqual(["hold", "hold", "commit"]);
    expect(r.effects[1]).toMatchObject({ kind: "hold", fromMs: 100, toMs: 250 });
  });

  it("an outward opening stroke spreads for the whole gesture; the first stroke starts at the down point", () => {
    const r = run([down(), move(10, MOVE_SLOP_PX + 1, 0, { x: 52, y: 50 }), move(20, STROKE_MODE_DECIDE_PX + 2, 0, { x: 56, y: 50 }), move(30, 40, 0, { x: 62, y: 50 }), move(40, 20, 0, { x: 58, y: 50 }), { type: "up", pointerId: 1, t: 50 }]);
    expect(r.kinds).toEqual(["stroke", "stroke", "stroke", "commit"]);
    expect(r.effects.slice(0, 3).every((e) => e.kind === "stroke" && e.mode === "spread")).toBe(true);
    expect(r.effects[0]).toMatchObject({ from: C, to: { x: 56, y: 50 } });
  });

  it("an inward opening stroke gathers for the whole gesture", () => {
    const start = { x: 80, y: 50 };
    const r = run([down(0, start), move(20, -(STROKE_MODE_DECIDE_PX + 2), 0, { x: 75, y: 50 }), move(30, -40, 0, { x: 68, y: 50 }), { type: "up", pointerId: 1, t: 40 }]);
    expect(r.effects.filter((e) => e.kind === "stroke").every((e) => e.kind === "stroke" && e.mode === "gather")).toBe(true);
    expect(r.kinds.at(-1)).toBe("commit");
  });

  it("a sideways opening stroke does nothing, and lifting then commits nothing", () => {
    const start = { x: 80, y: 50 };
    const r = run([down(0, start), move(20, 0, STROKE_MODE_DECIDE_PX + 2, { x: 80, y: 56 }), move(30, 0, 40, { x: 80, y: 62 }), { type: "up", pointerId: 1, t: 40 }]);
    expect(r.kinds).toEqual([]);
    expect(strokeModeFor(start, { x: 80, y: 60 })).toBeNull();
  });

  it("a hold that then moves keeps the hold and becomes a stroke", () => {
    const r = run([down(), { type: "tick", t: HOLD_START_MS + 200 }, move(HOLD_START_MS + 210, STROKE_MODE_DECIDE_PX + 3, 0, { x: 58, y: 50 }), { type: "up", pointerId: 1, t: HOLD_START_MS + 220 }]);
    expect(r.kinds).toEqual(["hold", "stroke", "commit"]);
  });

  it("Q5: a finger off the dough does nothing but ask for the hint once per press", () => {
    const r = run([down(0, { x: 90, y: 50 }, false), move(10, 30, 0, { x: 95, y: 50 }), { type: "up", pointerId: 1, t: 20 }]);
    expect(r.kinds).toEqual(["offDough"]);
    expect(r.state).toEqual(IDLE_DOUGH2_GESTURE);
  });

  it("2026-12-01 round 2: an inward stroke that starts just off the dough is a gather (「外から内へ」)", () => {
    const start = { x: 95, y: 50 };
    const pending = run([down(0, start, false)]);
    expect(pending.kinds).toEqual([]);
    const r = run([down(0, start, false), move(10, -(STROKE_MODE_DECIDE_PX + 2), 0, { x: 90, y: 50 }), move(20, -60, 0, { x: 75, y: 50 }), { type: "up", pointerId: 1, t: 30 }]);
    expect(r.kinds).toEqual(["stroke", "stroke", "commit"]);
    expect(r.effects[0]).toMatchObject({ kind: "stroke", mode: "gather", from: start });
    // a tap off the dough still asks for the hint (Q5)
    expect(run([down(0, start, false), { type: "up", pointerId: 1, t: 30 }]).kinds).toEqual(["offDough"]);
  });

  it("round 2: a gather that started slowly (a hold) takes the hold back first", () => {
    const start = { x: 80, y: 50 };
    const r = run([down(0, start), { type: "tick", t: HOLD_START_MS + 200 }, move(HOLD_START_MS + 210, -(STROKE_MODE_DECIDE_PX + 3), 0, { x: 74, y: 50 }), { type: "up", pointerId: 1, t: HOLD_START_MS + 220 }]);
    expect(r.kinds).toEqual(["hold", "revert", "stroke", "commit"]);
  });

  it("cancel discards what was applied; a second finger is ignored", () => {
    const held = run([down(), { type: "tick", t: HOLD_START_MS + 100 }]);
    const second = stepDough2Gesture(held.state, { ...down(1), pointerId: 2 } as Dough2Event);
    expect(second.state).toBe(held.state);
    const cancelled = run([{ type: "cancel", pointerId: 1 }], held.state);
    expect(cancelled.kinds).toEqual(["discard"]);
    expect(run([{ type: "cancel", pointerId: null }], run([down()]).state).kinds).toEqual([]);
  });

  it("ignores non-finite tick timestamps so hold time cannot become Infinity (Issue #577)", () => {
    const pressed = run([down(0)]);
    for (const badT of [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NaN]) {
      const stepped = stepDough2Gesture(pressed.state, { type: "tick", t: badT });
      expect(stepped.state).toBe(pressed.state);
      expect(stepped.effects).toEqual([]);
    }
  });

  it("ignores non-finite move client coordinates instead of bypassing slop/mode thresholds (Issue #577)", () => {
    const pressed = run([down(0, { x: 80, y: 50 })]);
    const nanMove = stepDough2Gesture(pressed.state, {
      type: "move",
      pointerId: 1,
      t: 10,
      clientX: Number.NaN,
      clientY: 400,
      point: { x: 80, y: 50 },
    });
    expect(nanMove.state).toBe(pressed.state);
    expect(nanMove.effects).toEqual([]);

    const infMove = stepDough2Gesture(pressed.state, {
      type: "move",
      pointerId: 1,
      t: 10,
      clientX: Number.POSITIVE_INFINITY,
      clientY: 400,
      point: { x: 82, y: 50 },
    });
    expect(infMove.state).toBe(pressed.state);
    expect(infMove.effects).toEqual([]);
  });

  it("ignores down events with non-finite timestamp or client coordinates (Issue #577)", () => {
    for (const badDown of [
      down(Number.NaN),
      down(Number.POSITIVE_INFINITY),
      down(0, C, true, Number.NaN, 400),
      down(0, C, true, 200, Number.NEGATIVE_INFINITY),
    ]) {
      const stepped = stepDough2Gesture(IDLE_DOUGH2_GESTURE, badDown);
      expect(stepped.state).toBe(IDLE_DOUGH2_GESTURE);
      expect(stepped.effects).toEqual([]);
    }
  });
});

