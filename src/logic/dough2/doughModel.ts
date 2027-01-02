/**
 * Dough Shaping 2.0 (docs/design/TETO_DOUGH-SHAPING-2.0_DESIGN.md §3): the thickness model of the shop-model DOUGH step -- pure, no DOM,
 * no React, no clock (time comes in as arguments). Ported from the prototype (src/dev/doughLab/doughLabModel.ts) into the round
 * dough's own dough-percent space, with the 2026-11-30 play-test retune and the gather stroke (D1) added.
 *
 * The dough is a cloud of equal-mass PARTICLES (a hex lattice filling the fresh ball). Gestures move particles; nothing ever creates
 * or removes one, so the total amount of dough is conserved exactly and "spread wider" always means "thinner". The THICKNESS is read
 * out onto a GRID_SIZE x GRID_SIZE grid (bilinear splat + a 1-2-1 blur), normalised so the fresh ball is 1.0. The outline, size,
 * roundness, evenness, the heatmap and the two shapes handed downstream (the 8-point `DoughShape`, the 16 x 16 `SquareDough`) are all
 * read from that grid.
 *
 * Three operators, one idea -- move the dough with the finger:
 *   - press  (押す): radial, around the finger. Inside the brush the dough is scaled outward (thinned); beyond it, shoved outward by an
 *     area-preserving amount that fades with distance. Flat dough resists (PRESS_FLOOR), so pressing alone never finishes the step.
 *   - spread (広げる): along an outward stroke. The band from just behind the finger to the edge ahead is stretched evenly; dough that is
 *     already thin is not stretched further (STROKE_THIN_GUARD, feedback 1: no hollow middle).
 *   - gather (寄せる, D1): along an inward stroke. Dough behind the finger (outward) is pulled after it into a narrow band, thickening a
 *     thin spot or closing a hole -- and leaving that band as a ridge, so the evenness drops ("直せるが綺麗には戻らない").
 * The walls: a round dough is kept on the round board (the dough element's circle); a square dough inside the square pan (design §7).
 */
import { DOUGH_CENTER } from "../pizzaCoordinates";
import { DOUGH_SHAPE_MIN_RADIUS, DOUGH_SHAPE_POINTS, DOUGH_SHAPE_TECHNICAL_MAX_RADIUS, type DoughShape } from "../doughShape";
import { SQUARE_PAN_HALF_SIDE } from "../pan/panGeometry";
import {
  SQUARE_DOUGH_GRID,
  SQUARE_DOUGH_MAX_THICKNESS,
  isSquareCellOnPan,
  squareCellCenterPercent,
  squareCellIndex,
  squareDoughCoverage,
  areAllCornersReached,
  type SquareDough,
} from "../pan/squareDough";
import {
  BALL_RADIUS,
  COVER_MIN,
  DISPLAY_FLOOR,
  DISPLAY_FLOOR_RIM_INNER,
  DISPLAY_FLOOR_RIM_OUTER,
  EVENNESS_RIM_FRACTION,
  GATHER_EVENNESS_PENALTY_MAX,
  GATHER_GAIN,
  GATHER_GLOW_FULL,
  GATHER_PUSH_DEPTH,
  GATHER_PUSH_GAIN,
  GATHER_PENALTY_FULL,
  GATHER_LATERAL_SIGMA,
  GATHER_REACH,
  GRID_SIZE,
  HOLD_BRUSH_RADIUS_MAX,
  HOLD_GROW_MS,
  HOLD_MAX_MS,
  HOLD_RATE_PER_S,
  HOLD_SLOW_FROM_MS,
  HOLD_SLOW_GUARD,
  HOLD_SLOW_RATE_PER_S,
  IDEAL_THICKNESS,
  OUTLINE_RAYS,
  PARTICLE_SPACING,
  PRESS_FAR_DECAY,
  PRESS_FLOOR,
  PRESS_FULL_AT,
  RAMP_THICK,
  RAMP_THIN,
  ROUNDNESS_CV_AT_ZERO,
  START_EDGE_MARGIN,
  STROKE_BEHIND_RAMP,
  STROKE_CENTER_DEADZONE,
  STROKE_GAIN,
  STROKE_LATERAL_SIGMA,
  STROKE_SUBSTEP,
  STROKE_THIN_GUARD,
  STROKE_THIN_GUARD_SQUARE,
  SQUARE_FAN_RAMP,
  SQUARE_FAN_LOOK,
  SQUARE_STROKE_FAN,
  TAP_BRUSH_RADIUS,
  TAP_STRENGTH,
  TARGET_RADIUS,
} from "./dough2Params";

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Which walls hold the dough: the round board (the 0..100 box) or the square pan. */
export type DoughWalls = "round" | "square";

/** The dough. Mutable on purpose: a gesture moves ~4.6 k particles per pointer event. */
export interface Dough2 {
  readonly walls: DoughWalls;
  readonly xs: Float64Array;
  readonly ys: Float64Array;
  /** Total displacement done by gather strokes, as "the whole dough moved this many ball radii": the record that this dough was patched (D1). */
  gathered: number;
}

/** Thickness per grid cell, row-major (row = y). */
export type ThicknessGrid = Float64Array;

const CELL = 100 / GRID_SIZE;
const PARTICLE_AREA = PARTICLE_SPACING * PARTICLE_SPACING * (Math.sqrt(3) / 2);
const SQUARE_MIN = DOUGH_CENTER - SQUARE_PAN_HALF_SIDE + 0.5;
const SQUARE_MAX = DOUGH_CENTER + SQUARE_PAN_HALF_SIDE - 0.5;

// ------------------------------------------------------------------------------------------------------------- creation

/** A fresh ball: a hex lattice of particles filling a disc of BALL_RADIUS around the centre. Deterministic. */
export function createBall(walls: DoughWalls = "round", radius: number = BALL_RADIUS): Dough2 {
  const xs: number[] = [];
  const ys: number[] = [];
  const rowStep = PARTICLE_SPACING * (Math.sqrt(3) / 2);
  const rows = Math.ceil(radius / rowStep);
  const cols = Math.ceil(radius / PARTICLE_SPACING) + 1;
  for (let r = -rows; r <= rows; r++) {
    const y = r * rowStep;
    const offset = (r & 1) === 0 ? 0 : PARTICLE_SPACING / 2;
    for (let c = -cols; c <= cols; c++) {
      const x = c * PARTICLE_SPACING + offset;
      if (x * x + y * y <= radius * radius) {
        xs.push(DOUGH_CENTER + x);
        ys.push(DOUGH_CENTER + y);
      }
    }
  }
  return { walls, xs: Float64Array.from(xs), ys: Float64Array.from(ys), gathered: 0 };
}

export function cloneDough(d: Dough2): Dough2 {
  return { walls: d.walls, xs: Float64Array.from(d.xs), ys: Float64Array.from(d.ys), gathered: d.gathered };
}

/** Overwrites `target` with `source` (same particle count): a cancelled gesture puts its snapshot back. */
export function restoreDough(target: Dough2, source: Dough2): void {
  target.xs.set(source.xs);
  target.ys.set(source.ys);
  target.gathered = source.gathered;
}

/** The round board's wall: the dough element's own circle (a touch inside the border box's edge). */
export const ROUND_WALL_RADIUS = 49.5;

function clampTo(d: Dough2, i: number): void {
  if (d.walls === "round") {
    const dx = d.xs[i] - DOUGH_CENTER;
    const dy = d.ys[i] - DOUGH_CENTER;
    const r = Math.hypot(dx, dy);
    if (r > ROUND_WALL_RADIUS) {
      d.xs[i] = DOUGH_CENTER + (dx / r) * ROUND_WALL_RADIUS;
      d.ys[i] = DOUGH_CENTER + (dy / r) * ROUND_WALL_RADIUS;
    }
    return;
  }
  const lo = SQUARE_MIN;
  const hi = SQUARE_MAX;
  const x = d.xs[i];
  const y = d.ys[i];
  d.xs[i] = x < lo ? lo : x > hi ? hi : x;
  d.ys[i] = y < lo ? lo : y > hi ? hi : y;
}

// ------------------------------------------------------------------------------------------------------------- read-out

/** Particles -> thickness grid: bilinear splat (mass-exact), then a separable 1-2-1 blur. */
export function buildThicknessGrid(d: Dough2): ThicknessGrid {
  const n = GRID_SIZE;
  const raw = new Float64Array(n * n);
  const perParticle = PARTICLE_AREA / (CELL * CELL);
  for (let i = 0; i < d.xs.length; i++) {
    const gx = d.xs[i] / CELL - 0.5;
    const gy = d.ys[i] / CELL - 0.5;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const fx = gx - x0;
    const fy = gy - y0;
    splat(raw, x0, y0, (1 - fx) * (1 - fy) * perParticle);
    splat(raw, x0 + 1, y0, fx * (1 - fy) * perParticle);
    splat(raw, x0, y0 + 1, (1 - fx) * fy * perParticle);
    splat(raw, x0 + 1, y0 + 1, fx * fy * perParticle);
  }
  const tmp = new Float64Array(n * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const c = raw[y * n + x];
      tmp[y * n + x] = ((x > 0 ? raw[y * n + x - 1] : c) + 2 * c + (x < n - 1 ? raw[y * n + x + 1] : c)) / 4;
    }
  }
  const out = new Float64Array(n * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const c = tmp[y * n + x];
      out[y * n + x] = ((y > 0 ? tmp[(y - 1) * n + x] : c) + 2 * c + (y < n - 1 ? tmp[(y + 1) * n + x] : c)) / 4;
    }
  }
  return out;
}

function splat(grid: Float64Array, x: number, y: number, v: number): void {
  const n = GRID_SIZE;
  const cx = x < 0 ? 0 : x >= n ? n - 1 : x;
  const cy = y < 0 ? 0 : y >= n ? n - 1 : y;
  grid[cy * n + cx] += v;
}

/** Total dough on a grid, in balls (1.0 for any dough made from one fresh ball). */
export function gridVolume(grid: ThicknessGrid): number {
  let sum = 0;
  for (let i = 0; i < grid.length; i++) sum += grid[i];
  return (sum * CELL * CELL) / (Math.PI * BALL_RADIUS * BALL_RADIUS);
}

/** Bilinear thickness at a point (0 off the grid). */
export function sampleThickness(grid: ThicknessGrid, x: number, y: number): number {
  const n = GRID_SIZE;
  const gx = x / CELL - 0.5;
  const gy = y / CELL - 0.5;
  if (!(gx >= -0.5 && gy >= -0.5 && gx <= n - 0.5 && gy <= n - 0.5)) return 0;
  const x0 = Math.max(0, Math.min(n - 1, Math.floor(gx)));
  const y0 = Math.max(0, Math.min(n - 1, Math.floor(gy)));
  const x1 = Math.min(n - 1, x0 + 1);
  const y1 = Math.min(n - 1, y0 + 1);
  const fx = Math.max(0, Math.min(1, gx - x0));
  const fy = Math.max(0, Math.min(1, gy - y0));
  const top = grid[y0 * n + x0] * (1 - fx) + grid[y0 * n + x1] * fx;
  const bottom = grid[y1 * n + x0] * (1 - fx) + grid[y1 * n + x1] * fx;
  return top * (1 - fy) + bottom * fy;
}

/**
 * Whether a point is on the dough: covered there, within `margin` of a covered point on the way to the centre, or inside the
 * dough's outline (covered further out on the same ray from the centre). The last case is a thin spot in the middle of the dough:
 * a finger there is on the dough (2026-12-01: a thinned square middle used to read as "off the dough" and ignored every press).
 */
export function isOnDough(grid: ThicknessGrid, p: Point, margin: number = START_EDGE_MARGIN): boolean {
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return false;
  if (sampleThickness(grid, p.x, p.y) >= COVER_MIN) return true;
  const dx = DOUGH_CENTER - p.x;
  const dy = DOUGH_CENTER - p.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-9) {
    for (let k = 0; k < 8; k++) if (isOnDough(grid, { x: p.x + Math.cos((k * Math.PI) / 4), y: p.y + Math.sin((k * Math.PI) / 4) }, margin)) return true;
    return false;
  }
  const k = Math.min(margin, len) / len;
  if (sampleThickness(grid, p.x + dx * k, p.y + dy * k) >= COVER_MIN) return true;
  for (let s = 1; s <= 72 - len; s += 1) {
    const x = p.x - (dx / len) * s;
    const y = p.y - (dy / len) * s;
    if (x < 0 || y < 0 || x > 100 || y > 100) break;
    if (sampleThickness(grid, x, y) >= COVER_MIN) return true;
  }
  return false;
}

// ------------------------------------------------------------------------------------------------------------- press

/** HOLD: brush radius after `heldMs` of holding (ease-out from the tap brush to the max brush). */
export function holdBrushRadius(heldMs: number): number {
  const t = Math.max(0, Math.min(1, heldMs / HOLD_GROW_MS));
  return TAP_BRUSH_RADIUS + (HOLD_BRUSH_RADIUS_MAX - TAP_BRUSH_RADIUS) * (1 - (1 - t) * (1 - t));
}

/** Flat dough resists pressing: 1 at PRESS_FULL_AT x ideal or thicker under the finger, 0 at PRESS_FLOOR x ideal or thinner. */
export function pressResistance(thicknessUnderFinger: number): number {
  const k = thicknessUnderFinger / IDEAL_THICKNESS;
  return Math.max(0, Math.min(1, (k - PRESS_FLOOR) / (PRESS_FULL_AT - PRESS_FLOOR)));
}

/** Radial push around `at` (see the file header). `strength` <= 0 or a non-finite input is a no-op. Mutates `d`. */
export function applyPress(d: Dough2, at: Point, radius: number, strength: number): void {
  if (!Number.isFinite(strength) || !(strength > 0) || !Number.isFinite(radius) || !(radius > 0) || !Number.isFinite(at.x) || !Number.isFinite(at.y)) return;
  const far = radius * PRESS_FAR_DECAY;
  for (let i = 0; i < d.xs.length; i++) {
    const dx = d.xs[i] - at.x;
    const dy = d.ys[i] - at.y;
    const r = Math.hypot(dx, dy);
    if (r < 1e-9) continue;
    const shift = strength * (r < radius ? r : ((radius * radius) / r) * Math.exp(-(r - radius) / far));
    d.xs[i] += (dx / r) * shift;
    d.ys[i] += (dy / r) * shift;
    clampTo(d, i);
  }
}

/** One TAP at `at` (resistance read from the dough as it is before the tap). */
export function applyTap(d: Dough2, at: Point): void {
  const grid = buildThicknessGrid(d);
  applyPress(d, at, TAP_BRUSH_RADIUS, TAP_STRENGTH * pressResistance(sampleThickness(grid, at.x, at.y)));
}

/**
 * HOLD from `fromMs` to `toMs` of holding, in <= 50 ms slices (frame-rate independent). Two parts, one gesture:
 *   - up to HOLD_MAX_MS: the press (押す) -- the radial push of a tap, growing with the brush; flat dough resists it (PRESS_FLOOR).
 *   - from HOLD_SLOW_FROM_MS on: the slow spread (2026-12-01, finding b: 「押しっぱなしで広がる」) -- the whole dough eases outward
 *     around the finger at HOLD_SLOW_RATE_PER_S, slower than strokes, each bit of dough only while it is thicker than the strokes'
 *     own thin guard. So a long enough hold alone reaches the completion size, and never thins the dough into a hole.
 */
export function applyHold(d: Dough2, at: Point, fromMs: number, toMs: number): void {
  if (!Number.isFinite(at.x) || !Number.isFinite(at.y) || !Number.isFinite(fromMs) || !Number.isFinite(toMs)) return;
  const from = Math.max(0, fromMs);
  const pressTo = Math.min(toMs, HOLD_MAX_MS);
  const pressTotal = pressTo - from;
  if (pressTotal > 0) {
    const slices = Math.max(1, Math.ceil(pressTotal / 50));
    const step = pressTotal / slices;
    for (let s = 0; s < slices; s++) {
      const mid = from + (s + 0.5) * step;
      const grid = buildThicknessGrid(d);
      applyPress(d, at, holdBrushRadius(mid), HOLD_RATE_PER_S * (step / 1000) * pressResistance(sampleThickness(grid, at.x, at.y)));
    }
  }
  const slowFrom = Math.max(from, HOLD_SLOW_FROM_MS);
  const slowTotal = toMs - slowFrom;
  if (slowTotal > 0) {
    const slices = Math.max(1, Math.ceil(slowTotal / 50));
    const step = slowTotal / slices;
    for (let s = 0; s < slices; s++) applySlowSpread(d, at, step);
  }
}

/** HOLD_SLOW_RATE_PER_S: one slice of the slow spread (see applyHold). Mutates `d`. */
function applySlowSpread(d: Dough2, at: Point, ms: number): void {
  const k = HOLD_SLOW_RATE_PER_S * (ms / 1000);
  if (!(k > 0)) return;
  const grid = buildThicknessGrid(d);
  for (let i = 0; i < d.xs.length; i++) {
    const w = k * guardAt(sampleThickness(grid, d.xs[i], d.ys[i]) / IDEAL_THICKNESS, HOLD_SLOW_GUARD);
    if (w <= 0) continue;
    d.xs[i] += (d.xs[i] - at.x) * w;
    d.ys[i] += (d.ys[i] - at.y) * w;
    clampTo(d, i);
  }
}

// ------------------------------------------------------------------------------------------------------------- strokes

/** Cosine of a motion against the outward radial at `a` (1 = straight out, -1 = straight in); 1 inside the centre dead zone. */
export function radialCos(a: Point, vx: number, vy: number): number {
  const rx = a.x - DOUGH_CENTER;
  const ry = a.y - DOUGH_CENTER;
  const rl = Math.hypot(rx, ry);
  const vl = Math.hypot(vx, vy);
  if (vl < 1e-12) return 0;
  if (rl < STROKE_CENTER_DEADZONE) return 1;
  return (rx * vx + ry * vy) / (rl * vl);
}

export type StrokeMode = "spread" | "gather";

/**
 * The finger moved from `from` to `to`. Applied in sub-steps of at most STROKE_SUBSTEP so the result does not depend on the pointer
 * rate. `origin` is where the stroke began. A spread stroke acts only on the outward part of each sub-step, a gather stroke only on
 * the inward part. Returns how many sub-steps changed the dough. Mutates `d`.
 */
export function applyStroke(d: Dough2, mode: StrokeMode, from: Point, to: Point, origin: Point = from): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  if (!(len > 1e-9) || !Number.isFinite(len)) return 0;
  const steps = Math.max(1, Math.ceil(len / STROKE_SUBSTEP));
  let applied = 0;
  for (let s = 0; s < steps; s++) {
    const a = { x: from.x + (dx * s) / steps, y: from.y + (dy * s) / steps };
    const vx = dx / steps;
    const vy = dy / steps;
    const changed = mode === "spread" ? spreadStep(d, a, vx, vy, origin) : gatherStep(d, a, vx, vy);
    if (changed) applied++;
  }
  return applied;
}

function distanceToEdge(grid: ThicknessGrid, a: Point, ux: number, uy: number): number {
  let last = 0;
  for (let s = 0.5; s <= 100; s += 0.5) {
    const x = a.x + ux * s;
    const y = a.y + uy * s;
    if (x < 0 || y < 0 || x > 100 || y > 100) break;
    if (sampleThickness(grid, x, y) >= COVER_MIN) last = s;
  }
  return last;
}

/** Over the last this-many units before the wall a spread stroke fades out (see spreadStep). */
export const WALL_ROOM_FADE = 5;

/** Distance from `p` along (ux, uy) to the wall. */
function wallRoom(walls: DoughWalls, p: Point, ux: number, uy: number): number {
  if (walls === "round") {
    // |p + t u - c| = R  ->  t^2 + 2 t (u.(p-c)) + |p-c|^2 - R^2 = 0
    const px = p.x - DOUGH_CENTER;
    const py = p.y - DOUGH_CENTER;
    const b = ux * px + uy * py;
    const c = px * px + py * py - ROUND_WALL_RADIUS * ROUND_WALL_RADIUS;
    const disc = b * b - c;
    return disc <= 0 ? 0 : Math.max(0, -b + Math.sqrt(disc));
  }
  const tx = ux > 1e-9 ? (SQUARE_MAX - p.x) / ux : ux < -1e-9 ? (SQUARE_MIN - p.x) / ux : Infinity;
  const ty = uy > 1e-9 ? (SQUARE_MAX - p.y) / uy : uy < -1e-9 ? (SQUARE_MIN - p.y) / uy : Infinity;
  return Math.max(0, Math.min(tx, ty));
}

/** 0 at or below 0.6 x the walls' guard (x ideal), 1 at the guard and above (smooth). */
function thinGuard(walls: DoughWalls, thickness: number): number {
  return guardAt(thickness / IDEAL_THICKNESS, walls === "square" ? STROKE_THIN_GUARD_SQUARE : STROKE_THIN_GUARD);
}

/** 0 at or below 0.6 x `guard`, 1 at `guard` and above (smooth); `ratio` is thickness / IDEAL_THICKNESS. */
function guardAt(ratio: number, guard: number): number {
  const lo = guard * 0.6;
  const t = Math.max(0, Math.min(1, (ratio - lo) / (guard - lo)));
  return t * t * (3 - 2 * t);
}

function spreadStep(d: Dough2, a: Point, vx: number, vy: number, origin: Point): boolean {
  const k = Math.max(0, radialCos(a, vx, vy));
  if (k <= 0) return false;
  const grid = buildThicknessGrid(d);
  if (!isOnDough(grid, a)) return false;
  const vl = Math.hypot(vx, vy);
  const ux = vx / vl;
  const uy = vy / vl;
  const edge = distanceToEdge(grid, a, ux, uy);
  const span = edge + STROKE_BEHIND_RAMP;
  // feedback 1: the stroke grips the dough under the finger; where that is already thin, it slides over it and moves nothing
  // once the edge ahead is against the wall there is nowhere to spread to: pushing on would only pile dough at the wall and thin
  // the band behind it into holes, so the stroke fades out over the last WALL_ROOM_FADE units of room
  const room = wallRoom(d.walls, { x: a.x + ux * edge, y: a.y + uy * edge }, ux, uy);
  const gain = STROKE_GAIN * k * thinGuard(d.walls, sampleThickness(grid, a.x, a.y)) * Math.min(1, room / WALL_ROOM_FADE);
  if (gain <= 0) return false;
  const twoSigma2 = 2 * STROKE_LATERAL_SIGMA * STROKE_LATERAL_SIGMA;
  // the fan is for strokes toward a corner: full on a diagonal, none along an axis (|sin 2θ|) -- and only once the wall the stroke
  // heads for is covered, so the corner fills first and then the sides beside it
  let fan = 0;
  if (d.walls === "square") {
    const toWall = wallRoom(d.walls, a, ux, uy);
    const atWall = sampleThickness(grid, a.x + ux * Math.max(0, toWall - SQUARE_FAN_LOOK * 2), a.y + uy * Math.max(0, toWall - SQUARE_FAN_LOOK * 2));
    fan = SQUARE_STROKE_FAN * Math.abs(2 * ux * uy) * smoothstep(0, 0.2, atWall / IDEAL_THICKNESS);
  }
  let moved = false;
  for (let i = 0; i < d.xs.length; i++) {
    const rx = d.xs[i] - a.x;
    const ry = d.ys[i] - a.y;
    const ahead = rx * ux + ry * uy;
    if (ahead <= -STROKE_BEHIND_RAMP) continue;
    // dough behind where the stroke began stays put
    if ((d.xs[i] - origin.x) * ux + (d.ys[i] - origin.y) * uy < 0) continue;
    const lateral = rx * uy - ry * ux;
    const wl = Math.exp(-(lateral * lateral) / twoSigma2);
    if (wl < 1e-4) continue;
    const wa = Math.min(1, (ahead + STROKE_BEHIND_RAMP) / span);
    // feedback 1: dough that is already thin where it lies is not stretched further
    const wg = thinGuard(d.walls, sampleThickness(grid, d.xs[i], d.ys[i]));
    const w = gain * wl * wa * wg;
    if (w <= 0) continue;
    d.xs[i] += vx * w;
    d.ys[i] += vy * w;
    if (fan > 0 && ahead > 0) {
      // square pan: the dough ahead also flows sideways into the empty pan beside the stroke, so a stroke toward a corner fills the
      // sides next to it too. Only into thin / empty pan: where the pan beside it is already covered nothing flows, so the fan
      // never piles dough against a wall
      const sign = lateral < 0 ? -1 : 1;
      const sx = uy * sign;
      const sy = -ux * sign;
      const beside = sampleThickness(grid, d.xs[i] + sx * SQUARE_FAN_LOOK, d.ys[i] + sy * SQUARE_FAN_LOOK) / IDEAL_THICKNESS;
      const room = Math.min(1, wallRoom(d.walls, { x: d.xs[i], y: d.ys[i] }, sx, sy) / SQUARE_FAN_LOOK);
      const side = fan * vl * w * Math.min(1, Math.abs(lateral) / SQUARE_FAN_RAMP) * (1 - smoothstep(0.3, 0.8, beside)) * room;
      d.xs[i] += sx * side;
      d.ys[i] += sy * side;
    }
    clampTo(d, i);
    moved = true;
  }
  return moved;
}

function gatherStep(d: Dough2, a: Point, vx: number, vy: number): boolean {
  const k = Math.max(0, -radialCos(a, vx, vy));
  if (k <= 0) return false;
  const grid = buildThicknessGrid(d);
  const vl = Math.hypot(vx, vy);
  const ux = vx / vl;
  const uy = vy / vl;
  // 2026-12-01 (round 2): what the finger works on -- the dough behind it (outward) all the way to the dough's own edge, not a fixed
  // reach, so a long tip comes along; and the dough just ahead of it, which it pushes in front of it (a finger coming in from off the
  // dough pushes the edge inward). Nothing there (the finger is crossing the bare board): nothing happens.
  const edgeBehind = distanceToEdge(grid, a, -ux, -uy);
  const reach = Math.max(GATHER_REACH, edgeBehind + 2);
  const covered = (s: number) => sampleThickness(grid, a.x + ux * s, a.y + uy * s) >= COVER_MIN;
  if (!covered(0) && !covered(GATHER_PUSH_DEPTH * 0.5) && !covered(-reach * 0.5) && !isOnDough(grid, a)) return false;
  const gain = GATHER_GAIN * k;
  // the push is the finger meeting the dough's edge from outside: full with no dough behind the finger, gone once the finger is
  // GATHER_PUSH_DEPTH inside -- so inside the dough (closing a thin spot or a hole) the gather only pulls dough in behind it
  const push = GATHER_PUSH_GAIN * k * Math.max(0, 1 - edgeBehind / GATHER_PUSH_DEPTH);
  const twoSigma2 = 2 * GATHER_LATERAL_SIGMA * GATHER_LATERAL_SIGMA;
  let moved = false;
  let gathered = 0;
  for (let i = 0; i < d.xs.length; i++) {
    const rx = d.xs[i] - a.x;
    const ry = d.ys[i] - a.y;
    const along = rx * ux + ry * uy; // > 0: ahead of the finger (inward), < 0: behind it (outward)
    if (along >= GATHER_PUSH_DEPTH || -along >= reach) continue;
    const lateral = rx * uy - ry * ux;
    const wl = Math.exp(-(lateral * lateral) / twoSigma2);
    if (wl < 1e-4) continue;
    const w = along >= 0 ? push * wl * (1 - along / GATHER_PUSH_DEPTH) : gain * wl * (1 - (0.15 * -along) / reach);
    d.xs[i] += vx * w;
    d.ys[i] += vy * w;
    clampTo(d, i);
    gathered += vl * w;
    moved = true;
  }
  // in "the whole dough moved one ball radius" units, so the penalty scale does not depend on the particle count
  d.gathered += gathered / (d.xs.length * BALL_RADIUS);
  return moved;
}

// ------------------------------------------------------------------------------------------------------------- metrics

export interface Dough2Metrics {
  /** Outline radius on OUTLINE_RAYS rays from the board centre (0 where no dough). */
  readonly outline: readonly number[];
  /** mean outline radius / TARGET_RADIUS (round completion, Q3). */
  readonly size: number;
  /** 0..1: 1 - CV(outline) / ROUNDNESS_CV_AT_ZERO, clamped. */
  readonly roundness: number;
  /** 0..1: 1 - CV(thickness) over the covered cells inside the rim band. Stage 4 (doughScore) reads it; gathering lowers it (D1). */
  readonly evenness: number;
  /** Cells well inside the outline that hold no dough (holes). */
  readonly holeCells: number;
  /** Thinnest covered interior cell / IDEAL_THICKNESS (stage 3's tear input; Infinity when there is none). */
  readonly thinnestRatio: number;
  /** See `Dough2.gathered`. */
  readonly gathered: number;
}

export function measureOutline(grid: ThicknessGrid, rays: number = OUTLINE_RAYS): number[] {
  const out: number[] = [];
  for (let k = 0; k < rays; k++) {
    const angle = (k / rays) * Math.PI * 2;
    const cx = Math.cos(angle);
    const cy = Math.sin(angle);
    let last = 0;
    let prev = sampleThickness(grid, DOUGH_CENTER, DOUGH_CENTER);
    for (let r = 0.5; r <= 72; r += 0.5) {
      const t = sampleThickness(grid, DOUGH_CENTER + cx * r, DOUGH_CENTER + cy * r);
      if (prev >= COVER_MIN && t < COVER_MIN) last = r - 0.5 + (0.5 * (prev - COVER_MIN)) / (prev - t);
      prev = t;
    }
    out.push(last);
  }
  return out;
}

function meanAndCv(values: readonly number[]): { mean: number; cv: number } {
  if (values.length === 0) return { mean: 0, cv: 0 };
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  if (mean <= 0) return { mean: 0, cv: 0 };
  const variance = values.reduce((s, v) => s + (v - mean) * (v - mean), 0) / values.length;
  return { mean, cv: Math.sqrt(variance) / mean };
}

/**
 * D1 「直せるが綺麗には戻らない」: a patched dough keeps a mark. The evenness is scaled down by up to GATHER_EVENNESS_PENALTY_MAX,
 * growing with the total gathered (saturating at GATHER_PENALTY_FULL), and `gathered` never decreases -- so no amount of pressing
 * afterwards brings a gathered dough's evenness back to where an untouched dough of the same thickness would be.
 */
export function gatherPenalty(gathered: number): number {
  if (!(gathered > 0)) return 0;
  return GATHER_EVENNESS_PENALTY_MAX * Math.min(1, gathered / GATHER_PENALTY_FULL);
}

export function roundnessOf(outline: readonly number[]): number {
  const { mean, cv } = meanAndCv(outline);
  if (mean <= 0) return 0;
  return Math.max(0, Math.min(1, 1 - cv / ROUNDNESS_CV_AT_ZERO));
}

export function computeMetrics(d: Dough2, grid: ThicknessGrid = buildThicknessGrid(d)): Dough2Metrics {
  const outline = measureOutline(grid);
  const { mean } = meanAndCv(outline);
  const n = GRID_SIZE;
  const interior: number[] = [];
  let holeCells = 0;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const px = (x + 0.5) * CELL - DOUGH_CENTER;
      const py = (y + 0.5) * CELL - DOUGH_CENTER;
      const r = Math.hypot(px, py);
      let angle = Math.atan2(py, px);
      if (angle < 0) angle += Math.PI * 2;
      const ray = Math.round((angle / (Math.PI * 2)) * outline.length) % outline.length;
      if (r > outline[ray] * EVENNESS_RIM_FRACTION) continue;
      const t = grid[y * n + x];
      if (t < COVER_MIN) holeCells++;
      else interior.push(t);
    }
  }
  const { cv } = meanAndCv(interior);
  return {
    outline,
    size: mean / TARGET_RADIUS,
    roundness: roundnessOf(outline),
    evenness: interior.length > 0 ? Math.max(0, Math.min(1, 1 - cv)) * (1 - gatherPenalty(d.gathered)) : 0,
    holeCells,
    thinnestRatio: interior.length > 0 ? Math.min(...interior) / IDEAL_THICKNESS : Number.POSITIVE_INFINITY,
    gathered: d.gathered,
  };
}

// ------------------------------------------------------------------------------------------------------------- downstream

/**
 * The 8-point `DoughShape` handed downstream (design §3.6, Q8): radius i is the mean of the outline rays in its 45° sector (centred on
 * its angle), so mean(radii) = mean(outline) and `doughSizeProgress` of the result equals `size` (up to the clamp to the shape's
 * valid range). Sauce boundary, CUT and the journal read only this, exactly as before.
 */
export function deriveDoughShape(outline: readonly number[]): DoughShape {
  const per = outline.length / DOUGH_SHAPE_POINTS;
  const radii: number[] = [];
  for (let p = 0; p < DOUGH_SHAPE_POINTS; p++) {
    let sum = 0;
    for (let k = 0; k < per; k++) {
      const ray = (Math.round(p * per - per / 2 + k) + outline.length) % outline.length;
      sum += outline[ray];
    }
    const r = sum / per;
    radii.push(Math.max(DOUGH_SHAPE_MIN_RADIUS, Math.min(DOUGH_SHAPE_TECHNICAL_MAX_RADIUS, r)));
  }
  return { radii };
}

/** The 16 x 16 `SquareDough` handed downstream for a square pan: thickness at each on-pan cell centre (uncovered = 0, capped at 1). */
export function deriveSquareDough(grid: ThicknessGrid): SquareDough {
  const thickness = new Array<number>(SQUARE_DOUGH_GRID * SQUARE_DOUGH_GRID).fill(0);
  for (let row = 0; row < SQUARE_DOUGH_GRID; row++) {
    for (let col = 0; col < SQUARE_DOUGH_GRID; col++) {
      if (!isSquareCellOnPan(row, col)) continue;
      const t = sampleThickness(grid, squareCellCenterPercent(col), squareCellCenterPercent(row));
      thickness[squareCellIndex(row, col)] = t < COVER_MIN ? 0 : Math.min(SQUARE_DOUGH_MAX_THICKNESS, t);
    }
  }
  return { thickness };
}

/** Square completion (design §7, Q1): every corner reached (the existing 85 %) and the pan covered (the existing 95 %). */
export const SQUARE_COMPLETE_COVERAGE = 0.95;
export function isSquareDough2Complete(dough: SquareDough): boolean {
  return areAllCornersReached(dough) && squareDoughCoverage(dough) >= SQUARE_COMPLETE_COVERAGE;
}

// ------------------------------------------------------------------------------------------------------------- look (D2)

type Rgb = readonly [number, number, number];
/** D2: raw-dough cream. The thick end is only a slightly deeper cream -- never brown (a baked look is the BAKE step's alone). */
// 2026-12-01 round 3 (厚みの見せ方): the same three creams, pulled further apart -- the thin end almost white, the thick end a
// deeper cream. Still R > G > B and light: never the gold / brown of a baked crust (that look is the BAKE step's alone).
const THIN_RGB: Rgb = [253, 249, 240];
const IDEAL_RGB: Rgb = [246, 233, 205];
const THICK_RGB: Rgb = [231, 207, 168];

function mix(a: Rgb, b: Rgb, t: number): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function smoothstep(lo: number, hi: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

/** One pixel for a thickness: cream, deeper cream when thick, paler and see-through when thin. [r, g, b, a] in 0..255. */
export function thicknessRgba(t: number): [number, number, number, number] {
  if (!(t > 0)) return [0, 0, 0, 0];
  const cover = smoothstep(COVER_MIN * 0.75, COVER_MIN * 1.3, t);
  const ratio = t / IDEAL_THICKNESS;
  let rgb: [number, number, number];
  let alpha: number;
  if (ratio <= 1) {
    const k = smoothstep(Math.log(RAMP_THIN), 0, Math.log(Math.max(ratio, 1e-6)));
    rgb = mix(THIN_RGB, IDEAL_RGB, k);
    // opaque down to SEE_THROUGH_BELOW x ideal; only the really thin film lets the board show through
    alpha = 1 - 0.18 * (1 - smoothstep(COVER_MIN / IDEAL_THICKNESS, SEE_THROUGH_BELOW, ratio));
  } else {
    rgb = mix(IDEAL_RGB, THICK_RGB, Math.min(1, Math.log(ratio) / Math.log(RAMP_THICK)));
    alpha = 1;
  }
  return [Math.round(rgb[0]), Math.round(rgb[1]), Math.round(rgb[2]), Math.round(255 * alpha * cover)];
}

/** Below this thickness (x ideal) the dough starts to let the board show through. */
export const SEE_THROUGH_BELOW = 0.5;

/** Relief light (from the top left) on the RELATIVE slope -- the prototype's shading, kept as is (D2). */
export const RELIEF_GAIN = 0.75;
export const RELIEF_LIMIT = 0.2;

/**
 * Round 3 (厚みの見せ方): a shade by thickness itself, on top of the relief -- thick dough sits in its own shadow, thin dough lifts a
 * little toward white. A neutral darkening (every channel alike), so it reads as shading, never as a colour or a bake. With the
 * creams above it puts the thin, the right and the thick dough about as far apart as the sauce heatmap's light and full coats.
 * Thin is the pale end, so stage 3's tear warning (THIN_WARN, below about 0.6 x ideal) continues the same direction.
 */
export const THICK_SHADE = 0.11;
export const THIN_LIFT = 0.03;
export function thicknessShade(t: number): number {
  const ratio = t / IDEAL_THICKNESS;
  if (!(ratio > 0)) return 1;
  if (ratio >= 1) return 1 - THICK_SHADE * Math.min(1, Math.log(ratio) / Math.log(RAMP_THICK)) ** 0.85;
  return 1 + THIN_LIFT * (1 - smoothstep(Math.log(RAMP_THIN), 0, Math.log(ratio)));
}

export interface HeatmapOptions {
  /** The dough's outline (measureOutline): inside it the drawing never goes thinner than DISPLAY_FLOOR (finding e). */
  readonly outline?: readonly number[];
  /** Thickness a gather has just added (per grid cell, >= 0) and how strongly to show it (0..1, fading): the warm glow (finding c). */
  readonly glow?: ThicknessGrid | null;
  readonly glowAmount?: number;
  /**
   * #951 round 2: the buffer to draw into (size x size x 4), reused frame after frame instead of a new 64 KB array per frame -- the DOUGH step
   * draws on every frame a finger moves or holds, and that churn of memory came just before the cut pizza's many canvases.
   */
  readonly out?: Uint8ClampedArray;
}

/** Outline radius at an angle, linearly between the rays. */
export function outlineRadiusAt(outline: readonly number[], angle: number): number {
  const n = outline.length;
  if (n === 0) return 0;
  let a = angle / (Math.PI * 2);
  a -= Math.floor(a);
  const f = a * n;
  const i0 = Math.floor(f) % n;
  const i1 = (i0 + 1) % n;
  const t = f - Math.floor(f);
  return outline[i0] * (1 - t) + outline[i1] * t;
}

/** The thickness the heatmap draws at a point: the true one, raised to DISPLAY_FLOOR well inside the outline (finding e). */
export function displayThickness(grid: ThicknessGrid, outline: readonly number[] | undefined, x: number, y: number): number {
  const t = sampleThickness(grid, x, y);
  if (!outline) return t;
  const floor = DISPLAY_FLOOR * IDEAL_THICKNESS;
  if (t >= floor) return t;
  const dx = x - DOUGH_CENTER;
  const dy = y - DOUGH_CENTER;
  const inside = outlineRadiusAt(outline, Math.atan2(dy, dx)) - Math.hypot(dx, dy);
  const w = smoothstep(DISPLAY_FLOOR_RIM_OUTER, DISPLAY_FLOOR_RIM_INNER, inside);
  return w > 0 ? t + (floor - t) * w : t;
}

/** Finding c: the glow colour a gather's fresh thickness is tinted toward -- a deeper cream (round 3: kept clear of the bake's gold). */
const GLOW_RGB: Rgb = [242, 222, 182];

/**
 * The heatmap image (size x size RGBA, row-major), sampled bilinearly from the grid, with the relief light. With `outline`, the dough
 * inside it is drawn no thinner than DISPLAY_FLOOR; with `glow`, what a gather just added glows warm.
 */
export function renderHeatmap(grid: ThicknessGrid, size: number, options: HeatmapOptions = {}): Uint8ClampedArray {
  const { outline, glow, glowAmount = 0, out } = options;
  const px = out && out.length === size * size * 4 ? out : new Uint8ClampedArray(new ArrayBuffer(size * size * 4));
  if (px === out) px.fill(0);
  const step = 100 / size;
  const thick = (x: number, y: number) => displayThickness(grid, outline, x, y);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const lx = (x + 0.5) * step;
      const ly = (y + 0.5) * step;
      const t = thick(lx, ly);
      const [r0, g0, b0, a] = thicknessRgba(t);
      if (a === 0) continue;
      let rgb: [number, number, number] = [r0, g0, b0];
      if (glow && glowAmount > 0) {
        const k = glowAmount * Math.min(1, sampleThickness(glow, lx, ly) / (GATHER_GLOW_FULL * IDEAL_THICKNESS));
        if (k > 0) rgb = mix(rgb, GLOW_RGB, k);
      }
      const gx = thick(lx + 1, ly) - thick(lx - 1, ly);
      const gy = thick(lx, ly + 1) - thick(lx, ly - 1);
      const light = Math.max(-RELIEF_LIMIT, Math.min(RELIEF_LIMIT, ((gx * 0.62 + gy * 0.78) / (t + IDEAL_THICKNESS)) * RELIEF_GAIN));
      const shade = (1 + light) * thicknessShade(t);
      const i = (y * size + x) * 4;
      px[i] = rgb[0] * shade;
      px[i + 1] = rgb[1] * shade;
      px[i + 2] = rgb[2] * shade;
      px[i + 3] = a;
    }
  }
  return px;
}

/** Finding c: thickness added since `base` (>= 0 per cell) -- what a gather in progress has piled up. */
export function thicknessGain(grid: ThicknessGrid, base: ThicknessGrid): ThicknessGrid {
  const out = new Float64Array(grid.length);
  for (let i = 0; i < grid.length; i++) out[i] = Math.max(0, grid[i] - base[i]);
  return out;
}

// ------------------------------------------------------------------------------------------------------------- downstream look

/**
 * Finding a (2026-12-01: the dough's shape was lost after DOUGH): the outline handed to the later steps' drawing -- the 72-ray outline,
 * lightly smoothed (a 1-2-1 pass, so the grid's stair-steps do not show), each ray kept to the shape's valid radius range.
 */
/** The largest a round dough's drawn outline may reach: the board circle, inside the dough element's own box (0..100). */
export const ROUND_DISPLAY_MAX_RADIUS = Math.min(DOUGH_SHAPE_TECHNICAL_MAX_RADIUS, DOUGH_CENTER);

/**
 * Issue #1452: suppresses narrow concave wedge cutouts (1–5 rays dropping sharply below both symmetric flanks)
 * in a round dough's display outline, while leaving broad asymmetry / oval shapes untouched.
 */
const WEDGE_NOTCH_MIN_DEPTH = 4.0;
const WEDGE_NOTCH_MAX_FLANK_DIFF = 12.0;

export function suppressOutlineWedgeNotches(outline: readonly number[]): number[] {
  const n = outline.length;
  if (n < 12) return [...outline];
  const out = [...outline];
  for (let k = 0; k < n; k++) {
    let lifted = outline[k];
    for (let w = 2; w <= 5; w++) {
      const left = outline[(k - w + n) % n];
      const right = outline[(k + w) % n];
      const flankMin = Math.min(left, right);
      if (flankMin - outline[k] > WEDGE_NOTCH_MIN_DEPTH && Math.abs(left - right) <= WEDGE_NOTCH_MAX_FLANK_DIFF) {
        const chord = (left + right) / 2;
        if (chord > lifted) lifted = chord;
      }
    }
    out[k] = lifted;
  }
  return out;
}

export function displayOutline(outline: readonly number[], walls: DoughWalls = "round"): number[] {
  const n = outline.length;
  const smooth = (values: readonly number[]) => values.map((r, k) => (values[(k - 1 + n) % n] + 2 * r + values[(k + 1) % n]) / 4);
  // Issue #1452: heal narrow wedge cutouts on round doughs before smoothing; square sheets smooth straight walls twice.
  const base = walls === "round" ? suppressOutlineWedgeNotches(outline) : outline;
  const smoothed = smooth(smooth(base));
  return smoothed.map((v, k) => {
    // a round dough stays within the board's own circle; a square sheet within the pan (its corners lie past that circle).
    // Play-test fix (2026-12-11, "the dough's edge is cut off flat"): a fully stretched round dough's outline used to reach ~55 on
    // the diagonals while the grid's own box held the straight-across rays at ~50, so the later steps drew a rounded square whose
    // flat sides sat exactly on the dough element's edge. Capping at the board circle (radius 50, the same circle the DOUGH step's
    // canvas is clipped to -- dough2.css `ellipse(50% 50%)`) keeps the drawn dough round and never outside its element.
    const angle = (k / n) * Math.PI * 2;
    const max =
      walls === "square"
        ? SQUARE_PAN_HALF_SIDE / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)))
        : ROUND_DISPLAY_MAX_RADIUS;
    return Math.max(DOUGH_SHAPE_MIN_RADIUS, Math.min(max, v));
  });
}

/** An SVG path of an outline (closed, through the ray ends), scaled by `scale` (0.01 for an objectBoundingBox clipPath). */
export function outlinePath(outline: readonly number[], scale = 1): string {
  const n = outline.length;
  let d = "";
  for (let k = 0; k < n; k++) {
    const angle = (k / n) * Math.PI * 2;
    const x = (DOUGH_CENTER + outline[k] * Math.cos(angle)) * scale;
    const y = (DOUGH_CENTER + outline[k] * Math.sin(angle)) * scale;
    d += `${k === 0 ? "M" : " L"} ${x.toFixed(4)} ${y.toFixed(4)}`;
  }
  return `${d} Z`;
}

/** A CSS `polygon()` of an outline, in percent of the dough's box (the square pan's plate). */
export function outlinePolygonCss(outline: readonly number[]): string {
  const n = outline.length;
  const points: string[] = [];
  for (let k = 0; k < n; k++) {
    const angle = (k / n) * Math.PI * 2;
    points.push(`${(DOUGH_CENTER + outline[k] * Math.cos(angle)).toFixed(2)}% ${(DOUGH_CENTER + outline[k] * Math.sin(angle)).toFixed(2)}%`);
  }
  return `polygon(${points.join(", ")})`;
}
