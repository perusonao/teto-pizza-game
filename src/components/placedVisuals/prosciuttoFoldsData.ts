/**
 * Geometry, rotation dispersion and bake-heat palette for the placed prosciutto crudo
 * (Topping Visuals 2.0, Issue #824 Cycle 35 prosciutto-funghi).
 *
 * Replaces the pink-swirl emoji (🍥, a Japanese fish cake, narutomaki) that prosciutto crudo used on the pizza surface. On a pizza, prosciutto is a PAPER-THIN slice of dry-cured ham
 * laid on loosely, folded over itself in soft ruffles: a deep rose lean that turns lighter and translucent at its thin edges, a creamy-white ribbon of fat along one long side, a few
 * pale marbling streaks and muscle seams, and shadowed creases where the slice folds back. One placement is one slice draped in three folds along an S-shaped spine; the fat ribbon runs
 * along the outside of each fold so the folds read as one slice, not three pieces. A whole slice is about 25 x 10 cm; folded on the pizza it covers about 8.5 x 5 cm of a 30 cm
 * pizza, so the drawing box is 32% of the dough (1 viewBox unit is about 1.5 mm).
 *
 * Scaled via `PROSCIUTTO_GLYPH_DIAMETER_RATIO` (32% of the dough diameter in PREPARE, BAKE and RESULT and in every reference view), dispersed over +/-180 degrees by
 * `stablePieceRotation` with `PROSCIUTTO_ROTATION_RANGE_DEGREES`, bake-heat responsive (`raw` -> `warming` -> `roasted` -> `charred`): the fat turns translucent and glossy, the lean
 * deepens to brick red, the thin edges crisp and brown, and charred, the tips blacken; the slice shrinks a little as it dries in the oven.
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type ProsciuttoBakeState = "raw" | "warming" | "roasted" | "charred";
export type ProsciuttoFoldTone = "back" | "mid" | "front";

export const PROSCIUTTO_GLYPH_DIAMETER_RATIO = 0.32;
export const PROSCIUTTO_ROTATION_RANGE_DEGREES = 180;

export function prosciuttoBakeState(bakeHeat = 0): ProsciuttoBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

/** The slice dries and shrinks a little in the oven (scale about the box centre). */
export const PROSCIUTTO_SHRINK: Readonly<Record<ProsciuttoBakeState, number>> = {
  raw: 1,
  warming: 0.975,
  roasted: 0.94,
  charred: 0.91,
};

const f = (n: number): string => (Math.round(n * 10) / 10).toString();

export interface ProsciuttoFold {
  readonly id: string;
  readonly tone: ProsciuttoFoldTone;
  readonly cx: number;
  readonly cy: number;
  /** Half-length / half-width of the fold in viewBox units (the fold is longer than it is wide). */
  readonly rx: number;
  readonly ry: number;
  readonly angle: number;
  readonly phase: number;
  /** Which long side carries the fat ribbon in the fold's own frame: -1 = top (negative y), 1 = bottom. */
  readonly fatSide: -1 | 1;
}

/**
 * Back to front along an S-shaped spine. The fat ribbon alternates sides because an accordion fold turns the slice over; together the three fat ribbons trace one continuous
 * outer edge of the draped slice.
 */
export const PROSCIUTTO_FOLDS: readonly ProsciuttoFold[] = [
  { id: "back", tone: "back", cx: 19, cy: 38.5, rx: 15.5, ry: 9, angle: -30, phase: 0.7, fatSide: 1 },
  { id: "mid", tone: "mid", cx: 32, cy: 29.5, rx: 17.5, ry: 9.6, angle: 8, phase: 2.3, fatSide: -1 },
  { id: "front", tone: "front", cx: 45, cy: 37, rx: 15.5, ry: 9, angle: -36, phase: 4.1, fatSide: 1 },
];

/**
 * Radial factor of the ruffled outline at angle t: two low harmonics keep the fold soft and organic, a small 9th harmonic gives the fine wavy edge of a thin cured slice.
 * Used for the outline and for every band that follows it, so the fat ribbon and the browned edge sit exactly on the outline.
 */
export function prosciuttoRuffle(t: number, phase: number): number {
  return 1 + 0.06 * Math.sin(3 * t + phase) + 0.035 * Math.cos(5 * t + phase * 1.7) + 0.03 * Math.sin(11 * t + phase * 2.3);
}

function point(rx: number, ry: number, t: number, phase: number, k: number): string {
  const r = prosciuttoRuffle(t, phase) * k;
  return `${f(rx * r * Math.cos(t))} ${f(ry * r * Math.sin(t))}`;
}

/** The closed ruffled outline at radial scale k. */
function outline(rx: number, ry: number, phase: number, k = 1, points = 48): string {
  const pts: string[] = [];
  for (let i = 0; i < points; i += 1) pts.push(point(rx, ry, (2 * Math.PI * i) / points, phase, k));
  return `M${pts.join(" L")}Z`;
}

/** An open stretch of the outline from t0 to t1 at radial scale k (for edge strokes). */
function arc(rx: number, ry: number, phase: number, t0: number, t1: number, k: number, steps = 18): string {
  const pts: string[] = [];
  for (let i = 0; i <= steps; i += 1) pts.push(point(rx, ry, t0 + ((t1 - t0) * i) / steps, phase, k));
  return `M${pts.join(" L")}`;
}

/** A crescent between the outline (k = kOuter) and an inner curve (k = kInner) from t0 to t1: the fat ribbon along one long side. */
function band(rx: number, ry: number, phase: number, t0: number, t1: number, kOuter: number, kInner: number, steps = 20): string {
  const outer: string[] = [];
  const inner: string[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = t0 + ((t1 - t0) * i) / steps;
    // The ribbon tapers to nothing at both ends, as the fat of a slice thins out toward its corners.
    const taper = Math.sin((Math.PI * i) / steps);
    outer.push(point(rx, ry, t, phase, kOuter));
    inner.unshift(point(rx, ry, t, phase, kOuter - (kOuter - kInner) * (0.35 + 0.65 * taper)));
  }
  return `M${outer.join(" L")} L${inner.join(" L")}Z`;
}

const curve = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number): string => `M${f(x0)} ${f(y0)} Q${f(cx)} ${f(cy)} ${f(x1)} ${f(y1)}`;

export interface ProsciuttoFoldGeometry {
  readonly outlineD: string;
  readonly translucentEdgeD: string;
  readonly fatD: string;
  readonly fatEdgeD: string;
  readonly marblingD: string;
  readonly pleatD: string;
  readonly seamD: string;
  readonly creaseD: string;
  readonly glossD: string;
  readonly crispEdgeD: string;
  readonly curlD: string;
  readonly spots: readonly { cx: number; cy: number; r: number }[];
}

/** A fold's drawing paths in its own frame (centred on 0). Computed once; the placement moves / rotates it. */
export function prosciuttoFoldGeometry(fold: ProsciuttoFold): ProsciuttoFoldGeometry {
  const { rx, ry, phase, fatSide } = fold;
  // The fat ribbon covers most of one long side: around t = -pi/2 (top) or +pi/2 (bottom).
  const mid = fatSide === -1 ? -Math.PI / 2 : Math.PI / 2;
  const t0 = mid - 1.15;
  const t1 = mid + 1.15;
  // The opposite long side is where the fold turns under: the crease.
  const cMid = -mid;
  const s = -fatSide; // the crease side's y sign
  return {
    outlineD: outline(rx, ry, phase),
    translucentEdgeD: outline(rx, ry, phase, 0.93),
    fatD: band(rx, ry, phase, t0, t1, 0.985, 0.74),
    fatEdgeD: arc(rx, ry, phase, t0 + 0.25, t1 - 0.25, 0.8),
    marblingD: [
      curve(-rx * 0.5, s * ry * 0.1, -rx * 0.2, -s * ry * 0.12, rx * 0.15, -s * ry * 0.02),
      curve(rx * 0.05, s * ry * 0.36, rx * 0.28, s * ry * 0.24, rx * 0.5, s * ry * 0.34),
    ].join(" "),
    // Soft pleats across the fold: the thin slice undulates, so the light catches ridges and the dips shade.
    pleatD: [
      curve(-rx * 0.38, -ry * 0.82, -rx * 0.26, 0, -rx * 0.4, ry * 0.82),
      curve(rx * 0.3, -ry * 0.8, rx * 0.42, ry * 0.05, rx * 0.28, ry * 0.8),
    ].join(" "),
    seamD: [
      curve(-rx * 0.35, s * ry * 0.48, -rx * 0.05, s * ry * 0.05, rx * 0.12, -s * ry * 0.45),
      curve(rx * 0.3, s * ry * 0.5, rx * 0.42, s * ry * 0.1, rx * 0.62, -s * ry * 0.2),
    ].join(" "),
    creaseD: arc(rx, ry, phase, cMid - 1.0, cMid + 1.0, 0.86),
    glossD: curve(-rx * 0.62, -s * ry * 0.06, -rx * 0.2, -s * ry * 0.52, rx * 0.34, -s * ry * 0.4),
    crispEdgeD: outline(rx, ry, phase, 0.96),
    curlD: [arc(rx, ry, phase, -0.5, 0.35, 0.9, 8), arc(rx, ry, phase, Math.PI - 0.4, Math.PI + 0.45, 0.9, 8)].join(" "),
    spots: [
      { cx: f2(rx * 0.78), cy: f2(ry * 0.12), r: 1.3 },
      { cx: f2(-rx * 0.8), cy: f2(-ry * 0.18), r: 1.1 },
      { cx: f2(rx * 0.3), cy: f2(s * ry * 0.72), r: 0.9 },
      { cx: f2(-rx * 0.42), cy: f2(s * ry * 0.66), r: 1 },
    ],
  };
}

function f2(n: number): number {
  return Math.round(n * 10) / 10;
}

export const PROSCIUTTO_FOLD_GEOMETRIES: Readonly<Record<string, ProsciuttoFoldGeometry>> = Object.fromEntries(
  PROSCIUTTO_FOLDS.map((fold) => [fold.id, prosciuttoFoldGeometry(fold)]),
);

/** The farthest any fold's ruffled outline reaches from its centre (max of the ruffle factor over the outline). */
export function prosciuttoMaxRuffle(phase: number): number {
  let max = 0;
  for (let i = 0; i < 360; i += 1) max = Math.max(max, prosciuttoRuffle((2 * Math.PI * i) / 360, phase));
  return max;
}

export interface ProsciuttoPalette {
  readonly lean: Readonly<Record<ProsciuttoFoldTone, string>>;
  readonly leanEdge: string;
  readonly translucentEdge: string;
  readonly translucentEdgeOpacity: number;
  readonly fat: string;
  readonly fatOpacity: number;
  readonly fatEdge: string;
  readonly marbling: string;
  readonly pleat: string;
  readonly marblingOpacity: number;
  readonly seam: string;
  readonly crease: string;
  readonly creaseOpacity: number;
  readonly gloss: string;
  readonly glossOpacity: number;
  readonly crisp: string;
  readonly crispOpacity: number;
  readonly char: string;
  readonly charOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
}

export const PROSCIUTTO_PALETTE: Readonly<Record<ProsciuttoBakeState, ProsciuttoPalette>> = {
  raw: {
    lean: { back: "#b04956", mid: "#c75765", front: "#d46471" },
    leanEdge: "#7d2a36",
    translucentEdge: "#f3b2b7",
    translucentEdgeOpacity: 0.55,
    fat: "#f6ebe2",
    fatOpacity: 1,
    fatEdge: "#e7c4bd",
    marbling: "#f4cfcc",
    marblingOpacity: 0.55,
    pleat: "#8e2e3c",
    seam: "#963441",
    crease: "#5e1c28",
    creaseOpacity: 0.45,
    gloss: "#ffffff",
    glossOpacity: 0.32,
    crisp: "#8a4423",
    crispOpacity: 0,
    char: "#5a2614",
    charOpacity: 0,
    contactShadow: "#3a0f16",
    contactShadowOpacity: 0.26,
  },
  warming: {
    lean: { back: "#a8444f", mid: "#bf505d", front: "#cb5c68" },
    leanEdge: "#782733",
    translucentEdge: "#e99199",
    translucentEdgeOpacity: 0.5,
    fat: "#f3e0cf",
    fatOpacity: 0.86,
    fatEdge: "#e2bca9",
    marbling: "#f0c3bc",
    marblingOpacity: 0.5,
    pleat: "#86293a",
    seam: "#8f303c",
    crease: "#5a1a25",
    creaseOpacity: 0.48,
    gloss: "#fff8ee",
    glossOpacity: 0.5,
    crisp: "#8a4423",
    crispOpacity: 0,
    char: "#5a2614",
    charOpacity: 0,
    contactShadow: "#3a0f16",
    contactShadowOpacity: 0.28,
  },
  roasted: {
    lean: { back: "#86352f", mid: "#9c3e37", front: "#ab4840" },
    leanEdge: "#5f231d",
    translucentEdge: "#c8705e",
    translucentEdgeOpacity: 0.4,
    fat: "#ecc99c",
    fatOpacity: 0.82,
    fatEdge: "#cf9a68",
    marbling: "#e3a98f",
    marblingOpacity: 0.45,
    pleat: "#5e2119",
    seam: "#73291f",
    crease: "#43150f",
    creaseOpacity: 0.52,
    gloss: "#fff1d6",
    glossOpacity: 0.48,
    crisp: "#7a3a1a",
    crispOpacity: 0.7,
    char: "#5e2915",
    charOpacity: 0.6,
    contactShadow: "#2c0d0a",
    contactShadowOpacity: 0.3,
  },
  charred: {
    lean: { back: "#6b2a24", mid: "#7c312a", front: "#8a3a30" },
    leanEdge: "#45180f",
    translucentEdge: "#a2563f",
    translucentEdgeOpacity: 0.3,
    fat: "#d5a46b",
    fatOpacity: 0.8,
    fatEdge: "#a8723f",
    marbling: "#c88c6e",
    marblingOpacity: 0.4,
    pleat: "#3d150f",
    seam: "#58201a",
    crease: "#2e0e09",
    creaseOpacity: 0.55,
    gloss: "#f3e2c0",
    glossOpacity: 0.34,
    crisp: "#3e1c0e",
    crispOpacity: 0.85,
    char: "#24110a",
    charOpacity: 0.82,
    contactShadow: "#200a07",
    contactShadowOpacity: 0.32,
  },
};
