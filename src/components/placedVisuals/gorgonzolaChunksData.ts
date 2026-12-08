/**
 * Geometry, rotation dispersion, and bake-heat melt palette for placed gorgonzola cheese
 * (Topping Visuals 2.0, Issue #824 Cycle 23 quattro-formaggi).
 *
 * Replaces the uniform 19x17px circular CSS button (white border ring + 4 round dots) with:
 * - Raw / warming: a cluster of 3 irregular hand-crumbled ivory-cream gorgonzola chunks with
 *   organic mottled Penicillium blue-green marbling clouds, irregular fissures, and fine teal specks.
 * - Melted / charred: a deeply organic, multi-lobed creamy melted gorgonzola pool (no hard rim stroke,
 *   harmonizing with CheesePoolCanvas mozzarella) with diffused slate-teal marbling clouds, tiny dark
 *   blue-green flecks, soft glossy sheen, and delicate golden toasted cheese freckles.
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type GorgonzolaBakeState = "raw" | "warming" | "melted" | "charred";

export interface GorgonzolaMarbledPatch {
  readonly d: string;
  readonly opacity: number;
}

export interface GorgonzolaSpeck {
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
  readonly angle: number;
  readonly tone: "deep" | "mid";
}

export interface GorgonzolaChunkPlacement {
  readonly id: "main" | "side" | "crumb";
  readonly outerD: string;
  readonly facetD: string;
  readonly highlightD: string;
  readonly clouds: readonly GorgonzolaMarbledPatch[];
  readonly streaks: readonly string[];
  readonly specks: readonly GorgonzolaSpeck[];
  readonly tone: "front" | "mid" | "back";
}

export interface GorgonzolaMeltBlister {
  readonly d: string;
  readonly coreCx: number;
  readonly coreCy: number;
  readonly coreRx: number;
  readonly coreRy: number;
  readonly angle: number;
}

/**
 * Placed glyph box width as a fraction of dough diameter across PREPARE, CUT, RESULT, and references.
 * Raw = 22.0% of dough diameter; during BAKE/RESULT, `.pizza-cheese`'s `--bake-melt-scale` (up to 1.16)
 * naturally expands the melted pool to ~25.5%, sitting cleanly in the `m` cheese band alongside
 * melted mozzarella (~28.4%, `l`) and melted fontina (~27.8%, `l`).
 */
export const GORGONZOLA_GLYPH_DIAMETER_RATIO = 0.22;

/** Full-circle (+/-180 deg) deterministic rotation dispersion so placed pairs never read as twin stamps. */
export const GORGONZOLA_ROTATION_RANGE_DEGREES = 180;

/**
 * Deterministic placement angle in [-GORGONZOLA_ROTATION_RANGE_DEGREES, +GORGONZOLA_ROTATION_RANGE_DEGREES].
 * Splitmix-style avalanche ensures diametrically opposite coordinates such as Quattro Formaggi's
 * (33, 47) and (67, 53) land at widely separated organic angles (+79.0 deg vs -95.2 deg).
 */
export function gorgonzolaPlacementRotation(x: number, y: number): number {
  const xi = Math.round(x * 100);
  const yi = Math.round(y * 100);
  let h = (Math.imul(xi, 0x9e3779b1) ^ Math.imul(yi, 0x85ebca77) ^ 0x6f72676f) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return ((h / 0xffffffff) * 2 - 1) * GORGONZOLA_ROTATION_RANGE_DEGREES;
}

/** Three hand-crumbled raw gorgonzola chunks kept inside [7, 57] of the 64x64 viewBox. */
export const GORGONZOLA_RAW_CHUNKS: readonly GorgonzolaChunkPlacement[] = [
  {
    id: "main",
    // Irregular fractured main cheese chunk (~29 x 26 viewBox units)
    outerD:
      "M 11.6 25.8 L 16.2 17.6 L 26.8 15.2 L 36.6 19.0 L 38.8 28.4 L 35.6 39.4 L 26.2 44.8 L 15.8 42.4 L 10.4 34.4 Z",
    facetD:
      "M 14.8 25.0 L 18.8 19.4 L 26.6 17.8 L 33.8 21.2 L 35.2 28.4 L 32.0 36.8 L 24.8 40.6 L 17.0 38.6 L 13.4 32.2 Z",
    highlightD: "M 16.8 22.0 L 23.0 19.0 L 30.2 20.4",
    clouds: [
      { d: "M 16.4 26.8 C 19.2 23.8 24.4 24.4 26.2 27.6 C 27.6 30.2 23.8 32.8 20.0 32.0 C 16.6 31.2 14.6 28.8 16.4 26.8 Z", opacity: 0.44 },
      { d: "M 26.8 21.6 C 29.8 20.4 33.6 22.2 33.8 25.4 C 34.0 28.2 30.4 29.2 28.2 27.2 C 26.2 25.4 24.8 22.6 26.8 21.6 Z", opacity: 0.36 },
      { d: "M 21.2 35.4 C 24.6 33.6 29.8 34.2 31.2 37.2 C 32.2 39.4 28.4 41.4 24.6 40.4 C 21.4 39.6 18.8 36.8 21.2 35.4 Z", opacity: 0.42 },
    ],
    // Short irregular branching crevices (never a geometric + or X)
    streaks: [
      "M 17.2 28.6 C 19.6 26.8 22.0 27.8 24.6 26.6",
      "M 28.4 24.0 C 30.2 24.8 31.8 23.8 33.2 25.2",
      "M 23.2 37.8 C 25.6 36.4 27.8 37.8 30.0 36.6",
    ],
    specks: [
      { cx: 19.2, cy: 27.8, rx: 1.45, ry: 0.95, angle: -24, tone: "deep" },
      { cx: 23.8, cy: 29.6, rx: 1.15, ry: 0.8, angle: 32, tone: "mid" },
      { cx: 30.4, cy: 24.6, rx: 1.4, ry: 0.9, angle: 18, tone: "deep" },
      { cx: 26.4, cy: 37.2, rx: 1.5, ry: 0.95, angle: -15, tone: "deep" },
      { cx: 21.4, cy: 36.4, rx: 1.0, ry: 0.75, angle: 40, tone: "mid" },
      { cx: 15.8, cy: 33.2, rx: 1.05, ry: 0.7, angle: -34, tone: "mid" },
      { cx: 32.8, cy: 32.4, rx: 1.1, ry: 0.75, angle: 22, tone: "mid" },
    ],
    tone: "front",
  },
  {
    id: "side",
    // Medium broken crumble tucked upper-right
    outerD:
      "M 38.6 17.0 L 45.8 13.4 L 53.4 17.2 L 55.2 25.0 L 50.6 31.6 L 42.0 30.2 L 37.8 24.0 Z",
    facetD:
      "M 40.6 18.0 L 45.8 15.4 L 51.0 18.2 L 52.2 24.2 L 48.8 29.0 L 42.8 28.0 L 39.8 23.4 Z",
    highlightD: "M 41.8 18.0 L 46.4 16.2 L 50.2 18.2",
    clouds: [
      { d: "M 41.8 21.4 C 44.6 19.6 49.4 20.6 50.2 23.6 C 50.8 26.0 47.4 27.8 44.2 26.8 C 41.4 25.8 39.8 22.8 41.8 21.4 Z", opacity: 0.42 },
    ],
    streaks: ["M 42.4 23.8 C 44.8 22.4 46.8 24.2 49.2 22.8"],
    specks: [
      { cx: 44.6, cy: 23.0, rx: 1.35, ry: 0.9, angle: -18, tone: "deep" },
      { cx: 48.4, cy: 25.2, rx: 1.1, ry: 0.75, angle: 28, tone: "mid" },
      { cx: 46.6, cy: 19.2, rx: 0.9, ry: 0.65, angle: 12, tone: "mid" },
    ],
    tone: "mid",
  },
  {
    id: "crumb",
    // Small crumbled off-chunk nestled lower-right
    outerD:
      "M 36.8 41.0 L 42.6 36.8 L 49.6 39.2 L 51.2 45.8 L 45.4 50.6 L 38.4 48.0 Z",
    facetD:
      "M 38.6 41.6 L 42.8 38.6 L 47.8 40.4 L 48.8 45.0 L 44.8 48.4 L 39.8 46.6 Z",
    highlightD: "M 39.8 41.2 L 43.6 39.4",
    clouds: [
      { d: "M 40.4 42.6 C 42.8 41.2 46.4 42.2 46.8 44.6 C 47.2 46.4 44.4 47.4 42.0 46.6 C 40.0 45.8 39.0 43.6 40.4 42.6 Z", opacity: 0.4 },
    ],
    streaks: ["M 41.0 44.4 C 43.0 43.4 44.8 44.6 46.4 43.8"],
    specks: [
      { cx: 43.6, cy: 44.2, rx: 1.25, ry: 0.85, angle: 20, tone: "deep" },
      { cx: 46.2, cy: 45.6, rx: 0.85, ry: 0.6, angle: -24, tone: "mid" },
    ],
    tone: "back",
  },
];

/**
 * Deeply scalloped, organic multi-lobed melted gorgonzola pool (no harsh outer stroke).
 * Mirrors the fluid melted-cheese silhouette language of CheesePoolCanvas mozzarella while
 * preserving unmistakable mottled blue-green gorgonzola pockets and fine dark-teal specks
 * (as seen in real-quattro-formaggi-gorgonzola-closeup.jpg). All coordinates stay in [4, 60].
 */
export const GORGONZOLA_MELT_POOL = {
  // Asymmetric organic 3-lobe melted puddle (no 4-corner square/clover symmetry)
  outerD:
    "M 10.6 31.4 C 7.4 24.8 11.4 15.2 19.6 12.6 C 26.8 10.4 33.4 13.8 40.4 11.8 C 48.8 9.4 56.4 16.4 55.2 25.0 C 54.4 31.2 48.0 34.4 47.4 40.2 C 46.6 47.6 39.2 54.4 30.8 53.6 C 23.6 52.8 20.6 47.2 15.4 44.2 C 11.0 41.6 13.0 36.2 10.6 31.4 Z",
  // Main creamy melted gorgonzola body inset inside the translucent rim
  bodyD:
    "M 14.0 31.0 C 11.4 25.4 14.8 17.6 21.8 15.6 C 28.0 13.8 33.8 16.8 39.8 15.2 C 46.8 13.4 52.6 19.2 51.6 26.2 C 50.8 31.4 45.4 34.4 44.6 39.2 C 43.8 45.2 37.8 50.6 30.8 49.8 C 25.0 49.2 22.2 44.6 18.0 42.0 C 14.4 39.8 15.8 35.0 14.0 31.0 Z",
  // Soft billowing creamy interior ridge following the asymmetric flow
  ridgeD:
    "M 18.8 29.8 C 17.4 24.4 21.8 19.8 28.6 19.6 C 34.6 19.4 41.4 18.4 45.4 22.6 C 48.6 26.0 45.4 31.8 42.4 36.6 C 39.4 41.4 35.2 46.2 29.4 45.0 C 24.2 43.8 20.4 36.2 18.8 29.8 Z",
  sheenArcs: [
    "M 20.2 23.6 C 23.8 19.8 29.4 19.2 34.6 20.4",
    "M 43.8 22.6 C 46.4 25.8 45.2 30.6 42.4 34.0",
    "M 24.8 42.4 C 28.8 44.8 34.0 44.8 37.8 42.0",
  ] as readonly string[],
  // Three asymmetric diffused blue-green Penicillium pockets (not a 2x2 grid)
  clouds: [
    { d: "M 17.8 26.8 C 20.2 21.4 27.6 19.8 32.0 23.4 C 35.4 26.2 32.8 32.6 27.4 33.4 C 21.8 34.2 15.8 31.2 17.8 26.8 Z", opacity: 0.44 },
    { d: "M 37.6 18.8 C 42.0 17.2 48.2 19.6 48.4 24.4 C 48.6 28.4 43.8 30.8 39.4 28.6 C 35.8 26.8 34.6 20.0 37.6 18.8 Z", opacity: 0.42 },
    { d: "M 25.4 38.2 C 29.2 35.2 36.8 35.6 39.4 39.6 C 41.4 42.8 37.6 47.0 32.4 46.4 C 27.2 45.8 22.6 40.6 25.4 38.2 Z", opacity: 0.42 },
  ] as readonly GorgonzolaMarbledPatch[],
  // Fine delicate wispy blue-green veins
  streaks: [
    "M 20.4 28.4 C 23.8 26.2 27.2 27.6 30.4 25.4",
    "M 39.4 22.8 C 42.2 21.6 44.6 23.6 46.8 22.4",
    "M 27.8 41.2 C 31.0 39.4 34.2 41.4 37.2 39.8",
  ] as readonly string[],
  // Authentic scattered tiny irregular dark-teal mold flecks
  specks: [
    { cx: 22.8, cy: 26.8, rx: 1.55, ry: 0.95, angle: -22, tone: "deep" },
    { cx: 28.6, cy: 28.4, rx: 1.3, ry: 0.85, angle: 34, tone: "mid" },
    { cx: 25.2, cy: 23.4, rx: 1.0, ry: 0.7, angle: -12, tone: "deep" },
    { cx: 41.6, cy: 22.4, rx: 1.5, ry: 0.9, angle: 18, tone: "deep" },
    { cx: 45.6, cy: 25.4, rx: 1.15, ry: 0.8, angle: -30, tone: "mid" },
    { cx: 38.8, cy: 25.8, rx: 0.95, ry: 0.65, angle: 42, tone: "deep" },
    { cx: 30.2, cy: 40.6, rx: 1.5, ry: 0.95, angle: -18, tone: "deep" },
    { cx: 35.4, cy: 42.4, rx: 1.2, ry: 0.8, angle: 26, tone: "mid" },
    { cx: 26.8, cy: 42.6, rx: 0.9, ry: 0.65, angle: -34, tone: "mid" },
    { cx: 33.4, cy: 33.8, rx: 1.1, ry: 0.75, angle: 14, tone: "mid" },
    { cx: 19.2, cy: 31.6, rx: 0.95, ry: 0.65, angle: 28, tone: "deep" },
  ] as readonly GorgonzolaSpeck[],
  // Two soft painterly warm-golden toasted ridge freckles
  blisters: [
    {
      d: "M 22.8 14.6 C 25.8 13.4 30.0 14.4 30.4 16.4 C 30.8 18.2 27.2 19.0 24.4 18.0 C 22.0 17.2 20.8 15.4 22.8 14.6 Z",
      coreCx: 26.4,
      coreCy: 16.0,
      coreRx: 1.7,
      coreRy: 0.95,
      angle: -8,
    },
    {
      d: "M 41.8 34.4 C 44.2 33.6 46.8 35.4 46.4 37.8 C 46.0 39.8 43.0 40.2 41.4 38.6 C 40.0 37.2 40.2 35.0 41.8 34.4 Z",
      coreCx: 43.8,
      coreCy: 36.8,
      coreRx: 1.45,
      coreRy: 0.9,
      angle: 26,
    },
  ] as readonly GorgonzolaMeltBlister[],
} as const;

/**
 * Four-stage bake palette.
 * Blue-green Penicillium clouds & flecks are kept in clean cool slate-teal tones so they stay
 * unmistakably blue cheese even under `.pizza-cheese`'s gentle baked `sepia(0.14)` filter.
 */
export const GORGONZOLA_BAKE_PALETTE = {
  raw: {
    contactShadow: "#524226",
    contactShadowOpacity: 0.18,
    paste: { front: "#f5efe0", mid: "#eee6d2", back: "#e7dec6" },
    facet: { front: "#fbf8ed", mid: "#f5eedc", back: "#efe6d0" },
    outline: "#c8bc9d",
    outlineWidth: 0.78,
    outlineOpacity: 0.62,
    highlight: "#fffdf7",
    highlightOpacity: 0.72,
    veinDeep: "#2c5a68",
    veinMid: "#477987",
    veinCloud: "#7ca4ad",
    veinOpacity: 0.86,
    meltApron: "#f1e9d2",
    meltApronOpacity: 0,
    meltBody: "#f6efe0",
    meltRidge: "#fcf9ee",
    blisterHalo: "#d99b4a",
    blisterCore: "#b87126",
    blisterOpacity: 0,
  },
  warming: {
    contactShadow: "#4d3b1e",
    contactShadowOpacity: 0.16,
    paste: { front: "#f4ecd7", mid: "#ede3ca", back: "#e6dabf" },
    facet: { front: "#fbf5e5", mid: "#f4ecd6", back: "#ede3c9" },
    outline: "#cbbca0",
    outlineWidth: 0.65,
    outlineOpacity: 0.45,
    highlight: "#fffcf2",
    highlightOpacity: 0.76,
    veinDeep: "#305e6c",
    veinMid: "#4b7d8b",
    veinCloud: "#81a8b0",
    veinOpacity: 0.82,
    meltApron: "#f1e8ce",
    meltApronOpacity: 0.52,
    meltBody: "#f5eed8",
    meltRidge: "#fcf7e9",
    blisterHalo: "#dba050",
    blisterCore: "#bd782c",
    blisterOpacity: 0.22,
  },
  melted: {
    contactShadow: "#4a3518",
    contactShadowOpacity: 0.14,
    paste: { front: "#f4ecd5", mid: "#ede2c7", back: "#e6d8b9" },
    facet: { front: "#fbf5e4", mid: "#f5edd6", back: "#eee3c7" },
    outline: "#d4c39e",
    outlineWidth: 0,
    outlineOpacity: 0,
    highlight: "#fffdf4",
    highlightOpacity: 0.74,
    veinDeep: "#2b5c6b",
    veinMid: "#467a88",
    veinCloud: "#7ca5ae",
    veinOpacity: 0.82,
    meltApron: "#f1e7cc",
    meltApronOpacity: 0.62,
    meltBody: "#f6efda",
    meltRidge: "#fcf9ec",
    blisterHalo: "#d69442",
    blisterCore: "#b0681f",
    blisterOpacity: 0.56,
  },
  charred: {
    contactShadow: "#331e0c",
    contactShadowOpacity: 0.22,
    paste: { front: "#d8c398", mid: "#ceb686", back: "#c2a875" },
    facet: { front: "#e3d0a8", mid: "#d9c296", back: "#cdb484" },
    outline: "#8a6838",
    outlineWidth: 0,
    outlineOpacity: 0,
    highlight: "#f2e4c2",
    highlightOpacity: 0.36,
    veinDeep: "#24444e",
    veinMid: "#395d67",
    veinCloud: "#5c7d85",
    veinOpacity: 0.74,
    meltApron: "#c4a874",
    meltApronOpacity: 0.72,
    meltBody: "#d4bd91",
    meltRidge: "#e0cca2",
    blisterHalo: "#8c4a1a",
    blisterCore: "#5c2a0c",
    blisterOpacity: 0.88,
  },
} as const;

export function gorgonzolaBakeState(bakeHeat = 0): GorgonzolaBakeState {
  if (bakeHeat < 0.42) return "raw";
  if (bakeHeat < 0.72) return "warming";
  if (bakeHeat < 1.55) return "melted";
  return "charred";
}
