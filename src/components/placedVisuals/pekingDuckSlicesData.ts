/**
 * Geometry, rotation dispersion and bake-heat palette for the placed Peking duck (北京ダック)
 * (Topping Visuals 2.0, Issue #824 Cycle 47 peking-duck-pizza; Fresh Audit row 66).
 *
 * Replaces the live-duck emoji (🦆) that peking-duck showed on the pizza and reference views.
 * On a pizza, Peking duck is carved into thin bias-cut slices of roasted duck breast/leg: each
 * slice is an organic oblong (~4.0–4.5 cm x 2.3–2.6 cm on a 30 cm pizza) displaying three
 * signature layers — (1) a glossy lacquered mahogany-amber crispy skin band along the curved outer
 * edge with bright caramelized sheen highlights, (2) a thin creamy-golden rendered fat ribbon just
 * beneath the skin that separates cleanly even over dark sweet-bean-sauce, and (3) tender warm
 * rosy-tan roasted duck flesh with fine lengthwise muscle grain and a darker cut-thickness band.
 * One placement is a loose fanned shingle of three overlapping slices.
 *
 * Scaled via `PEKING_DUCK_GLYPH_DIAMETER_RATIO` (30% of the dough diameter in PREPARE, BAKE,
 * RESULT and every reference view), dispersed over +/-180 degrees by `stablePieceRotation` with
 * `PEKING_DUCK_ROTATION_RANGE_DEGREES`, and bake-heat responsive (`raw` -> `warming` -> `roasted`
 * -> `charred`, matching the other placed drawings).
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type PekingDuckBakeState = "raw" | "warming" | "roasted" | "charred";
export type PekingDuckSliceTone = "back" | "mid" | "front";

export const PEKING_DUCK_GLYPH_DIAMETER_RATIO = 0.3;
export const PEKING_DUCK_ROTATION_RANGE_DEGREES = 180;

export function pekingDuckBakeState(bakeHeat = 0): PekingDuckBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

/** Each carved slice shrinks slightly in the oven about its own centre. */
export const PEKING_DUCK_SHRINK: Readonly<Record<PekingDuckBakeState, number>> = {
  raw: 1,
  warming: 0.98,
  roasted: 0.95,
  charred: 0.91,
};

const f = (n: number): string => (Math.round(n * 10) / 10).toString();
const r1 = (n: number): number => Math.round(n * 10) / 10;

export interface PekingDuckSlice {
  readonly id: string;
  readonly tone: PekingDuckSliceTone;
  readonly cx: number;
  readonly cy: number;
  /** Half-length / half-width of the carved slice in viewBox units. */
  readonly rx: number;
  readonly ry: number;
  readonly angle: number;
  readonly phase: number;
  /** Outer lacquered-skin edge side in the slice's local frame: -1 = top, 1 = bottom. */
  readonly skinSide: -1 | 1;
}

/** Back to front, loosely fanned like carved duck slices on a pizza. */
export const PEKING_DUCK_SLICES: readonly PekingDuckSlice[] = [
  { id: "back", tone: "back", cx: 22, cy: 22, rx: 14.4, ry: 8.6, angle: -18, phase: 0.9, skinSide: -1 },
  { id: "mid", tone: "mid", cx: 41, cy: 28, rx: 14.0, ry: 8.3, angle: 14, phase: 2.6, skinSide: -1 },
  { id: "front", tone: "front", cx: 30, cy: 42, rx: 15.0, ry: 8.8, angle: -8, phase: 4.3, skinSide: 1 },
];

/** Organic hand-carved radial irregularity. */
function duckRuffle(t: number, phase: number): number {
  return 1 + 0.04 * Math.sin(2 * t + phase) + 0.028 * Math.cos(3 * t + phase * 1.5) + 0.018 * Math.sin(6 * t + phase * 2.1);
}

const EXPONENT = 0.85;
const sgnPow = (v: number): number => Math.sign(v) * Math.abs(v) ** EXPONENT;

function point(rx: number, ry: number, t: number, phase: number, k: number): { x: number; y: number } {
  const r = duckRuffle(t, phase) * k;
  return { x: rx * r * sgnPow(Math.cos(t)), y: ry * r * sgnPow(Math.sin(t)) };
}
const fmt = (p: { x: number; y: number }): string => `${f(p.x)} ${f(p.y)}`;

function outline(rx: number, ry: number, phase: number, k = 1, points = 48): string {
  const pts: string[] = [];
  for (let i = 0; i < points; i += 1) pts.push(fmt(point(rx, ry, (2 * Math.PI * i) / points, phase, k)));
  return `M${pts.join(" L")}Z`;
}

function arc(rx: number, ry: number, phase: number, t0: number, t1: number, k: number, steps = 18): string {
  const pts: string[] = [];
  for (let i = 0; i <= steps; i += 1) pts.push(fmt(point(rx, ry, t0 + ((t1 - t0) * i) / steps, phase, k)));
  return `M${pts.join(" L")}`;
}

/** A tapered crescent strip between kOuter and kInner along angular span [t0, t1]. */
function band(rx: number, ry: number, phase: number, t0: number, t1: number, kOuter: number, kInner: number, steps = 22): string {
  const outer: string[] = [];
  const inner: string[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = t0 + ((t1 - t0) * i) / steps;
    const taper = Math.sin((Math.PI * i) / steps);
    outer.push(fmt(point(rx, ry, t, phase, kOuter)));
    inner.unshift(fmt(point(rx, ry, t, phase, kOuter - (kOuter - kInner) * (0.28 + 0.72 * taper))));
  }
  return `M${outer.join(" L")} L${inner.join(" L")}Z`;
}

const curve = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number): string =>
  `M${f(x0)} ${f(y0)} Q${f(cx)} ${f(cy)} ${f(x1)} ${f(y1)}`;

export interface PekingDuckSliceGeometry {
  readonly outlineD: string;
  readonly fatD: string;
  readonly skinD: string;
  readonly skinRimD: string;
  readonly skinGlossD: string;
  readonly grainD: string;
  readonly meatGlossD: string;
  readonly toastD: string;
  readonly spots: readonly { cx: number; cy: number; r: number }[];
}

/** A carved slice's paths in its own frame (centred on 0). */
export function pekingDuckSliceGeometry(slice: PekingDuckSlice): PekingDuckSliceGeometry {
  const { rx, ry, phase, skinSide } = slice;
  const mid = skinSide === -1 ? -Math.PI / 2 : Math.PI / 2;
  const s = -skinSide; // direction toward meat interior
  return {
    outlineD: outline(rx, ry, phase),
    // Thin creamy-golden rendered fat ribbon sitting directly under the crispy skin.
    fatD: band(rx, ry, phase, mid - 1.12, mid + 1.12, 0.88, 0.64),
    // Lacquered crispy mahogany-amber duck skin hugging the outside edge.
    skinD: band(rx, ry, phase, mid - 1.22, mid + 1.22, 1.0, 0.8),
    skinRimD: arc(rx, ry, phase, mid - 1.24, mid + 1.24, 0.99, 22),
    // Crisp glossy amber-lacquer highlight along the crispy skin ridge.
    skinGlossD: arc(rx, ry, phase, mid - 0.78, mid + 0.62, 0.91, 14),
    // Fine lengthwise roasted duck-breast muscle fibers.
    grainD: [
      curve(-rx * 0.66, s * ry * 0.08, -rx * 0.1, s * ry * -0.02, rx * 0.6, s * ry * 0.12),
      curve(-rx * 0.62, s * ry * 0.36, 0, s * ry * 0.25, rx * 0.64, s * ry * 0.38),
      curve(-rx * 0.48, s * ry * 0.64, rx * 0.06, s * ry * 0.54, rx * 0.46, s * ry * 0.66),
    ].join(" "),
    meatGlossD: curve(-rx * 0.45, s * ry * 0.28, -rx * 0.05, s * ry * 0.46, rx * 0.38, s * ry * 0.3),
    toastD: outline(rx, ry, phase, 0.95),
    spots: [
      { cx: r1(rx * 0.76), cy: r1(s * ry * 0.14), r: 1.15 },
      { cx: r1(-rx * 0.78), cy: r1(s * ry * 0.2), r: 1.05 },
      { cx: r1(-rx * 0.15), cy: r1(s * ry * 0.72), r: 0.9 },
      { cx: r1(rx * 0.36), cy: r1(s * ry * 0.68), r: 0.95 },
    ],
  };
}

export const PEKING_DUCK_GEOMETRIES: Readonly<Record<string, PekingDuckSliceGeometry>> = Object.fromEntries(
  PEKING_DUCK_SLICES.map((slice) => [slice.id, pekingDuckSliceGeometry(slice)]),
);

/** Sampled bounding box of a slice in the 64x64 viewBox after its rotation. */
export function pekingDuckSliceBounds(slice: PekingDuckSlice): { minX: number; maxX: number; minY: number; maxY: number } {
  const a = (slice.angle * Math.PI) / 180;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < 180; i += 1) {
    const p = point(slice.rx, slice.ry, (2 * Math.PI * i) / 180, slice.phase, 1);
    const x = slice.cx + p.x * Math.cos(a) - p.y * Math.sin(a);
    const y = slice.cy + p.x * Math.sin(a) + p.y * Math.cos(a);
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return { minX, maxX, minY, maxY };
}

export interface PekingDuckPalette {
  readonly meat: Readonly<Record<PekingDuckSliceTone, string>>;
  readonly meatEdge: string;
  readonly side: string;
  readonly fat: string;
  readonly fatOpacity: number;
  readonly skin: string;
  readonly skinRim: string;
  readonly skinGloss: string;
  readonly skinGlossOpacity: number;
  readonly grain: string;
  readonly grainOpacity: number;
  readonly meatGloss: string;
  readonly meatGlossOpacity: number;
  readonly toast: string;
  readonly toastOpacity: number;
  readonly char: string;
  readonly charOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
}

export const PEKING_DUCK_PALETTE: Readonly<Record<PekingDuckBakeState, PekingDuckPalette>> = {
  raw: {
    meat: { back: "#cc8c72", mid: "#d7997e", front: "#e0a58a" },
    meatEdge: "#8f4e34",
    side: "#9e5c40",
    fat: "#f8e7c2",
    fatOpacity: 0.96,
    skin: "#a84118",
    skinRim: "#6c2309",
    skinGloss: "#ffd596",
    skinGlossOpacity: 0.72,
    grain: "#96543b",
    grainOpacity: 0.52,
    meatGloss: "#fff0dc",
    meatGlossOpacity: 0.3,
    toast: "#7d3112",
    toastOpacity: 0,
    char: "#421909",
    charOpacity: 0,
    contactShadow: "#280f07",
    contactShadowOpacity: 0.3,
  },
  warming: {
    meat: { back: "#c48266", mid: "#cf8f72", front: "#d99b7f" },
    meatEdge: "#84442b",
    side: "#915136",
    fat: "#f5dcab",
    fatOpacity: 0.9,
    skin: "#9c3913",
    skinRim: "#601d07",
    skinGloss: "#ffcf84",
    skinGlossOpacity: 0.82,
    grain: "#8c4a32",
    grainOpacity: 0.54,
    meatGloss: "#ffebd0",
    meatGlossOpacity: 0.44,
    toast: "#7d3112",
    toastOpacity: 0,
    char: "#421909",
    charOpacity: 0,
    contactShadow: "#280f07",
    contactShadowOpacity: 0.32,
  },
  roasted: {
    meat: { back: "#b7714e", mid: "#c37d59", front: "#ce8965" },
    meatEdge: "#70351d",
    side: "#7d3e23",
    fat: "#efcc88",
    fatOpacity: 0.88,
    skin: "#8a2d0d",
    skinRim: "#4d1605",
    skinGloss: "#ffc972",
    skinGlossOpacity: 0.88,
    grain: "#7b3d24",
    grainOpacity: 0.56,
    meatGloss: "#ffe5bd",
    meatGlossOpacity: 0.48,
    toast: "#6e2a10",
    toastOpacity: 0.65,
    char: "#471a09",
    charOpacity: 0.48,
    contactShadow: "#210c05",
    contactShadowOpacity: 0.34,
  },
  charred: {
    meat: { back: "#8b4f34", mid: "#96583c", front: "#a16244" },
    meatEdge: "#441d0f",
    side: "#502514",
    fat: "#d2a25b",
    fatOpacity: 0.82,
    skin: "#591b08",
    skinRim: "#290b03",
    skinGloss: "#e3b26f",
    skinGlossOpacity: 0.45,
    grain: "#542716",
    grainOpacity: 0.55,
    meatGloss: "#e8cea5",
    meatGlossOpacity: 0.28,
    toast: "#331307",
    toastOpacity: 0.85,
    char: "#1d0b04",
    charOpacity: 0.8,
    contactShadow: "#180803",
    contactShadowOpacity: 0.36,
  },
};
