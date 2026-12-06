/**
 * Geometry and bake-heat palette for placed flaked tuna chunks (Topping Visuals 2.0, Issue #824,
 * Cycle 14 tonno-e-cipolla).
 *
 * Non-convex, raggedly torn pinches of oil-packed flaked tuna: overlapping fibrous shreds with
 * frayed ends, layered flaky muscle planes, scattered loose flakes around the pinch, and
 * oven-toasted crispy fiber tips when baked -- replacing the tropical angelfish emoji (🐠) on
 * the pizza surface while leaving selection art untouched.
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type TunaBakeState = "raw" | "warming" | "roasted" | "charred";
export type TunaChunkTone = "back" | "mid" | "front";
export type TunaChunkVariant = "primary" | "secondary" | "shredA" | "shredB";

export interface TunaChunkGeometry {
  readonly outerD: string;
  readonly flakeLayerD: string;
  readonly creviceShadowD: string;
  readonly fiberGroovesD: string;
  readonly fiberHighlightsD: string;
  readonly oilSheenD: string;
  readonly roastTipsD: string;
}

export interface TunaChunkPlacement {
  readonly id: string;
  readonly variant: TunaChunkVariant;
  /** Centre in the 64x64 viewBox. */
  readonly cx: number;
  readonly cy: number;
  /** Uniform scale applied to local geometry. */
  readonly scale: number;
  /** Local rotation in degrees for organic hand-flaked clumps. */
  readonly angle: number;
  /** Depth/lighting tier across the cluster. */
  readonly tone: TunaChunkTone;
}

export interface TunaCrumbPlacement {
  readonly id: string;
  readonly d: string;
  readonly tone: TunaChunkTone;
}

export interface TunaPalette {
  readonly outline: Readonly<Record<TunaChunkTone, string>>;
  readonly body: Readonly<Record<TunaChunkTone, string>>;
  readonly flakeLayer: Readonly<Record<TunaChunkTone, string>>;
  readonly creviceShadow: string;
  readonly creviceShadowOpacity: number;
  readonly fiberGrooves: string;
  readonly fiberGroovesOpacity: number;
  readonly fiberHighlights: string;
  readonly fiberHighlightsOpacity: number;
  readonly oilSheen: string;
  readonly oilSheenOpacity: number;
  readonly oilHalo: string;
  readonly oilHaloOpacity: number;
  readonly roastTips: string;
  readonly roastTipsOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
  readonly heatShrink: number;
}

/**
 * Dough-relative glyph box diameter across PREPARE, CUT, RESULT, and reference views.
 * Inside the 64x64 viewBox, the jagged hand-pinched flaked tuna cluster spans ~48-50 units
 * (~20-21% of pizza diameter) with individual torn morsels measuring ~7-11% of pizza diameter
 * (~2.1-3.3 cm on a 30 cm Tonno e Cipolla pizza), matching real Italian flaked tuna alongside
 * OnionSlices (34%) and melted mozzarella.
 */
export const TUNA_GLYPH_DIAMETER_RATIO = 0.27;

/** Orient each tuna cluster independently so adjacent placements read as hand-flaked chunks. */
export const TUNA_ROTATION_RANGE_DEGREES = 80;

/**
 * Four strongly non-convex, raggedly frayed tuna flake silhouettes centered at (0, 0):
 * - jagged stepped clefts and frayed fibrous tails along the grain direction so they unmistakably
 *   read as pulled/flaked fish meat rather than smooth oval beans or nuts.
 */
export const TUNA_CHUNK_GEOMETRIES: Readonly<Record<TunaChunkVariant, TunaChunkGeometry>> = {
  primary: {
    // Main torn tuna flake cluster (~28 x 18 units) with deep fiber clefts and frayed tips.
    outerD:
      "M -14.2 -1.6 L -10.8 -4.4 L -12.0 -6.4 L -7.4 -7.6 L -5.2 -5.8 L -1.8 -8.8 L 3.4 -7.8 L 5.0 -5.6 L 9.8 -6.6 L 13.4 -3.2 L 10.8 -1.2 L 14.4 1.6 L 11.2 4.6 L 8.6 3.6 L 6.4 7.8 L 1.6 8.2 L -0.4 5.8 L -4.8 8.4 L -9.6 6.4 L -8.4 4.0 L -13.2 3.2 L -11.4 0.6 Z",
    // Lifted overlapping muscle-flake sheets creating broken multi-plane depth.
    flakeLayerD:
      "M -9.2 -3.4 L -5.4 -5.2 L -1.4 -6.8 L 2.8 -5.4 L 6.8 -3.8 L 4.4 -0.6 L 8.2 1.2 L 4.6 4.4 L -0.6 3.2 L -4.6 5.2 L -8.0 2.6 L -6.0 0.2 Z",
    // Irregular torn pockets / splits between overlapping muscle bundles.
    creviceShadowD:
      "M -5.4 -5.2 L -1.6 -2.4 L 3.4 -3.6 L 1.0 -0.8 L -4.2 -1.2 Z M 0.8 1.6 L 5.8 0.8 L 7.6 3.4 L 2.8 4.8 Z",
    // Broken, uneven fiber grain strokes (never uniform parallel stripes).
    fiberGroovesD:
      "M -10.4 -2.2 L -4.2 -3.2 M -2.4 -4.6 L 4.6 -5.0 M -7.6 1.0 L -1.0 0.2 M 2.0 0.6 L 9.4 -0.4 M -6.4 4.6 L 0.2 3.6 M 3.8 5.2 L 7.4 4.2",
    // Pale flaky ridge highlights along pulled muscle strands.
    fiberHighlightsD:
      "M -8.6 -4.0 L -3.4 -4.8 M 0.4 -6.0 L 5.2 -5.2 M -5.8 2.4 L 0.6 1.8 M 4.2 2.4 L 8.6 1.6",
    // Fine olive-oil glistening spots on pulled meat facets.
    oilSheenD:
      "M -4.2 -3.8 L -2.0 -4.1 M 3.6 -2.2 L 5.6 -2.5 M -2.6 2.8 L -0.6 2.5",
    // Crisped frayed tips where thin tuna shreds catch oven heat.
    roastTipsD:
      "M -14.2 -1.6 L -10.8 -4.4 L -12.0 -6.4 M -1.8 -8.8 L 3.4 -7.8 M 9.8 -6.6 L 13.4 -3.2 M 14.4 1.6 L 11.2 4.6 M -4.8 8.4 L -9.6 6.4",
  },
  secondary: {
    // Companion jagged wedge of flaked tuna (~22 x 15 units) nestled beside the primary chunk.
    outerD:
      "M -11.4 -0.8 L -8.4 -4.6 L -4.4 -3.8 L -2.2 -7.4 L 2.8 -6.8 L 4.4 -4.4 L 9.2 -4.8 L 11.2 -1.2 L 8.6 1.0 L 10.2 3.8 L 6.0 6.6 L 2.4 5.0 L -1.2 7.2 L -6.4 5.8 L -5.6 3.2 L -10.4 2.8 Z",
    flakeLayerD:
      "M -7.4 -2.4 L -2.4 -5.4 L 2.6 -4.2 L 6.8 -2.2 L 4.8 1.2 L 6.4 3.4 L 1.6 4.4 L -3.4 3.4 L -6.8 0.8 Z",
    creviceShadowD:
      "M -3.8 -3.0 L 1.2 -2.6 L 3.6 -0.2 L -1.4 0.4 Z M 1.4 2.2 L 5.4 1.8 L 4.6 4.2 L 0.8 4.0 Z",
    fiberGroovesD:
      "M -8.0 -1.2 L -2.2 -2.2 M 0.4 -3.8 L 6.2 -3.0 M -5.6 2.0 L 0.6 1.2 M 2.4 2.6 L 7.2 1.8",
    fiberHighlightsD:
      "M -5.8 -3.0 L -1.0 -3.8 M 1.6 -4.6 L 5.8 -3.8 M -4.2 3.2 L 0.8 2.6",
    oilSheenD:
      "M -2.4 -3.2 L -0.4 -3.4 M 3.0 0.4 L 4.8 0.2",
    roastTipsD:
      "M -11.4 -0.8 L -8.4 -4.6 M -2.2 -7.4 L 2.8 -6.8 M 9.2 -4.8 L 11.2 -1.2 M 10.2 3.8 L 6.0 6.6",
  },
  shredA: {
    // Elongated pulled tuna shred (~18 x 9 units) with wispy torn ends.
    outerD:
      "M -9.4 -0.6 L -6.2 -3.4 L -2.4 -2.6 L 1.4 -4.4 L 6.0 -3.0 L 9.2 -0.2 L 6.8 2.8 L 2.8 2.2 L -0.8 4.2 L -5.4 3.4 L -7.4 1.4 Z",
    flakeLayerD:
      "M -6.0 -1.4 L -1.2 -2.8 L 4.2 -1.8 L 6.2 0.8 L 1.4 2.2 L -4.2 1.6 Z",
    creviceShadowD:
      "M -2.6 -1.2 L 2.4 -1.0 L 1.6 0.8 L -3.0 0.6 Z",
    fiberGroovesD:
      "M -6.8 -0.6 L -0.4 -1.4 M 0.8 -0.6 L 6.4 0.2 M -4.2 1.8 L 1.6 1.4",
    fiberHighlightsD:
      "M -4.8 -1.8 L 0.8 -2.2 M 1.8 -1.4 L 5.4 -0.8",
    oilSheenD:
      "M -1.6 -1.2 L 0.6 -1.4",
    roastTipsD:
      "M -9.4 -0.6 L -6.2 -3.4 M 6.0 -3.0 L 9.2 -0.2 L 6.8 2.8",
  },
  shredB: {
    // Smaller loose flaked tuft (~15 x 8 units) breaking up the silhouette edge.
    outerD:
      "M -7.6 0.2 L -4.6 -3.2 L -0.6 -2.4 L 2.8 -4.0 L 6.6 -1.8 L 7.8 1.2 L 4.2 3.4 L 0.4 2.4 L -3.2 3.8 L -6.4 2.2 Z",
    flakeLayerD:
      "M -4.8 -0.6 L -0.6 -2.2 L 3.8 -1.2 L 5.0 1.2 L 0.6 2.0 L -3.8 1.4 Z",
    creviceShadowD:
      "M -1.8 -0.6 L 2.2 -0.4 L 1.4 1.2 L -2.0 1.0 Z",
    fiberGroovesD:
      "M -5.4 0.2 L 0.2 -0.8 M 1.0 0.4 L 5.2 1.0 M -3.0 2.0 L 1.4 1.6",
    fiberHighlightsD:
      "M -3.4 -1.2 L 1.2 -1.6 M 2.0 -0.6 L 4.6 0.0",
    oilSheenD:
      "M 0.2 -0.8 L 2.2 -0.9",
    roastTipsD:
      "M -7.6 0.2 L -4.6 -3.2 M 2.8 -4.0 L 6.6 -1.8 L 7.8 1.2",
  },
};

/**
 * Tightly clustered, overlapping hand-pinched tuna heap (2 main torn chunks + 2 pulled shreds
 * nestled together so it reads as one organic heap of flaked tuna rather than separate pebbles),
 * safely inside [7, 57] of the 64x64 viewBox.
 */
export const TUNA_CHUNKS: readonly TunaChunkPlacement[] = [
  { id: "tuna-shred-a", variant: "shredA", cx: 23, cy: 22, scale: 0.96, angle: -24, tone: "back" },
  { id: "tuna-secondary", variant: "secondary", cx: 40, cy: 27, scale: 1.0, angle: 26, tone: "mid" },
  { id: "tuna-shred-b", variant: "shredB", cx: 41, cy: 43, scale: 0.94, angle: -18, tone: "mid" },
  { id: "tuna-primary", variant: "primary", cx: 28, cy: 36, scale: 1.04, angle: -9, tone: "front" },
];

/** Small stray pulled fibers scattered around the pinch for natural hand-flaked irregularity. */
export const TUNA_CRUMBS: readonly TunaCrumbPlacement[] = [
  { id: "crumb-top", d: "M 32.0 13.8 L 36.2 12.2 L 38.4 14.0 L 35.4 15.8 L 32.6 15.2 Z", tone: "mid" },
  { id: "crumb-left", d: "M 10.6 32.4 L 14.4 30.8 L 15.6 33.0 L 12.8 34.8 L 10.2 34.0 Z", tone: "back" },
  { id: "crumb-bottom", d: "M 22.8 49.4 L 27.2 48.2 L 29.0 50.2 L 25.4 51.8 L 22.4 51.0 Z", tone: "front" },
  { id: "crumb-right", d: "M 50.2 35.6 L 53.6 34.6 L 54.8 36.8 L 52.0 38.2 L 49.8 37.4 Z", tone: "back" },
];

/**
 * Four-stage bake palette grounded in real Tonno e Cipolla photos:
 * - `raw`: moist oil-packed flaked tuna in warm rosy-beige / pale tan (cleanly separated from
 *   red tomato sauce, white mozzarella, and green pesto).
 * - `warming`: slightly warmer tan as moisture evaporates and tips begin to toast.
 * - `roasted` (bakeHeat ~1.0, JUST bake): richer toasted warm-brown/tan flaked meat with distinct
 *   golden-brown crisped fiber tips and rendered-oil sheen.
 * - `charred`: deeply darkened, tightened shreds with charred fiber tips.
 */
export const TUNA_PALETTE: Readonly<Record<TunaBakeState, TunaPalette>> = {
  raw: {
    outline: { back: "#8f6550", mid: "#976b54", front: "#9f725a" },
    body: { back: "#c6967d", mid: "#d4a68e", front: "#e1b8a0" },
    flakeLayer: { back: "#d5aa92", mid: "#e3bca5", front: "#efccb8" },
    creviceShadow: "#996850",
    creviceShadowOpacity: 0.44,
    fiberGrooves: "#94634c",
    fiberGroovesOpacity: 0.56,
    fiberHighlights: "#fae5d7",
    fiberHighlightsOpacity: 0.72,
    oilSheen: "#fff5e8",
    oilSheenOpacity: 0.44,
    oilHalo: "#d99b52",
    oilHaloOpacity: 0.14,
    roastTips: "#9e5e32",
    roastTipsOpacity: 0,
    contactShadow: "#522518",
    contactShadowOpacity: 0.24,
    heatShrink: 1.0,
  },
  warming: {
    outline: { back: "#80533d", mid: "#885942", front: "#916047" },
    body: { back: "#be8c70", mid: "#cc9c7f", front: "#daac8f" },
    flakeLayer: { back: "#cd9f83", mid: "#dbaf94", front: "#e7bfa5" },
    creviceShadow: "#87553c",
    creviceShadowOpacity: 0.5,
    fiberGrooves: "#85543c",
    fiberGroovesOpacity: 0.62,
    fiberHighlights: "#f7dec9",
    fiberHighlightsOpacity: 0.64,
    oilSheen: "#ffeed6",
    oilSheenOpacity: 0.56,
    oilHalo: "#cf8c3c",
    oilHaloOpacity: 0.2,
    roastTips: "#945226",
    roastTipsOpacity: 0.42,
    contactShadow: "#4a1f13",
    contactShadowOpacity: 0.28,
    heatShrink: 0.985,
  },
  roasted: {
    outline: { back: "#683e28", mid: "#70442c", front: "#794a31" },
    body: { back: "#ad7959", mid: "#bd8968", front: "#cc9a77" },
    flakeLayer: { back: "#be8b6a", mid: "#ce9c7b", front: "#dcad8c" },
    creviceShadow: "#734227",
    creviceShadowOpacity: 0.56,
    fiberGrooves: "#734227",
    fiberGroovesOpacity: 0.68,
    fiberHighlights: "#f2d2b6",
    fiberHighlightsOpacity: 0.56,
    oilSheen: "#ffe7c4",
    oilSheenOpacity: 0.72,
    oilHalo: "#c27b2b",
    oilHaloOpacity: 0.27,
    roastTips: "#753c1b",
    roastTipsOpacity: 0.86,
    contactShadow: "#3d180d",
    contactShadowOpacity: 0.34,
    heatShrink: 0.965,
  },
  charred: {
    outline: { back: "#422214", mid: "#4c2818", front: "#542d1c" },
    body: { back: "#7c4e36", mid: "#8a5a3f", front: "#976548" },
    flakeLayer: { back: "#8c5d42", mid: "#99694d", front: "#a67658" },
    creviceShadow: "#452211",
    creviceShadowOpacity: 0.66,
    fiberGrooves: "#472312",
    fiberGroovesOpacity: 0.76,
    fiberHighlights: "#cfa688",
    fiberHighlightsOpacity: 0.4,
    oilSheen: "#edd0ad",
    oilSheenOpacity: 0.46,
    oilHalo: "#824c1b",
    oilHaloOpacity: 0.24,
    roastTips: "#3b1b0c",
    roastTipsOpacity: 0.94,
    contactShadow: "#290e06",
    contactShadowOpacity: 0.4,
    heatShrink: 0.94,
  },
};

export function tunaBakeState(bakeHeat = 0): TunaBakeState {
  if (bakeHeat < 0.3) return "raw";
  if (bakeHeat < 0.72) return "warming";
  if (bakeHeat < 1.35) return "roasted";
  return "charred";
}
