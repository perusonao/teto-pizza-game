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
    // Thin creamy-golden rendered fat ribbon separating the deep lacquered skin from the duck flesh.
    fatD: band(rx, ry, phase, mid - 1.12, mid + 1.12, 0.74, 0.56),
    // Generous glossy lacquered mahogany-amber crispy duck skin hugging the curved outer edge.
    skinD: band(rx, ry, phase, mid - 1.28, mid + 1.28, 1.0, 0.68),
    skinRimD: arc(rx, ry, phase, mid - 1.3, mid + 1.3, 0.99, 22),
    // Crisp glossy amber-lacquer highlight along the crispy skin ridge.
    skinGlossD: arc(rx, ry, phase, mid - 0.82, mid + 0.68, 0.85, 16),
    // Fine lengthwise roasted duck-breast muscle fibers.
    grainD: [
      curve(-rx * 0.66, s * ry * 0.14, -rx * 0.1, s * ry * 0.04, rx * 0.6, s * ry * 0.18),
      curve(-rx * 0.62, s * ry * 0.42, 0, s * ry * 0.31, rx * 0.64, s * ry * 0.44),
      curve(-rx * 0.48, s * ry * 0.68, rx * 0.06, s * ry * 0.58, rx * 0.46, s * ry * 0.7),
    ].join(" "),
    meatGlossD: curve(-rx * 0.45, s * ry * 0.34, -rx * 0.05, s * ry * 0.5, rx * 0.38, s * ry * 0.36),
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
    meat: { back: "#c47d60", mid: "#cf8a6d", front: "#d89679" },
    meatEdge: "#7d3e26",
    side: "#8c4a30",
    fat: "#f9e8c3",
    fatOpacity: 0.96,
    skin: "#992f0e",
    skinRim: "#5c1805",
    skinGloss: "#ffcf82",
    skinGlossOpacity: 0.78,
    grain: "#88462f",
    grainOpacity: 0.56,
    meatGloss: "#fff0dc",
    meatGlossOpacity: 0.28,
    toast: "#70260c",
    toastOpacity: 0,
    char: "#3d1407",
    charOpacity: 0,
    contactShadow: "#240c05",
    contactShadowOpacity: 0.32,
  },
  warming: {
    meat: { back: "#bb7255", mid: "#c67f61", front: "#d08b6d" },
    meatEdge: "#73361f",
    side: "#824127",
    fat: "#f5dcab",
    fatOpacity: 0.92,
    skin: "#8c280a",
    skinRim: "#501404",
    skinGloss: "#ffc872",
    skinGlossOpacity: 0.86,
    grain: "#7e3d27",
    grainOpacity: 0.58,
    meatGloss: "#ffe9cc",
    meatGlossOpacity: 0.42,
    toast: "#70260c",
    toastOpacity: 0,
    char: "#3d1407",
    charOpacity: 0,
    contactShadow: "#240c05",
    contactShadowOpacity: 0.34,
  },
  // Rich mahogany-amber skin & warm roasted duck meat stay vivid and appetizing even under the oven overlay.
  roasted: {
    meat: { back: "#a95d3e", mid: "#b56948", front: "#c07553" },
    meatEdge: "#5c2511",
    side: "#6a2d16",
    fat: "#ecc67e",
    fatOpacity: 0.9,
    skin: "#781f07",
    skinRim: "#3e0e03",
    skinGloss: "#ffc062",
    skinGlossOpacity: 0.92,
    grain: "#6b2e19",
    grainOpacity: 0.6,
    meatGloss: "#ffe2b6",
    meatGlossOpacity: 0.46,
    toast: "#5c1e09",
    toastOpacity: 0.7,
    char: "#3b1306",
    charOpacity: 0.52,
    contactShadow: "#1e0a04",
    contactShadowOpacity: 0.36,
  },
  charred: {
    meat: { back: "#7e4229", mid: "#894b30", front: "#945438" },
    meatEdge: "#3a160a",
    side: "#451c0e",
    fat: "#cca058",
    fatOpacity: 0.84,
    skin: "#491305",
    skinRim: "#220802",
    skinGloss: "#dfa964",
    skinGlossOpacity: 0.48,
    grain: "#4a1f10",
    grainOpacity: 0.58,
    meatGloss: "#e5c89e",
    meatGlossOpacity: 0.28,
    toast: "#2c0f05",
    toastOpacity: 0.88,
    char: "#190803",
    charOpacity: 0.82,
    contactShadow: "#140602",
    contactShadowOpacity: 0.38,
  },
};
