/**
 * Geometry, rotation dispersion, and bake-heat palette for placed fresh tomato slices
 * (Topping Visuals 2.0, Issue #824 Cycle 24 pesto-caprese).
 *
 * Replaces the small fixed-pixel selection icon (`TomatoSlice`, 32x32 viewBox with yellow-orange
 * citrus-like chambers) on the pizza surface with two generous, organically overlapping thick-cut
 * vine/heirloom tomato slices:
 * - `roundPrimary`: a large plump organic round cross-section slice with deep crimson skin rim,
 *   juicy ripe red pericarp wall, 4 asymmetrical dark ruby-garnet translucent jelly seed locules,
 *   soft rosy-red central placenta & radial septa, delicate pale cream-gold seeds, and wet glints.
 * - `halfMoonCompanion`: a generous thick-cut half-moon slice tucked organically beneath the main
 *   slice (echoing real sliced caprese tomatoes on pesto), showing its curved crimson skin arc,
 *   fresh cut chord, 3 fan-arranged ruby seed chambers, seeds, and glistening moisture highlights.
 *
 * Scaled via `FRESH_TOMATO_GLYPH_DIAMETER_RATIO` (32% of dough diameter across PREPARE, BAKE/CUT,
 * RESULT, and reference views, so each individual tomato slice spans ~18% of dough diameter —
 * ~5.5 cm on a 30 cm pizza, clearly larger and multi-chambered vs. `cherry-tomato`'s ~9% twin-locule
 * halves), dispersed across +/-180 degrees with deterministic coordinate hashing, and bake-heat
 * responsive (`raw` -> `warming` -> `roasted` -> `charred`).
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type FreshTomatoBakeState = "raw" | "warming" | "roasted" | "charred";
export type FreshTomatoTone = "front" | "back";
export type FreshTomatoVariant = "roundPrimary" | "halfMoonCompanion";

export interface FreshTomatoSeed {
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
  readonly angle: number;
}

export interface FreshTomatoSliceGeometry {
  readonly outerD: string;
  readonly fleshD: string;
  readonly loculesD: readonly string[];
  readonly coreD: string;
  readonly coreHighlightD: string;
  readonly seeds: readonly FreshTomatoSeed[];
  readonly glossD: string;
  readonly wrinkleD: string;
  readonly roastEdgeD: string;
}

export interface FreshTomatoSlicePlacement {
  readonly id: string;
  readonly variant: FreshTomatoVariant;
  /** Centre in the 64x64 viewBox. */
  readonly cx: number;
  readonly cy: number;
  /** Uniform scale applied to the local geometry. */
  readonly scale: number;
  /** Rotation in degrees inside the cluster. */
  readonly angle: number;
  /** Depth/lighting tier across the overlapping 2-slice pair. */
  readonly tone: FreshTomatoTone;
}

export interface FreshTomatoPalette {
  readonly outline: Readonly<Record<FreshTomatoTone, string>>;
  readonly skin: Readonly<Record<FreshTomatoTone, string>>;
  readonly flesh: Readonly<Record<FreshTomatoTone, string>>;
  readonly locule: Readonly<Record<FreshTomatoTone, string>>;
  readonly core: Readonly<Record<FreshTomatoTone, string>>;
  readonly coreHighlight: string;
  readonly coreHighlightOpacity: number;
  /** The wet, lighter jelly around each seed. */
  readonly gel: string;
  readonly gelOpacity: number;
  readonly seed: string;
  readonly seedOutline: string;
  readonly gloss: string;
  readonly glossOpacity: number;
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
 * Placed glyph box width as a fraction of dough diameter across PREPARE, CUT, RESULT, and references.
 * At 32.0% (Cycle 27: enlarged from 29%), the overlapping 2-slice cluster spans ~26% of the dough visually and each thick-cut
 * slice spans ~18% (~5.5 cm on a 30 cm pizza), harmonizing with mozzarella (~28.4%) and basil
 * (~26–29.5%) on pesto-caprese while clearly differentiating from halved cherry tomatoes (~9%).
 */
export const FRESH_TOMATO_GLYPH_DIAMETER_RATIO = 0.32;

/** Full-circle (+/-180 deg) deterministic rotation dispersion for placed fresh-tomato clusters. */
export const FRESH_TOMATO_ROTATION_RANGE_DEGREES = 180;

/**
 * Deterministic placement angle in [-FRESH_TOMATO_ROTATION_RANGE_DEGREES, +FRESH_TOMATO_ROTATION_RANGE_DEGREES].
 * Uses a splitmix-style avalanche on both coordinates so adjacent or symmetric slots (such as
 * pesto-caprese's (76, 63), (58, 79), and (38, 79)) orient naturally without stamp alignment.
 */
export function freshTomatoPlacementRotation(x: number, y: number): number {
  const xi = Math.round(x * 100);
  const yi = Math.round(y * 100);
  let h = (Math.imul(xi, 0x9e3779b1) ^ Math.imul(yi, 0x85ebca77) ^ 0x51a3c9e1) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return ((h / 0xffffffff) * 2 - 1) * FRESH_TOMATO_ROTATION_RANGE_DEGREES;
}

/**
 * Organic sliced vine/heirloom tomato geometries centered at (0, 0):
 * - `roundPrimary`: broad slightly-irregular round slice (~36.4 x 34.4 units) with 4 natural
 *   multi-chamber dark ruby jelly locules, soft rosy central placenta & radial septa, and 10 seeds.
 * - `halfMoonCompanion`: plump thick-cut half-moon slice (~34.0 x 19.6 units) with curved crimson
 *   outer skin arc, slightly bowed cut chord, 3 fan-arranged ruby seed pockets, and 7 seeds.
 */
export const FRESH_TOMATO_GEOMETRIES: Readonly<Record<FreshTomatoVariant, FreshTomatoSliceGeometry>> = {
  roundPrimary: {
    // Organic slightly lobed heirloom/vine tomato slice silhouette (~36.4 x 34.4 units).
    outerD:
      "M -18.2 -1.0 C -17.9 -10.8 -10.4 -17.2 -0.6 -17.1 C 8.8 -17.0 17.6 -11.2 18.2 -1.2 C 18.7 8.4 11.4 17.2 0.8 17.3 C -9.6 17.4 -18.5 9.2 -18.2 -1.0 Z",
    // Juicy crimson-red pericarp wall inset smoothly inside the thin dark-red skin rim.
    fleshD:
      "M -15.9 -0.8 C -15.6 -9.3 -9.0 -14.9 -0.5 -14.8 C 7.7 -14.7 15.3 -9.6 15.9 -1.0 C 16.3 7.3 9.9 14.9 0.7 15.0 C -8.3 15.1 -16.2 7.9 -15.9 -0.8 Z",
    // Four uneven jelly seed cavities -- different sizes and shapes, so the cut never reads as a spoked wheel.
    loculesD: [
      // Upper-left chamber
      "M -11.8 -3.4 C -12.4 -8.8 -8.0 -12.4 -3.4 -11.8 C -0.8 -11.2 -1.4 -8.0 -3.2 -6.4 C -5.4 -4.6 -4.8 -2.4 -7.6 -1.6 C -9.8 -1.0 -11.6 -1.6 -11.8 -3.4 Z",
      // Upper-right chamber (kidney-shaped)
      "M 1.8 -11.0 C 6.2 -13.2 12.0 -8.8 12.6 -4.0 C 13.0 -0.6 9.8 0.4 7.6 -1.8 C 6.0 -3.8 3.4 -3.6 2.0 -5.8 C 0.4 -7.8 -0.2 -10.0 1.8 -11.0 Z",
      // Lower-right chamber
      "M 11.6 3.2 C 12.6 7.6 8.4 12.4 3.8 11.9 C 1.2 11.6 1.8 8.6 3.6 7.0 C 5.8 5.4 5.4 3.4 7.8 2.6 C 9.6 2.0 11.3 1.8 11.6 3.2 Z",
      // Lower-left chamber (the broadest)
      "M -2.0 11.8 C -7.4 13.2 -12.8 7.8 -12.4 2.4 C -12.0 -0.2 -9.0 0.4 -6.6 2.0 C -4.6 3.4 -2.2 3.0 -0.8 5.2 C 0.8 7.8 0.4 11.2 -2.0 11.8 Z",
    ],
    // Small irregular pale placenta in the middle; the pericarp between the cavities forms the dividing walls.
    coreD:
      "M -3.6 -3.4 C -1.8 -5.8 -0.6 -4.2 1.0 -4.0 C 3.2 -3.8 4.4 -2.4 5.4 -0.4 C 5.0 1.6 3.8 2.6 3.4 4.4 C 1.6 5.4 0.6 3.4 -1.0 3.0 C -3.0 2.4 -4.6 2.0 -4.8 0.0 C -4.4 -1.4 -4.8 -2.2 -3.6 -3.4 Z",
    // Subtle translucent juicy center placenta sheen.
    coreHighlightD:
      "M -3.2 -1.8 C -1.2 -3.4 1.8 -3.2 3.2 -1.2 C 4.0 0.6 2.8 2.8 0.4 3.2 C -2.2 3.5 -4.2 0.8 -3.2 -1.8 Z",
    // Ten delicate pale golden-cream teardrop seeds nestled naturally inside the 4 dark ruby locules.
    seeds: [
      { cx: -7.8, cy: -6.8, rx: 1.45, ry: 0.82, angle: -38 },
      { cx: -4.4, cy: -8.6, rx: 1.35, ry: 0.76, angle: -66 },
      { cx: -9.2, cy: -3.8, rx: 1.32, ry: 0.75, angle: -12 },
      { cx: 5.2, cy: -8.2, rx: 1.42, ry: 0.8, angle: 44 },
      { cx: 8.6, cy: -5.4, rx: 1.45, ry: 0.82, angle: 26 },
      { cx: 8.2, cy: 5.6, rx: 1.42, ry: 0.8, angle: -34 },
      { cx: 4.8, cy: 8.6, rx: 1.35, ry: 0.76, angle: -62 },
      { cx: -5.2, cy: 8.4, rx: 1.4, ry: 0.78, angle: 56 },
      { cx: -8.6, cy: 5.4, rx: 1.45, ry: 0.82, angle: 28 },
      { cx: -9.4, cy: 2.6, rx: 1.28, ry: 0.72, angle: 6 },
    ],
    // Crisp broken wet specular highlights on the juicy flesh rim and glistening ruby jelly.
    glossD:
      "M -12.6 -8.8 C -10.2 -11.4 -6.8 -13.2 -3.2 -13.6 M 7.8 -11.8 C 10.6 -10.2 12.8 -7.8 14.0 -4.8 M -10.8 9.2 C -8.6 11.4 -5.8 12.8 -2.8 13.4 M 6.2 6.8 C 7.6 5.6 8.6 4.0 9.0 2.4",
    // Subtle oven-softened skin wrinkle creases appearing during BAKE -> RESULT.
    wrinkleD:
      "M -16.0 -5.2 C -15.0 -8.8 -12.8 -11.8 -9.6 -13.8 M 11.2 -12.4 C 14.0 -9.8 15.8 -6.4 16.2 -2.4 M -13.6 10.4 C -10.8 13.2 -7.2 14.8 -3.0 15.2",
    // Delicate caramelized / lightly blistered skin rim accents during BAKE -> RESULT.
    roastEdgeD:
      "M -17.6 -4.6 C -16.0 -11.2 -10.2 -16.2 -2.2 -17.0 M 9.4 -14.8 C 14.8 -11.6 18.0 -6.4 18.2 0.6 M -12.2 13.4 C -7.4 16.4 -1.6 17.6 4.4 17.0",
  },
  halfMoonCompanion: {
    // Plump thick-cut half-moon fresh tomato slice (~34.0 x 19.6 units): slightly bowed cut chord on top, rich rounded skin arc below.
    outerD:
      "M -17.0 -5.6 C -6.4 -7.4 6.6 -7.2 17.0 -5.2 C 17.2 3.8 10.2 12.6 -0.2 12.6 C -10.6 12.6 -17.2 3.6 -17.0 -5.6 Z",
    // Juicy red pericarp wall leaving a crisp outer crimson skin rim along the curved arc.
    fleshD:
      "M -14.9 -4.8 C -5.8 -6.4 5.8 -6.2 14.9 -4.5 C 14.6 3.0 8.6 10.4 -0.2 10.4 C -9.0 10.4 -14.8 2.8 -14.9 -4.8 Z",
    // Three fan-arranged dark ruby-garnet translucent seed chambers across the half-moon interior.
    loculesD: [
      // Left pocket
      "M -12.6 -2.6 C -11.8 2.8 -8.2 7.2 -3.6 8.2 C -2.8 4.8 -3.6 1.2 -5.4 -1.8 C -8.0 -2.8 -10.4 -3.0 -12.6 -2.6 Z",
      // Center pocket
      "M -3.4 -3.2 C -0.8 -3.8 1.8 -3.8 4.2 -3.0 C 4.4 1.6 3.6 5.6 1.8 8.4 C -0.4 8.8 -2.2 8.6 -3.2 8.0 C -3.8 4.6 -4.0 0.8 -3.4 -3.2 Z",
      // Right pocket
      "M 5.6 -1.6 C 8.2 -2.6 10.6 -2.8 12.6 -2.4 C 11.8 3.0 8.2 7.2 3.8 8.2 C 3.2 4.8 4.0 1.4 5.6 -1.6 Z",
    ],
    // Soft rosy fleshy core ridge along the cut chord branching down into the two dividing ribs.
    coreD:
      "M -12.8 -4.4 C -4.6 -5.8 4.6 -5.6 12.8 -4.2 C 12.6 -3.0 10.2 -2.4 7.0 -2.2 C 4.8 -0.6 3.8 3.2 4.0 8.2 C 3.0 8.6 2.0 8.6 1.4 8.2 C 2.4 4.2 2.4 0.4 1.2 -2.6 C -0.6 -2.8 -2.2 -2.8 -3.8 -2.4 C -2.8 0.8 -2.6 4.4 -2.2 8.2 C -3.0 8.6 -4.0 8.5 -4.8 8.0 C -4.8 3.4 -5.8 -0.4 -7.4 -2.2 C -10.4 -2.4 -12.6 -3.2 -12.8 -4.4 Z",
    // Soft wet core highlight near the cut chord.
    coreHighlightD:
      "M -6.2 -4.0 C -2.0 -4.8 2.4 -4.8 6.4 -3.8 C 5.8 -2.8 2.2 -2.4 -0.4 -2.4 C -3.2 -2.4 -5.8 -3.0 -6.2 -4.0 Z",
    // Seven delicate pale-gold seeds nestled inside the 3 fan chambers.
    seeds: [
      { cx: -9.0, cy: 1.0, rx: 1.38, ry: 0.78, angle: 34 },
      { cx: -6.4, cy: 4.4, rx: 1.32, ry: 0.74, angle: 56 },
      { cx: -0.8, cy: 1.8, rx: 1.4, ry: 0.78, angle: -8 },
      { cx: 1.0, cy: 5.2, rx: 1.36, ry: 0.76, angle: 12 },
      { cx: -1.6, cy: 5.6, rx: 1.28, ry: 0.72, angle: -24 },
      { cx: 7.4, cy: 3.8, rx: 1.35, ry: 0.76, angle: -52 },
      { cx: 9.2, cy: 0.6, rx: 1.38, ry: 0.78, angle: -28 },
    ],
    // Wet juice specular glints along the curved pericarp flesh and glistening ruby seed pockets.
    glossD:
      "M -12.0 4.6 C -9.6 7.4 -6.4 9.0 -2.8 9.6 M 4.4 9.0 C 7.6 8.0 10.4 6.2 12.2 3.8 M -10.4 -4.2 C -6.8 -5.0 -3.2 -5.2 0.4 -5.2",
    // Oven-softened curved skin crinkle lines when baked.
    wrinkleD:
      "M -14.8 0.8 C -13.6 4.8 -10.6 8.2 -6.6 9.8 M 6.8 9.8 C 10.8 8.2 13.8 4.8 14.8 0.8",
    // Delicate roasted rim browning along the curved skin edge.
    roastEdgeD:
      "M -16.6 -1.6 C -15.6 5.6 -9.8 12.0 -1.2 12.5 M 4.8 12.0 C 11.4 10.2 16.0 4.8 16.8 -2.2",
  },
};

/**
 * Natural overlapping 2-slice cluster inside the 64x64 viewBox (safely inside [5, 59]):
 * the plump half-moon slice rests softly underneath on the lower-right while the broad organic
 * round vine-tomato slice overlaps on the upper-left, evoking generous hand-sliced caprese tomatoes.
 */
export const FRESH_TOMATO_SLICES: readonly FreshTomatoSlicePlacement[] = [
  { id: "half-moon-companion", variant: "halfMoonCompanion", cx: 40.6, cy: 38.4, scale: 1.0, angle: 30, tone: "back" },
  { id: "round-primary", variant: "roundPrimary", cx: 24.8, cy: 26.8, scale: 1.0, angle: -18, tone: "front" },
];

/**
 * Bake-heat color & texture progression matching real fresh vs. oven-baked caprese tomato slices:
 * - `raw`: bright ripe vine-tomato crimson, rich red pericarp flesh, dark ruby translucent seed
 *   chambers, crisp wet specular glints, smooth taut skin.
 * - `warming`: slightly deeper red, soft warm ruby juice halo seeping onto pesto/mozzarella,
 *   early faint skin-rim crinkles.
 * - `roasted` (normal JUST bake): luscious concentrated ruby-crimson, slight moisture shrinkage,
 *   heightened wet-roast glaze, clear skin wrinkles, and delicate caramelized rim accents —
 *   stays vividly red even beneath PizzaStage's CSS roast filter.
 * - `charred` (overbaked): deeper dark-garnet shrunken slices with pronounced blistered char arcs.
 */
export const FRESH_TOMATO_PALETTE: Readonly<Record<FreshTomatoBakeState, FreshTomatoPalette>> = {
  raw: {
    outline: { front: "#780f0a", back: "#6b0d08" },
    skin: { front: "#cc1e16", back: "#b81912" },
    flesh: { front: "#ea3b29", back: "#d93222" },
    locule: { front: "#991311", back: "#87100e" },
    core: { front: "#f27e6c", back: "#e36e5d" },
    coreHighlight: "#ffd2c7",
    coreHighlightOpacity: 0.42,
    gel: "#f4694a",
    gelOpacity: 0.62,
    seed: "#fae5a5",
    seedOutline: "#bd8b34",
    gloss: "#fff5ef",
    glossOpacity: 0.68,
    juiceHalo: "#bf2318",
    juiceHaloOpacity: 0.1,
    wrinkle: "#610c08",
    wrinkleOpacity: 0,
    roastEdge: "#45110a",
    roastEdgeOpacity: 0,
    contactShadow: "#2b1209",
    contactShadowOpacity: 0.25,
    heatShrink: 1.0,
  },
  warming: {
    outline: { front: "#6b0d08", back: "#5e0b07" },
    skin: { front: "#bd1a13", back: "#aa1610" },
    flesh: { front: "#dc3121", back: "#cb291b" },
    locule: { front: "#88100d", back: "#780d0b" },
    core: { front: "#e86e5c", back: "#d8604f" },
    coreHighlight: "#ffc6b8",
    coreHighlightOpacity: 0.36,
    gel: "#e6583b",
    gelOpacity: 0.58,
    seed: "#f5dc95",
    seedOutline: "#ae7c2b",
    gloss: "#fff2ea",
    glossOpacity: 0.78,
    juiceHalo: "#b31e14",
    juiceHaloOpacity: 0.22,
    wrinkle: "#550a07",
    wrinkleOpacity: 0.28,
    roastEdge: "#4c120a",
    roastEdgeOpacity: 0.25,
    contactShadow: "#260f08",
    contactShadowOpacity: 0.28,
    heatShrink: 0.975,
  },
  roasted: {
    outline: { front: "#590a07", back: "#4e0805" },
    skin: { front: "#aa1510", back: "#97120d" },
    flesh: { front: "#cc2619", back: "#ba2014" },
    locule: { front: "#720c0a", back: "#630a08" },
    core: { front: "#db5f4d", back: "#ca5342" },
    coreHighlight: "#ffb9a8",
    coreHighlightOpacity: 0.3,
    gel: "#d4482e",
    gelOpacity: 0.54,
    seed: "#f0ce7e",
    seedOutline: "#9c6d23",
    gloss: "#fff0e6",
    glossOpacity: 0.9,
    juiceHalo: "#9e1911",
    juiceHaloOpacity: 0.34,
    wrinkle: "#460805",
    wrinkleOpacity: 0.58,
    roastEdge: "#3d0d07",
    roastEdgeOpacity: 0.62,
    contactShadow: "#200b06",
    contactShadowOpacity: 0.33,
    heatShrink: 0.945,
  },
  charred: {
    outline: { front: "#3e0704", back: "#350603" },
    skin: { front: "#81100c", back: "#720d09" },
    flesh: { front: "#9b1d14", back: "#8b1810" },
    locule: { front: "#510806", back: "#450705" },
    core: { front: "#b44b3d", back: "#a44134" },
    coreHighlight: "#e59d8e",
    coreHighlightOpacity: 0.22,
    gel: "#a53320",
    gelOpacity: 0.46,
    seed: "#dfb262",
    seedOutline: "#7d541a",
    gloss: "#f5dcd0",
    glossOpacity: 0.68,
    juiceHalo: "#73120c",
    juiceHaloOpacity: 0.38,
    wrinkle: "#2d0504",
    wrinkleOpacity: 0.8,
    roastEdge: "#230704",
    roastEdgeOpacity: 0.9,
    contactShadow: "#170704",
    contactShadowOpacity: 0.38,
    heatShrink: 0.905,
  },
};

export function freshTomatoBakeState(bakeHeat = 0): FreshTomatoBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}
