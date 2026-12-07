/**
 * Geometry, rotation dispersion, and bake-heat palette for the placed garlic slices
 * (Topping Visuals 2.0, Issue #824 Cycle 8 marinara -> refreshed Cycle 21 grandma-pizza).
 * Four thinly shaved/sliced peeled garlic pieces of distinct natural cuts (slender tapered
 * lengthwise slice, oblique notched clove cross-section, ultra-thin crescent sliver, and crisp
 * chopped chip) arranged organically rather than as a rigid symmetric triangle, with 180-degree
 * deterministic rotation dispersion so side-by-side placements (e.g. Grandma Pizza (38, 70) and
 * (62, 70)) never look like twin rubber stamps. Transitions from papery translucent ivory-white
 * raw slices to golden-ivory roasted chips with selective caramelized amber tips during BAKE -> RESULT.
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type GarlicBakeState = "raw" | "warming" | "toasted" | "charred";
export type GarlicSliceTone = "back" | "mid" | "front";
export type GarlicSliceVariant = "lengthwise" | "oblique" | "sliver" | "chip";

export interface GarlicSliceGeometry {
  readonly outerD: string;
  readonly innerD: string;
  readonly highlightD: string;
  readonly coreD: string;
  readonly toastArcD: string;
}

export interface GarlicSlicePlacement {
  readonly id: string;
  readonly variant: GarlicSliceVariant;
  readonly cx: number;
  readonly cy: number;
  readonly angle: number;
  readonly scale: number;
  readonly tone: GarlicSliceTone;
}

export interface GarlicPalette {
  readonly rim: Readonly<Record<GarlicSliceTone, string>>;
  readonly flesh: Readonly<Record<GarlicSliceTone, string>>;
  readonly innerFlesh: Readonly<Record<GarlicSliceTone, string>>;
  readonly outline: Readonly<Record<GarlicSliceTone, string>>;
  readonly outlineWidth: number;
  readonly coreStroke: string;
  readonly coreFill: string;
  readonly highlight: string;
  readonly highlightOpacity: number;
  readonly toastArc: string;
  readonly toastArcWidth: number;
  readonly toastArcOpacity: number;
  readonly sauceShadow: string;
  readonly sauceShadowOpacity: number;
}

/**
 * Placed glyph box width as a fraction of dough diameter across PREPARE, CUT, RESULT, and references.
 * Individual thin slices span ~15–25 / 64 of the box (~5.4–9.0% of dough diameter), matching thinly
 * shaved garlic cloves on a 30cm Grandma / Neapolitan Marinara pizza (~16–27mm slices).
 */
export const GARLIC_GLYPH_DIAMETER_RATIO = 0.23;

/** Full-circle (+/-180 deg) deterministic rotation dispersion for placed garlic clusters. */
export const GARLIC_ROTATION_RANGE_DEGREES = 180;

/**
 * Deterministic placement angle in [-GARLIC_ROTATION_RANGE_DEGREES, +GARLIC_ROTATION_RANGE_DEGREES].
 * Uses a splitmix-style avalanche on both coordinates so horizontally symmetric pairs (such as
 * Grandma Pizza's (38, 70) and (62, 70)) disperse cleanly instead of colliding into twin stamps.
 */
export function garlicPlacementRotation(x: number, y: number): number {
  const xi = Math.round(x * 100);
  const yi = Math.round(y * 100);
  let h = (Math.imul(xi, 0x9e3779b1) ^ Math.imul(yi, 0x85ebca77) ^ 0x27d4eb2d) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return ((h / 0xffffffff) * 2 - 1) * GARLIC_ROTATION_RANGE_DEGREES;
}

/** Four distinct natural shaved/sliced garlic-clove shapes (slim papery silhouettes, never bean-like). */
export const GARLIC_SLICE_GEOMETRIES: Readonly<Record<GarlicSliceVariant, GarlicSliceGeometry>> = {
  // Slender tapered lengthwise clove slice: gently arched outer back, subtly concave inner cut edge, fine tips.
  lengthwise: {
    outerD:
      "M -13.0 1.4 C -10.8 -3.0 -4.8 -5.4 2.0 -4.8 C 7.6 -4.3 11.4 -2.0 13.0 0.8 C 10.6 2.8 6.0 3.4 0.8 2.6 C -4.2 1.9 -9.0 3.3 -13.0 1.4 Z",
    innerD:
      "M -10.4 0.9 C -8.6 -2.1 -3.8 -3.9 1.7 -3.4 C 6.2 -3.0 9.3 -1.3 10.5 0.6 C 8.4 1.9 4.8 2.3 0.6 1.7 C -3.4 1.1 -7.2 2.2 -10.4 0.9 Z",
    highlightD: "M -7.6 -1.3 C -3.6 -3.1 2.2 -3.1 7.4 -1.4",
    coreD: "M -5.8 0.4 Q -0.2 -0.9 5.8 0.2",
    toastArcD:
      "M -12.8 1.2 C -11.4 -1.4 -8.6 -3.3 -5.4 -4.2 M 6.4 -3.9 C 9.6 -2.8 11.8 -1.1 12.8 0.8",
  },
  // Oblique clove cross-section: flat-notched clove root shoulder, asymmetric curved belly, tapered apex.
  oblique: {
    outerD:
      "M -10.4 1.4 C -10.0 -3.2 -4.8 -5.6 1.2 -5.0 C 6.4 -4.4 10.2 -1.6 11.0 1.2 C 9.6 3.6 5.8 4.4 2.2 3.3 C -0.4 2.5 -2.6 2.7 -5.2 3.8 C -8.2 4.8 -10.6 3.4 -10.4 1.4 Z",
    innerD:
      "M -8.4 1.0 C -8.0 -2.2 -3.8 -4.0 1.0 -3.6 C 5.1 -3.1 8.1 -1.0 8.7 0.9 C 7.6 2.5 4.5 3.1 1.7 2.3 C -0.4 1.7 -2.1 1.9 -4.1 2.7 C -6.5 3.4 -8.4 2.4 -8.4 1.0 Z",
    highlightD: "M -6.4 -1.6 C -3.2 -3.3 1.2 -3.3 5.4 -1.8",
    coreD: "M -4.2 0.6 Q -0.2 -1.1 4.8 0.2 M -1.6 1.3 Q 0.6 0.4 2.8 1.0",
    toastArcD:
      "M -10.1 0.4 C -9.2 -2.4 -6.6 -4.4 -3.4 -5.0 M 6.4 -3.4 C 9.0 -2.0 10.4 -0.3 10.9 1.2",
  },
  // Ultra-thin shaved crescent sliver: papery translucent garlic curl.
  sliver: {
    outerD:
      "M -9.8 1.2 C -7.6 -2.4 -2.8 -3.8 2.4 -3.2 C 6.6 -2.7 9.2 -1.0 10.0 1.0 C 7.6 2.1 3.8 1.9 -0.2 1.3 C -4.0 0.7 -7.0 2.0 -9.8 1.2 Z",
    innerD:
      "M -7.6 0.8 C -5.8 -1.6 -2.2 -2.6 1.9 -2.2 C 5.2 -1.8 7.2 -0.6 7.8 0.7 C 5.9 1.4 3.0 1.2 -0.2 0.8 C -3.1 0.4 -5.5 1.3 -7.6 0.8 Z",
    highlightD: "M -5.4 -0.9 C -2.2 -2.0 1.8 -2.0 5.4 -0.9",
    coreD: "M -4.0 0.2 Q 0.0 -0.6 4.0 0.2",
    toastArcD: "M -9.5 1.0 C -8.2 -1.0 -6.0 -2.4 -3.6 -3.0 M 5.8 -2.4 C 8.0 -1.4 9.4 -0.3 9.9 1.0",
  },
  // Small angled crisp garlic chip: fine cut clove piece breaking triangular symmetry.
  chip: {
    outerD:
      "M -7.2 0.9 C -6.6 -2.4 -2.8 -3.8 1.0 -3.4 C 4.6 -3.0 7.0 -1.0 7.4 1.0 C 6.2 2.8 3.4 3.4 0.6 2.6 C -2.0 1.9 -4.4 2.9 -7.2 0.9 Z",
    innerD:
      "M -5.5 0.6 C -5.0 -1.6 -2.1 -2.7 0.8 -2.4 C 3.5 -2.1 5.4 -0.6 5.7 0.7 C 4.8 1.9 2.6 2.4 0.4 1.8 C -1.5 1.3 -3.4 2.0 -5.5 0.6 Z",
    highlightD: "M -4.0 -1.1 C -1.8 -2.2 1.2 -2.2 3.6 -1.1",
    coreD: "M -2.6 0.2 Q 0.0 -0.6 2.8 0.2",
    toastArcD: "M -6.9 0.5 C -6.0 -1.6 -4.0 -2.9 -1.6 -3.3 M 4.2 -2.4 C 6.0 -1.4 7.0 -0.2 7.3 1.0",
  },
};

/** Four staggered, non-symmetric shaved garlic pieces scattered naturally across the 64x64 viewBox (no hollow ring). */
export const GARLIC_SLICES: readonly GarlicSlicePlacement[] = [
  { id: "lengthwise-center", variant: "lengthwise", cx: 29, cy: 31, angle: -28, scale: 1.02, tone: "front" },
  { id: "oblique-upper-right", variant: "oblique", cx: 45, cy: 20, angle: 42, scale: 0.96, tone: "mid" },
  { id: "sliver-lower-left", variant: "sliver", cx: 19, cy: 46, angle: 18, scale: 0.98, tone: "back" },
  { id: "chip-lower-right", variant: "chip", cx: 44, cy: 44, angle: -54, scale: 0.94, tone: "mid" },
];

export const GARLIC_PALETTE: Readonly<Record<GarlicBakeState, GarlicPalette>> = {
  raw: {
    rim: { back: "#ebe2c8", mid: "#f1e9d1", front: "#f6efda" },
    flesh: { back: "#f9f4e2", mid: "#fcf8eb", front: "#fffdf5" },
    innerFlesh: { back: "#fdfaf0", mid: "#fefcf5", front: "#fffffa" },
    outline: { back: "#bfb18c", mid: "#c8ba97", front: "#d0c4a3" },
    outlineWidth: 0.72,
    coreStroke: "#dfd2a8",
    coreFill: "none",
    highlight: "#ffffff",
    highlightOpacity: 0.72,
    toastArc: "#c88232",
    toastArcWidth: 0.95,
    toastArcOpacity: 0,
    sauceShadow: "#6b2412",
    sauceShadowOpacity: 0.2,
  },
  warming: {
    rim: { back: "#e8ce96", mid: "#efd6a0", front: "#f4deab" },
    flesh: { back: "#f7ebc8", mid: "#fbf1d3", front: "#fdf5dc" },
    innerFlesh: { back: "#fbf3da", mid: "#fdf7e3", front: "#fffbec" },
    outline: { back: "#b38c52", mid: "#bc965b", front: "#c49f64" },
    outlineWidth: 0.74,
    coreStroke: "#dcc186",
    coreFill: "none",
    highlight: "#fff9e4",
    highlightOpacity: 0.54,
    toastArc: "#c88232",
    toastArcWidth: 0.95,
    toastArcOpacity: 0.38,
    sauceShadow: "#5c1b0e",
    sauceShadowOpacity: 0.24,
  },
  toasted: {
    rim: { back: "#d89f4e", mid: "#e0ab5c", front: "#e7b669" },
    flesh: { back: "#f3dfab", mid: "#f7e7ba", front: "#fbefc9" },
    innerFlesh: { back: "#f9edc9", mid: "#fcf3d6", front: "#fef8e2" },
    outline: { back: "#9e5c22", mid: "#a86529", front: "#b26f32" },
    outlineWidth: 0.78,
    coreStroke: "#d4aa62",
    coreFill: "none",
    highlight: "#fff8dc",
    highlightOpacity: 0.48,
    toastArc: "#a35016",
    toastArcWidth: 1.05,
    toastArcOpacity: 0.76,
    sauceShadow: "#4d150a",
    sauceShadowOpacity: 0.27,
  },
  charred: {
    rim: { back: "#9b5c22", mid: "#a8672a", front: "#b57333" },
    flesh: { back: "#cfa15c", mid: "#d8ac68", front: "#e2b874" },
    innerFlesh: { back: "#e1bc7e", mid: "#e8c68c", front: "#efd098" },
    outline: { back: "#542409", mid: "#5f2a0d", front: "#6b3211" },
    outlineWidth: 0.84,
    coreStroke: "#a46d30",
    coreFill: "none",
    highlight: "#f7d99e",
    highlightOpacity: 0.24,
    toastArc: "#4e1f06",
    toastArcWidth: 1.12,
    toastArcOpacity: 0.9,
    sauceShadow: "#3b0c06",
    sauceShadowOpacity: 0.32,
  },
};

export function garlicBakeState(bakeHeat = 0): GarlicBakeState {
  if (bakeHeat < 0.25) return "raw";
  if (bakeHeat < 0.65) return "warming";
  if (bakeHeat < 1.35) return "toasted";
  return "charred";
}
