/**
 * #427 / #426: the one region computation shared by CUT evaluation (./evaluation.ts, ./geometry.ts) and the piece
 * drawing (./pieces.ts). Pure geometry -- no DOM, no React.
 *
 * Every cut the player makes is a straight chord, so every region the cuts make is a convex polygon. The ideal circle is
 * approximated by a 720-gon (area error 0.07 u^2 against ~7238 u^2) and cut by one half-plane per chord: each chord splits
 * every region it crosses into two, and a region of (almost) no area is dropped. Nothing is sampled on a grid, so a region
 * that exists is never missed and one that does not exist is never invented -- the grid versions disagreed on exactly the
 * tiny ones (the centre triangle of three nearly concurrent cuts, #427; the thin strip between two near-parallel cuts, #426).
 *
 * Two questions are answered separately:
 * - Which regions EXIST (`computeCutRegions`): all of them are drawn.
 * - Which are SIGNIFICANT (`isSignificantRegion`): only those count as pieces in the CUT evaluation. A region is significant
 *   when it is large enough (area) AND not a sliver (width = 4 * area / perimeter) -- a one-pixel strip or a fleck at the
 *   crossing of three cuts is real geometry but not something the player cut.
 */
import { DOUGH_CENTER, DOUGH_RADIUS, type DoughPoint } from "../pizzaCoordinates";
import { getPreviewCutThresholds } from "../../preview/cutThresholdPreview";
import type { DoughShape } from "../doughShape";
import { visibleEdgeRadiusAtAngle } from "./cutVisual";
import type { CutLine } from "./types";

/** Corners of the polygon standing in for the ideal circle. */
export const CIRCLE_POLYGON_SIDES = 720;

/** The ideal pizza's area (the authority every piece-area fraction is measured against). */
export const CIRCLE_AREA = Math.PI * DOUGH_RADIUS * DOUGH_RADIUS;

/** A region smaller than this is a numerical artefact of clipping (e.g. a line cutting along another), not geometry. */
export const MIN_REGION_AREA = 1e-6;

/** Chords shorter than this carry no direction: they split nothing (the old sign-tuple test also saw one constant side). */
const DEGENERATE_CHORD_LENGTH = 1e-9;

export interface CutSignificanceThresholds {
  /** Minimum area, as a fraction of `CIRCLE_AREA` (0.001 = 0.1%). Independent of the requested slice count. */
  readonly areaFraction: number;
  /** Minimum width `4 * area / perimeter`, in dough units (u). */
  readonly minWidth: number;
}

/** Owner Decision (#427): the initial thresholds -- 0.1% of the pizza (~7.2 u^2) and 1.0 u. Adjusted on a real device. */
export const DEFAULT_CUT_SIGNIFICANCE: CutSignificanceThresholds = Object.freeze({ areaFraction: 0.001, minWidth: 1.0 });

/**
 * The thresholds in effect. Production: always the defaults. A Preview build (`VITE_PREVIEW_MODE`) may override them with
 * a URL query (../../preview/cutThresholdPreview.ts); that branch -- and the module it imports -- is removed from a
 * production bundle.
 */
export function getCutSignificanceThresholds(): CutSignificanceThresholds {
  if (import.meta.env.VITE_PREVIEW_MODE) return getPreviewCutThresholds(DEFAULT_CUT_SIGNIFICANCE);
  return DEFAULT_CUT_SIGNIFICANCE;
}

export interface CutRegion {
  /** Corners, in order. Convex. */
  readonly polygon: readonly DoughPoint[];
  readonly area: number;
  readonly perimeter: number;
  /** `4 * area / perimeter`: the diameter of the circle the region would be if it were one (a sliver has a small width). */
  readonly width: number;
  readonly centroid: DoughPoint;
}

/** The infinite line a cut makes: through the first and last point of its traced path, else through `start` / `end`. */
export function chordOf(line: CutLine): { readonly a: DoughPoint; readonly b: DoughPoint } {
  const path = line.path;
  return path && path.length >= 2 ? { a: path[0], b: path[path.length - 1] } : { a: line.start, b: line.end };
}

/** Is the cut's traced path a straight line (every point within `tolerance` u of the first-to-last chord)? */
export function isStraightCut(line: CutLine, tolerance = 0.01): boolean {
  const path = line.path;
  if (!path || path.length <= 2) return true;
  const { a, b } = chordOf(line);
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  if (length < DEGENERATE_CHORD_LENGTH) return true;
  return path.every((p) => Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / length <= tolerance);
}

const circles = new Map<number, readonly DoughPoint[]>();
/** The polygon standing in for a circle of `radius` round the dough centre (the ideal dough circle by default). */
function circlePolygon(radius: number = DOUGH_RADIUS): readonly DoughPoint[] {
  let polygon = circles.get(radius);
  if (!polygon) {
    polygon = Array.from({ length: CIRCLE_POLYGON_SIDES }, (_, i) => {
      const angle = (2 * Math.PI * i) / CIRCLE_POLYGON_SIDES;
      return { x: DOUGH_CENTER + radius * Math.cos(angle), y: DOUGH_CENTER + radius * Math.sin(angle) };
    });
    circles.set(radius, polygon);
  }
  return polygon;
}

/** Keeps the part of the convex `polygon` where `keep * cross(b - a, p - a) >= 0` (Sutherland-Hodgman, one half-plane). */
function clipHalfPlane(
  polygon: readonly DoughPoint[],
  a: DoughPoint,
  b: DoughPoint,
  keep: 1 | -1,
): DoughPoint[] {
  const side = (p: DoughPoint) => keep * ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x));
  const out: DoughPoint[] = [];
  for (let i = 0; i < polygon.length; i += 1) {
    const p = polygon[i];
    const q = polygon[(i + 1) % polygon.length];
    const sp = side(p);
    const sq = side(q);
    if (sp >= 0) out.push(p);
    if (sp >= 0 !== sq >= 0) {
      const t = sp / (sp - sq);
      out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
    }
  }
  return out;
}

function measure(polygon: readonly DoughPoint[]): CutRegion | null {
  if (polygon.length < 3) return null;
  let twiceArea = 0;
  let cx = 0;
  let cy = 0;
  let perimeter = 0;
  for (let i = 0; i < polygon.length; i += 1) {
    const p = polygon[i];
    const q = polygon[(i + 1) % polygon.length];
    const cross = p.x * q.y - q.x * p.y;
    twiceArea += cross;
    cx += (p.x + q.x) * cross;
    cy += (p.y + q.y) * cross;
    perimeter += Math.hypot(q.x - p.x, q.y - p.y);
  }
  const area = Math.abs(twiceArea) / 2;
  if (area <= MIN_REGION_AREA || perimeter <= 0) return null;
  const centroid = { x: cx / (3 * twiceArea), y: cy / (3 * twiceArea) };
  return { polygon, area, perimeter, width: (4 * area) / perimeter, centroid };
}

function isFinitePoint(point: DoughPoint): boolean {
  return Number.isFinite(point.x) && Number.isFinite(point.y);
}

/**
 * Every region the given chords make inside the ideal circle (area above `MIN_REGION_AREA`; `radius` widens the circle, which only
 * the visual piece outlines use -- the CUT evaluation always takes the default). No chords: the whole pizza,
 * one region. The result does not depend on the order of the chords (up to the order of the regions).
 */
export function computeCutRegions(lines: readonly CutLine[], radius: number = DOUGH_RADIUS): CutRegion[] {
  if (!Number.isFinite(radius) || radius <= 0) return [];
  let polygons: DoughPoint[][] = [[...circlePolygon(radius)]];
  for (const line of lines) {
    const { a, b } = chordOf(line);
    if (!isFinitePoint(a) || !isFinitePoint(b)) continue;
    const chordLength = Math.hypot(b.x - a.x, b.y - a.y);
    if (!Number.isFinite(chordLength) || chordLength < DEGENERATE_CHORD_LENGTH) continue;
    const next: DoughPoint[][] = [];
    for (const polygon of polygons) {
      for (const keep of [1, -1] as const) {
        const part = clipHalfPlane(polygon, a, b, keep);
        if (part.length >= 3 && measure(part)) next.push(part);
      }
    }
    polygons = next;
  }
  return polygons.flatMap((polygon) => measure(polygon) ?? []);
}

/** Is this region a real piece for the CUT evaluation: big enough AND not a sliver? */
export function isSignificantRegion(
  region: Pick<CutRegion, "area" | "width">,
  thresholds: CutSignificanceThresholds = getCutSignificanceThresholds(),
): boolean {
  return region.area >= thresholds.areaFraction * CIRCLE_AREA && region.width >= thresholds.minWidth;
}

/** Corners of the polygon standing in for the player's visible dough silhouette (#429). */
const DOUGH_OUTLINE_SIDES = 360;

/** The player's visible dough silhouette (the outline the cuts are drawn against) as a polygon, star-shaped about the dough centre. */
export function doughOutlinePolygon(shape: DoughShape): readonly DoughPoint[] {
  return Array.from({ length: DOUGH_OUTLINE_SIDES }, (_, i) => {
    const angle = (2 * Math.PI * i) / DOUGH_OUTLINE_SIDES;
    const radius = visibleEdgeRadiusAtAngle(angle, shape);
    return { x: DOUGH_CENTER + radius * Math.cos(angle), y: DOUGH_CENTER + radius * Math.sin(angle) };
  });
}

/**
 * #429: how much of `region` lies inside `dough` (dough units^2). `region` is convex, `dough` may not be, so the dough polygon is
 * the subject and the region's edges are the half-planes it is clipped by; a non-convex subject can leave zero-width bridges in
 * the result, which add nothing to the shoelace area.
 */
export function regionAreaInsideDough(region: Pick<CutRegion, "polygon">, dough: readonly DoughPoint[]): number {
  const corners = region.polygon;
  if (corners.length < 3 || dough.length < 3) return 0;
  if (!corners.every(isFinitePoint) || !dough.every(isFinitePoint)) return 0;
  let twiceArea = 0;
  for (let i = 0; i < corners.length; i += 1) {
    const p = corners[i];
    const q = corners[(i + 1) % corners.length];
    twiceArea += p.x * q.y - q.x * p.y;
  }
  const keep = twiceArea >= 0 ? 1 : -1;
  let clipped: DoughPoint[] = [...dough];
  for (let i = 0; i < corners.length && clipped.length >= 3; i += 1) {
    clipped = clipHalfPlane(clipped, corners[i], corners[(i + 1) % corners.length], keep);
  }
  if (clipped.length < 3) return 0;
  let twice = 0;
  for (let i = 0; i < clipped.length; i += 1) {
    const p = clipped[i];
    const q = clipped[(i + 1) % clipped.length];
    twice += p.x * q.y - q.x * p.y;
  }
  const area = Math.abs(twice) / 2;
  return Number.isFinite(area) ? area : 0;
}
