/**
 * Geometry, rotation dispersion and bake-heat palette for the placed chicken (チキン)
 * (Topping Visuals 2.0, Issue #824 Cycle 39 curry-pizza-japan).
 *
 * Replaces the bone-in drumstick emoji (🍗) that chicken showed on the pizza: a boneless, bite-sized piece of chicken is what a pizza actually carries. One placement is a loose
 * handful of three cut pieces of cooked chicken (thigh / breast), each a blocky, rounded-corner chunk with a slightly uneven outline, about 2.4-3.2 cm across on a 30 cm pizza
 * (the drawing box is 30% of the dough, so one viewBox unit is about 1.4 mm). Each chunk has a paler cut top with faint muscle-grain lines, a darker side where it stands off the
 * pizza, and a small wet highlight. In the oven the pale pink goes cream-white, then golden-brown with browned edges and a little roast colour on top (the JUST bake), and finally
 * a dark, charred crust; the chunks shrink a little as the juice cooks out.
 *
 * Scaled via `CHICKEN_GLYPH_DIAMETER_RATIO` (30% of the dough diameter in PREPARE, BAKE and RESULT and in every reference view), dispersed over +/-180 degrees by
 * `stablePieceRotation` with `CHICKEN_ROTATION_RANGE_DEGREES`, bake-heat responsive (`raw` -> `warming` -> `roasted` -> `charred`).
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type ChickenBakeState = "raw" | "warming" | "roasted" | "charred";

export const CHICKEN_GLYPH_DIAMETER_RATIO = 0.3;
export const CHICKEN_ROTATION_RANGE_DEGREES = 180;

export function chickenBakeState(bakeHeat = 0): ChickenBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

/** The chunks lose a little volume in the oven (scale about the box centre). */
export const CHICKEN_SHRINK: Readonly<Record<ChickenBakeState, number>> = {
  raw: 1,
  warming: 0.985,
  roasted: 0.95,
  charred: 0.91,
};

const r1 = (n: number): number => Math.round(n * 10) / 10;

export interface ChickenChunk {
  readonly id: string;
  readonly cx: number;
  readonly cy: number;
  /** Full width / height of the chunk before its own tilt, in viewBox units. */
  readonly w: number;
  readonly h: number;
  /** Tilt of the chunk in degrees. */
  readonly angle: number;
  /** Selects the outline wobble. */
  readonly seed: number;
}

/** Back to front: three cut pieces lying loosely next to and over each other. */
export const CHICKEN_CHUNKS: readonly ChickenChunk[] = [
  { id: "c1", cx: 21, cy: 22, w: 21, h: 16.5, angle: -18, seed: 1 },
  { id: "c2", cx: 44, cy: 27, w: 18, h: 19, angle: 24, seed: 2 },
  { id: "c3", cx: 29.5, cy: 45.5, w: 22, h: 17, angle: 7, seed: 3 },
];

const POINTS = 14;

/** A small deterministic wobble in [-1, 1] for a chunk's i-th outline point. */
function wobble(seed: number, i: number): number {
  const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
}

export interface ChickenChunkGeometry {
  /** Closed, smooth outline of the chunk. */
  readonly d: string;
  /** The same outline, used for the darker side that peeks out below the top. */
  readonly sideOffset: { readonly dx: number; readonly dy: number };
  /** Short curved muscle-grain lines on the cut top. */
  readonly grain: readonly string[];
  /** Roast-colour patches near the edges (drawn from `roasted`). */
  readonly browns: readonly { readonly cx: number; readonly cy: number; readonly rx: number; readonly ry: number; readonly angle: number }[];
  /** A short wet highlight near the upper-left. */
  readonly glossD: string;
  readonly bounds: { readonly minX: number; readonly maxX: number; readonly minY: number; readonly maxY: number };
}

export function chickenChunkGeometry(chunk: ChickenChunk): ChickenChunkGeometry {
  const a = (chunk.angle * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const place = (lx: number, ly: number): { x: number; y: number } => ({ x: chunk.cx + lx * cos - ly * sin, y: chunk.cy + lx * sin + ly * cos });

  // a squarish superellipse (n = 3.4) with a per-point wobble: a blocky cut piece with softened corners
  const pts = Array.from({ length: POINTS }, (_, i) => {
    const t = (2 * Math.PI * i) / POINTS + 0.2;
    const n = 3.4;
    const ct = Math.cos(t);
    const st = Math.sin(t);
    const base = 1 / Math.pow(Math.pow(Math.abs(ct), n) + Math.pow(Math.abs(st), n), 1 / n);
    const k = base * (1 + 0.07 * wobble(chunk.seed, i));
    return place((chunk.w / 2) * k * ct, (chunk.h / 2) * k * st);
  });
  // smooth closed outline through the midpoints of the polygon, using each vertex as a quadratic control point
  const mid = (p: { x: number; y: number }, q: { x: number; y: number }) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const start = mid(pts[POINTS - 1], pts[0]);
  let d = `M${r1(start.x)} ${r1(start.y)}`;
  for (let i = 0; i < POINTS; i += 1) {
    const m = mid(pts[i], pts[(i + 1) % POINTS]);
    d += ` Q${r1(pts[i].x)} ${r1(pts[i].y)} ${r1(m.x)} ${r1(m.y)}`;
  }
  d += "Z";

  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);

  const grain = [-0.26, 0.02, 0.3].map((fy, i) => {
    const y = chunk.h * fy;
    const len = chunk.w * (0.34 - 0.04 * i);
    const x0 = -len + chunk.w * 0.04 * (i - 1);
    const p0 = place(x0, y);
    const p1 = place(x0 + len * 2, y + 0.9 * (i === 1 ? -1 : 1));
    const c = place(x0 + len, y + 1.4 * (i === 1 ? 1 : -1));
    return `M${r1(p0.x)} ${r1(p0.y)} Q${r1(c.x)} ${r1(c.y)} ${r1(p1.x)} ${r1(p1.y)}`;
  });

  const browns = [
    { lx: -0.3, ly: -0.28, rx: 0.2, ry: 0.13, rot: 15 },
    { lx: 0.28, ly: 0.12, rx: 0.17, ry: 0.15, rot: -30 },
    { lx: -0.12, ly: 0.33, rx: 0.19, ry: 0.1, rot: 8 },
  ].map((b) => {
    const p = place(b.lx * chunk.w, b.ly * chunk.h);
    return { cx: r1(p.x), cy: r1(p.y), rx: r1(b.rx * chunk.w), ry: r1(b.ry * chunk.h), angle: r1(b.rot + chunk.angle) };
  });

  const g0 = place(-chunk.w * 0.3, -chunk.h * 0.3);
  const g1 = place(-chunk.w * 0.04, -chunk.h * 0.36);
  const gc = place(-chunk.w * 0.18, -chunk.h * 0.4);

  return {
    d,
    sideOffset: { dx: 0.5, dy: 1.3 },
    grain,
    browns,
    glossD: `M${r1(g0.x)} ${r1(g0.y)} Q${r1(gc.x)} ${r1(gc.y)} ${r1(g1.x)} ${r1(g1.y)}`,
    bounds: { minX: r1(Math.min(...xs)), maxX: r1(Math.max(...xs)), minY: r1(Math.min(...ys)), maxY: r1(Math.max(...ys)) },
  };
}

export const CHICKEN_CHUNK_GEOMETRIES: Readonly<Record<string, ChickenChunkGeometry>> = Object.fromEntries(
  CHICKEN_CHUNKS.map((chunk) => [chunk.id, chickenChunkGeometry(chunk)]),
);

export interface ChickenPalette {
  readonly top: string;
  readonly side: string;
  readonly edge: string;
  readonly grain: string;
  readonly grainOpacity: number;
  readonly gloss: string;
  readonly glossOpacity: number;
  readonly brown: string;
  readonly brownOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
}

export const CHICKEN_PALETTE: Readonly<Record<ChickenBakeState, ChickenPalette>> = {
  raw: { top: "#efc9b5", side: "#d1a28b", edge: "#c48c76", grain: "#d9a994", grainOpacity: 0.7, gloss: "#fff3ea", glossOpacity: 0.7, brown: "#b07a4a", brownOpacity: 0, contactShadow: "#3a2a20", contactShadowOpacity: 0.24 },
  warming: { top: "#f1dcc0", side: "#d4b898", edge: "#c9a27c", grain: "#dcc2a2", grainOpacity: 0.65, gloss: "#fffaf0", glossOpacity: 0.8, brown: "#b07a4a", brownOpacity: 0, contactShadow: "#3a2a20", contactShadowOpacity: 0.26 },
  roasted: { top: "#d9a768", side: "#a8743c", edge: "#8a5a2c", grain: "#c08c50", grainOpacity: 0.55, gloss: "#f3d9a8", glossOpacity: 0.45, brown: "#8a5524", brownOpacity: 0.5, contactShadow: "#3a2410", contactShadowOpacity: 0.3 },
  charred: { top: "#9a6a3a", side: "#5f3a1c", edge: "#3e2410", grain: "#7e5129", grainOpacity: 0.45, gloss: "#c8a070", glossOpacity: 0.22, brown: "#2a170a", brownOpacity: 0.75, contactShadow: "#2a1a0c", contactShadowOpacity: 0.34 },
};
