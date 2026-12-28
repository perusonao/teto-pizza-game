/**
 * Issue #418: pure drawing geometry for a committed cut. Visual only -- cut authority
 * (`CutLine.path`), evaluation, scoring, save and economy never read anything here.
 *
 * A cut that really reached the pizza's edge is drawn through the crust to the visible edge (the
 * player's hand-shaped silhouette, not the ideal circle) and gets crust details at both ends. A
 * stroke that stopped inside is drawn exactly to where it stopped.
 */
import { dough2OutlineFor } from "../dough2/dough2Session";
import { doughShapeRadiusAtAngle, type DoughShape } from "../doughShape";
import { DOUGH_CENTER, DOUGH_RADIUS, type DoughPoint } from "../pizzaCoordinates";
import type { CutLine } from "./types";

/**
 * Owner Decision (#418, updated #1040 2026-12-06): a cut that ends within the crust's width of
 * the visible pizza edge counts as having reached the edge -- matching the visible crust width
 * (`DOUGH_RADIUS 48 - SAUCE_TARGET_RADIUS 40 = 8` dough-percent; widened from 6). Anything
 * ending further in is a partial cut: no extension, no separation, and (per #427 Decision 5) not
 * counted as a through cut in evaluation. (The stored `CutLine.path` itself is never modified.)
 */
export const CUT_CRUST_WIDTH = 8;
/** The dough layer's box edge: nothing is ever drawn past it. */
const BOX_EDGE_RADIUS = 50;
/** Drawn cuts run on this far past the traced end; the cut layer is clipped to the pizza. */
const THROUGH_OVERSHOOT_RADIUS = 53;

export interface CutEnd {
  /** Where the cut meets the visible pizza edge. */
  readonly tip: DoughPoint;
  /** Unit vector of the cut's direction as it leaves the pizza. */
  readonly dir: DoughPoint;
}

export interface CutVisual {
  readonly points: readonly DoughPoint[];
  readonly through: boolean;
  /** Both ends for a through cut; empty for a partial stroke. */
  readonly ends: readonly CutEnd[];
}

function isFinitePoint(p: DoughPoint): boolean {
  return Number.isFinite(p.x) && Number.isFinite(p.y);
}

/** Local radius of a polar outline (e.g. Dough 2.0's 72-ray display outline) at `angle` (radians). */
function outlineRadiusAtAngle(outline: readonly number[], angle: number): number {
  if (!Number.isFinite(angle)) return DOUGH_RADIUS;
  const n = outline.length;
  const step = (Math.PI * 2) / n;
  let normalizedAngle = angle % (Math.PI * 2);
  if (normalizedAngle < 0) normalizedAngle += Math.PI * 2;
  const rawIndex = normalizedAngle / step;
  const lowerIndex = Math.floor(rawIndex) % n;
  const upperIndex = (lowerIndex + 1) % n;
  const fraction = rawIndex - Math.floor(rawIndex);
  const lower = outline[lowerIndex];
  const upper = outline[upperIndex];
  if (!Number.isFinite(lower) || !Number.isFinite(upper)) return DOUGH_RADIUS;
  return lower + (upper - lower) * fraction;
}

/** The visible pizza edge radius in the direction of `p` from the centre (<= the dough layer box).
 *  Issue #1036: when the dough came from Dough 2.0, read its visible 72-ray outline (the exact silhouette
 *  PizzaStage clips to) rather than the coarse 8-point sector average, so a cut reaching the visible edge
 *  at an indentation is not misclassified as partial. */
function edgeRadiusToward(p: DoughPoint, shape: DoughShape | undefined): number {
  if (!shape || !isFinitePoint(p)) return DOUGH_RADIUS;
  return visibleEdgeRadiusAtAngle(Math.atan2(p.y - DOUGH_CENTER, p.x - DOUGH_CENTER), shape);
}

/** #429: the visible pizza edge radius at `angle` (radians) -- the one silhouette the cut drawing and the CUT piece count both read. */
export function visibleEdgeRadiusAtAngle(angle: number, shape: DoughShape): number {
  if (!Number.isFinite(angle)) return DOUGH_RADIUS;
  const outline = dough2OutlineFor(shape);
  const r = outline && outline.length > 0 ? outlineRadiusAtAngle(outline, angle) : doughShapeRadiusAtAngle(shape, angle);
  if (!Number.isFinite(r)) return DOUGH_RADIUS;
  return Math.min(BOX_EDGE_RADIUS, Math.max(1, r));
}

/** Did this cut run edge to edge? (chord-only legacy lines always did). Visual only. */
export function isThroughCut(line: CutLine, shape?: DoughShape): boolean {
  const path = line.path;
  if (!path || path.length < 2) {
    return isFinitePoint(line.start) && isFinitePoint(line.end);
  }
  const reached = (p: DoughPoint) => {
    if (!isFinitePoint(p)) return false;
    const r = Math.hypot(p.x - DOUGH_CENTER, p.y - DOUGH_CENTER);
    if (!Number.isFinite(r)) return false;
    return r >= Math.min(DOUGH_RADIUS, edgeRadiusToward(p, shape)) - CUT_CRUST_WIDTH;
  };
  return reached(path[0]) && reached(path[path.length - 1]);
}

/** The point reached by walking from `from` along unit `dir` until it is `radius` from the centre. */
export function rayToRadius(from: DoughPoint, dir: DoughPoint, radius: number): DoughPoint {
  if (!isFinitePoint(from) || !isFinitePoint(dir) || !Number.isFinite(radius) || radius <= 0) return from;
  const ox = from.x - DOUGH_CENTER;
  const oy = from.y - DOUGH_CENTER;
  const b = ox * dir.x + oy * dir.y;
  const c = ox * ox + oy * oy - radius * radius;
  const disc = b * b - c;
  if (!Number.isFinite(disc) || disc < 0) return from;
  const t = -b + Math.sqrt(disc);
  return !Number.isFinite(t) || t <= 0 ? from : { x: from.x + dir.x * t, y: from.y + dir.y * t };
}

/** Exit intersection of the line `from + t * dir` with the circle of `radius` around the centre
 *  (unlike `rayToRadius`, allows `t < 0` when the traced endpoint already lies outside a shrunk edge). */
function lineExitAtRadius(from: DoughPoint, dir: DoughPoint, radius: number): DoughPoint {
  if (!isFinitePoint(from) || !isFinitePoint(dir) || !Number.isFinite(radius) || radius <= 0) return from;
  const ox = from.x - DOUGH_CENTER;
  const oy = from.y - DOUGH_CENTER;
  const b = ox * dir.x + oy * dir.y;
  const c = ox * ox + oy * oy - radius * radius;
  const disc = b * b - c;
  if (!Number.isFinite(disc) || disc < 0) return from;
  const t = -b + Math.sqrt(disc);
  return !Number.isFinite(t) ? from : { x: from.x + dir.x * t, y: from.y + dir.y * t };
}

function unit(dx: number, dy: number): DoughPoint | null {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
  const len = Math.hypot(dx, dy);
  return !Number.isFinite(len) || len < 1e-9 ? null : { x: dx / len, y: dy / len };
}

export function buildCutVisual(line: CutLine, shape?: DoughShape): CutVisual {
  const base = line.path && line.path.length >= 2 ? line.path : [line.start, line.end];
  if (!isThroughCut(line, shape)) return { points: base, through: false, ends: [] };

  const chord = unit(line.end.x - line.start.x, line.end.y - line.start.y) ?? { x: 1, y: 0 };
  const first = base[0];
  const last = base[base.length - 1];
  const dirA = unit(first.x - base[1].x, first.y - base[1].y) ?? { x: -chord.x, y: -chord.y };
  const dirB = unit(last.x - base[base.length - 2].x, last.y - base[base.length - 2].y) ?? chord;

  const reach = (p: DoughPoint, dir: DoughPoint) => rayToRadius(p, dir, THROUGH_OVERSHOOT_RADIUS);
  const tipOf = (p: DoughPoint, dir: DoughPoint) => lineExitAtRadius(p, dir, edgeRadiusToward(reach(p, dir), shape));
  return {
    points: [reach(first, dirA), ...base, reach(last, dirB)],
    through: true,
    ends: [
      { tip: tipOf(first, dirA), dir: dirA },
      { tip: tipOf(last, dirB), dir: dirB },
    ],
  };
}
