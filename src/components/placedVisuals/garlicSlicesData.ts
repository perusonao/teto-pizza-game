/**
 * Geometry and bake-heat palette for the placed garlic slices (Topping Visuals 2.0, Issue #824 Cycle 8).
 * Three thinly sliced peeled garlic pieces of distinct natural shapes (a slender lengthwise slice, an
 * oblique tapered slice, and a smaller cross-section chip) arranged loosely rather than as a symmetric
 * stamp, transitioning from translucent ivory-cream raw slices to golden-brown toasted edges during
 * BAKE -> RESULT.
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type GarlicBakeState = "raw" | "warming" | "toasted" | "charred";
export type GarlicSliceTone = "back" | "mid" | "front";
export type GarlicSliceVariant = "lengthwise" | "oblique" | "chip";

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
  readonly coreStroke: string;
  readonly coreFill: string;
  readonly highlight: string;
  readonly highlightOpacity: number;
  readonly toastArc: string;
  readonly toastArcOpacity: number;
  readonly sauceShadow: string;
  readonly sauceShadowOpacity: number;
}

/**
 * Placed glyph box width as a fraction of dough diameter across PREPARE, CUT, RESULT, and references.
 * Individual slices span ~17–24 / 64 of the box (~6.1–8.6% of dough diameter), matching thinly sliced
 * garlic cloves on a 30cm Neapolitan marinara pizza (~18–26mm slices).
 */
export const GARLIC_GLYPH_DIAMETER_RATIO = 0.23;

/** Three distinct natural garlic-slice shapes (matching real thinly sliced cloves on pizza marinara). */
export const GARLIC_SLICE_GEOMETRIES: Readonly<Record<GarlicSliceVariant, GarlicSliceGeometry>> = {
  // Slender lengthwise clove slice: gently curved crescent-teardrop tapering toward the tip.
  lengthwise: {
    outerD:
      "M -12.6 1.6 C -11.8 -3.6 -5.4 -6.6 1.8 -6.0 C 7.6 -5.5 11.8 -2.8 13.0 0.6 C 11.4 3.4 6.6 5.2 0.8 4.4 C -3.8 3.8 -8.8 5.2 -12.6 1.6 Z",
    innerD:
      "M -10.2 1.2 C -9.5 -2.5 -4.4 -4.8 1.5 -4.3 C 6.2 -3.9 9.6 -1.9 10.6 0.6 C 9.2 2.5 5.4 3.7 0.6 3.1 C -3.2 2.6 -7.2 3.7 -10.2 1.2 Z",
    highlightD: "M -7.6 -1.8 C -3.8 -4.0 2.0 -4.1 7.2 -2.2",
    coreD: "M -4.8 0.4 C -2.0 -1.3 2.4 -1.2 5.4 0.3 C 2.4 1.3 -1.8 1.4 -4.8 0.4 Z",
    toastArcD:
      "M -12.0 0.4 C -10.4 -4.2 -4.0 -6.4 3.4 -5.8 C 8.4 -5.2 11.4 -2.8 12.6 0.4 M 10.6 2.6 C 7.4 4.4 3.4 4.8 -0.6 4.2",
  },
  // Oblique diagonal clove slice: softly asymmetric teardrop with subtle inner waist.
  oblique: {
    outerD:
      "M -10.4 0.8 C -10.4 -4.2 -5.0 -6.8 1.0 -6.2 C 6.4 -5.6 10.6 -2.4 10.8 1.2 C 10.9 4.2 7.2 5.8 3.0 4.9 C 0.2 4.3 -2.2 4.1 -4.6 5.2 C -8.0 6.4 -10.4 4.2 -10.4 0.8 Z",
    innerD:
      "M -8.4 0.6 C -8.4 -3.1 -4.0 -5.1 0.8 -4.6 C 5.1 -4.2 8.4 -1.8 8.6 0.9 C 8.7 3.1 5.6 4.2 2.4 3.6 C 0.1 3.1 -1.8 3.0 -3.7 3.8 C -6.4 4.6 -8.4 3.1 -8.4 0.6 Z",
    highlightD: "M -6.4 -2.2 C -3.6 -4.1 1.0 -4.2 5.2 -2.6",
    coreD: "M -3.2 0.2 C -1.6 -1.4 1.8 -1.3 3.4 0.2 C 1.8 1.5 -1.6 1.5 -3.2 0.2 Z",
    toastArcD:
      "M -9.8 -1.0 C -8.4 -4.8 -3.0 -6.6 2.8 -5.9 C 7.2 -5.2 9.8 -2.4 10.5 0.6 M -3.6 5.0 C -7.0 6.2 -9.6 4.4 -10.2 1.8",
  },
  // Smaller cross-section chip: crisp thin shaved clove piece.
  chip: {
    outerD:
      "M -8.4 0.6 C -8.2 -3.4 -3.8 -5.4 0.8 -5.0 C 5.2 -4.6 8.4 -1.8 8.6 1.0 C 8.7 3.4 5.6 4.8 1.8 4.1 C -1.2 3.5 -3.2 4.4 -5.8 3.8 C -7.8 3.4 -8.6 2.2 -8.4 0.6 Z",
    innerD:
      "M -6.6 0.4 C -6.4 -2.4 -3.0 -4.0 0.6 -3.7 C 4.0 -3.4 6.6 -1.3 6.8 0.8 C 6.8 2.5 4.4 3.5 1.4 3.0 C -1.0 2.6 -2.5 3.2 -4.5 2.8 C -6.1 2.4 -6.8 1.6 -6.6 0.4 Z",
    highlightD: "M -4.8 -1.7 C -2.4 -3.2 1.0 -3.2 4.0 -1.9",
    coreD: "M -2.2 0.1 C -1.0 -1.0 1.2 -1.0 2.3 0.1 C 1.2 1.1 -1.0 1.1 -2.2 0.1 Z",
    toastArcD:
      "M -7.8 -1.0 C -6.4 -4.0 -2.0 -5.2 2.4 -4.6 C 6.0 -4.0 8.0 -1.6 8.4 0.8",
  },
};

/** Three staggered, non-symmetric garlic slices loosely scattered within the 64x64 viewBox. */
export const GARLIC_SLICES: readonly GarlicSlicePlacement[] = [
  { id: "lengthwise-top", variant: "lengthwise", cx: 24, cy: 20, angle: -22, scale: 1.02, tone: "front" },
  { id: "oblique-right", variant: "oblique", cx: 45, cy: 36, angle: 58, scale: 0.96, tone: "mid" },
  { id: "chip-bottom-left", variant: "chip", cx: 22, cy: 46, angle: 16, scale: 0.98, tone: "back" },
];

export const GARLIC_PALETTE: Readonly<Record<GarlicBakeState, GarlicPalette>> = {
  raw: {
    rim: { back: "#ebe3c7", mid: "#f0e9cf", front: "#f5efd8" },
    flesh: { back: "#f7f1dd", mid: "#faf5e4", front: "#fdfaf0" },
    innerFlesh: { back: "#fcf9ec", mid: "#fefcf4", front: "#fffffa" },
    outline: { back: "#b8aa86", mid: "#c2b490", front: "#cabda0" },
    coreStroke: "#e4d8ad",
    coreFill: "#f1e8c4",
    highlight: "#ffffff",
    highlightOpacity: 0.68,
    toastArc: "#c47d34",
    toastArcOpacity: 0,
    sauceShadow: "#6e1c12",
    sauceShadowOpacity: 0.22,
  },
  warming: {
    rim: { back: "#e7cd95", mid: "#edd49f", front: "#f2dca9" },
    flesh: { back: "#f5e8c6", mid: "#f9eed0", front: "#fcf3d9" },
    innerFlesh: { back: "#faf2d8", mid: "#fdf7e2", front: "#fffbeb" },
    outline: { back: "#a68249", mid: "#b18d52", front: "#bc985c" },
    coreStroke: "#dcc083",
    coreFill: "#ebd6a0",
    highlight: "#fff8e0",
    highlightOpacity: 0.46,
    toastArc: "#c17a2c",
    toastArcOpacity: 0.44,
    sauceShadow: "#5e160e",
    sauceShadowOpacity: 0.26,
  },
  toasted: {
    rim: { back: "#d6a052", mid: "#dfad62", front: "#e7b970" },
    flesh: { back: "#f1ddaa", mid: "#f5e4b8", front: "#faecc5" },
    innerFlesh: { back: "#f8ecc7", mid: "#fbf2d4", front: "#fef7df" },
    outline: { back: "#874c19", mid: "#94561f", front: "#a16027" },
    coreStroke: "#d4ab66",
    coreFill: "#e8ca8a",
    highlight: "#fff4cf",
    highlightOpacity: 0.36,
    toastArc: "#944814",
    toastArcOpacity: 0.82,
    sauceShadow: "#4d120a",
    sauceShadowOpacity: 0.3,
  },
  charred: {
    rim: { back: "#9e6026", mid: "#ad6d2e", front: "#ba7937" },
    flesh: { back: "#cca05e", mid: "#d6ab69", front: "#e0b675" },
    innerFlesh: { back: "#dfba7c", mid: "#e6c389", front: "#edcd96" },
    outline: { back: "#4f2209", mid: "#5a280c", front: "#652f10" },
    coreStroke: "#a46d30",
    coreFill: "#be8947",
    highlight: "#f7d79a",
    highlightOpacity: 0.2,
    toastArc: "#471c06",
    toastArcOpacity: 0.92,
    sauceShadow: "#3b0c06",
    sauceShadowOpacity: 0.34,
  },
};

export function garlicBakeState(bakeHeat = 0): GarlicBakeState {
  if (bakeHeat < 0.25) return "raw";
  if (bakeHeat < 0.65) return "warming";
  if (bakeHeat < 1.35) return "toasted";
  return "charred";
}
