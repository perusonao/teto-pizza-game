/**
 * Geometry and 4-stage bake palette for placed beef chunks (Topping Visuals 2.0, Issue #824,
 * Cycle 50 goulash-pizza).
 *
 * Replaces the small fixed-angle `beef-slices` selection icon (three rounded rectangles over a
 * detached floor shadow at ~9.7% dough width) on the pizza and reference views with three
 * bite-sized, knife-cut beef chunks (~2.4-3.6 x 1.8-2.6 cm on a 30 cm pizza, 30% glyph box)
 * with angular-yet-organic faceted silhouettes (distinct from beans or discs), thick extruded
 * sides, subtle short muscle fibers, fine fat-cap marbling, hugging contact shadows, +/-180 deg
 * deterministic rotation dispersion, and 4-stage `bakeHeat` browning from rich raw crimson-red
 * through savory roasted mahogany-brown to charred edges.
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type BeefBakeState = "raw" | "warming" | "roasted" | "charred";
export type BeefChunkId = "back" | "right" | "front";
export type BeefChunkTone = "light" | "mid" | "deep";

/**
 * Placed glyph box width as a fraction of dough diameter across PREPARE, CUT, RESULT, and references.
 * Matches ChickenChunks / PorkSlices / PekingDuckSlices / SpicySalamiSlices (30% of dough diameter).
 */
export const BEEF_GLYPH_DIAMETER_RATIO = 0.3;

/** Deterministic rotation dispersion so repeated beef placements never read as identical stamps. */
export const BEEF_ROTATION_RANGE_DEGREES = 180;

export function beefBakeState(bakeHeat = 0): BeefBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

export const BEEF_SHRINK: Readonly<Record<BeefBakeState, number>> = {
  raw: 1,
  warming: 0.98,
  roasted: 0.94,
  charred: 0.9,
};

export interface BeefChunkPlacement {
  readonly id: BeefChunkId;
  readonly cx: number;
  readonly cy: number;
  readonly angle: number;
  readonly tone: BeefChunkTone;
}

export interface BeefBrownSpot {
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
  readonly angle: number;
}

export interface BeefChunkGeometry {
  /** Knife-cut angular-organic beef block outline centered near (0, 0). */
  readonly outlineD: string;
  /** Offset of the extruded thickness wall below the cut face. */
  readonly sideOffset: { readonly dx: number; readonly dy: number };
  /** Deeper inner meat shading along the lower beveled edge. */
  readonly bevelD: string;
  /** Thin fat-cap / connective ribbon along one cut rim. */
  readonly fatRimD: string;
  /** Roasted outer crust arc along a browned corner edge. */
  readonly crustD: string;
  /** Short, natural muscle-fiber grain strokes across the cut face. */
  readonly grain: readonly string[];
  /** Delicate irregular intramuscular marbling wisps. */
  readonly marbling: readonly string[];
  /** Roasted/caramelized patches revealed as bakeHeat rises. */
  readonly browns: readonly BeefBrownSpot[];
  /** Juicy rendered-fat highlight stroke along the upper beveled edge. */
  readonly glossD: string;
  /** Approximate maximum radial extent from (0, 0) for viewBox bounds tests. */
  readonly reach: number;
}

/** Three varied knife-cut beef chunks arranged loosely with natural spacing inside 64x64. */
export const BEEF_CHUNKS: readonly BeefChunkPlacement[] = [
  { id: "back", cx: 23.0, cy: 19.0, angle: -18, tone: "deep" },
  { id: "right", cx: 44.5, cy: 33.5, angle: 24, tone: "mid" },
  { id: "front", cx: 23.5, cy: 45.0, angle: -8, tone: "light" },
];

export const BEEF_CHUNK_GEOMETRIES: Readonly<Record<BeefChunkId, BeefChunkGeometry>> = {
  // Compact cubed chuck piece (faceted pentagon with softly beveled corners)
  back: {
    outlineD:
      "M -9.8 -5.4 L -2.0 -8.2 Q 4.8 -8.6 9.4 -5.8 L 11.2 1.2 Q 10.8 5.4 6.2 7.2 L -4.4 7.8 Q -9.8 6.8 -11.0 2.0 Z",
    sideOffset: { dx: 0.45, dy: 2.1 },
    bevelD:
      "M -8.4 3.2 L 5.8 4.4 L 9.8 1.0 L 10.2 3.2 Q 9.2 6.0 5.6 6.8 L -4.2 7.2 Q -8.4 6.4 -9.4 3.4 Z",
    fatRimD:
      "M -9.2 -5.0 L -1.8 -7.6 Q 3.6 -8.0 7.4 -6.0 L 5.6 -3.8 Q 1.4 -5.4 -3.2 -4.8 L -7.8 -2.8 Z",
    crustD: "M -9.6 -5.0 L -2.0 -7.8 Q 4.6 -8.2 9.2 -5.4 L 10.8 0.4",
    grain: [
      "M -6.4 -1.6 L -0.4 -2.8",
      "M 1.4 -1.8 L 7.4 -2.4",
      "M -7.0 2.2 L -0.8 1.2",
      "M 2.0 2.0 L 7.2 1.2",
    ],
    marbling: [
      "M -4.2 -3.4 Q -1.2 -1.0 2.2 -2.6",
      "M -2.4 3.4 Q 1.0 1.8 4.8 3.6",
    ],
    browns: [
      { cx: -5.4, cy: -4.2, rx: 3.0, ry: 1.6, angle: -20 },
      { cx: 6.2, cy: -2.4, rx: 2.8, ry: 1.5, angle: 16 },
      { cx: 1.8, cy: 4.4, rx: 3.4, ry: 1.5, angle: -6 },
    ],
    glossD: "M -5.8 -4.6 L 2.4 -5.8",
    reach: 12.2,
  },
  // Broad trapezoid stewing-beef chunk with diagonal knife cut
  right: {
    outlineD:
      "M -10.8 -6.6 L 1.6 -9.0 Q 7.4 -8.6 10.6 -4.0 L 11.8 4.2 Q 9.8 8.2 3.8 8.6 L -7.6 7.4 Q -11.8 5.4 -12.0 -0.4 Z",
    sideOffset: { dx: 0.5, dy: 2.3 },
    bevelD:
      "M -9.6 3.6 L 4.0 5.4 L 10.6 2.2 L 10.8 4.6 Q 8.8 7.6 3.4 8.0 L -7.0 6.8 Q -10.4 5.4 -10.8 2.8 Z",
    fatRimD:
      "M -10.2 -6.0 L 1.4 -8.4 Q 5.6 -8.0 8.2 -5.4 L 6.0 -3.4 Q 2.6 -5.4 -2.0 -5.2 L -8.6 -3.6 Z",
    crustD: "M -10.4 -6.2 L 1.6 -8.6 Q 7.2 -8.2 10.2 -3.8 L 11.4 3.4",
    grain: [
      "M -7.8 -1.8 L -1.2 -3.0",
      "M 1.6 -2.6 L 8.2 -1.2",
      "M -8.0 2.0 L -1.0 1.4",
      "M 1.8 2.6 L 8.0 2.0",
    ],
    marbling: [
      "M -4.8 -3.6 Q -0.6 -0.8 3.6 -2.2 Q 5.8 -2.8 7.6 -1.0",
      "M -5.2 3.6 Q -0.8 2.0 3.2 4.2",
    ],
    browns: [
      { cx: -4.8, cy: -4.8, rx: 3.4, ry: 1.7, angle: -14 },
      { cx: 6.8, cy: -1.6, rx: 3.0, ry: 1.6, angle: 28 },
      { cx: 1.2, cy: 5.2, rx: 3.8, ry: 1.6, angle: 6 },
    ],
    glossD: "M -6.4 -5.4 L 3.8 -6.4",
    reach: 13.0,
  },
  // Longer rectangular-faceted roast beef slice / strip chunk
  front: {
    outlineD:
      "M -13.2 -4.8 L -3.6 -7.4 L 8.8 -6.4 Q 13.0 -4.8 13.4 0.4 L 11.6 6.2 Q 6.4 8.2 -4.8 7.8 L -12.6 5.6 Q -14.2 1.8 -13.2 -4.8 Z",
    sideOffset: { dx: 0.45, dy: 2.2 },
    bevelD:
      "M -11.4 3.2 L 9.4 4.2 L 12.2 1.2 L 11.2 5.4 Q 6.2 7.4 -4.6 7.2 L -11.8 5.0 Z",
    fatRimD:
      "M -12.4 -4.4 L -3.6 -6.8 L 7.6 -6.0 L 6.2 -3.8 L -3.4 -4.4 L -10.8 -2.2 Z",
    crustD: "M -12.8 -4.4 L -3.6 -7.0 L 8.6 -6.0 Q 12.4 -4.6 13.0 0.2",
    grain: [
      "M -9.6 -1.2 L -2.6 -2.2",
      "M 0.4 -2.0 L 8.4 -1.4",
      "M -9.4 2.4 L -1.8 1.6",
      "M 1.2 2.4 L 8.8 1.8",
    ],
    marbling: [
      "M -6.4 -2.8 Q -1.8 -0.6 2.8 -2.0 Q 6.0 -2.8 9.2 -0.8",
      "M -7.6 3.4 Q -2.2 1.8 3.2 3.8",
    ],
    browns: [
      { cx: -6.8, cy: -3.6, rx: 3.6, ry: 1.6, angle: -12 },
      { cx: 7.4, cy: -2.2, rx: 3.2, ry: 1.6, angle: 18 },
      { cx: 0.8, cy: 4.4, rx: 4.0, ry: 1.6, angle: -4 },
    ],
    glossD: "M -8.6 -4.0 L 4.4 -4.6",
    reach: 14.4,
  },
};

export interface BeefPalette {
  readonly meat: Readonly<Record<BeefChunkTone, string>>;
  readonly side: string;
  readonly bevel: string;
  readonly bevelOpacity: number;
  readonly edge: string;
  readonly fatRim: string;
  readonly fatRimOpacity: number;
  readonly crust: string;
  readonly crustOpacity: number;
  readonly grain: string;
  readonly grainOpacity: number;
  readonly marbling: string;
  readonly marblingOpacity: number;
  readonly brown: string;
  readonly brownOpacity: number;
  readonly gloss: string;
  readonly glossOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
}

/**
 * Savory beef palette across 4 bake stages.
 * Raw shows unmistakable fresh crimson-red beef with creamy fat cap; roasted maintains a rich,
 * deep reddish-mahogany browned meat color (not flat grey-brown) even under the oven CSS filter.
 */
export const BEEF_PALETTE: Readonly<Record<BeefBakeState, BeefPalette>> = {
  raw: {
    meat: { light: "#bc3f35", mid: "#a6332a", deep: "#902921" },
    side: "#681c16",
    bevel: "#742019",
    bevelOpacity: 0.45,
    edge: "#49120e",
    fatRim: "#f6e5d5",
    fatRimOpacity: 0.82,
    crust: "#5f1a14",
    crustOpacity: 0.34,
    grain: "#6e1b15",
    grainOpacity: 0.38,
    marbling: "#f7e6d8",
    marblingOpacity: 0.68,
    brown: "#5e2514",
    brownOpacity: 0,
    gloss: "#ffddd0",
    glossOpacity: 0.36,
    contactShadow: "#3a140e",
    contactShadowOpacity: 0.28,
  },
  warming: {
    meat: { light: "#9d3d29", mid: "#893220", deep: "#752819" },
    side: "#521d12",
    bevel: "#5e2215",
    bevelOpacity: 0.5,
    edge: "#39120a",
    fatRim: "#ecd2b4",
    fatRimOpacity: 0.72,
    crust: "#4b1a0e",
    crustOpacity: 0.65,
    grain: "#541b10",
    grainOpacity: 0.42,
    marbling: "#edd2b4",
    marblingOpacity: 0.52,
    brown: "#4a1d0e",
    brownOpacity: 0.32,
    gloss: "#ffe0be",
    glossOpacity: 0.44,
    contactShadow: "#34120a",
    contactShadowOpacity: 0.31,
  },
  roasted: {
    meat: { light: "#7c2e1c", mid: "#6a2515", deep: "#581d10" },
    side: "#3a1208",
    bevel: "#46160b",
    bevelOpacity: 0.58,
    edge: "#260b05",
    fatRim: "#d9ae7a",
    fatRimOpacity: 0.64,
    crust: "#2e0f06",
    crustOpacity: 0.92,
    grain: "#3a1208",
    grainOpacity: 0.48,
    marbling: "#d9b07e",
    marblingOpacity: 0.42,
    brown: "#311006",
    brownOpacity: 0.68,
    gloss: "#ffe4c2",
    glossOpacity: 0.56,
    contactShadow: "#280c05",
    contactShadowOpacity: 0.35,
  },
  charred: {
    meat: { light: "#481f14", mid: "#3b180f", deep: "#2e120b" },
    side: "#1e0b06",
    bevel: "#250e08",
    bevelOpacity: 0.65,
    edge: "#140603",
    fatRim: "#96704c",
    fatRimOpacity: 0.38,
    crust: "#160603",
    crustOpacity: 0.96,
    grain: "#200a05",
    grainOpacity: 0.54,
    marbling: "#96704e",
    marblingOpacity: 0.24,
    brown: "#180704",
    brownOpacity: 0.86,
    gloss: "#deb386",
    glossOpacity: 0.24,
    contactShadow: "#180703",
    contactShadowOpacity: 0.38,
  },
};
