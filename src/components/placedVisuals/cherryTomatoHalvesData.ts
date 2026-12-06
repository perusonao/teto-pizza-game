/**
 * Geometry and bake-heat palette for placed cherry tomato halves (Topping Visuals 2.0, Issue #824,
 * Cycle 15 genovese).
 *
 * A natural pair of stemless halved cherry tomatoes -- one cut-face-up showing the vibrant red
 * skin rim, fleshy pericarp wall, central coral-pink septum, twin translucent jelly locules with
 * pale golden-cream seeds, and wet juice glints; and one companion tilted half showing the plump
 * glossy red cherry-tomato dome curving into an exposed cut-face crescent -- with bake-driven
 * slight shrinkage, subtle roasted skin wrinkles, heightened glossy sheen, and caramelized rim
 * accents. Replaces the whole stem-on 🍅 emoji on the pizza surface while leaving selection art
 * untouched.
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type CherryTomatoBakeState = "raw" | "warming" | "roasted" | "charred";
export type CherryTomatoTone = "front" | "back";
export type CherryTomatoVariant = "cutFace" | "tiltedHalf";

export interface CherryTomatoSeed {
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
  readonly angle: number;
}

export interface CherryTomatoHalfGeometry {
  readonly outerD: string;
  readonly fleshD: string;
  readonly loculesD: readonly string[];
  readonly septumD: string;
  readonly seeds: readonly CherryTomatoSeed[];
  readonly glossD: string;
  readonly domeHighlightD?: string;
  readonly wrinkleD: string;
  readonly roastEdgeD: string;
}

export interface CherryTomatoHalfPlacement {
  readonly id: string;
  readonly variant: CherryTomatoVariant;
  /** Centre in the 64x64 viewBox. */
  readonly cx: number;
  readonly cy: number;
  /** Uniform scale applied to the local geometry. */
  readonly scale: number;
  /** Rotation in degrees for an organic hand-scattered pair. */
  readonly angle: number;
  /** Depth/lighting tier across the 2-half pair. */
  readonly tone: CherryTomatoTone;
}

export interface CherryTomatoPalette {
  readonly outline: Readonly<Record<CherryTomatoTone, string>>;
  readonly skin: Readonly<Record<CherryTomatoTone, string>>;
  readonly flesh: Readonly<Record<CherryTomatoTone, string>>;
  readonly locule: string;
  readonly septum: string;
  readonly seed: string;
  readonly seedOutline: string;
  readonly gloss: string;
  readonly glossOpacity: number;
  readonly domeHighlightOpacity: number;
  readonly juiceHalo: string;
  readonly juiceHaloOpacity: number;
  readonly wrinkle: string;
  readonly wrinkleOpacity: number;
  readonly roastEdge: string;
  readonly roastEdgeOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
  readonly heatShrink: number;
}

/**
 * Dough-relative glyph box diameter across PREPARE, CUT, RESULT, and reference views.
 * With two halved cherry tomatoes (~23-26 viewBox units each inside the 64x64 box), each half
 * spans ~8.6-9.7% of pizza diameter (~2.6-2.9 cm on a 30 cm pizza), matching real halved cherry
 * tomatoes while keeping comfortable spacing beside melted mozzarella on genovese.
 */
export const CHERRY_TOMATO_GLYPH_DIAMETER_RATIO = 0.24;

/** Orient each cherry-tomato placement across the full circle so pairs scatter organically without stamp alignment. */
export const CHERRY_TOMATO_ROTATION_RANGE_DEGREES = 180;

/**
 * Two organically shaped, stemless halved cherry-tomato silhouettes centered at (0, 0):
 * - `cutFace`: slightly plump oval-round half lying cut-face-up, revealing the unmistakable
 *   twin-locule cherry-tomato cross-section, central septum, and tiny golden-cream seeds.
 * - `tiltedHalf`: companion slightly tilted half showing the plump glossy red dome curving into
 *   an oblique exposed cut-face crescent with twin locule pockets and seeds.
 */
export const CHERRY_TOMATO_GEOMETRIES: Readonly<Record<CherryTomatoVariant, CherryTomatoHalfGeometry>> = {
  cutFace: {
    // Organic slightly plump oval-round cherry tomato outer skin (~27.0 x 23.6 units).
    outerD:
      "M -13.4 -0.4 C -13.2 -7.4 -7.6 -11.9 0.2 -11.8 C 7.9 -11.7 13.5 -6.9 13.4 0.3 C 13.3 7.4 7.7 11.9 -0.3 11.8 C -8.0 11.7 -13.6 6.8 -13.4 -0.4 Z",
    // Juicy crimson pericarp flesh ring inside the thin bright-red skin rim.
    fleshD:
      "M -11.4 -0.3 C -11.2 -6.2 -6.4 -10.0 0.2 -9.9 C 6.6 -9.8 11.4 -5.8 11.3 0.2 C 11.2 6.2 6.5 10.0 -0.2 9.9 C -6.7 9.8 -11.6 5.7 -11.4 -0.3 Z",
    // Twin translucent kidney/crescent seed locules (the unmistakable cherry-tomato cross-section).
    loculesD: [
      "M -2.2 -7.2 C -6.8 -6.6 -9.4 -3.2 -9.2 0.3 C -9.0 4.0 -6.4 6.9 -2.1 7.2 C -1.3 5.0 -1.5 2.4 -2.2 0.1 C -1.6 -2.3 -1.4 -5.0 -2.2 -7.2 Z",
      "M 2.3 -7.1 C 6.9 -6.5 9.4 -3.1 9.2 0.4 C 9.0 4.1 6.3 6.9 2.2 7.2 C 1.4 4.9 1.6 2.3 2.2 0.0 C 1.5 -2.4 1.4 -5.0 2.3 -7.1 Z",
    ],
    // Pale coral-pink central septum & inner placenta bridge separating the twin locules.
    septumD:
      "M -2.1 -8.1 C -0.6 -8.4 0.8 -8.4 2.2 -8.0 C 1.6 -4.8 1.7 -2.1 2.5 0.0 C 1.7 2.2 1.5 5.0 2.1 8.1 C 0.7 8.4 -0.7 8.4 -2.1 8.1 C -1.4 5.0 -1.6 2.2 -2.4 0.0 C -1.6 -2.2 -1.5 -4.9 -2.1 -8.1 Z",
    // Six tiny pale golden-cream teardrop seeds nestled cleanly inside the twin jelly chambers.
    seeds: [
      { cx: -5.4, cy: -3.5, rx: 1.35, ry: 0.78, angle: -34 },
      { cx: -6.3, cy: 0.3, rx: 1.4, ry: 0.8, angle: 6 },
      { cx: -4.9, cy: 3.9, rx: 1.3, ry: 0.76, angle: 38 },
      { cx: 5.5, cy: -3.4, rx: 1.35, ry: 0.78, angle: 32 },
      { cx: 6.2, cy: 0.4, rx: 1.4, ry: 0.8, angle: -8 },
      { cx: 5.0, cy: 3.8, rx: 1.3, ry: 0.76, angle: -36 },
    ],
    // Broken wet specular juice highlights along the cut pericarp wall and jelly sheen.
    glossD:
      "M -8.6 -6.2 C -6.8 -7.8 -4.4 -8.6 -2.2 -8.7 M 5.8 -7.1 C 7.6 -6.0 9.0 -4.3 9.7 -2.3 M -6.8 5.2 C -5.4 6.2 -3.8 6.8 -2.4 6.9",
    // Subtle roasted skin wrinkle creases along the outer rim when oven-baked.
    wrinkleD:
      "M -11.8 -3.6 C -11.4 -5.8 -10.1 -7.6 -8.3 -8.9 M 9.4 -7.8 C 10.9 -6.2 11.8 -4.2 12.0 -1.9 M -9.8 6.8 C -7.9 8.6 -5.5 9.6 -3.0 10.0",
    // Delicate caramelized / lightly blistered rim accents during BAKE -> RESULT.
    roastEdgeD:
      "M -12.6 -3.8 C -11.2 -8.4 -6.6 -11.5 -0.8 -11.8 M 7.8 -9.5 C 11.6 -7.2 13.5 -3.4 13.4 1.2",
  },
  tiltedHalf: {
    // Plump tilted cherry tomato half (~25.0 x 21.2 units): broad glossy red dome on upper-right, oblique cut-face crescent below.
    outerD:
      "M -12.4 1.2 C -12.6 -5.4 -7.4 -10.6 0.4 -10.6 C 7.8 -10.6 12.6 -5.8 12.4 0.8 C 12.2 6.8 6.8 10.6 -0.8 10.5 C -7.8 10.4 -12.2 6.6 -12.4 1.2 Z",
    // Lower-left oblique cut-face crescent (~46% of silhouette) leaving the upper-right as a plump glossy red skin dome.
    fleshD:
      "M -10.8 1.8 C -10.2 -1.2 -7.4 -3.2 -3.2 -3.1 C 1.2 -3.0 5.6 -0.8 7.8 2.4 C 8.4 4.8 5.8 8.0 0.8 8.8 C -5.2 9.6 -11.2 6.2 -10.8 1.8 Z",
    // Twin shallow oblique seed locule pockets peeking out of the lower cut crescent.
    loculesD: [
      "M -8.6 2.4 C -8.0 0.1 -5.6 -1.2 -2.6 -1.0 C -1.6 0.8 -2.0 2.9 -3.2 4.6 C -6.0 5.2 -8.4 4.2 -8.6 2.4 Z",
      "M -0.4 4.6 C 1.4 2.4 3.4 1.2 5.4 1.8 C 6.2 3.8 4.8 6.2 1.8 7.1 C 0.0 7.4 -1.0 6.2 -0.4 4.6 Z",
    ],
    // Short oblique pale septum bridge between the two exposed locule pockets.
    septumD:
      "M -2.8 -1.4 C -1.2 -1.4 0.4 -0.6 1.8 0.6 C 0.6 2.6 -0.4 4.4 -1.4 7.0 C -2.8 6.8 -3.8 6.0 -4.2 4.6 C -3.2 2.4 -2.6 0.6 -2.8 -1.4 Z",
    // Three tiny pale-gold seeds visible inside the oblique cut-face pockets.
    seeds: [
      { cx: -5.8, cy: 1.4, rx: 1.25, ry: 0.72, angle: -20 },
      { cx: -4.8, cy: 3.4, rx: 1.18, ry: 0.68, angle: 18 },
      { cx: 2.6, cy: 4.5, rx: 1.26, ry: 0.72, angle: -28 },
    ],
    // Crisp wet highlight along the lower cut flesh rim.
    glossD: "M -8.0 5.6 C -6.0 7.0 -3.4 7.8 -1.0 7.8 M 3.8 0.4 C 5.4 1.4 6.4 2.6 6.8 3.8",
    // Broad curved specular sheen across the plump glossy cherry-tomato skin dome (upper-right).
    domeHighlightD: "M -2.2 -7.4 C 2.0 -8.2 6.8 -6.6 9.2 -3.4",
    // Roasted skin wrinkle arcs across the glossy dome when baked.
    wrinkleD:
      "M -5.4 -6.6 C -1.0 -7.6 3.6 -6.8 7.2 -4.6 M 2.6 -4.8 C 6.0 -3.4 8.6 -1.2 9.8 1.2",
    // Caramelized blister rim on the dome crest & upper edge when baked.
    roastEdgeD:
      "M -3.4 -10.2 C 2.8 -10.8 8.4 -8.6 11.2 -4.0 M 9.4 -6.4 C 10.6 -4.8 11.4 -2.8 11.6 -0.8",
  },
};

/**
 * Natural organic pair of 2 halved cherry tomatoes inside the 64x64 viewBox (safely inside
 * [6, 58]), spaced slightly apart so green pesto and white mozzarella peek cleanly between them.
 */
export const CHERRY_TOMATO_HALVES: readonly CherryTomatoHalfPlacement[] = [
  { id: "cut-primary", variant: "cutFace", cx: 22.8, cy: 25.4, scale: 0.96, angle: -18, tone: "front" },
  { id: "tilted-companion", variant: "tiltedHalf", cx: 41.8, cy: 39.6, scale: 0.92, angle: 24, tone: "back" },
];

/**
 * Bake-heat color & texture progression matching real oven-roasted cherry tomatoes:
 * - `raw`: bright ripe cherry-tomato red, plump full scale, fresh wet juice glints, smooth skin.
 * - `warming`: deeper red, gentle juice halo seeping out, faint skin-softening wrinkles.
 * - `roasted` (normal JUST bake): concentrated sweet-roasted ruby, slight shrinkage, clear skin
 *   wrinkle lines, heightened glossy glaze, and warm caramelized blistered rims.
 * - `charred` (overbaked): deeper dark-garnet shrunken halves with pronounced blister char.
 */
export const CHERRY_TOMATO_PALETTE: Readonly<Record<CherryTomatoBakeState, CherryTomatoPalette>> = {
  raw: {
    outline: { front: "#8f130d", back: "#80100b" },
    skin: { front: "#dc261b", back: "#cb2017" },
    flesh: { front: "#f2533e", back: "#e54633" },
    locule: "#a81a14",
    septum: "#f8a391",
    seed: "#fae6a9",
    seedOutline: "#c79a44",
    gloss: "#fff6f0",
    glossOpacity: 0.62,
    domeHighlightOpacity: 0.72,
    juiceHalo: "#c4291b",
    juiceHaloOpacity: 0.08,
    wrinkle: "#6f100b",
    wrinkleOpacity: 0,
    roastEdge: "#4e140c",
    roastEdgeOpacity: 0,
    contactShadow: "#35150c",
    contactShadowOpacity: 0.24,
    heatShrink: 1.0,
  },
  warming: {
    outline: { front: "#7f100b", back: "#720e09" },
    skin: { front: "#ca2017", back: "#b91b14" },
    flesh: { front: "#e2422f", back: "#d53827" },
    locule: "#941510",
    septum: "#f08f7c",
    seed: "#f5dc97",
    seedOutline: "#b98a38",
    gloss: "#fff2ea",
    glossOpacity: 0.72,
    domeHighlightOpacity: 0.78,
    juiceHalo: "#b82418",
    juiceHaloOpacity: 0.2,
    wrinkle: "#630e09",
    wrinkleOpacity: 0.3,
    roastEdge: "#56160d",
    roastEdgeOpacity: 0.28,
    contactShadow: "#2e120a",
    contactShadowOpacity: 0.28,
    heatShrink: 0.975,
  },
  roasted: {
    outline: { front: "#6b0d09", back: "#5f0b07" },
    skin: { front: "#b31913", back: "#a21510" },
    flesh: { front: "#cf3021", back: "#c1281b" },
    locule: "#7a0f0b",
    septum: "#e17866",
    seed: "#f0cf80",
    seedOutline: "#a6762c",
    gloss: "#fff0e5",
    glossOpacity: 0.86,
    domeHighlightOpacity: 0.88,
    juiceHalo: "#a61d14",
    juiceHaloOpacity: 0.34,
    wrinkle: "#520b07",
    wrinkleOpacity: 0.58,
    roastEdge: "#47110a",
    roastEdgeOpacity: 0.66,
    contactShadow: "#260d07",
    contactShadowOpacity: 0.32,
    heatShrink: 0.945,
  },
  charred: {
    outline: { front: "#4b0906", back: "#410705" },
    skin: { front: "#88130e", back: "#79100c" },
    flesh: { front: "#9f2218", back: "#911d14" },
    locule: "#580a07",
    septum: "#bd5d4e",
    seed: "#dfb567",
    seedOutline: "#865c20",
    gloss: "#f7dfd1",
    glossOpacity: 0.68,
    domeHighlightOpacity: 0.64,
    juiceHalo: "#7c150e",
    juiceHaloOpacity: 0.38,
    wrinkle: "#350705",
    wrinkleOpacity: 0.78,
    roastEdge: "#290a06",
    roastEdgeOpacity: 0.92,
    contactShadow: "#1d0905",
    contactShadowOpacity: 0.38,
    heatShrink: 0.905,
  },
};

export function cherryTomatoBakeState(bakeHeat = 0): CherryTomatoBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}
