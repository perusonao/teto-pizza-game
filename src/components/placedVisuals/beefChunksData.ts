/**
 * Geometry and 4-stage bake palette for placed beef chunks (Topping Visuals 2.0, Issue #824,
 * Cycle 50 goulash-pizza).
 *
 * Replaces the small fixed-angle `beef-slices` selection icon (three rounded rectangles over a
 * detached floor shadow at ~9.7% dough width) on the pizza and reference views with three
 * bite-sized, organically cut beef chunks (~2.6-3.5 x 2.0-2.6 cm on a 30 cm pizza, 30% glyph box)
 * showing natural thickness, muscle-fiber grain, fine marbling, hugging contact shadows, +/-180 deg
 * deterministic rotation dispersion, and 4-stage `bakeHeat` browning from rich raw crimson-brown
 * through glossy roasted mahogany to charred edges.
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
  /** Organic cut-face outline centered near (0, 0). */
  readonly outlineD: string;
  /** Offset of the extruded thickness wall below the cut face. */
  readonly sideOffset: { readonly dx: number; readonly dy: number };
  /** Deeper inner meat shading patch along the lower-right bevel. */
  readonly bevelD: string;
  /** Roasted outer crust arc along one browned edge of the cut. */
  readonly crustD: string;
  /** Muscle-fiber grain lines across the cut face. */
  readonly grain: readonly string[];
  /** Delicate intramuscular marbling streaks. */
  readonly marbling: readonly string[];
  /** Roasted/caramelized patches revealed as bakeHeat rises. */
  readonly browns: readonly BeefBrownSpot[];
  /** Juicy rendered-fat highlight stroke along the upper bevel. */
  readonly glossD: string;
  /** Approximate maximum radial extent from (0, 0) for viewBox bounds tests. */
  readonly reach: number;
}

/** Three bite-sized beef chunks arranged loosely with natural overlap and breathing room inside 64x64. */
export const BEEF_CHUNKS: readonly BeefChunkPlacement[] = [
  { id: "back", cx: 25.5, cy: 19.5, angle: -22, tone: "deep" },
  { id: "right", cx: 43.5, cy: 34.5, angle: 28, tone: "mid" },
  { id: "front", cx: 22.5, cy: 43.5, angle: -11, tone: "light" },
];

export const BEEF_CHUNK_GEOMETRIES: Readonly<Record<BeefChunkId, BeefChunkGeometry>> = {
  back: {
    outlineD:
      "M -11.4 -4.6 C -8.6 -9.4 -1.2 -10.2 6.8 -8.6 C 11.4 -7.6 13.0 -3.2 11.8 2.4 C 10.6 7.4 5.2 9.4 -2.2 8.8 C -8.8 8.2 -12.8 4.4 -12.6 -0.8 C -12.5 -2.4 -12.1 -3.6 -11.4 -4.6 Z",
    sideOffset: { dx: 0.4, dy: 1.7 },
    bevelD:
      "M -8.6 4.2 C -4.2 7.2 3.8 7.8 9.2 4.6 C 11.0 3.2 11.6 0.4 10.8 -2.2 C 9.8 2.4 4.8 5.2 -1.6 5.2 C -5.0 5.2 -7.4 4.8 -8.6 4.2 Z",
    crustD: "M -11.2 -4.0 C -8.2 -8.8 -0.8 -9.6 6.8 -8.2 C 9.6 -7.6 11.4 -5.8 11.8 -3.4",
    grain: [
      "M -8.2 -2.6 Q -1.4 -4.4 6.8 -3.0",
      "M -9.0 1.4 Q -0.6 -0.4 8.2 1.0",
      "M -6.4 5.0 Q 0.4 3.8 6.4 4.6",
    ],
    marbling: [
      "M -5.8 -4.8 C -2.8 -3.2 -1.2 -1.2 1.8 -1.8 C 3.4 -2.1 5.0 -1.0 6.2 -0.2",
      "M -7.0 2.6 C -4.4 1.8 -2.0 3.2 0.8 2.6",
    ],
    browns: [
      { cx: -5.4, cy: -5.2, rx: 3.2, ry: 1.5, angle: -18 },
      { cx: 6.4, cy: -3.6, rx: 2.8, ry: 1.4, angle: 22 },
      { cx: 3.8, cy: 4.8, rx: 3.0, ry: 1.4, angle: -10 },
    ],
    glossD: "M -7.6 -4.6 Q -2.0 -7.2 4.4 -6.0",
    reach: 13.4,
  },
  right: {
    outlineD:
      "M -10.8 -5.8 C -6.8 -10.2 2.2 -10.6 8.4 -7.4 C 12.6 -5.2 13.4 0.8 11.4 5.8 C 9.4 9.8 2.4 10.4 -4.8 9.0 C -10.2 7.8 -13.2 3.6 -12.6 -1.6 C -12.3 -3.4 -11.7 -4.8 -10.8 -5.8 Z",
    sideOffset: { dx: 0.45, dy: 1.85 },
    bevelD:
      "M -9.2 4.0 C -4.6 7.8 3.6 8.8 8.8 6.2 C 11.2 4.8 12.0 1.4 11.4 -1.8 C 10.2 3.2 5.4 6.2 -1.8 6.0 C -5.4 5.9 -7.8 5.0 -9.2 4.0 Z",
    crustD: "M -10.4 -5.4 C -6.4 -9.6 2.0 -10.0 8.2 -7.0 C 11.0 -5.4 12.2 -2.6 12.0 0.6",
    grain: [
      "M -8.6 -3.2 Q -0.8 -5.0 7.6 -2.6",
      "M -9.4 0.8 Q -0.4 -0.8 8.6 1.6",
      "M -6.8 4.8 Q 0.6 3.8 7.0 5.4",
    ],
    marbling: [
      "M -5.4 -5.2 C -1.8 -4.0 0.2 -1.8 3.8 -2.2 C 5.8 -2.4 7.4 -1.0 8.2 0.4",
      "M -7.4 1.6 C -3.8 0.8 -1.4 2.8 2.4 2.2 C 4.2 1.9 5.6 2.8 6.6 3.8",
    ],
    browns: [
      { cx: -4.2, cy: -6.0, rx: 3.4, ry: 1.6, angle: -12 },
      { cx: 7.2, cy: -2.2, rx: 2.9, ry: 1.5, angle: 34 },
      { cx: 2.6, cy: 5.8, rx: 3.3, ry: 1.5, angle: 8 },
    ],
    glossD: "M -6.8 -5.8 Q 0.4 -8.0 6.2 -5.4",
    reach: 13.8,
  },
  front: {
    outlineD:
      "M -12.6 -3.8 C -9.6 -8.8 -1.4 -9.4 6.8 -7.8 C 11.8 -6.8 13.8 -2.4 12.6 2.8 C 11.4 7.8 4.8 9.2 -3.4 8.6 C -9.8 8.2 -13.6 4.4 -13.4 -0.6 C -13.3 -1.8 -13.1 -2.9 -12.6 -3.8 Z",
    sideOffset: { dx: 0.4, dy: 1.8 },
    bevelD:
      "M -10.2 4.2 C -5.4 7.4 3.4 8.0 9.6 5.0 C 11.8 3.8 12.6 0.8 12.0 -1.8 C 10.6 2.8 5.2 5.4 -2.2 5.4 C -6.0 5.4 -8.6 5.0 -10.2 4.2 Z",
    crustD: "M -12.2 -3.4 C -9.2 -8.2 -1.2 -8.8 6.8 -7.4 C 10.2 -6.6 12.4 -4.6 12.6 -1.8",
    grain: [
      "M -9.6 -2.2 Q -1.2 -4.0 8.2 -2.4",
      "M -10.0 1.6 Q -0.6 0.0 9.0 1.4",
      "M -7.4 5.2 Q 0.2 4.2 7.2 5.0",
    ],
    marbling: [
      "M -6.8 -4.4 C -3.0 -3.0 -0.8 -1.2 2.8 -1.6 C 5.0 -1.8 6.8 -0.6 8.2 0.2",
      "M -8.0 2.8 C -4.6 1.8 -1.8 3.6 1.8 2.8 C 3.8 2.4 5.4 3.4 6.4 4.2",
    ],
    browns: [
      { cx: -6.2, cy: -4.6, rx: 3.4, ry: 1.5, angle: -16 },
      { cx: 7.4, cy: -2.8, rx: 3.0, ry: 1.5, angle: 24 },
      { cx: 2.2, cy: 5.2, rx: 3.4, ry: 1.5, angle: -6 },
    ],
    glossD: "M -8.4 -4.2 Q -1.6 -6.8 5.6 -5.2",
    reach: 14.2,
  },
};

export interface BeefPalette {
  readonly meat: Readonly<Record<BeefChunkTone, string>>;
  readonly side: string;
  readonly bevel: string;
  readonly bevelOpacity: number;
  readonly edge: string;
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
 * Rich, appetizing beef palette across all 4 bake stages.
 * Tuned so raw pieces read unmistakably as fresh red-meat beef chunks, warming brings a warm
 * brown outer glaze, roasted holds deep rich mahogany-brown beef tones (never washed-out beige)
 * even under the oven roast CSS filter, and charred darkens to crisp blackened edges.
 */
export const BEEF_PALETTE: Readonly<Record<BeefBakeState, BeefPalette>> = {
  raw: {
    meat: { light: "#b63d34", mid: "#a03129", deep: "#8b2720" },
    side: "#681c17",
    bevel: "#74201a",
    bevelOpacity: 0.42,
    edge: "#4a130f",
    crust: "#621c15",
    crustOpacity: 0.38,
    grain: "#6e1b16",
    grainOpacity: 0.42,
    marbling: "#f7e3d4",
    marblingOpacity: 0.78,
    brown: "#5e2816",
    brownOpacity: 0,
    gloss: "#ffd8cc",
    glossOpacity: 0.34,
    contactShadow: "#3a140e",
    contactShadowOpacity: 0.28,
  },
  warming: {
    meat: { light: "#9a402c", mid: "#873523", deep: "#742c1c" },
    side: "#532014",
    bevel: "#5e2517",
    bevelOpacity: 0.48,
    edge: "#3c150c",
    crust: "#4e1d10",
    crustOpacity: 0.65,
    grain: "#561e12",
    grainOpacity: 0.46,
    marbling: "#ecd0b0",
    marblingOpacity: 0.56,
    brown: "#4d2111",
    brownOpacity: 0.28,
    gloss: "#ffdfbf",
    glossOpacity: 0.42,
    contactShadow: "#35130b",
    contactShadowOpacity: 0.3,
  },
  roasted: {
    meat: { light: "#7a3621", mid: "#692c19", deep: "#582314" },
    side: "#3e170c",
    bevel: "#471c0f",
    bevelOpacity: 0.55,
    edge: "#2a0e07",
    crust: "#331208",
    crustOpacity: 0.88,
    grain: "#3e160b",
    grainOpacity: 0.52,
    marbling: "#d9b07c",
    marblingOpacity: 0.44,
    brown: "#361408",
    brownOpacity: 0.62,
    gloss: "#ffe2bc",
    glossOpacity: 0.52,
    contactShadow: "#2b0f07",
    contactShadowOpacity: 0.34,
  },
  charred: {
    meat: { light: "#4a2417", mid: "#3d1d12", deep: "#31160d" },
    side: "#220e08",
    bevel: "#281109",
    bevelOpacity: 0.62,
    edge: "#170804",
    crust: "#180804",
    crustOpacity: 0.96,
    grain: "#240d07",
    grainOpacity: 0.58,
    marbling: "#9c7852",
    marblingOpacity: 0.26,
    brown: "#1a0905",
    brownOpacity: 0.84,
    gloss: "#e2b88a",
    glossOpacity: 0.24,
    contactShadow: "#1a0904",
    contactShadowOpacity: 0.38,
  },
};
