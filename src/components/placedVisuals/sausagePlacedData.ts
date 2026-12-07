/**
 * Geometry and palette for placed sausage slices (Topping Visuals 2.0, Issue #824, Cycle 10 salsiccia /
 * Cycle 20 brazilian-calabresa).
 *
 * Pure data module so the drawing component exports only a React component; `SausagePlaced.test.tsx` pins
 * the four bake states, earthy smoked-sausage contrast against tomato sauce and pepperoni, and 64x64 viewBox bounds.
 */
export interface SausageSlicePlacement {
  readonly id: "back" | "front";
  /** Centre in the 64x64 viewBox. */
  readonly cx: number;
  readonly cy: number;
  /** Uniform scale applied to the canonical diagonal-cut medallion silhouette. */
  readonly scale: number;
  /** Rotation in degrees so the two slices have distinct organic orientation. */
  readonly angle: number;
  /** Surface palette tier: front slice is slightly brighter, back slice is a shade deeper for depth. */
  readonly tone: "front" | "back";
}

export interface SausageFatChunk {
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
  readonly angle: number;
  readonly kind: "ivory" | "warm";
}

export interface SausageSpiceSpeck {
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
}

export type SausageBakeState = "raw" | "warming" | "roasted" | "charred";

/**
 * Dough-relative glyph box diameter for placed, cut, RESULT, and reference views.
 * Two thick diagonal-cut smoked sausage medallions (~31–33 viewBox units each inside the 64x64 box)
 * yield individual slice diameters of ~13.0–13.9% of the pizza diameter, matching authentic Brazilian
 * calabresa and sliced Italian sausage rounds in harmony with bacon (27%), pepperoni (27.5%), and ham (28%).
 */
export const SAUSAGE_GLYPH_DIAMETER_RATIO = 0.27;

/** Full-circle deterministic rotation range so multiple sausage placements orient naturally rather than stamping. */
export const SAUSAGE_ROTATION_RANGE_DEGREES = 180;

/** Canonical local-space bounding radius (including lower thickness collar & stroke) for 64x64 viewBox checks. */
export const SAUSAGE_SLICE_LOCAL_RADIUS = 17.8;

/** Two naturally staggered diagonal-cut smoked sausage medallions balanced around the 64x64 centre. */
export const SAUSAGE_SLICES: readonly SausageSlicePlacement[] = [
  { id: "back", cx: 41.2, cy: 22.8, scale: 0.9, angle: 24, tone: "back" },
  { id: "front", cx: 22.8, cy: 40.6, scale: 0.98, angle: -17, tone: "front" },
];

/** Coarse, irregular pork-fat marbling chunks distributed organically across the sausage cut face. */
export const SAUSAGE_FAT_CHUNKS: readonly SausageFatChunk[] = [
  { cx: -6.8, cy: -3.6, rx: 2.35, ry: 1.55, angle: -22, kind: "ivory" },
  { cx: 1.6, cy: -5.4, rx: 1.9, ry: 1.25, angle: 18, kind: "warm" },
  { cx: 7.4, cy: -1.6, rx: 2.2, ry: 1.45, angle: 34, kind: "ivory" },
  { cx: -2.0, cy: 1.2, rx: 2.45, ry: 1.5, angle: -12, kind: "ivory" },
  { cx: 5.2, cy: 3.8, rx: 1.95, ry: 1.35, angle: -36, kind: "warm" },
  { cx: -8.2, cy: 3.2, rx: 1.75, ry: 1.2, angle: 28, kind: "warm" },
  { cx: -0.4, cy: 6.2, rx: 1.85, ry: 1.15, angle: 9, kind: "ivory" },
  { cx: 2.8, cy: -1.0, rx: 1.45, ry: 1.0, angle: -42, kind: "warm" },
];

/** Crushed black peppercorn, fennel, and coarse spice specks typical of calabresa / Italian sausage. */
export const SAUSAGE_SPICE_SPECKS: readonly SausageSpiceSpeck[] = [
  { cx: -3.8, cy: -6.6, r: 0.85 },
  { cx: 5.0, cy: -5.0, r: 0.75 },
  { cx: -10.2, cy: -0.4, r: 0.8 },
  { cx: 0.8, cy: -2.2, r: 0.9 },
  { cx: 9.4, cy: 1.4, r: 0.75 },
  { cx: -5.4, cy: 4.6, r: 0.85 },
  { cx: 2.6, cy: 6.4, r: 0.75 },
  { cx: -1.2, cy: -3.8, r: 0.7 },
  { cx: 7.2, cy: 4.8, r: 0.7 },
];

/**
 * Bake-driven earthy smoked-sausage palette.
 * Deliberately sits in savory smoked russet-brown (`#b45d44` -> `#9b4730`) with deep chestnut casing walls
 * so it stays clearly distinct from both bright red tomato sauce (`#c73b2e`) on cheese-less pizzas like
 * `brazilian-calabresa` and paprika-red cupped pepperoni (`#c63324` / `#b92b1d`) on `meat-lovers`.
 */
export const SAUSAGE_BAKE_PALETTE = {
  raw: {
    contactShadow: "#3d160e",
    contactShadowOpacity: 0.2,
    casingWall: { front: "#763322", back: "#672c1d" },
    casingOutline: { front: "#522014", back: "#461b11" },
    meat: { front: "#b55f45", back: "#a3523b" },
    roastShade: { front: "#8e402c", back: "#7d3725" },
    roastShadeOpacity: 0.16,
    fatIvory: "#f4dec7",
    fatWarm: "#e6c2a2",
    spice: "#582115",
    roastEdge: "#44180e",
    roastEdgeOpacity: 0,
    renderedGloss: "#ffe7cc",
    renderedGlossOpacity: 0.1,
    heatShrink: 1,
  },
  warming: {
    contactShadow: "#36120b",
    contactShadowOpacity: 0.22,
    casingWall: { front: "#682b1c", back: "#5a2417" },
    casingOutline: { front: "#471a10", back: "#3d160d" },
    meat: { front: "#ab543b", back: "#994832" },
    roastShade: { front: "#7f3422", back: "#6f2c1c" },
    roastShadeOpacity: 0.28,
    fatIvory: "#efd2b3",
    fatWarm: "#deb28c",
    spice: "#4d1b11",
    roastEdge: "#3a130a",
    roastEdgeOpacity: 0.34,
    renderedGloss: "#ffebd2",
    renderedGlossOpacity: 0.34,
    heatShrink: 0.985,
  },
  roasted: {
    contactShadow: "#2f0f09",
    contactShadowOpacity: 0.24,
    casingWall: { front: "#592215", back: "#4c1c11" },
    casingOutline: { front: "#3c150c", back: "#32110a" },
    meat: { front: "#9f4931", back: "#8e3e29" },
    roastShade: { front: "#712a1a", back: "#622416" },
    roastShadeOpacity: 0.42,
    fatIvory: "#e9c59d",
    fatWarm: "#d6a377",
    spice: "#40150d",
    roastEdge: "#2d0e07",
    roastEdgeOpacity: 0.68,
    renderedGloss: "#fff0d9",
    renderedGlossOpacity: 0.56,
    heatShrink: 0.97,
  },
  charred: {
    contactShadow: "#240b06",
    contactShadowOpacity: 0.26,
    casingWall: { front: "#3f170e", back: "#35130b" },
    casingOutline: { front: "#270d07", back: "#200a05" },
    meat: { front: "#7c3523", back: "#6d2d1d" },
    roastShade: { front: "#4f1c11", back: "#44170e" },
    roastShadeOpacity: 0.58,
    fatIvory: "#cfa278",
    fatWarm: "#b88459",
    spice: "#2b0d07",
    roastEdge: "#1c0804",
    roastEdgeOpacity: 0.9,
    renderedGloss: "#f5d7b3",
    renderedGlossOpacity: 0.34,
    heatShrink: 0.955,
  },
} as const;

export function sausageBakeState(bakeHeat = 0): SausageBakeState {
  if (bakeHeat < 0.42) return "raw";
  if (bakeHeat < 0.72) return "warming";
  if (bakeHeat < 1.55) return "roasted";
  return "charred";
}
