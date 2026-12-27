/**
 * Dough Shaping 2.0 (design §2.1): the gesture state machine of the shop-model DOUGH step -- pure, no clock, no DOM. Every event
 * carries its own timestamp (ms), client position (CSS px, for the slop / mode-decision distances) and dough-percent point, so a
 * gesture can be replayed exactly in tests. It decides WHAT happens; ./doughModel.ts does it.
 *
 *   down on the dough        -> pressing (nothing applied yet: a tap is applied when the finger lifts, Q4)
 *   down off the dough       -> offPending: nothing yet. An inward opening stroke from there is a gather (2026-12-01 round 2:
 *                               「外から内へなでる」 starts off the dough); anything else -- a tap, an outward or sideways
 *                               stroke -- is ignored for this pointer, plus one `offDough` effect (Q5's 「生地の上から」 hint)
 *   still, >= HOLD_START_MS  -> holding: `hold` effects on every tick (the brush grows with the time held)
 *   moved > MOVE_SLOP_PX     -> deciding; after STROKE_MODE_DECIDE_PX the opening direction fixes the mode for the whole gesture:
 *                               outward = spread, inward = gather, sideways = slide (nothing). A hold already applied stays
 *                               for a spread; a gather first takes it back (`revert`): the slow start of a gather is not a press.
 *   up                       -> a press that never moved or held is a `tap`; then `commit` if anything was applied
 *   cancel                   -> `discard` (the caller puts the dough back as it was when the finger went down)
 * A second finger is ignored while one is down.
 */
import { HOLD_START_MS, MOVE_SLOP_PX, STROKE_MODE_DECIDE_PX, STROKE_MODE_MIN_COS } from "./dough2Params";
import { radialCos, type Point, type StrokeMode } from "./doughModel";

export type Dough2Phase = "idle" | "ignored" | "offPending" | "pressing" | "holding" | "deciding" | "spreading" | "gathering" | "sliding";

export interface Dough2GestureState {
  readonly phase: Dough2Phase;
  readonly pointerId: number | null;
  readonly downAt: number;
  readonly downClientX: number;
  readonly downClientY: number;
  /** Where the finger went down (dough-percent). */
  readonly origin: Point;
  /** The latest stroke point (the next stroke segment starts here). */
  readonly last: Point;
  /** Hold time already accounted for (ms since the hold began). */
  readonly heldMs: number;
  /** True once anything changed the dough in this gesture (a commit is due on up). */
  readonly applied: boolean;
}

export const IDLE_DOUGH2_GESTURE: Dough2GestureState = {
  phase: "idle",
  pointerId: null,
  downAt: 0,
  downClientX: 0,
  downClientY: 0,
  origin: { x: 0, y: 0 },
  last: { x: 0, y: 0 },
  heldMs: 0,
  applied: false,
};

export type Dough2Effect =
  | { readonly kind: "tap"; readonly at: Point }
  | { readonly kind: "hold"; readonly at: Point; readonly fromMs: number; readonly toMs: number }
  | { readonly kind: "stroke"; readonly mode: StrokeMode; readonly from: Point; readonly to: Point; readonly origin: Point }
  | { readonly kind: "offDough" }
  | { readonly kind: "commit" }
  /** Put the dough back as it was when the finger went down, and go on with the gesture (a gather taking back its slow start's hold). */
  | { readonly kind: "revert" }
  | { readonly kind: "discard" };

export type Dough2Event =
  | { readonly type: "down"; readonly pointerId: number; readonly t: number; readonly clientX: number; readonly clientY: number; readonly point: Point; readonly onDough: boolean }
  | { readonly type: "move"; readonly pointerId: number; readonly t: number; readonly clientX: number; readonly clientY: number; readonly point: Point }
  | { readonly type: "tick"; readonly t: number }
  | { readonly type: "up"; readonly pointerId: number; readonly t: number }
  | { readonly type: "cancel"; readonly pointerId: number | null };

export interface Dough2Step {
  readonly state: Dough2GestureState;
  readonly effects: readonly Dough2Effect[];
}

const NONE: readonly Dough2Effect[] = [];

function finite(p: Point): boolean {
  return Number.isFinite(p.x) && Number.isFinite(p.y);
}

/** The mode a stroke's opening direction picks (design §2.1). */
export function strokeModeFor(origin: Point, to: Point): StrokeMode | null {
  const cos = radialCos(origin, to.x - origin.x, to.y - origin.y);
  if (cos >= STROKE_MODE_MIN_COS) return "spread";
  if (cos <= -STROKE_MODE_MIN_COS) return "gather";
  return null;
}

export function stepDough2Gesture(state: Dough2GestureState, event: Dough2Event): Dough2Step {
  switch (event.type) {
    case "down": {
      if (state.pointerId !== null) return { state, effects: NONE }; // first finger wins
      if (!Number.isFinite(event.t) || !Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) {
        return { state, effects: NONE };
      }
      if (!finite(event.point)) {
        return { state: { ...IDLE_DOUGH2_GESTURE, phase: "ignored", pointerId: event.pointerId }, effects: [{ kind: "offDough" }] };
      }
      return {
        state: {
          phase: event.onDough ? "pressing" : "offPending",
          pointerId: event.pointerId,
          downAt: event.t,
          downClientX: event.clientX,
          downClientY: event.clientY,
          origin: event.point,
          last: event.point,
          heldMs: 0,
          applied: false,
        },
        effects: NONE,
      };
    }
    case "tick": {
      if (!Number.isFinite(event.t)) return { state, effects: NONE };
      if (state.phase === "pressing" && event.t - state.downAt >= HOLD_START_MS) {
        return stepDough2Gesture({ ...state, phase: "holding", heldMs: 0 }, event);
      }
      if (state.phase !== "holding") return { state, effects: NONE };
      const held = event.t - state.downAt - HOLD_START_MS;
      if (!(held > state.heldMs)) return { state, effects: NONE };
      return {
        state: { ...state, heldMs: held, applied: true },
        effects: [{ kind: "hold", at: state.origin, fromMs: state.heldMs, toMs: held }],
      };
    }
    case "move": {
      if (
        event.pointerId !== state.pointerId ||
        !finite(event.point) ||
        !Number.isFinite(event.clientX) ||
        !Number.isFinite(event.clientY)
      ) {
        return { state, effects: NONE };
      }
      const moved = Math.hypot(event.clientX - state.downClientX, event.clientY - state.downClientY);
      switch (state.phase) {
        case "offPending": {
          if (moved < STROKE_MODE_DECIDE_PX) return { state, effects: NONE };
          if (strokeModeFor(state.origin, event.point) !== "gather") {
            return { state: { ...state, phase: "ignored" }, effects: [{ kind: "offDough" }] };
          }
          return {
            state: { ...state, phase: "gathering", last: event.point, applied: true },
            effects: [{ kind: "stroke", mode: "gather", from: state.origin, to: event.point, origin: state.origin }],
          };
        }
        case "pressing":
        case "holding": {
          if (moved <= MOVE_SLOP_PX) return { state, effects: NONE };
          return stepDough2Gesture({ ...state, phase: "deciding" }, event);
        }
        case "deciding": {
          if (moved < STROKE_MODE_DECIDE_PX) return { state, effects: NONE };
          const mode = strokeModeFor(state.origin, event.point);
          if (mode === null) return { state: { ...state, phase: "sliding", last: event.point }, effects: NONE };
          const stroke: Dough2Effect = { kind: "stroke", mode, from: state.origin, to: event.point, origin: state.origin };
          return {
            state: { ...state, phase: mode === "spread" ? "spreading" : "gathering", last: event.point, applied: true },
            // a gather is not a press: a hold its slow start already applied is taken back first
            effects: mode === "gather" && state.heldMs > 0 ? [{ kind: "revert" }, stroke] : [stroke],
          };
        }
        case "spreading":
        case "gathering": {
          const mode: StrokeMode = state.phase === "spreading" ? "spread" : "gather";
          return {
            state: { ...state, last: event.point },
            effects: [{ kind: "stroke", mode, from: state.last, to: event.point, origin: state.origin }],
          };
        }
        default:
          return { state, effects: NONE };
      }
    }
    case "up": {
      if (event.pointerId !== state.pointerId) return { state, effects: NONE };
      if (state.phase === "pressing") {
        return { state: IDLE_DOUGH2_GESTURE, effects: [{ kind: "tap", at: state.origin }, { kind: "commit" }] };
      }
      if (state.phase === "offPending") return { state: IDLE_DOUGH2_GESTURE, effects: [{ kind: "offDough" }] };
      return { state: IDLE_DOUGH2_GESTURE, effects: state.applied ? [{ kind: "commit" }] : NONE };
    }
    case "cancel": {
      if (state.pointerId === null || (event.pointerId !== null && event.pointerId !== state.pointerId)) return { state, effects: NONE };
      return { state: IDLE_DOUGH2_GESTURE, effects: state.applied ? [{ kind: "discard" }] : NONE };
    }
  }
}
