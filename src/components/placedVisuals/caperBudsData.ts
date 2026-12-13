/**
 * Geometry, rotation dispersion, and bake-heat palette for placed pickled capers (ケッパー)
 * (Topping Visuals 2.0, Issue #824 Cycle 29 puttanesca-pizza).
 *
 * Replaces the small fixed-pixel selection icon (`CaperCluster`, 32x32 viewBox bright-green
 * three-bud clover scaled down by `sizeClass: xs` and RESULT `0.75x`) on the pizza surface with
 * a natural hand-scattered pinch of 7 real pickled `Capparis spinosa` flower buds:
 * - Three organic bud silhouettes: `teardrop` (classic closed ovoid bud with gently tapered tip),
 *   `plump` (compact rounded-oval bud with overlapping bract folds), and `splitTip` (slightly
 *   parted bud revealing a darker olive-amber inner cleft, prominent once baked).
 * - Muted olive-khaki green tones with overlapping sepal/bract crease lines, subtle pale cream
 *   rutin/brine speckles, soft sunlit dome highlights, and close contact shadows (no detached
 *   floor-shadow oval).
 *
 * Scaled via `CAPERS_GLYPH_DIAMETER_RATIO` (24% of dough diameter across PREPARE, BAKE, CUT,
 * RESULT, and every reference view; on a 30 cm pizza 1 viewBox unit is 1.125 mm, so each bud
 * spans ~10.5-12.5 mm = ~3.5-4.3% of dough diameter, roughly 1/2.5 of a black olive ring),
 * dispersed across +/-180 degrees by `capersPlacementRotation`, and bake-heat responsive
 * (`raw` -> `warming` -> `roasted` -> `charred`).
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type CapersBakeState = "raw" | "warming" | "roasted" | "charred";
export type CaperBudTone = "olive" | "khaki" | "deep";
export type CaperBudVariant = "teardrop" | "plump" | "splitTip";

export interface CaperBudSpeckle {
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
}

export interface CaperBudGeometry {
  /** Outer bud contour centered near (0, 0). */
  readonly outerD: string;
  /** Soft sunlit dome highlight on the upper sepal. */
  readonly highlightD: string;
  /** Overlapping sepal / bract fold crease lines. */
  readonly foldsD: readonly string[];
  /** Optional darkened inner cleft where the outer sepals part at the apex (`splitTip`). */
  readonly cleftD?: string;
  /** Crisped / caramelized tip accent shown from `roasted` onward. */
  readonly roastTipD: string;
  /** Characteristic pale rutin / brine speckles on pickled caper buds. */
  readonly speckles: readonly CaperBudSpeckle[];
  /** Approximate unscaled major-axis length in viewBox units (for proportion tests). */
  readonly majorAxisUnits: number;
}

export interface CaperBudPlacement {
  readonly id: string;
  readonly variant: CaperBudVariant;
  /** Centre in the 64x64 viewBox. */
  readonly cx: number;
  readonly cy: number;
  /** Uniform scale applied to the local bud geometry. */
  readonly scale: number;
  /** Local rotation in degrees inside the 7-bud scatter. */
  readonly angle: number;
  /** Tonal tier across the scattered buds. */
  readonly tone: CaperBudTone;
}

export interface CapersPalette {
  readonly body: Readonly<Record<CaperBudTone, string>>;
  readonly outline: string;
  readonly fold: string;
  readonly foldOpacity: number;
  readonly cleft: string;
  readonly highlight: string;
  readonly highlightOpacity: number;
  readonly speckle: string;
  readonly speckleOpacity: number;
  readonly gloss: string;
  readonly glossOpacity: number;
  readonly roastTip: string;
  readonly roastTipOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
  readonly heatShrink: number;
}

/**
 * Placed glyph box width as a fraction of dough diameter across PREPARE, CUT, RESULT, and references.
 * At 24% (72 mm on a 30 cm pizza -> 1.125 mm/unit), individual buds at ~9.3-11.2 units span
 * ~10.5-12.6 mm (~3.5-4.2% of dough diameter), matching real pickled capers alongside anchovies (28%)
 * and black olive rings (17%).
 */
export const CAPERS_GLYPH_DIAMETER_RATIO = 0.24;

/** Full-circle (+/-180 deg) deterministic rotation dispersion for placed caper scatters. */
export const CAPERS_ROTATION_RANGE_DEGREES = 180;

/**
 * Deterministic placement angle in [-CAPERS_ROTATION_RANGE_DEGREES, +CAPERS_ROTATION_RANGE_DEGREES].
 * Uses a splitmix-style avalanche on both coordinates so symmetric slots such as puttanesca-pizza's
 * (78, 50) and (22, 50) orient distinctly without stamp alignment.
 */
export function capersPlacementRotation(x: number, y: number): number {
  const xi = Math.round(x * 100);
  const yi = Math.round(y * 100);
  let h = (Math.imul(xi, 0x9e3779b1) ^ Math.imul(yi, 0x85ebca77) ^ 0x6c8e9cf5) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return ((h / 0xffffffff) * 2 - 1) * CAPERS_ROTATION_RANGE_DEGREES;
}

/** Maps continuous `bakeHeat` (0 = raw, 1 = ideal target centre, 2 = burnt) to the capers' visual state. */
export function capersBakeState(bakeHeat = 0): CapersBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

/**
 * Three organic pickled caper bud silhouettes centered at (0, 0).
 * Each silhouette spans ~9.6-10.5 viewBox units along its major axis at scale 1.
 */
export const CAPER_BUD_GEOMETRIES: Readonly<Record<CaperBudVariant, CaperBudGeometry>> = {
  teardrop: {
    outerD:
      "M 0 -5.4 C 2.3 -4.6 4.2 -2.1 4.1 0.8 C 4.0 3.4 2.4 5.0 0.3 5.1 C -0.4 5.2 -0.9 5.0 -1.3 4.8 C -3.0 4.2 -4.2 2.4 -4.1 0.2 C -4.0 -2.4 -2.2 -4.6 0 -5.4 Z",
    highlightD:
      "M -2.6 -0.8 C -2.4 -2.8 -1.2 -4.1 0.1 -4.4 C 1.2 -3.4 1.5 -1.4 0.9 0.7 C -0.4 1.5 -2.2 1.0 -2.6 -0.8 Z",
    foldsD: [
      "M -3.4 1.4 C -1.5 -0.4 -0.3 -2.6 0.2 -5.0",
      "M 3.3 1.9 C 2.0 0.2 1.2 -1.9 0.4 -4.6",
    ],
    roastTipD: "M -1.5 -3.7 C -0.7 -4.8 0.7 -4.9 1.6 -3.5",
    speckles: [
      { cx: -1.6, cy: -1.8, r: 0.46 },
      { cx: -0.5, cy: -0.7, r: 0.38 },
      { cx: 1.4, cy: -1.2, r: 0.42 },
      { cx: -1.8, cy: 1.0, r: 0.36 },
      { cx: 0.9, cy: 1.7, r: 0.44 },
    ],
    majorAxisUnits: 10.5,
  },
  plump: {
    outerD:
      "M 0.2 -4.8 C 2.8 -4.6 4.5 -2.3 4.4 0.4 C 4.3 3.2 2.3 4.9 -0.3 4.8 C -2.9 4.7 -4.5 2.7 -4.4 -0.2 C -4.3 -2.9 -2.3 -4.9 0.2 -4.8 Z",
    highlightD:
      "M -2.8 -1.4 C -2.2 -3.3 -0.4 -4.1 1.4 -3.6 C 2.2 -2.2 1.9 -0.2 0.7 1.0 C -1.0 1.4 -2.8 0.3 -2.8 -1.4 Z",
    foldsD: [
      "M -3.7 0.8 C -1.6 -0.6 0.4 -2.2 1.8 -4.2",
      "M -0.8 4.4 C 0.8 2.6 1.8 0.5 2.1 -2.0",
    ],
    roastTipD: "M -0.9 -4.4 C 0.6 -4.6 2.2 -3.8 3.1 -2.4",
    speckles: [
      { cx: -1.9, cy: -1.5, r: 0.44 },
      { cx: -0.2, cy: -2.4, r: 0.36 },
      { cx: 1.6, cy: -0.6, r: 0.42 },
      { cx: -1.2, cy: 1.4, r: 0.4 },
      { cx: 1.4, cy: 2.0, r: 0.38 },
    ],
    majorAxisUnits: 9.6,
  },
  splitTip: {
    outerD:
      "M -0.6 -5.3 C 0.3 -4.2 1.0 -3.9 1.9 -4.8 C 3.5 -3.4 4.4 -1.3 4.2 1.2 C 4.0 3.7 2.2 5.2 -0.2 5.2 C -2.7 5.2 -4.3 3.4 -4.3 0.7 C -4.3 -1.9 -3.0 -4.2 -0.6 -5.3 Z",
    cleftD:
      "M -0.5 -4.9 C 0.3 -3.1 0.8 -2.9 1.7 -4.4 C 2.1 -3.0 1.6 -1.4 0.3 -1.2 C -0.9 -1.4 -1.3 -3.2 -0.5 -4.9 Z",
    highlightD:
      "M -2.9 -0.6 C -2.6 -2.6 -1.5 -3.9 -0.5 -4.4 C 0.2 -2.8 0.1 -0.8 -0.8 1.0 C -2.0 1.5 -3.0 0.8 -2.9 -0.6 Z",
    foldsD: [
      "M -3.5 1.8 C -1.8 0.0 -0.8 -1.8 -0.4 -4.5",
      "M 3.4 1.6 C 2.1 -0.1 1.4 -1.8 1.6 -4.1",
    ],
    roastTipD:
      "M -1.6 -4.3 C -1.0 -5.1 -0.3 -5.1 0.0 -4.2 M 1.1 -4.1 C 1.6 -4.9 2.4 -4.5 2.9 -3.6",
    speckles: [
      { cx: -2.0, cy: -1.2, r: 0.44 },
      { cx: -1.2, cy: 1.3, r: 0.38 },
      { cx: 1.9, cy: -0.9, r: 0.42 },
      { cx: 2.1, cy: 1.2, r: 0.36 },
      { cx: 0.0, cy: 2.3, r: 0.44 },
      { cx: -2.4, cy: 0.4, r: 0.34 },
    ],
    majorAxisUnits: 10.5,
  },
};

/**
 * Seven pickled caper buds scattered organically inside the 64x64 viewBox.
 * Spaced cleanly (~16-24 units apart) so the tomato sauce shows between buds, avoiding any clumped blob.
 */
export const CAPER_BUD_PLACEMENTS: readonly CaperBudPlacement[] = [
  { id: "bud-1", variant: "teardrop", cx: 17.5, cy: 17.0, scale: 1.04, angle: -42, tone: "olive" },
  { id: "bud-2", variant: "plump", cx: 41.5, cy: 14.5, scale: 0.96, angle: 34, tone: "khaki" },
  { id: "bud-3", variant: "splitTip", cx: 30.5, cy: 29.0, scale: 1.06, angle: 118, tone: "olive" },
  { id: "bud-4", variant: "teardrop", cx: 12.5, cy: 36.5, scale: 0.92, angle: -128, tone: "deep" },
  { id: "bud-5", variant: "splitTip", cx: 50.5, cy: 33.5, scale: 1.0, angle: 66, tone: "khaki" },
  { id: "bud-6", variant: "plump", cx: 24.5, cy: 49.0, scale: 0.98, angle: -18, tone: "khaki" },
  { id: "bud-7", variant: "teardrop", cx: 44.5, cy: 48.5, scale: 0.94, angle: 152, tone: "deep" },
];

export const CAPERS_PALETTE: Readonly<Record<CapersBakeState, CapersPalette>> = {
  // Raw pickled capers: muted earthy olive-khaki greens (matching real Capparis spinosa buds) with pale rutin speckles.
  raw: {
    body: { olive: "#666e34", khaki: "#767e41", deep: "#555d29" },
    outline: "#323816",
    fold: "#3d441b",
    foldOpacity: 0.72,
    cleft: "#474c20",
    highlight: "#9ba364",
    highlightOpacity: 0.42,
    speckle: "#e7e8cf",
    speckleOpacity: 0.78,
    gloss: "#f3f4df",
    glossOpacity: 0.34,
    roastTip: "#4e3a16",
    roastTipOpacity: 0,
    contactShadow: "#24160e",
    contactShadowOpacity: 0.3,
    heatShrink: 1,
  },
  // Warmed in the oven: slightly deeper olive with heightened olive-oil sheen.
  warming: {
    body: { olive: "#5d652e", khaki: "#6d7439", deep: "#4d5424" },
    outline: "#2c3114",
    fold: "#363c18",
    foldOpacity: 0.76,
    cleft: "#42431c",
    highlight: "#8f9658",
    highlightOpacity: 0.46,
    speckle: "#e1e1c5",
    speckleOpacity: 0.72,
    gloss: "#f6f5de",
    glossOpacity: 0.56,
    roastTip: "#563b14",
    roastTipOpacity: 0,
    contactShadow: "#24150c",
    contactShadowOpacity: 0.32,
    heatShrink: 0.985,
  },
  // Roasted at ideal bake: darker brownish-olive with crisped bronze-brown tip accents and subtle oil glint.
  roasted: {
    body: { olive: "#505424", khaki: "#5e622d", deep: "#42461c" },
    outline: "#262811",
    fold: "#2f3114",
    foldOpacity: 0.82,
    cleft: "#3a3115",
    highlight: "#7d8149",
    highlightOpacity: 0.38,
    speckle: "#d5d3b2",
    speckleOpacity: 0.64,
    gloss: "#eee8c8",
    glossOpacity: 0.48,
    roastTip: "#4a2c10",
    roastTipOpacity: 0.74,
    contactShadow: "#21120a",
    contactShadowOpacity: 0.35,
    heatShrink: 0.955,
  },
  // Over-baked: scorched dark olive-umber with dark charred tips and shrunken buds.
  charred: {
    body: { olive: "#363319", khaki: "#413d1f", deep: "#2b2814" },
    outline: "#1a170b",
    fold: "#211d0e",
    foldOpacity: 0.88,
    cleft: "#241b0c",
    highlight: "#5b5531",
    highlightOpacity: 0.24,
    speckle: "#b8b191",
    speckleOpacity: 0.44,
    gloss: "#cfc6a4",
    glossOpacity: 0.2,
    roastTip: "#1d1107",
    roastTipOpacity: 0.9,
    contactShadow: "#190e07",
    contactShadowOpacity: 0.38,
    heatShrink: 0.92,
  },
};
