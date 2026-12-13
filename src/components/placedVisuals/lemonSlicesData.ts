/**
 * Geometry, rotation dispersion and bake-heat palette for the placed lemon (レモン)
 * (Topping Visuals 2.0, Issue #824 Cycle 42 shirasu-pizza).
 *
 * Replaces the whole-lemon emoji (🍋) that lemon used on the pizza surface. On a pizza, lemon is thinly sliced across the fruit: a ROUND SLICE
 * (a wheel) is a thin yellow rind ring, a white pith ring, and nine juicy segments around a small pale core, divided by white membranes. One placement is two slices lying
 * loosely over each other: a whole wheel about 4.8 cm across and a half-wheel about 4.2 cm across, so the cut face, the rind and the flat cut edge all show and the pieces read as
 * sliced lemon, not as a whole fruit or a yellow blob.
 *
 * The drawing box is 30% of the dough (1 viewBox unit is about 1.4 mm on a 30 cm pizza).
 *
 * Scaled via `LEMON_GLYPH_DIAMETER_RATIO` (30% of the dough diameter in PREPARE, BAKE and RESULT and in every reference view), dispersed over +/-180 degrees by `stablePieceRotation`
 * with `LEMON_ROTATION_RANGE_DEGREES`, bake-heat responsive (`raw` -> `warming` -> `roasted` -> `charred`, the same thresholds as the other placed drawings): the flesh turns glossy,
 * then dulls to a deeper pale gold with a browned rind and caramel spots on the segments, and charred, the rim and segments blacken; each slice shrinks a little about its own centre.
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type LemonBakeState = "raw" | "warming" | "roasted" | "charred";
export type LemonSliceTone = "back" | "front";

export const LEMON_GLYPH_DIAMETER_RATIO = 0.3;
export const LEMON_ROTATION_RANGE_DEGREES = 180;

export function lemonBakeState(bakeHeat = 0): LemonBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

/** Each slice shrinks a little in the oven (scale about its own centre). */
export const LEMON_SHRINK: Readonly<Record<LemonBakeState, number>> = {
  raw: 1,
  warming: 0.98,
  roasted: 0.95,
  charred: 0.92,
};

const f = (n: number): string => (Math.round(n * 10) / 10).toString();
const r1 = (n: number): number => Math.round(n * 10) / 10;

export interface LemonSlice {
  readonly id: string;
  readonly tone: LemonSliceTone;
  readonly cx: number;
  readonly cy: number;
  /** Outer radius in viewBox units (the rind's outer edge). */
  readonly radius: number;
  readonly angle: number;
  readonly phase: number;
  /** `whole` is a full wheel; `half` is a half wheel whose flat cut edge lies along the slice's local x axis (the arc is on the +y side). */
  readonly kind: "whole" | "half";
  /** Number of juicy segments over the slice (nine in a whole wheel). */
  readonly segments: number;
}

/** Back to front: the whole wheel behind, the half wheel overlapping its lower right. */
export const LEMON_SLICES: readonly LemonSlice[] = [
  { id: "wheel", tone: "back", cx: 24, cy: 24, radius: 16.8, angle: -10, phase: 1.1, kind: "whole", segments: 9 },
  { id: "half", tone: "front", cx: 39, cy: 40, radius: 14.8, angle: 14, phase: 3.3, kind: "half", segments: 5 },
];

/** Radial factor of the slightly irregular outline at angle t (a hand-cut rind, not a perfect circle). */
export function lemonRuffle(t: number, phase: number): number {
  return 1 + 0.022 * Math.sin(2 * t + phase) + 0.016 * Math.cos(3 * t + phase * 1.7) + 0.008 * Math.sin(6 * t + phase * 2.1);
}

const polar = (radius: number, t: number, phase: number, k: number): { x: number; y: number } => {
  const r = radius * k * lemonRuffle(t, phase);
  return { x: r * Math.cos(t), y: r * Math.sin(t) };
};
const fmt = (p: { x: number; y: number }): string => `${f(p.x)} ${f(p.y)}`;

/** A closed or open stretch of the (ruffled) outline from t0 to t1 at radial scale k. */
function ring(radius: number, phase: number, t0: number, t1: number, k: number, steps: number): string[] {
  const pts: string[] = [];
  for (let i = 0; i <= steps; i += 1) pts.push(fmt(polar(radius, t0 + ((t1 - t0) * i) / steps, phase, k)));
  return pts;
}

export interface LemonSliceGeometry {
  /** The outer silhouette (the rind's outer edge). */
  readonly outlineD: string;
  /** The rind: the thin band between the outer edge and `pithD`'s outer edge. */
  readonly rindD: string;
  /** The pith disc (white), drawn under the flesh. */
  readonly pithD: string;
  /** One path per juicy segment. */
  readonly segmentDs: readonly string[];
  /** Membranes between segments, as one stroked path. */
  readonly membraneD: string;
  /** Tiny juice-sac glints, in the segments. */
  readonly sacs: readonly { cx: number; cy: number; r: number }[];
  /** A highlight on the glossy flesh. */
  readonly glossD: string;
  /** The browned rim, just inside the outer edge. */
  readonly toastD: string;
  /** Caramel / scorch spots on the flesh. */
  readonly spots: readonly { cx: number; cy: number; r: number }[];
  /** The flat cut edge of a half wheel (empty for a whole one). */
  readonly cutEdgeD: string;
}

const RIND_K = 0.935; // the rind is the outer 6.5% of the radius (about 1.5 mm); the pith disc starts there
const PITH_K = 0.865; // the membranes run out to the inner edge of the white pith ring (86.5%)
const FLESH_OUTER_K = 0.835; // flesh segments end just inside the pith
const FLESH_INNER_K = 0.13; // and start around a small pale core

/** One segment between angles a0 and a1 (a rounded wedge with a small gap on each side for the membrane). */
function segmentPath(radius: number, phase: number, a0: number, a1: number): string {
  const gap = 0.045;
  const s0 = a0 + gap;
  const s1 = a1 - gap;
  const inner0 = polar(radius, s0, phase, FLESH_INNER_K);
  const inner1 = polar(radius, s1, phase, FLESH_INNER_K);
  // Outer edge bows a little between its corners (a slight bulge), the sides run toward the core.
  const outerPts = ring(radius, phase, s0, s1, FLESH_OUTER_K, 6);
  const mid = polar(radius, (s0 + s1) / 2, phase, FLESH_OUTER_K * 1.012);
  const midCtl = polar(radius, (s0 + s1) / 2, phase, FLESH_INNER_K * 0.82);
  return `M${fmt(inner0)} L${outerPts[0]} Q${fmt(mid)} ${outerPts[outerPts.length - 1]} L${fmt(inner1)} Q${fmt(midCtl)} ${fmt(inner0)}Z`;
}

/** A slice's drawing paths in its own frame (centred on 0). Computed once; the placement moves / rotates it. */
export function lemonSliceGeometry(slice: LemonSlice): LemonSliceGeometry {
  const { radius, phase, kind, segments } = slice;
  const whole = kind === "whole";
  // A whole wheel sweeps 0..2pi; a half wheel sweeps 0..pi with the arc on the +y side and the cut along the x axis.
  const t0 = whole ? 0 : 0;
  const t1 = whole ? 2 * Math.PI : Math.PI;
  const steps = whole ? 60 : 34;
  const outline = ring(radius, phase, t0, t1, 1, steps);
  const outlineD = whole ? `M${outline.slice(0, -1).join(" L")}Z` : `M${outline.join(" L")}Z`;
  const rindOuter = outline;
  const rindInner = ring(radius, phase, t0, t1, RIND_K, steps);
  const rindD = whole
    ? `M${rindOuter.slice(0, -1).join(" L")}Z M${[...rindInner.slice(0, -1)].reverse().join(" L")}Z`
    : `M${rindOuter.join(" L")} L${[...rindInner].reverse().join(" L")}Z`;
  const pithPts = ring(radius, phase, t0, t1, RIND_K, steps);
  const pithD = whole ? `M${pithPts.slice(0, -1).join(" L")}Z` : `M${pithPts.join(" L")}Z`;

  const sweep = t1 - t0;
  const segmentDs: string[] = [];
  const sacs: { cx: number; cy: number; r: number }[] = [];
  const spots: { cx: number; cy: number; r: number }[] = [];
  const membrane: string[] = [];
  for (let i = 0; i < segments; i += 1) {
    const a0 = t0 + (sweep * i) / segments;
    const a1 = t0 + (sweep * (i + 1)) / segments;
    segmentDs.push(segmentPath(radius, phase, a0, a1));
    const am = (a0 + a1) / 2;
    // two glints per segment
    const g1 = polar(radius, am - 0.06, phase, 0.52);
    const g2 = polar(radius, am + 0.07, phase, 0.7);
    sacs.push({ cx: r1(g1.x), cy: r1(g1.y), r: 0.5 });
    sacs.push({ cx: r1(g2.x), cy: r1(g2.y), r: 0.42 });
    if (i % 2 === 0) {
      const sp = polar(radius, am, phase, 0.62 + 0.12 * ((i % 3) / 2));
      spots.push({ cx: r1(sp.x), cy: r1(sp.y), r: 1.15 });
    }
  }
  // Membranes: a spoke at every boundary (the two ends of a half wheel are the cut edge, drawn separately).
  const first = whole ? 0 : 1;
  const last = whole ? segments - 1 : segments - 1;
  for (let i = first; i <= last; i += 1) {
    const a = t0 + (sweep * i) / segments;
    membrane.push(`M${fmt(polar(radius, a, phase, FLESH_INNER_K * 0.6))} L${fmt(polar(radius, a, phase, PITH_K))}`);
  }
  const mid = t0 + sweep * 0.3;
  const glossD = `M${fmt(polar(radius, mid - 0.5, phase, 0.46))} Q${fmt(polar(radius, mid, phase, 0.66))} ${fmt(polar(radius, mid + 0.55, phase, 0.46))}`;
  const toastPts = ring(radius, phase, t0, t1, 0.91, steps);
  const cutEdgeD = whole ? "" : `M${fmt(polar(radius, 0, phase, 1))} L${fmt(polar(radius, Math.PI, phase, 1))}`;
  return {
    outlineD,
    rindD,
    pithD,
    segmentDs,
    membraneD: membrane.join(" "),
    sacs,
    glossD,
    toastD: `M${toastPts.join(" L")}`,
    spots,
    cutEdgeD,
  };
}

export const LEMON_GEOMETRIES: Readonly<Record<string, LemonSliceGeometry>> = Object.fromEntries(LEMON_SLICES.map((slice) => [slice.id, lemonSliceGeometry(slice)]));

/** The extent of a slice's outline in the 64x64 box after its rotation (sampled), for keeping the pile inside the box. */
export function lemonSliceBounds(slice: LemonSlice): { minX: number; maxX: number; minY: number; maxY: number } {
  const a = (slice.angle * Math.PI) / 180;
  const sweep = slice.kind === "whole" ? 2 * Math.PI : Math.PI;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i <= 360; i += 1) {
    const p = polar(slice.radius, (sweep * i) / 360, slice.phase, 1);
    const x = slice.cx + p.x * Math.cos(a) - p.y * Math.sin(a);
    const y = slice.cy + p.x * Math.sin(a) + p.y * Math.cos(a);
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return { minX, maxX, minY, maxY };
}

export interface LemonPalette {
  readonly rind: string;
  readonly rindEdge: string;
  readonly pith: string;
  /** The thickness of the slice seen at its lower edge (a darker band under the face). */
  readonly side: string;
  readonly flesh: Readonly<Record<LemonSliceTone, string>>;
  readonly membrane: string;
  readonly sac: string;
  readonly gloss: string;
  readonly glossOpacity: number;
  readonly toast: string;
  readonly toastOpacity: number;
  readonly char: string;
  readonly charOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
}

export const LEMON_PALETTE: Readonly<Record<LemonBakeState, LemonPalette>> = {
  raw: {
    rind: "#f2cf2e",
    rindEdge: "#c9a21a",
    pith: "#fbf3cf",
    side: "#d9b72a",
    flesh: { back: "#f7e46a", front: "#fae97a" },
    membrane: "#fff9dc",
    sac: "#fffbe0",
    gloss: "#ffffff",
    glossOpacity: 0.4,
    toast: "#b0782a",
    toastOpacity: 0,
    char: "#5a3a12",
    charOpacity: 0,
    contactShadow: "#3a3010",
    contactShadowOpacity: 0.24,
  },
  warming: {
    rind: "#ecc628",
    rindEdge: "#bf9a18",
    pith: "#f7ecc0",
    side: "#cfae26",
    flesh: { back: "#f0d95a", front: "#f4de68" },
    membrane: "#fbf1ca",
    sac: "#fff6d0",
    gloss: "#fffbe8",
    glossOpacity: 0.5,
    toast: "#b0782a",
    toastOpacity: 0,
    char: "#5a3a12",
    charOpacity: 0,
    contactShadow: "#3a3010",
    contactShadowOpacity: 0.26,
  },
  roasted: {
    rind: "#d9ab22",
    rindEdge: "#a57a14",
    pith: "#efdcaa",
    side: "#b98d1c",
    flesh: { back: "#e2bf4a", front: "#e8c654" },
    membrane: "#f1dfa8",
    sac: "#f6e8b4",
    gloss: "#fff3c8",
    glossOpacity: 0.42,
    toast: "#9a5f1c",
    toastOpacity: 0.7,
    char: "#7a4412",
    charOpacity: 0.5,
    contactShadow: "#2c200a",
    contactShadowOpacity: 0.3,
  },
  charred: {
    rind: "#a97a1a",
    rindEdge: "#6a4710",
    pith: "#d0b27a",
    side: "#7e5812",
    flesh: { back: "#b78f36", front: "#c09840" },
    membrane: "#d9bb82",
    sac: "#dec58c",
    gloss: "#f0dca0",
    glossOpacity: 0.26,
    toast: "#4a2c0c",
    toastOpacity: 0.85,
    char: "#2a1708",
    charOpacity: 0.75,
    contactShadow: "#1f1507",
    contactShadowOpacity: 0.32,
  },
};
