/**
 * Geometry, rotation dispersion and bake-heat palette for the placed pork (豚肉)
 * (Topping Visuals 2.0, Issue #824 Cycle 40 cuban-pizza).
 *
 * Replaces the whole-pig emoji (🐖) that pork used on the pizza surface. On a pizza, pork is roast pork (the mojo roast of a Cuban sandwich, the porchetta of a porchetta pizza)
 * cut across the roast into SLICES: each slice is a rounded oblong about 4 x 2.7 cm and about 5 mm thick, with a pale pinkish-tan interior and faint lengthwise grain, a creamy-white
 * fat layer along the outside of the roast, and a thin brown roasted crust along the outermost edge. One placement is a handful of three slices lying loosely over each other like
 * fallen shingles, so the crust-and-fat edge of each slice shows and the pieces read as sliced roast, not as a patty or a sausage.
 *
 * The drawing box is 30% of the dough (1 viewBox unit is about 1.4 mm on a 30 cm pizza), so a slice is about 29 x 19 units and its fat layer about 3 units (4 mm).
 *
 * Scaled via `PORK_GLYPH_DIAMETER_RATIO` (30% of the dough diameter in PREPARE, BAKE and RESULT and in every reference view), dispersed over +/-180 degrees by `stablePieceRotation`
 * with `PORK_ROTATION_RANGE_DEGREES`, bake-heat responsive (`raw` -> `warming` -> `roasted` -> `charred`, the same thresholds as the other placed drawings): the fat turns translucent
 * and glossy, the cut edges and the meat brown to golden, and charred, the edges blacken; each slice shrinks a little about its own centre.
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type PorkBakeState = "raw" | "warming" | "roasted" | "charred";
export type PorkSliceTone = "back" | "mid" | "front";

export const PORK_GLYPH_DIAMETER_RATIO = 0.3;
export const PORK_ROTATION_RANGE_DEGREES = 180;

export function porkBakeState(bakeHeat = 0): PorkBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

/** Each slice shrinks a little in the oven (scale about its own centre). */
export const PORK_SHRINK: Readonly<Record<PorkBakeState, number>> = {
  raw: 1,
  warming: 0.98,
  roasted: 0.95,
  charred: 0.92,
};

const f = (n: number): string => (Math.round(n * 10) / 10).toString();
const r1 = (n: number): number => Math.round(n * 10) / 10;

export interface PorkSlice {
  readonly id: string;
  readonly tone: PorkSliceTone;
  readonly cx: number;
  readonly cy: number;
  /** Half-length / half-width of the slice in viewBox units (the slice is longer than it is wide). */
  readonly rx: number;
  readonly ry: number;
  readonly angle: number;
  readonly phase: number;
  /** Which long side is the outside of the roast (fat layer and crust) in the slice's own frame: -1 = top (negative y), 1 = bottom. */
  readonly fatSide: -1 | 1;
}

/** Back to front, loosely fanned like fallen shingles. */
export const PORK_SLICES: readonly PorkSlice[] = [
  { id: "back", tone: "back", cx: 22, cy: 22, rx: 14.5, ry: 9.6, angle: -14, phase: 0.8, fatSide: -1 },
  { id: "mid", tone: "mid", cx: 41, cy: 28, rx: 14, ry: 9.2, angle: 11, phase: 2.4, fatSide: -1 },
  { id: "front", tone: "front", cx: 30, cy: 42, rx: 15, ry: 10, angle: -6, phase: 4.2, fatSide: 1 },
];

/** Radial factor of the slightly irregular outline at angle t (a hand-cut edge, not a perfect oval). */
export function porkRuffle(t: number, phase: number): number {
  return 1 + 0.045 * Math.sin(2 * t + phase) + 0.03 * Math.cos(3 * t + phase * 1.7) + 0.02 * Math.sin(7 * t + phase * 2.1);
}

/** A squarish oval (a super-ellipse): a slice across a roast has fairly straight long sides and rounded ends. */
const EXPONENT = 0.8;
const sgnPow = (v: number): number => Math.sign(v) * Math.abs(v) ** EXPONENT;

function point(rx: number, ry: number, t: number, phase: number, k: number): { x: number; y: number } {
  const r = porkRuffle(t, phase) * k;
  return { x: rx * r * sgnPow(Math.cos(t)), y: ry * r * sgnPow(Math.sin(t)) };
}
const fmt = (p: { x: number; y: number }): string => `${f(p.x)} ${f(p.y)}`;

/** The closed outline at radial scale k. */
function outline(rx: number, ry: number, phase: number, k = 1, points = 52): string {
  const pts: string[] = [];
  for (let i = 0; i < points; i += 1) pts.push(fmt(point(rx, ry, (2 * Math.PI * i) / points, phase, k)));
  return `M${pts.join(" L")}Z`;
}

/** An open stretch of the outline from t0 to t1 at radial scale k (for edge strokes). */
function arc(rx: number, ry: number, phase: number, t0: number, t1: number, k: number, steps = 18): string {
  const pts: string[] = [];
  for (let i = 0; i <= steps; i += 1) pts.push(fmt(point(rx, ry, t0 + ((t1 - t0) * i) / steps, phase, k)));
  return `M${pts.join(" L")}`;
}

/** The fat layer: a crescent between the outline and an inner curve from t0 to t1, tapering toward both ends. */
function band(rx: number, ry: number, phase: number, t0: number, t1: number, kOuter: number, kInner: number, steps = 22): string {
  const outer: string[] = [];
  const inner: string[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = t0 + ((t1 - t0) * i) / steps;
    const taper = Math.sin((Math.PI * i) / steps);
    outer.push(fmt(point(rx, ry, t, phase, kOuter)));
    inner.unshift(fmt(point(rx, ry, t, phase, kOuter - (kOuter - kInner) * (0.3 + 0.7 * taper))));
  }
  return `M${outer.join(" L")} L${inner.join(" L")}Z`;
}

const curve = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number): string => `M${f(x0)} ${f(y0)} Q${f(cx)} ${f(cy)} ${f(x1)} ${f(y1)}`;

export interface PorkSliceGeometry {
  readonly outlineD: string;
  readonly fatD: string;
  readonly crustD: string;
  readonly grainD: string;
  readonly glossD: string;
  readonly toastD: string;
  readonly pores: readonly { cx: number; cy: number; r: number }[];
  readonly spots: readonly { cx: number; cy: number; r: number }[];
}

/** A slice's drawing paths in its own frame (centred on 0). Computed once; the placement moves / rotates it. */
export function porkSliceGeometry(slice: PorkSlice): PorkSliceGeometry {
  const { rx, ry, phase, fatSide } = slice;
  // The outside of the roast is around t = -pi/2 (top) or +pi/2 (bottom).
  const mid = fatSide === -1 ? -Math.PI / 2 : Math.PI / 2;
  const s = -fatSide; // the meat side's y sign
  return {
    outlineD: outline(rx, ry, phase),
    fatD: band(rx, ry, phase, mid - 1.05, mid + 1.05, 0.985, 0.72),
    crustD: arc(rx, ry, phase, mid - 1.2, mid + 1.2, 0.985, 22),
    // Lengthwise grain of the pork on the meat side: long faint curves, the muscle fibres.
    grainD: [
      curve(-rx * 0.68, s * ry * 0.12, -rx * 0.12, s * ry * 0.02, rx * 0.62, s * ry * 0.16),
      curve(-rx * 0.6, s * ry * 0.4, -rx * 0.05, s * ry * 0.3, rx * 0.66, s * ry * 0.44),
      curve(-rx * 0.52, s * ry * 0.68, rx * 0.05, s * ry * 0.58, rx * 0.5, s * ry * 0.7),
      curve(-rx * 0.4, -s * ry * 0.06, rx * 0.1, -s * ry * 0.18, rx * 0.5, -s * ry * 0.08),
    ].join(" "),
    glossD: curve(-rx * 0.5, s * ry * 0.3, -rx * 0.1, s * ry * 0.52, rx * 0.36, s * ry * 0.34),
    toastD: outline(rx, ry, phase, 0.955),
    pores: [
      { cx: r1(-rx * 0.35), cy: r1(s * ry * 0.3), r: 0.5 },
      { cx: r1(rx * 0.12), cy: r1(s * ry * 0.5), r: 0.45 },
      { cx: r1(rx * 0.45), cy: r1(s * ry * 0.18), r: 0.55 },
      { cx: r1(-rx * 0.05), cy: r1(s * ry * 0.1), r: 0.4 },
      { cx: r1(rx * 0.3), cy: r1(s * ry * 0.62), r: 0.4 },
    ],
    spots: [
      { cx: r1(rx * 0.8), cy: r1(s * ry * 0.1), r: 1.2 },
      { cx: r1(-rx * 0.82), cy: r1(s * ry * 0.22), r: 1.1 },
      { cx: r1(-rx * 0.2), cy: r1(s * ry * 0.78), r: 0.9 },
      { cx: r1(rx * 0.4), cy: r1(s * ry * 0.74), r: 1 },
    ],
  };
}

export const PORK_GEOMETRIES: Readonly<Record<string, PorkSliceGeometry>> = Object.fromEntries(PORK_SLICES.map((slice) => [slice.id, porkSliceGeometry(slice)]));

/** The extent of a slice's outline in the 64x64 box after its rotation (sampled), for keeping the pile inside the box. */
export function porkSliceBounds(slice: PorkSlice): { minX: number; maxX: number; minY: number; maxY: number } {
  const a = (slice.angle * Math.PI) / 180;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < 360; i += 1) {
    const p = point(slice.rx, slice.ry, (2 * Math.PI * i) / 360, slice.phase, 1);
    const x = slice.cx + p.x * Math.cos(a) - p.y * Math.sin(a);
    const y = slice.cy + p.x * Math.sin(a) + p.y * Math.cos(a);
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return { minX, maxX, minY, maxY };
}

export interface PorkPalette {
  readonly meat: Readonly<Record<PorkSliceTone, string>>;
  readonly meatEdge: string;
  /** The thickness of the slice seen at its lower edge (a darker band under the face). */
  readonly side: string;
  readonly fat: string;
  readonly fatOpacity: number;
  readonly fatEdge: string;
  readonly crust: string;
  readonly grain: string;
  readonly grainOpacity: number;
  readonly pore: string;
  readonly gloss: string;
  readonly glossOpacity: number;
  readonly toast: string;
  readonly toastOpacity: number;
  readonly char: string;
  readonly charOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
}

export const PORK_PALETTE: Readonly<Record<PorkBakeState, PorkPalette>> = {
  raw: {
    meat: { back: "#d8b090", mid: "#dfb999", front: "#e6c3a3" },
    meatEdge: "#a8745a",
    side: "#b4876a",
    fat: "#f7eddc",
    fatOpacity: 1,
    fatEdge: "#e3cdb0",
    crust: "#8a5530",
    grain: "#b98466",
    grainOpacity: 0.5,
    pore: "#f6e3cd",
    gloss: "#fff6e6",
    glossOpacity: 0.3,
    toast: "#a8602f",
    toastOpacity: 0,
    char: "#5a3016",
    charOpacity: 0,
    contactShadow: "#3a2012",
    contactShadowOpacity: 0.26,
  },
  warming: {
    meat: { back: "#d1a283", mid: "#d9ad8d", front: "#e0b797" },
    meatEdge: "#a06c52",
    side: "#ad7f62",
    fat: "#f2e1c6",
    fatOpacity: 0.88,
    fatEdge: "#dfc3a0",
    crust: "#7c4a28",
    grain: "#b07a5c",
    grainOpacity: 0.5,
    pore: "#f3dcc2",
    gloss: "#fff2dc",
    glossOpacity: 0.5,
    toast: "#a8602f",
    toastOpacity: 0,
    char: "#5a3016",
    charOpacity: 0,
    contactShadow: "#3a2012",
    contactShadowOpacity: 0.28,
  },
  roasted: {
    meat: { back: "#bc8556", mid: "#c58f5f", front: "#cd9a6b" },
    meatEdge: "#85502c",
    side: "#8f5b34",
    fat: "#e8c890",
    fatOpacity: 0.82,
    fatEdge: "#c99a5e",
    crust: "#5e3519",
    grain: "#8e5a34",
    grainOpacity: 0.5,
    pore: "#e5c298",
    gloss: "#ffeccb",
    glossOpacity: 0.46,
    toast: "#8a4a22",
    toastOpacity: 0.7,
    char: "#5e2f14",
    charOpacity: 0.55,
    contactShadow: "#2c170b",
    contactShadowOpacity: 0.3,
  },
  charred: {
    meat: { back: "#8c5a38", mid: "#96643f", front: "#a06d46" },
    meatEdge: "#4f2e18",
    side: "#5c3820",
    fat: "#d0a265",
    fatOpacity: 0.8,
    fatEdge: "#9a6a38",
    crust: "#2e190b",
    grain: "#5f3a20",
    grainOpacity: 0.5,
    pore: "#b98c60",
    gloss: "#f0dbb4",
    glossOpacity: 0.3,
    toast: "#3a1e0e",
    toastOpacity: 0.85,
    char: "#1f1109",
    charOpacity: 0.8,
    contactShadow: "#1f1007",
    contactShadowOpacity: 0.32,
  },
};
