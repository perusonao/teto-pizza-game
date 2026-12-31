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
/** The press part of a hold ends after this much holding (ms): its push is worth about three taps. */
export const HOLD_MAX_MS = 1200;
/**
 * 2026-12-01 (finding b, Owner: 長押しの部分復権): holding on past the press keeps the dough spreading slowly, so a hold alone can
 * finish the step -- slower than strokes, which stay the fast, even way to spread. From this much holding (ms) on, the whole dough
 * eases outward around the finger by this share of its distance per second, each bit only while it is thicker than
 * HOLD_SLOW_GUARD (doughModel.ts `applyHold`).
 */
export const HOLD_SLOW_FROM_MS = 900;
export const HOLD_SLOW_RATE_PER_S = 0.065;
/** The slow spread leaves dough this thin (x ideal) alone -- thicker than the strokes' guard, so a hold alone settles near the ring. */
export const HOLD_SLOW_GUARD = 1.15;
/** Beyond the brush the push fades over this many brush radii. */
export const PRESS_FAR_DECAY = 1.0;
/** Pressing loses its effect as the dough under the finger flattens: full at PRESS_FULL_AT x ideal, none at PRESS_FLOOR x ideal. */
export const PRESS_FULL_AT = 2.8;
export const PRESS_FLOOR = 1.4;

// ---------------------------------------------------------------- spread (広げる)
export const STROKE_GAIN = 0.48;
export const STROKE_LATERAL_SIGMA = 22;
export const STROKE_BEHIND_RAMP = 12;
export const STROKE_SUBSTEP = 1.0;
/** Inside this radius around the centre the stroke's own direction counts as outward.
 *  Issue #1435: widened from 5 -> 9 (well inside BALL_RADIUS 18.2) so a slightly off-center stroke
 *  still spreads outward in the swiped direction instead of being rejected. */
export const STROKE_CENTER_DEADZONE = 9;
/**
 * Feedback 1 (中央の空洞化): dough already this thin (x ideal) is not stretched any further by a stroke -- the stroke carries the
 * thicker dough around it instead, so strokes out of the middle never hollow the middle into a hole. Stage 3 (tearing) revisits
 * this guard: tearing needs thin dough that CAN be stretched further (design §5.1).
 */
export const STROKE_THIN_GUARD = 0.9;
/** The square pan's own guard: the pan must end up covered (95 %, design §7), so its film is allowed to get thinner. */
export const STROKE_THIN_GUARD_SQUARE = 0.7;
/**
 * The square pan's fan (2026-12-01 play-test, finding d): a stroke toward a corner from the middle only ran the dough along the
 * diagonal, leaving the sides between the corners empty (a star, the pan never covered). On the square pan the dough ahead of a
 * stroke also moves sideways, away from the stroke's line, by this share of the forward motion -- reaching full share this far
 * (dough-percent) off the line -- so a stroke toward a corner fills the corner and the sides beside it, wherever it starts.
 */
export const SQUARE_STROKE_FAN = 1.6;
export const SQUARE_FAN_RAMP = 10;
/** How far beside a bit of dough (dough-percent) the fan looks for empty pan to flow into. Full on a diagonal stroke, none on an axis. */
export const SQUARE_FAN_LOOK = 6;

// ---------------------------------------------------------------- gather (寄せなで, D1)
/** How much of the finger's inward travel the dough behind it follows. Issue #1435: 0.3 -> 0.38 for easier oval/teardrop recovery. */
export const GATHER_GAIN = 0.38;
/** How far behind the finger (outward) dough is pulled in from. */
export const GATHER_REACH = 15;
/**
 * 2026-12-01 round 2 (the gather did nothing in play): a gather also pushes the dough just ahead of the finger (this deep,
 * dough-percent) in front of it, at this share of the finger's motion -- so a finger that comes in over a tip, or from just off the
 * dough, pushes the edge inward, as a player expects from 「外から内へなでる」. The drag behind the finger now reaches back to the
 * dough's own edge (at least GATHER_REACH), so a long tip comes along.
 * Issue #1435: GATHER_PUSH_GAIN 0.45 -> 0.55 so an off-center bulge / teardrop tip pulls back more readily.
 */
export const GATHER_PUSH_DEPTH = 6;
export const GATHER_PUSH_GAIN = 0.55;
/**
 * Width of the gather band; narrower than a spread, so what is gathered is left as a visible ridge (uneven: D1). Widened from 7 on
 * 2026-12-01 (finding c: the gather's effect could not be seen): a gather over a bulge now pulls the bulge in, so the roundness
 * rises visibly (one rim-to-middle gather ≈ +0.07, measured by doughModel.test.ts).
 */
export const GATHER_LATERAL_SIGMA = 12;
/** The mark a gather leaves (see doughModel.ts `gatherPenalty`): at most this much of the evenness ... */
export const GATHER_EVENNESS_PENALTY_MAX = 0.3;
/** ... reached once this much has been gathered in total (≈ four full rim-to-middle gathers). */
export const GATHER_PENALTY_FULL = 0.03;

// ---------------------------------------------------------------- read-outs
export const OUTLINE_RAYS = 72;
/** Roundness reads 0 at this coefficient of variation of the outline radius. */
export const ROUNDNESS_CV_AT_ZERO = 0.22;
/** Completion (Q3): mean outline radius / TARGET_RADIUS. */
export const COMPLETE_SIZE = 0.85;
/** Evenness ignores the outer rim band (fraction of the local outline radius). */
export const EVENNESS_RIM_FRACTION = 0.82;

// ---------------------------------------------------------------- look (D2)
/**
 * 2026-12-01 (finding e: a thinned middle looked like a hole): until stage 3 (tearing) gives thin dough a meaning, the heatmap draws
 * the dough inside its own outline at least this thick (x ideal) -- opaque, a pale cream, never the board showing through. Only the
 * drawing: the model, the read-outs and the shapes handed downstream read the true thickness. The floor fades out over the rim band
 * (from DISPLAY_FLOOR_RIM_INNER to DISPLAY_FLOOR_RIM_OUTER dough-percent inside the outline), so the dough's own edge stays soft.
 */
export const DISPLAY_FLOOR = 0.65;
export const DISPLAY_FLOOR_RIM_INNER = 6;
export const DISPLAY_FLOOR_RIM_OUTER = 2;
/** Finding c: dough a gather has just thickened glows warmer for a moment (full at this many x ideal of added thickness) ... */
export const GATHER_GLOW_FULL = 0.4;
/** ... and the glow fades this long (ms) after the finger lifts. */
export const GATHER_GLOW_FADE_MS = 1400;

/** Heatmap ramp: thin end (see-through) and the thick end, as multiples of IDEAL_THICKNESS. */
/** Round 3: 0.45 -> 0.6, so the whole thin end of the ramp is on screen above the drawing floor (DISPLAY_FLOOR 0.65). */
export const RAMP_THIN = 0.6;
export const RAMP_THICK = 3.2;
