/**
 * Geometry and bake-heat palette for placed ham slices (Topping Visuals 2.0, Issue #824, Cycle 12 hawaiian).
 *
 * Three varied thin knife-cut ham pieces arranged in a natural triangular cluster (a quarter-fan loin
 * slice with a thin fat-cap arc, a rectangular pizzeria cut slice, and a smaller angled square cut piece)
 * with savory warm-rose cured pork tones, subtle meat grain, and bake-driven caramelized corner browning —
 * replacing the cartoon bone-in meat chunk emoji (🍖) on the pizza surface while leaving selection art untouched.
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type HamBakeState = "raw" | "warming" | "roasted" | "charred";
export type HamSliceTone = "back" | "mid" | "front";
export type HamSliceVariant = "fan" | "rect" | "square";

export interface HamSliceGeometry {
  readonly outerD: string;
  readonly fatCapD: string | null;
  readonly foldShadeD: string;
  readonly grainD: string;
  readonly marblingD: string;
  readonly roastEdgeD: string;
}

export interface HamSlicePlacement {
  readonly id: string;
  readonly variant: HamSliceVariant;
  /** Centre in the 64x64 viewBox. */
  readonly cx: number;
  readonly cy: number;
  /** Uniform scale applied to the local geometry. */
  readonly scale: number;
  /** Rotation in degrees for an organic scattered cluster. */
  readonly angle: number;
  /** Depth/lighting tier across the 3-piece cluster. */
  readonly tone: HamSliceTone;
}

export interface HamPalette {
  readonly outline: Readonly<Record<HamSliceTone, string>>;
  readonly meat: Readonly<Record<HamSliceTone, string>>;
  readonly meatShade: Readonly<Record<HamSliceTone, string>>;
  readonly fatCap: Readonly<Record<HamSliceTone, string>>;
  readonly grain: string;
  readonly marbling: string;
  readonly roastEdge: string;
  readonly roastEdgeOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
  readonly heatShrink: number;
}

/**
 * Dough-relative glyph box diameter across PREPARE, CUT, RESULT, and reference views.
 * With 3 varied thin knife-cut ham pieces spanning ~22–28 viewBox units each inside the 64x64 box,
 * each individual piece covers ~9.5–12.2% of pizza diameter (~2.8–3.7 cm on a 30 cm Hawaiian pizza),
 * matching real cut pizza ham on Hawaiian while keeping crisp separation across 2 placements.
 */
export const HAM_GLYPH_DIAMETER_RATIO = 0.28;

/**
 * Three distinct flat, thin knife-cut ham shapes (no plump/bean-like ovals):
 * - `fan`: quarter-cut round loin ham slice (curved outer fat-cap rim + two crisp knife-cut edges)
 * - `rect`: classic pizzeria thin rectangular/trapezoidal cut ham slice with slight heat ripple
 * - `square`: smaller diced/cut square ham piece with crisp flat cut corners
 */
export const HAM_SLICE_GEOMETRIES: Readonly<Record<HamSliceVariant, HamSliceGeometry>> = {
  fan: {
    outerD:
      "M -11.5 -10.8 C -3.2 -13.6 7.4 -10.4 13.0 -2.6 C 14.2 -0.8 14.0 1.4 12.2 2.8 L -5.6 11.4 C -7.4 12.2 -9.4 11.2 -10.0 9.4 L -13.2 -7.4 C -13.5 -9.0 -12.8 -10.3 -11.5 -10.8 Z",
    fatCapD:
      "M -11.3 -10.5 C -3.2 -13.2 7.1 -10.1 12.6 -2.5 L 10.7 -1.2 C 5.8 -7.8 -3.0 -10.6 -10.3 -8.3 Z",
    foldShadeD:
      "M -9.8 6.8 L 10.6 -1.4 L 12.2 2.6 L -5.6 11.2 C -7.3 12.0 -9.2 11.0 -9.8 9.2 Z",
    grainD:
      "M -8.6 -4.6 C -3.2 -6.2 2.6 -4.8 7.2 -1.6 M -8.0 0.2 C -3.0 -1.2 2.0 -0.2 6.0 2.0 M -7.2 4.8 C -3.2 3.8 0.4 4.2 3.6 5.6",
    marblingD:
      "M -6.2 -6.8 C -2.6 -8.0 1.8 -7.2 5.4 -4.8 M -4.2 2.4 C -1.4 1.6 1.6 2.2 4.0 3.6",
    roastEdgeD:
      "M -11.4 -10.6 C -3.2 -13.4 7.3 -10.2 12.9 -2.5 M 13.3 0.2 C 13.4 1.6 12.6 2.5 10.6 3.5 M -5.6 11.4 C -7.4 12.2 -9.4 11.2 -10.0 9.4",
  },
  rect: {
    outerD:
      "M -12.8 -7.0 L 10.8 -9.2 C 12.2 -9.3 13.2 -8.2 13.1 -6.8 L 11.6 6.8 C 11.4 8.2 10.2 9.1 8.8 9.0 L -11.4 7.6 C -12.8 7.5 -13.7 6.3 -13.6 4.9 L -14.0 -5.4 C -14.0 -6.3 -13.5 -6.9 -12.8 -7.0 Z",
    fatCapD:
      "M -12.8 -6.8 L 10.7 -9.0 C 11.9 -9.1 12.8 -8.2 12.8 -7.0 L 12.6 -5.4 L -13.7 -3.4 L -13.8 -5.4 C -13.8 -6.2 -13.4 -6.7 -12.8 -6.8 Z",
    foldShadeD:
      "M -13.4 3.4 C -5.0 4.4 3.6 2.8 11.8 4.4 L 11.5 6.8 C 11.3 8.1 10.1 9.0 8.8 8.9 L -11.3 7.5 C -12.7 7.4 -13.6 6.2 -13.5 4.8 Z",
    grainD:
      "M -10.2 -1.2 C -3.8 -2.2 3.2 -1.8 9.2 -2.6 M -9.8 2.8 C -3.4 2.0 3.0 2.6 8.6 1.8",
    marblingD:
      "M -8.6 -3.8 C -4.2 -4.6 1.0 -4.4 5.4 -5.2 M -5.4 5.2 C -1.2 4.8 3.2 5.2 6.8 4.8",
    roastEdgeD:
      "M -12.8 -7.0 L -6.0 -7.6 M 6.4 -8.8 L 10.8 -9.2 C 12.2 -9.3 13.2 -8.2 13.1 -6.8 L 12.8 -3.4 M 11.8 4.6 L 11.6 6.8 C 11.4 8.2 10.2 9.1 8.8 9.0 L 4.6 8.7 M -11.4 7.6 C -12.8 7.5 -13.7 6.3 -13.6 4.9",
  },
  square: {
    outerD:
      "M -8.8 -7.8 L 7.6 -9.0 C 8.9 -9.1 9.8 -8.1 9.8 -6.8 L 9.2 7.2 C 9.1 8.5 8.0 9.4 6.7 9.3 L -8.2 8.2 C -9.5 8.1 -10.3 7.0 -10.2 5.7 L -10.0 -6.4 C -10.0 -7.2 -9.5 -7.7 -8.8 -7.8 Z",
    fatCapD: null,
    foldShadeD:
      "M -10.0 3.8 C -3.6 5.0 2.8 3.8 9.2 4.8 L 9.1 7.2 C 9.0 8.4 7.9 9.3 6.7 9.2 L -8.2 8.1 C -9.4 8.0 -10.2 7.0 -10.1 5.7 Z",
    grainD:
      "M -7.0 -2.6 C -2.0 -3.2 2.4 -2.8 6.8 -3.4 M -6.8 1.8 C -2.2 1.4 2.4 2.0 6.4 1.4",
    marblingD:
      "M -5.4 -5.2 C -1.8 -5.8 2.0 -5.4 5.2 -6.0 M -3.2 4.6 C 0.2 4.2 3.2 4.6 5.4 4.2",
    roastEdgeD:
      "M 4.4 -8.8 L 7.6 -9.0 C 8.9 -9.1 9.8 -8.1 9.8 -6.8 L 9.6 -3.0 M 9.3 4.4 L 9.2 7.2 C 9.1 8.5 8.0 9.4 6.7 9.3 L 3.4 9.0 M -8.2 8.2 C -9.5 8.1 -10.3 7.0 -10.2 5.7",
  },
};

/**
 * Natural triangular cluster of 3 cut ham slices inside the 64x64 viewBox (bounds safely within [4, 60]).
 * Triangular grouping prevents adjacent ham placements from lining up in a row.
 */
export const HAM_SLICES: readonly HamSlicePlacement[] = [
  { id: "upper", variant: "rect", cx: 36.5, cy: 19.5, scale: 0.92, angle: 18, tone: "back" },
  { id: "left", variant: "fan", cx: 21.5, cy: 38.5, scale: 0.98, angle: -24, tone: "mid" },
  { id: "right", variant: "square", cx: 45.2, cy: 41.8, scale: 0.92, angle: 31, tone: "front" },
];

/**
 * Savory cured-ham rose palette per bake state.
 * Warm natural ham rose (not pastel candy pink) with off-white fat trim and caramelized mahogany-brown
 * baked corners, staying distinct from bright tomato sauce (`#c73b2e`), deep paprika pepperoni (`#c63324`),
 * golden pineapple (`#f9d84a`), and creamy mozzarella.
 */
export const HAM_PALETTE: Readonly<Record<HamBakeState, HamPalette>> = {
  raw: {
    outline: { front: "#93484c", mid: "#884045", back: "#7d393e" },
    meat: { front: "#e99698", mid: "#e0898d", back: "#d47c81" },
    meatShade: { front: "#d07278", mid: "#c5676d", back: "#b95c63" },
    fatCap: { front: "#f8e4d7", mid: "#f2dad0", back: "#e9cfc4" },
    grain: "#bd5d65",
    marbling: "#f7cccb",
    roastEdge: "#8a3622",
    roastEdgeOpacity: 0,
    contactShadow: "#5c1f24",
    contactShadowOpacity: 0.2,
    heatShrink: 1,
  },
  warming: {
    outline: { front: "#843c40", mid: "#793539", back: "#6f2f33" },
    meat: { front: "#e48a8d", mid: "#da7d81", back: "#ce7176" },
    meatShade: { front: "#c7666c", mid: "#bc5b62", back: "#b05158" },
    fatCap: { front: "#f4d8c3", mid: "#ecceb8", back: "#e2c2aa" },
    grain: "#ad4e56",
    marbling: "#f2beba",
    roastEdge: "#85311d",
    roastEdgeOpacity: 0.48,
    contactShadow: "#521a1f",
    contactShadowOpacity: 0.24,
    heatShrink: 0.985,
  },
  roasted: {
    outline: { front: "#723033", mid: "#672a2d", back: "#5e2528" },
    meat: { front: "#df8185", mid: "#d4757a", back: "#c8686e" },
    meatShade: { front: "#be5b62", mid: "#b25158", back: "#a6474e" },
    fatCap: { front: "#efcba9", mid: "#e5be9a", back: "#dab08b" },
    grain: "#9b4048",
    marbling: "#edb3ae",
    roastEdge: "#6e2213",
    roastEdgeOpacity: 0.85,
    contactShadow: "#451318",
    contactShadowOpacity: 0.28,
    heatShrink: 0.97,
  },
  charred: {
    outline: { front: "#4c1c1e", mid: "#43181a", back: "#3c1517" },
    meat: { front: "#bf6368", mid: "#b2585d", back: "#a54e53" },
    meatShade: { front: "#943d44", mid: "#88363d", back: "#7c3037" },
    fatCap: { front: "#cfa078", mid: "#c2926a", back: "#b5855e" },
    grain: "#762a30",
    marbling: "#d6948e",
    roastEdge: "#380f08",
    roastEdgeOpacity: 0.94,
    contactShadow: "#310c10",
    contactShadowOpacity: 0.34,
    heatShrink: 0.945,
  },
};

/** Map continuous bakeHeat (0 = raw, 1 = ideal target centre, 2 = burnt) to discrete roast tiers. */
export function hamBakeState(bakeHeat = 0): HamBakeState {
  if (bakeHeat < 0.42) return "raw";
  if (bakeHeat < 0.72) return "warming";
  if (bakeHeat < 1.55) return "roasted";
  return "charred";
}
