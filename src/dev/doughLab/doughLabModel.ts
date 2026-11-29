/**
 * Dough Lab (生地作りの見直し 試作): the thickness model -- pure, no DOM, no React, no clock (time comes in as arguments).
 *
 * The dough is a cloud of equal-mass PARTICLES (a hex lattice filling the fresh ball). A gesture moves particles; nothing ever
 * creates or removes one, so the total amount of dough is conserved exactly and "spread wider" always means "thinner".
 * The THICKNESS is read out of the particles onto a GRID_SIZE x GRID_SIZE grid (bilinear splat + a 1-2-1 blur), normalised
 * so the fresh ball is 1.0. Every judgement (outline, size, roundness, evenness, the thin spots) and the heatmap read that grid.
 *
 * Why particles carry the dough and the grid only reads it (design §3.1): a pure grid that moves dough between cells smears it a
 * little on every move (numerical diffusion), so after a few hundred small strokes the edge goes soft and a thin film creeps
 * outward; direction sectors cannot say "thick in the middle, thin half-way out". Particles move exactly where the gesture says.
 *
 * Two operators, one idea -- push the dough away from the finger:
 *   - press  (押す): radial, around the finger. Inside the brush the dough is scaled outward (thinned); beyond it, shoved
 *     outward by an amount that decays with distance (so pressing the middle flattens the ball into a disc).
 *   - stroke (広げる): directional, along the finger's motion. The dough in a band across the stroke, from just behind the finger
 *     to the edge ahead, is stretched evenly in the motion's direction (the edge moves most), so that band gets thinner and longer.
 *     Only the outward part of a motion counts, and only while the finger is on the dough.
 * Tearing is design-only (§5); this model just keeps thinning.
 */
import {
  BALL_RADIUS,
  COVER_MIN,
  EVENNESS_RIM_FRACTION,
  GRID_SIZE,
  HOLD_BRUSH_RADIUS_MAX,
  HOLD_GROW_MS,
  HOLD_RATE_PER_S,
  IDEAL_THICKNESS,
  LAB_CENTER,
  OUTLINE_RAYS,
  PARTICLE_SPACING,
  PRESS_FAR_DECAY,
  PRESS_FLOOR,
  PRESS_FULL_AT,
  ROUNDNESS_CV_AT_ZERO,
  STROKE_BEHIND_RAMP,
  STROKE_CENTER_DEADZONE,
  STROKE_EDGE_MARGIN,
  STROKE_GAIN,
  STROKE_LATERAL_SIGMA,
  STROKE_SUBSTEP,
  TAP_BRUSH_RADIUS,
  TAP_STRENGTH,
  TARGET_RADIUS,
} from "./doughLabParams";

export interface LabPoint {
  readonly x: number;
  readonly y: number;
}

/** The dough: particle positions (lab units). Mutable on purpose -- the lab moves ~4.6 k particles per pointer event. */
export interface LabDough {
  readonly xs: Float64Array;
  readonly ys: Float64Array;
}

/** Thickness per grid cell, row-major (row = y). */
export type ThicknessGrid = Float64Array;

const CELL = 100 / GRID_SIZE;
const BOX_MIN = 0.5;
const BOX_MAX = 99.5;
/** Area one particle stands for in the fresh ball (hex lattice), so thickness 1.0 = the ball's density. */
const PARTICLE_AREA = PARTICLE_SPACING * PARTICLE_SPACING * (Math.sqrt(3) / 2);

// ------------------------------------------------------------------------------------------------------------- creation

/** A fresh ball: a hex lattice of particles filling a disc of `radius` around the board centre. Deterministic. */
export function createBall(radius: number = BALL_RADIUS, center: LabPoint = { x: LAB_CENTER, y: LAB_CENTER }): LabDough {
  const xs: number[] = [];
  const ys: number[] = [];
  const rowStep = PARTICLE_SPACING * (Math.sqrt(3) / 2);
  const rows = Math.ceil(radius / rowStep);
  for (let r = -rows; r <= rows; r++) {
    const y = r * rowStep;
    const offset = (r & 1) === 0 ? 0 : PARTICLE_SPACING / 2;
    const cols = Math.ceil(radius / PARTICLE_SPACING) + 1;
    for (let c = -cols; c <= cols; c++) {
      const x = c * PARTICLE_SPACING + offset;
      if (x * x + y * y <= radius * radius) {
        xs.push(center.x + x);
        ys.push(center.y + y);
      }
    }
  }
  return { xs: Float64Array.from(xs), ys: Float64Array.from(ys) };
}

export function cloneDough(d: LabDough): LabDough {
  return { xs: Float64Array.from(d.xs), ys: Float64Array.from(d.ys) };
}

export function particleCount(d: LabDough): number {
  return d.xs.length;
}

function clampBox(v: number): number {
  return v < BOX_MIN ? BOX_MIN : v > BOX_MAX ? BOX_MAX : v;
}

// ------------------------------------------------------------------------------------------------------------- read-out

/** Particles -> thickness grid. Bilinear splat (mass-exact), then a separable 1-2-1 blur (mass-exact away from the box edge). */
export function buildThicknessGrid(d: LabDough): ThicknessGrid {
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
      const l = x > 0 ? raw[y * n + x - 1] : c;
      const r = x < n - 1 ? raw[y * n + x + 1] : c;
      tmp[y * n + x] = (l + 2 * c + r) / 4;
    }
  }
  const out = new Float64Array(n * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const c = tmp[y * n + x];
      const u = y > 0 ? tmp[(y - 1) * n + x] : c;
      const b = y < n - 1 ? tmp[(y + 1) * n + x] : c;
      out[y * n + x] = (u + 2 * c + b) / 4;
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

/** Total dough on a grid, in "ball units" (thickness x area / ball area) -- 1.0 for any dough made from one fresh ball. */
export function gridVolume(grid: ThicknessGrid, ballRadius: number = BALL_RADIUS): number {
  let sum = 0;
  for (let i = 0; i < grid.length; i++) sum += grid[i];
  return (sum * CELL * CELL) / (Math.PI * ballRadius * ballRadius);
}

/** Bilinear thickness at a lab point (0 off the grid). */
export function sampleThickness(grid: ThicknessGrid, x: number, y: number): number {
  const n = GRID_SIZE;
  const gx = x / CELL - 0.5;
  const gy = y / CELL - 0.5;
  if (gx < -0.5 || gy < -0.5 || gx > n - 0.5 || gy > n - 0.5) return 0;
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

/** Whether a lab point is on the dough: covered there, or within `margin` of a covered point along the way to the centre. */
export function isOnDough(grid: ThicknessGrid, p: LabPoint, margin = STROKE_EDGE_MARGIN): boolean {
  if (sampleThickness(grid, p.x, p.y) >= COVER_MIN) return true;
  const dx = LAB_CENTER - p.x;
  const dy = LAB_CENTER - p.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-9) return false;
  const k = Math.min(margin, len) / len;
  return sampleThickness(grid, p.x + dx * k, p.y + dy * k) >= COVER_MIN;
}

// ------------------------------------------------------------------------------------------------------------- press

/** HOLD: brush radius after `heldMs` of holding (ease-out from the tap brush to the max brush). */
export function holdBrushRadius(heldMs: number): number {
  const t = Math.max(0, Math.min(1, heldMs / HOLD_GROW_MS));
  const ease = 1 - (1 - t) * (1 - t);
  return TAP_BRUSH_RADIUS + (HOLD_BRUSH_RADIUS_MAX - TAP_BRUSH_RADIUS) * ease;
}

/** Flat dough resists pressing: 1 at PRESS_FULL_AT x ideal thickness or thicker under the finger, 0 at PRESS_FLOOR x ideal or thinner. */
export function pressResistance(thicknessUnderFinger: number): number {
  const k = thicknessUnderFinger / IDEAL_THICKNESS;
  return Math.max(0, Math.min(1, (k - PRESS_FLOOR) / (PRESS_FULL_AT - PRESS_FLOOR)));
}

/**
 * Radial push around `at`. A particle at distance r moves outward by strength x r inside the brush (the dough under the finger
 * is scaled outward = thinned) and by strength x radius^2 / r x e^(-(r - radius) / (radius x PRESS_FAR_DECAY)) beyond it.
 * `strength` <= 0 or a non-finite input is a no-op. Mutates `d`.
 */
export function applyPress(d: LabDough, at: LabPoint, radius: number, strength: number): void {
  if (!(strength > 0) || !(radius > 0) || !Number.isFinite(at.x) || !Number.isFinite(at.y)) return;
  const far = radius * PRESS_FAR_DECAY;
  for (let i = 0; i < d.xs.length; i++) {
    const dx = d.xs[i] - at.x;
    const dy = d.ys[i] - at.y;
    const r = Math.hypot(dx, dy);
    if (r < 1e-9) continue;
    // inside: scaled outward (thinned); outside: an area-preserving shove (radius^2 / r), so the dough beyond the finger keeps its
    // thickness instead of piling into a ridge, and fades further out (PRESS_FAR_DECAY) so a press does not move the far edge as much
    const shift = strength * (r < radius ? r : ((radius * radius) / r) * Math.exp(-(r - radius) / far));
    d.xs[i] = clampBox(d.xs[i] + (dx / r) * shift);
    d.ys[i] = clampBox(d.ys[i] + (dy / r) * shift);
  }
}

/** One TAP at `at` (resistance read from `grid`, the dough as it is before the tap). */
export function applyTap(d: LabDough, grid: ThicknessGrid, at: LabPoint): void {
  applyPress(d, at, TAP_BRUSH_RADIUS, TAP_STRENGTH * pressResistance(sampleThickness(grid, at.x, at.y)));
}

/** HOLD from `fromMs` to `toMs` of holding, applied in <= 50 ms slices so the result does not depend on the frame rate. */
export function applyHold(d: LabDough, at: LabPoint, fromMs: number, toMs: number): void {
  const total = Math.min(toMs, 8000) - fromMs;
  if (!(total > 0)) return;
  const slices = Math.max(1, Math.ceil(total / 50));
  const step = total / slices;
  for (let s = 0; s < slices; s++) {
    const mid = fromMs + (s + 0.5) * step;
    const grid = buildThicknessGrid(d);
    const strength = HOLD_RATE_PER_S * (step / 1000) * pressResistance(sampleThickness(grid, at.x, at.y));
    applyPress(d, at, holdBrushRadius(mid), strength);
  }
}

// ------------------------------------------------------------------------------------------------------------- stroke

/**
 * The finger moved from `from` to `to` (lab units). Applied in sub-steps of at most STROKE_SUBSTEP; each sub-step carries the
 * dough ahead of the finger along the motion (see the file header) scaled by how outward the motion is. A sub-step whose start
 * is off the dough does nothing. `origin` is where the whole stroke began (pointer down): dough behind it, along the motion, is
 * never moved, so repeated strokes out of the middle do not hollow the middle out. Returns how many sub-steps actually spread the dough. Mutates `d`.
 */
export function applyStroke(d: LabDough, from: LabPoint, to: LabPoint, origin: LabPoint = from): number {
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
    if (strokeStep(d, a, vx, vy, origin)) applied++;
  }
  return applied;
}

/** How outward a motion (vx, vy) at finger point `a` is: 1 near the centre, else max(0, cos(motion, outward radial)). */
export function outwardFactor(a: LabPoint, vx: number, vy: number): number {
  const rx = a.x - LAB_CENTER;
  const ry = a.y - LAB_CENTER;
  const rl = Math.hypot(rx, ry);
  const vl = Math.hypot(vx, vy);
  if (vl < 1e-12) return 0;
  if (rl < STROKE_CENTER_DEADZONE) return 1;
  return Math.max(0, (rx * vx + ry * vy) / (rl * vl));
}

/** Distance from `a` along (ux, uy) to the dough's edge ahead (the last covered point, 0.5-unit steps). */
function distanceToEdge(grid: ThicknessGrid, a: LabPoint, ux: number, uy: number): number {
  let last = 0;
  for (let s = 0.5; s <= 100; s += 0.5) {
    const x = a.x + ux * s;
    const y = a.y + uy * s;
    if (x < 0 || y < 0 || x > 100 || y > 100) break;
    if (sampleThickness(grid, x, y) >= COVER_MIN) last = s;
  }
  return last;
}

function strokeStep(d: LabDough, a: LabPoint, vx: number, vy: number, origin: LabPoint): boolean {
  const k = outwardFactor(a, vx, vy);
  if (k <= 0) return false;
  const grid = buildThicknessGrid(d);
  if (!isOnDough(grid, a)) return false;
  const vl = Math.hypot(vx, vy);
  const ux = vx / vl;
  const uy = vy / vl;
  // the dough from just behind the finger to the edge ahead is stretched EVENLY (displacement grows linearly to the edge, where it
  // is gain x motion): it thins uniformly instead of being shoved into a ridge at the rim
  const span = distanceToEdge(grid, a, ux, uy) + STROKE_BEHIND_RAMP;
  const gain = STROKE_GAIN * k;
  const twoSigma2 = 2 * STROKE_LATERAL_SIGMA * STROKE_LATERAL_SIGMA;
  for (let i = 0; i < d.xs.length; i++) {
    const rx = d.xs[i] - a.x;
    const ry = d.ys[i] - a.y;
    const ahead = rx * ux + ry * uy;
    if (ahead <= -STROKE_BEHIND_RAMP) continue;
    // the dough behind where the stroke began stays put: a stroke spreads what it passes over, not what it started from
    if ((d.xs[i] - origin.x) * ux + (d.ys[i] - origin.y) * uy < 0) continue;
    const lateral = rx * uy - ry * ux;
    const wl = Math.exp(-(lateral * lateral) / twoSigma2);
    if (wl < 1e-4) continue;
    const wa = Math.min(1, (ahead + STROKE_BEHIND_RAMP) / span);
    const w = gain * wl * wa;
    d.xs[i] = clampBox(d.xs[i] + vx * w);
    d.ys[i] = clampBox(d.ys[i] + vy * w);
  }
  return true;
}

// ------------------------------------------------------------------------------------------------------------- metrics

export interface LabMetrics {
  /** Outline radius on each of OUTLINE_RAYS rays from the board centre (lab units; 0 where no dough). */
  readonly outline: readonly number[];
  /** mean outline radius / TARGET_RADIUS. */
  readonly size: number;
  /** 0..1: 1 - CV(outline) / ROUNDNESS_CV_AT_ZERO, clamped. */
  readonly roundness: number;
  /** 0..1: 1 - CV(thickness) over the covered cells inside the rim band, clamped. */
  readonly evenness: number;
  /** Fraction of the target disc's cells that are covered. */
  readonly targetCoverage: number;
  /** Thinnest covered interior cell, as a multiple of IDEAL_THICKNESS (design §5's tear input; Infinity when there is none). */
  readonly thinnestRatio: number;
}

/** Outline radius on `rays` rays from the board centre: the farthest point (0.5-unit steps) still covered. */
export function measureOutline(grid: ThicknessGrid, rays: number = OUTLINE_RAYS): number[] {
  const out: number[] = [];
  for (let k = 0; k < rays; k++) {
    const angle = (k / rays) * Math.PI * 2;
    const cx = Math.cos(angle);
    const cy = Math.sin(angle);
    let last = 0;
    let prev = sampleThickness(grid, LAB_CENTER, LAB_CENTER);
    for (let r = 0.5; r <= 70; r += 0.5) {
      const t = sampleThickness(grid, LAB_CENTER + cx * r, LAB_CENTER + cy * r);
      // the farthest downward crossing of COVER_MIN, interpolated between the two samples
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

export function roundnessOf(outline: readonly number[]): number {
  const { mean, cv } = meanAndCv(outline);
  if (mean <= 0) return 0;
  return Math.max(0, Math.min(1, 1 - cv / ROUNDNESS_CV_AT_ZERO));
}

export function computeMetrics(grid: ThicknessGrid): LabMetrics {
  const outline = measureOutline(grid);
  const { mean } = meanAndCv(outline);
  const n = GRID_SIZE;
  const interior: number[] = [];
  let targetCells = 0;
  let targetCovered = 0;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const px = (x + 0.5) * CELL - LAB_CENTER;
      const py = (y + 0.5) * CELL - LAB_CENTER;
      const r = Math.hypot(px, py);
      const t = grid[y * n + x];
      if (r <= TARGET_RADIUS) {
        targetCells++;
        if (t >= COVER_MIN) targetCovered++;
      }
      if (t < COVER_MIN) continue;
      let angle = Math.atan2(py, px);
      if (angle < 0) angle += Math.PI * 2;
      const ray = Math.round((angle / (Math.PI * 2)) * outline.length) % outline.length;
      if (r <= outline[ray] * EVENNESS_RIM_FRACTION) interior.push(t);
    }
  }
  const { cv } = meanAndCv(interior);
  const thinnest = interior.length > 0 ? Math.min(...interior) / IDEAL_THICKNESS : Number.POSITIVE_INFINITY;
  return {
    outline,
    size: mean / TARGET_RADIUS,
    roundness: roundnessOf(outline),
    evenness: interior.length > 0 ? Math.max(0, Math.min(1, 1 - cv)) : 0,
    targetCoverage: targetCells > 0 ? targetCovered / targetCells : 0,
    thinnestRatio: thinnest,
  };
}

// ------------------------------------------------------------------------------------------------------------- heatmap

type Rgb = readonly [number, number, number];
const THIN_RGB: Rgb = [252, 244, 226];
const IDEAL_RGB: Rgb = [242, 212, 156];
const THICK_RGB: Rgb = [196, 138, 72];
const WARN_RGB: Rgb = [226, 96, 72];

function mix(a: Rgb, b: Rgb, t: number): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function smoothstep(lo: number, hi: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

/**
 * One heatmap pixel for a thickness: the same reading as the sauce heatmap (a smoothed density field shown as colour and alpha),
 * on a dough ramp -- thick = golden, ideal = light tan, thin = pale and partly see-through (the board shows through).
 * `warn` adds the thin-warning tint below THIN_WARN x ideal. Returns [r, g, b, a] in 0..255.
 */
export function thicknessRgba(t: number, ramp: { thin: number; thick: number; warn: number | null }): [number, number, number, number] {
  if (!(t > 0)) return [0, 0, 0, 0];
  const cover = smoothstep(COVER_MIN * 0.75, COVER_MIN * 1.3, t);
  const ratio = t / IDEAL_THICKNESS;
  let rgb: [number, number, number];
  let alpha: number;
  if (ratio <= 1) {
    const k = smoothstep(Math.log(ramp.thin), 0, Math.log(Math.max(ratio, 1e-6)));
    rgb = mix(THIN_RGB, IDEAL_RGB, k);
    alpha = 0.7 + 0.3 * k;
  } else {
    const k = Math.min(1, Math.log(ratio) / Math.log(ramp.thick));
    rgb = mix(IDEAL_RGB, THICK_RGB, k);
    alpha = 1;
  }
  if (ramp.warn !== null && ratio < ramp.warn) {
    rgb = mix(rgb, WARN_RGB, 0.65 * (1 - ratio / ramp.warn) + 0.25);
    alpha = Math.max(alpha, 0.85);
  }
  return [Math.round(rgb[0]), Math.round(rgb[1]), Math.round(rgb[2]), Math.round(255 * alpha * cover)];
}

/** The heatmap image (size x size RGBA), sampled bilinearly from the grid, with a soft relief light from the top left. */
export function renderHeatmap(
  grid: ThicknessGrid,
  size: number,
  ramp: { thin: number; thick: number; warn: number | null },
): Uint8ClampedArray {
  const px = new Uint8ClampedArray(size * size * 4);
  const step = 100 / size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const lx = (x + 0.5) * step;
      const ly = (y + 0.5) * step;
      const t = sampleThickness(grid, lx, ly);
      const [r, g, b, a] = thicknessRgba(t, ramp);
      // relief: a slope facing the light (up-left) is a little brighter
      const gx = sampleThickness(grid, lx + 1, ly) - sampleThickness(grid, lx - 1, ly);
      const gy = sampleThickness(grid, lx, ly + 1) - sampleThickness(grid, lx, ly - 1);
      // relative slope (a thick ball and a thin sheet get the same gentle relief, not a blotch on the ball)
      const light = Math.max(-0.1, Math.min(0.1, ((gx * 0.62 + gy * 0.78) / (t + IDEAL_THICKNESS)) * 0.35));
      const i = (y * size + x) * 4;
      px[i] = r * (1 + light);
      px[i + 1] = g * (1 + light);
      px[i + 2] = b * (1 + light);
      px[i + 3] = a;
    }
  }
  return px;
}
