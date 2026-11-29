/**
 * Dough Lab (生地作りの見直し 試作): every tunable number of the prototype, in one place.
 *
 * Coordinates are the lab's own 0..100 box (the board), centre (50, 50). Thickness is normalised so the fresh ball is 1.0.
 * All values are provisional (仮置き): they exist to be changed while touching the prototype on a 390x844 phone. Nothing in the
 * production game reads this file -- see docs/design/TETO_DOUGH-SHAPING-2.0_DESIGN.md §3 / §9 for what each one means and why.
 */

/** Board centre (lab units). The target ring and every metric are measured from here. */
export const LAB_CENTER = 50;
/** Radius of the target ring (lab units). Leaves ~12 units of board outside it for overshoot. */
export const TARGET_RADIUS = 38;

/** Fresh ball: radius (lab units) and the number of dough particles it is made of (hex lattice). */
export const BALL_RADIUS = 15;
export const PARTICLE_SPACING = 0.42;

/** Thickness grid (read-out only): cells per side over the 0..100 box. */
export const GRID_SIZE = 40;
/** A cell counts as dough (covered) from this normalised thickness up. */
/** Ideal finished thickness: the ball's volume spread exactly over the target disc (= (BALL_RADIUS / TARGET_RADIUS)^2 ≈ 0.156). */
export const IDEAL_THICKNESS = (BALL_RADIUS / TARGET_RADIUS) ** 2;

/** A cell counts as dough (covered) from this normalised thickness up (≈ 0.35 x ideal: thinner reads as a hole). */
export const COVER_MIN = IDEAL_THICKNESS * 0.35;

// ---------------------------------------------------------------- 押す (press)
/** A press is a TAP until the finger has been down this long without moving (ms); after that it is a HOLD. */
export const HOLD_START_MS = 170;
/** A finger that moved more than this many CSS px from where it went down is a stroke, not a press. */
export const MOVE_SLOP_PX = 9;
/** TAP: brush radius (lab units) and how far it pushes the dough out (fraction of the distance from the finger, capped at the brush). */
export const TAP_BRUSH_RADIUS = 11;
export const TAP_STRENGTH = 0.12;
/** HOLD: the brush grows from TAP_BRUSH_RADIUS to this radius over HOLD_GROW_MS (ease-out), pressing at HOLD_RATE_PER_S. */
export const HOLD_BRUSH_RADIUS_MAX = 22;
export const HOLD_GROW_MS = 900;
export const HOLD_RATE_PER_S = 0.45;
/** Beyond the brush the push decays over this many brush radii (the dough outside the finger is shoved, less the farther it is). */
export const PRESS_FAR_DECAY = 1.0;
/** Pressing stops working as the dough under the finger flattens: full strength while it is at least PRESS_FULL_AT x ideal thick,
 *  fading to nothing at PRESS_FLOOR x ideal. So pressing alone flattens the ball into a thick disc (~70 % of the ring), never a pizza:
 *  the last part is the stroke's job (design §2.1). */
export const PRESS_FULL_AT = 2.8;
export const PRESS_FLOOR = 1.4;

// ---------------------------------------------------------------- 広げる (stroke)
/** How much of the finger's own outward travel the dough ahead of it follows (1 = the edge moves with the finger). */
export const STROKE_GAIN = 0.34;
/** Width of the band the stroke acts on, across the stroke (gaussian sigma, lab units). */
export const STROKE_LATERAL_SIGMA = 11;
/** Behind the finger, the push fades to zero over this distance (lab units): this band is where the dough is stretched thin. */
export const STROKE_BEHIND_RAMP = 10;
/** Sub-step length (lab units): a stroke is applied in steps no longer than this, so the result does not depend on the pointer rate. */
export const STROKE_SUBSTEP = 0.8;
/** A stroke only spreads while the finger is on (or just past) the dough: this many lab units beyond the last covered point. */
export const STROKE_EDGE_MARGIN = 3;
/** Inside this radius around the board centre the stroke's own direction is used as-is (there is no "outward" yet). */
export const STROKE_CENTER_DEADZONE = 4;

// ---------------------------------------------------------------- read-outs
/** Rays the outline (and the roundness) is measured on. */
export const OUTLINE_RAYS = 72;
/** Roundness reads 0 % at this coefficient of variation of the outline radius (0 = perfect circle reads 100 %). */
export const ROUNDNESS_CV_AT_ZERO = 0.22;
/** "Big enough" for the prototype's 完了 badge: mean outline radius / TARGET_RADIUS. */
export const COMPLETE_SIZE = 0.9;
/** Evenness ignores the outer rim band (fraction of the local outline radius) where a hand-made crust is naturally thicker. */
export const EVENNESS_RIM_FRACTION = 0.82;

// ---------------------------------------------------------------- heatmap
/** Heatmap ramp anchors, as multiples of IDEAL_THICKNESS: thin (see-through) / ideal / thick. */
export const RAMP_THIN = 0.45;
export const RAMP_THICK = 3.2;
/** Below this multiple of IDEAL_THICKNESS a cell is drawn in the thin-warning tint (design §6: 破れそうな所). */
export const THIN_WARN = 0.6;
