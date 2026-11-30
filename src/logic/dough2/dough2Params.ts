/**
 * Dough Shaping 2.0 (docs/design/TETO_DOUGH-SHAPING-2.0_DESIGN.md): every tunable number of the shop-model DOUGH step, in one place.
 *
 * Coordinates are the round dough's own 0-100 dough-percent space (../pizzaCoordinates.ts): the target ring is DOUGH_RADIUS (48) and
 * the fresh ball is INITIAL_DOUGH_RADIUS (≈ 18.2), the same sizes the old 8-point dough uses, so the derived `DoughShape` (§3.6) and
 * every downstream reader (sauce boundary, CUT, the journal) see the numbers they always saw. Thickness is normalised so the fresh
 * ball is 1.0. Values ported from the prototype (src/dev/doughLab) are scaled by the ring ratio 48 / 38; the press / stroke numbers
 * were then retuned for the 2026-11-30 play-test findings (design §3.4 / §3.5, Result Report §3).
 */
import { DOUGH_RADIUS } from "../pizzaCoordinates";
import { INITIAL_DOUGH_RADIUS } from "../doughShape";

/** Target ring radius (dough-percent) -- the old dashed guide's own radius. */
export const TARGET_RADIUS = DOUGH_RADIUS;
/** Fresh ball radius -- the old 8-point dough's own starting size. */
export const BALL_RADIUS = INITIAL_DOUGH_RADIUS;
/** Hex-lattice spacing of the particles that make up the ball (≈ 4.6 k particles). */
export const PARTICLE_SPACING = 0.51;

/** Thickness read-out grid: cells per side over the 0..100 box (a cell is 3.125 units, ≈ 6 particles at the ideal thickness). */
export const GRID_SIZE = 32;

/** The ball's volume spread exactly over the target disc: (BALL_RADIUS / TARGET_RADIUS)^2 ≈ 0.144. The yardstick of every thickness. */
export const IDEAL_THICKNESS = (BALL_RADIUS / TARGET_RADIUS) ** 2;
/** A cell counts as dough from this thickness up (≈ 0.35 x ideal ≈ 0.05: thinner reads as a hole). */
export const COVER_MIN = IDEAL_THICKNESS * 0.35;

// ---------------------------------------------------------------- gesture
/** A press becomes a HOLD once the finger has been down this long without moving (ms). */
export const HOLD_START_MS = 170;
/** A finger that moved more than this many CSS px is no longer pressing. */
export const MOVE_SLOP_PX = 9;
/** The first this-many CSS px of a stroke decide its mode for the whole gesture: outward = spread, inward = gather (design §2.1). */
export const STROKE_MODE_DECIDE_PX = 16;
/** |cos| a stroke's opening direction must reach (against the outward radial) to count as outward / inward; flatter = sideways = nothing. */
export const STROKE_MODE_MIN_COS = 0.35;
/** A press or stroke may start this far (dough-percent) outside the dough's own edge (a fingertip is wide). */
export const START_EDGE_MARGIN = 5;

// ---------------------------------------------------------------- press (押す)
/**
 * Feedback 2 (長押し一強): the prototype gave a tap ≈ +1.7 % size and one hold ≈ +28 %. The tap is now stronger and the hold's rate,
 * reach and length are capped, so a few taps are worth about one short hold (Result Report §3, measured by doughModel.test.ts).
 */
export const TAP_BRUSH_RADIUS = 16;
export const TAP_STRENGTH = 0.15;
export const HOLD_BRUSH_RADIUS_MAX = 22;
export const HOLD_GROW_MS = 900;
export const HOLD_RATE_PER_S = 0.24;
/** A hold stops spreading after this much holding (ms): one long press is one press, not a substitute for the whole step. */
export const HOLD_MAX_MS = 1200;
/** Beyond the brush the push fades over this many brush radii. */
export const PRESS_FAR_DECAY = 1.0;
/** Pressing loses its effect as the dough under the finger flattens: full at PRESS_FULL_AT x ideal, none at PRESS_FLOOR x ideal. */
export const PRESS_FULL_AT = 2.8;
export const PRESS_FLOOR = 1.4;

// ---------------------------------------------------------------- spread (広げる)
export const STROKE_GAIN = 0.42;
export const STROKE_LATERAL_SIGMA = 22;
export const STROKE_BEHIND_RAMP = 12;
export const STROKE_SUBSTEP = 1.0;
/** Inside this radius around the centre the stroke's own direction counts as outward. */
export const STROKE_CENTER_DEADZONE = 5;
/**
 * Feedback 1 (中央の空洞化): dough already this thin (x ideal) is not stretched any further by a stroke -- the stroke carries the
 * thicker dough around it instead, so strokes out of the middle never hollow the middle into a hole. Stage 3 (tearing) revisits
 * this guard: tearing needs thin dough that CAN be stretched further (design §5.1).
 */
export const STROKE_THIN_GUARD = 0.9;
/** The square pan's own guard: the pan must end up covered (95 %, design §7), so its film is allowed to get thinner. */
export const STROKE_THIN_GUARD_SQUARE = 0.7;

// ---------------------------------------------------------------- gather (寄せなで, D1)
/** How much of the finger's inward travel the dough behind it follows. */
export const GATHER_GAIN = 0.3;
/** How far behind the finger (outward) dough is pulled in from. */
export const GATHER_REACH = 15;
/** Width of the gather band; narrower than a spread, so what is gathered is left as a visible ridge (uneven: D1). */
export const GATHER_LATERAL_SIGMA = 7;
/** The mark a gather leaves (see doughModel.ts `gatherPenalty`): at most this much of the evenness ... */
export const GATHER_EVENNESS_PENALTY_MAX = 0.3;
/** ... reached once this much has been gathered in total (≈ four full rim-to-middle gathers). */
export const GATHER_PENALTY_FULL = 0.03;

// ---------------------------------------------------------------- read-outs
export const OUTLINE_RAYS = 72;
/** Roundness reads 0 at this coefficient of variation of the outline radius. */
export const ROUNDNESS_CV_AT_ZERO = 0.22;
/** Completion (Q3): mean outline radius / TARGET_RADIUS. */
export const COMPLETE_SIZE = 0.9;
/** Evenness ignores the outer rim band (fraction of the local outline radius). */
export const EVENNESS_RIM_FRACTION = 0.82;

// ---------------------------------------------------------------- look (D2)
/** Heatmap ramp: thin end (see-through) and the thick end, as multiples of IDEAL_THICKNESS. */
export const RAMP_THIN = 0.45;
export const RAMP_THICK = 3.2;
