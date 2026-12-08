/**
 * Geometry, rotation dispersion, and bake-heat melt palette for placed fontina cheese
 * (Topping Visuals 2.0, Issue #824 Cycle 23 quattro-formaggi).
 *
 * Replaces the 22x20px glossy orange sphere + white border ring (which read as an egg yolk / marble)
 * with:
 * - Raw / warming: two overlapping hand-cut irregular trapezoidal/angular-soft slices of supple
 *   golden-butter Fontina Val d'Aosta with delicate beveled edges and subtle pin-dimples.
 * - Melted / charred: a deeply scalloped, rimless molten butter-gold cheese pool (harmonizing with
 *   CheesePoolCanvas mozzarella) with luminous creamy domes, glossy butterfat sheen, and soft
 *   organic golden-amber oven-toasted mottles matching authentic Quattro Formaggi.
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type FontinaBakeState = "raw" | "warming" | "melted" | "charred";

export interface FontinaSlicePlacement {
  readonly id: "back" | "front";
  readonly outerD: string;
  readonly innerD: string;
  readonly bevelD: string;
  readonly highlightD: string;
  readonly pinEyes: readonly { readonly cx: number; readonly cy: number; readonly rx: number; readonly ry: number; readonly angle: number }[];
  readonly tone: "back" | "front";
}

export interface FontinaBlister {
  readonly haloD: string;
  readonly coreCx: number;
  readonly coreCy: number;
  readonly coreRx: number;
  readonly coreRy: number;
  readonly angle: number;
}

/**
 * Placed glyph box width as a fraction of dough diameter across PREPARE, CUT, RESULT, and references.
 * Raw = 24.0% of dough diameter; during BAKE/RESULT, `.pizza-cheese`'s `--bake-melt-scale` (up to 1.16)
 * naturally expands the molten pool to ~27.8%, matching mozzarella's `l`-class presence (~28.4%) on
 * Quattro Formaggi while staying cleanly above `m`-class gorgonzola (~25.5%).
 */
export const FONTINA_GLYPH_DIAMETER_RATIO = 0.24;

/** Full-circle (+/-180 deg) deterministic rotation dispersion so placed pairs never read as twin stamps. */
export const FONTINA_ROTATION_RANGE_DEGREES = 180;

/**
 * Deterministic placement angle in [-FONTINA_ROTATION_RANGE_DEGREES, +FONTINA_ROTATION_RANGE_DEGREES].
 * Splitmix-style avalanche ensures Quattro Formaggi's diametrically opposite (35, 28) and (65, 72)
 * land at distinct organic angles (-36.3 deg vs -110.1 deg, 73.9 deg separation).
 */
export function fontinaPlacementRotation(x: number, y: number): number {
  const xi = Math.round(x * 100);
  const yi = Math.round(y * 100);
  let h = (Math.imul(xi, 0x9e3779b1) ^ Math.imul(yi, 0x85ebca77) ^ 0x666f6e74) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return ((h / 0xffffffff) * 2 - 1) * FONTINA_ROTATION_RANGE_DEGREES;
}

/**
 * Two overlapping hand-cut angular-soft Fontina cheese wedges/slabs kept inside [7, 57].
 * Gently faceted knife-cut edges (not smooth oval chips/crackers) read unmistakably as cut semi-soft cheese.
 */
export const FONTINA_RAW_SLICES: readonly FontinaSlicePlacement[] = [
  {
    id: "back",
    // Upper-right supple cut wedge slab
    outerD:
      "M 21.8 14.8 L 35.6 11.4 L 50.2 15.6 L 54.6 25.4 L 49.4 37.8 L 35.2 40.6 L 21.4 34.4 L 18.8 22.8 Z",
    innerD:
      "M 24.0 16.8 L 35.4 14.0 L 47.6 17.6 L 51.2 25.4 L 46.8 35.4 L 35.2 37.8 L 24.0 32.6 L 21.8 23.2 Z",
    bevelD: "M 21.4 34.4 L 35.2 40.6 L 49.4 37.8 L 46.8 35.4 L 35.2 37.8 L 24.0 32.6 Z",
    highlightD: "M 25.6 17.4 L 35.4 15.0 L 45.8 18.0",
    pinEyes: [{ cx: 42.6, cy: 24.2, rx: 1.35, ry: 1.0, angle: 18 }],
    tone: "back",
  },
  {
    id: "front",
    // Lower-left overlapping irregular hand-cut Fontina cheese slab
    outerD:
      "M 10.6 28.4 L 24.2 22.6 L 40.6 25.8 L 46.4 36.2 L 41.2 49.2 L 24.6 52.2 L 11.2 45.8 L 8.8 35.4 Z",
    innerD:
      "M 13.2 29.8 L 24.6 25.0 L 38.2 27.8 L 43.2 36.4 L 38.8 46.8 L 24.8 49.2 L 13.8 43.8 L 11.8 35.6 Z",
    bevelD: "M 11.2 45.8 L 24.6 52.2 L 41.2 49.2 L 38.8 46.8 L 24.8 49.2 L 13.8 43.8 Z",
    highlightD: "M 15.2 30.2 L 24.8 26.2 L 36.0 28.4",
    pinEyes: [
      { cx: 21.4, cy: 36.4, rx: 1.4, ry: 1.05, angle: -22 },
      { cx: 32.8, cy: 41.6, rx: 1.1, ry: 0.85, angle: 14 },
    ],
    tone: "front",
  },
];

/**
 * Deeply scalloped, rimless molten golden-butter Fontina pool (coordinates within [4, 60]).
 * Shares the fluid, multi-lobed melted-cheese language of CheesePoolCanvas mozzarella with
 * soft organic toasted-amber oven mottles (never a circular rimmed pancake or dark polka dots).
 */
export const FONTINA_MELT_POOL = {
  // Asymmetric flowing molten cheese puddle (sweeping upper lobe, organic waist, elongated lower tongue)
  outerD:
    "M 11.8 25.6 C 10.0 17.6 17.6 10.0 27.4 9.8 C 35.0 9.6 40.8 14.0 47.2 15.8 C 54.4 17.8 58.0 25.2 54.6 32.8 C 52.0 38.6 45.0 40.4 41.2 45.6 C 36.8 51.6 28.4 55.6 20.6 52.4 C 13.6 49.4 7.8 42.6 8.2 34.4 C 8.4 30.2 12.6 29.0 11.8 25.6 Z",
  // Main velvety melted butter-gold body
  bodyD:
    "M 15.0 26.2 C 13.6 19.6 19.8 13.4 28.0 13.2 C 34.4 13.0 39.6 16.8 45.2 18.4 C 51.0 20.0 54.0 26.2 51.2 32.4 C 49.0 37.2 43.0 38.8 39.6 43.4 C 35.8 48.4 28.8 51.8 22.2 49.0 C 16.4 46.6 11.6 40.8 12.0 34.0 C 12.2 30.4 15.8 29.2 15.0 26.2 Z",
  // Soft luminous melted-butter interior ridge following the asymmetric flow
  creamCenterD:
    "M 19.8 27.6 C 19.2 21.8 24.4 17.6 31.2 18.0 C 37.6 18.4 44.8 20.6 46.4 26.4 C 47.8 31.4 42.2 35.8 37.8 40.2 C 33.4 44.6 26.4 46.6 21.4 43.2 C 16.8 40.0 16.4 33.2 19.8 27.6 Z",
  sheenArcs: [
    "M 21.4 21.4 C 25.6 18.4 31.4 18.2 36.6 20.0",
    "M 44.4 24.6 C 46.4 28.0 45.0 32.4 41.8 35.4",
    "M 20.6 40.4 C 24.6 43.6 30.2 44.2 34.6 41.4",
  ] as readonly string[],
  // Three asymmetric painterly golden-amber toasted mottles of varied sizes
  blisters: [
    {
      haloD: "M 22.4 21.4 C 25.8 19.4 31.2 20.4 32.0 23.6 C 32.8 26.4 28.6 28.2 24.8 27.0 C 21.6 26.0 20.2 22.8 22.4 21.4 Z",
      coreCx: 26.8,
      coreCy: 23.6,
      coreRx: 2.1,
      coreRy: 1.25,
      angle: -14,
    },
    {
      haloD: "M 42.0 25.2 C 44.6 24.0 48.2 25.4 48.4 28.0 C 48.6 30.2 45.4 31.2 42.8 30.0 C 40.8 29.0 40.2 26.0 42.0 25.2 Z",
      coreCx: 45.0,
      coreCy: 27.6,
      coreRx: 1.65,
      coreRy: 1.0,
      angle: 22,
    },
    {
      haloD: "M 21.8 38.6 C 24.8 37.0 29.4 37.8 29.8 40.8 C 30.2 43.2 26.6 44.6 23.4 43.4 C 20.8 42.4 19.8 39.8 21.8 38.6 Z",
      coreCx: 25.4,
      coreCy: 40.8,
      coreRx: 1.85,
      coreRy: 1.1,
      angle: 14,
    },
  ] as readonly FontinaBlister[],
} as const;

/**
 * Four-stage Alpine golden-butter Fontina palette.
 * Sits in rich, appetizing butter-gold (`#f6d064` -> `#f3c44d`) with painterly honey-amber oven
 * mottles so it looks unmistakably like melted Alpine Fontina cheese — distinct from white mozzarella,
 * blue-veined ivory gorgonzola, pale-ivory shaved parmigiano, and the pale yellow-green olive-oil base,
 * with zero egg-yolk/marble/cookie artifacts.
 */
export const FONTINA_BAKE_PALETTE = {
  raw: {
    contactShadow: "#6b4917",
    contactShadowOpacity: 0.19,
    paste: { front: "#f6d064", back: "#eac050" },
    innerPaste: { front: "#fbe08b", back: "#f2cc68" },
    bevel: { front: "#dfad38", back: "#d19e2c" },
    outline: "#c8962e",
    outlineWidth: 0.72,
    outlineOpacity: 0.58,
    pinEye: "#d6a436",
    pinEyeOpacity: 0.48,
    highlight: "#fff4c7",
    highlightOpacity: 0.74,
    meltApron: "#f6d374",
    meltApronOpacity: 0,
    meltBody: "#f3c44d",
    meltCenter: "#fce292",
    blisterFill: "#d68728",
    blisterCore: "#b05f15",
    blisterOpacity: 0,
  },
  warming: {
    contactShadow: "#634112",
    contactShadowOpacity: 0.17,
    paste: { front: "#f5cb59", back: "#e8bb47" },
    innerPaste: { front: "#fadd82", back: "#f1c860" },
    bevel: { front: "#dca832", back: "#ce9928" },
    outline: "#c9952a",
    outlineWidth: 0.58,
    outlineOpacity: 0.42,
    pinEye: "#d49f30",
    pinEyeOpacity: 0.24,
    highlight: "#fff5cc",
    highlightOpacity: 0.78,
    meltApron: "#f7d475",
    meltApronOpacity: 0.52,
    meltBody: "#f3c34b",
    meltCenter: "#fce290",
    blisterFill: "#d98c2e",
    blisterCore: "#b56418",
    blisterOpacity: 0.24,
  },
  melted: {
    contactShadow: "#5c390f",
    contactShadowOpacity: 0.14,
    paste: { front: "#f3c44d", back: "#e5b33d" },
    innerPaste: { front: "#fbde80", back: "#f0c457" },
    bevel: { front: "#d69e28", back: "#c79020" },
    outline: "#c78e24",
    outlineWidth: 0,
    outlineOpacity: 0,
    pinEye: "#c89024",
    pinEyeOpacity: 0,
    highlight: "#fff7d4",
    highlightOpacity: 0.74,
    meltApron: "#f7d577",
    meltApronOpacity: 0.62,
    meltBody: "#f3c249",
    meltCenter: "#fce18d",
    blisterFill: "#d48224",
    blisterCore: "#ac5912",
    blisterOpacity: 0.62,
  },
  charred: {
    contactShadow: "#3d2108",
    contactShadowOpacity: 0.22,
    paste: { front: "#cc912f", back: "#ba7f22" },
    innerPaste: { front: "#d9a242", back: "#c78e30" },
    bevel: { front: "#9e6618", back: "#8d5812" },
    outline: "#7f4812",
    outlineWidth: 0,
    outlineOpacity: 0,
    pinEye: "#8a5216",
    pinEyeOpacity: 0,
    highlight: "#f5dca0",
    highlightOpacity: 0.36,
    meltApron: "#c68b2c",
    meltApronOpacity: 0.72,
    meltBody: "#ba7e24",
    meltCenter: "#cfa044",
    blisterFill: "#8a4112",
    blisterCore: "#572408",
    blisterOpacity: 0.9,
  },
} as const;

export function fontinaBakeState(bakeHeat = 0): FontinaBakeState {
  if (bakeHeat < 0.42) return "raw";
  if (bakeHeat < 0.72) return "warming";
  if (bakeHeat < 1.55) return "melted";
  return "charred";
}
