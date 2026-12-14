/**
 * Geometry, rotation range and bake-heat palette for placed walnuts (くるみ)
 * (Topping Visuals 2.0, Issue #824 Cycle 52 pesto-noci-pizza).
 *
 * Replaces the selection icon (`WalnutGlyph`, `walnut-kernel`: one fat kernel with a heavy dark outline plus a
 * floating second piece, a fixed 0 degrees, no bake states of its own) on the pizza surface with a loose pinch of
 * hand-broken walnut pieces, as they are sprinkled on a pizza: one half kernel (two lobes and a centre groove), one
 * broken quarter and one small chunk, each with a thin papery skin edge, pale cut flesh, a few folded wrinkles and
 * a close contact shadow (no detached floor-shadow oval).
 *
 * Scaled via `WALNUT_GLYPH_DIAMETER_RATIO` (28% of the dough diameter in every view; on a 30 cm pizza one viewBox
 * unit is 1.31 mm, so the half kernel spans ~3.1 x 2.4 cm, the quarter ~1.8 cm and the chunk ~1.2 cm), dispersed
 * over +/-180 degrees by `stablePieceRotation` (PizzaStage / references) and bake-heat responsive
 * (`raw` -> `warming` -> `roasted` -> `charred`): pale cream-tan kernels toast to golden, then deep walnut brown,
 * then scorched.
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type WalnutBakeState = "raw" | "warming" | "roasted" | "charred";
export type WalnutPieceVariant = "half" | "quarter" | "chunk";

export interface WalnutPieceGeometry {
  /** Outer contour centred near (0, 0). */
  readonly outerD: string;
  /** Pale sheen on the upper lobe. */
  readonly highlightD: string;
  /** Centre groove and folded wrinkles (stroked, no fill). */
  readonly foldsD: string;
  /** Toasted rim along the lower edge, shown from `warming` onward. */
  readonly toastD: string;
  /** Approximate unscaled major-axis length in viewBox units (for the proportion tests). */
  readonly majorAxisUnits: number;
}

export interface WalnutPiecePlacement {
  readonly id: string;
  readonly variant: WalnutPieceVariant;
  readonly cx: number;
  readonly cy: number;
  readonly scale: number;
  readonly angle: number;
}

export interface WalnutPalette {
  readonly flesh: string;
  readonly skin: string;
  readonly fold: string;
  readonly foldOpacity: number;
  readonly highlight: string;
  readonly highlightOpacity: number;
  readonly toast: string;
  readonly toastOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
  readonly heatShrink: number;
}

/** Placed glyph box width as a fraction of the dough diameter (PREPARE, BAKE, RESULT and every reference view). */
export const WALNUT_GLYPH_DIAMETER_RATIO = 0.28;

/** Full-circle (+/-180 deg) deterministic rotation dispersion for placed walnut pinches. */
export const WALNUT_ROTATION_RANGE_DEGREES = 180;

/** Maps continuous `bakeHeat` (0 = raw, 1 = ideal target centre, 2 = burnt) to the walnut's visual state. */
export function walnutBakeState(bakeHeat = 0): WalnutBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

export const WALNUT_PIECE_GEOMETRIES: Readonly<Record<WalnutPieceVariant, WalnutPieceGeometry>> = {
  // A half kernel: two plump lobes, a centre groove, a notch at the stem end.
  half: {
    outerD:
      "M -11.5 0.5 C -12.5 -5 -8 -9 -4 -8.4 C -2.5 -9.6 0.6 -9.4 1.8 -8.2 C 5.5 -9.4 10.8 -6.6 11.4 -1.8 C 12.6 1.4 11 6 7.4 7.6 C 5.4 9.2 2.2 9 0.6 8 C -1.6 9.2 -5.6 9 -7 6.8 C -10.6 6.2 -12.2 3.2 -11.5 0.5 Z",
    highlightD: "M -9.2 -1 C -9.6 -4.6 -6.6 -7 -3.8 -6.6 C -2 -7.4 -0.6 -7 0 -6 C -1.6 -3.6 -5.4 -2.4 -9.2 -1 Z",
    foldsD:
      "M 0.6 -8.4 C -0.8 -4 1.2 -1 0 3.4 C -0.6 5.5 0.4 7 0.6 8 M -7.2 -3.8 C -4.2 -3 -3.6 -0.4 -6 2.2 M 6.6 -4.6 C 3.8 -2.6 4.4 0.4 7 2.4 M -3.4 4.6 C -1.8 3.2 -0.6 3.8 -0.2 5.2",
    toastD: "M -10.6 3.6 C -8.6 7.4 -3 8.6 0.6 7.4 C 3.6 8.6 7.6 6.8 9.8 3.4",
    majorAxisUnits: 24,
  },
  // A broken quarter: one lobe with a straight-ish torn edge.
  quarter: {
    outerD:
      "M -7 1 C -7.6 -3.4 -3.6 -5.6 -0.4 -4.6 C 2.8 -5.8 6.6 -3.4 6.8 0.4 C 7.4 3.2 4.2 5.2 1.4 4.8 C -1.2 5.6 -4.6 5.2 -6 3.4 C -6.8 2.8 -7 1.8 -7 1 Z",
    highlightD: "M -5.4 -0.6 C -5.4 -2.8 -3.2 -3.8 -0.8 -3.4 C 0.4 -3.8 1.6 -3.4 2.2 -2.6 C 0.2 -1.2 -2.6 -0.8 -5.4 -0.6 Z",
    foldsD: "M -0.2 -4.4 C -1.6 -1 0.6 1.6 -0.6 4.6 M -4.4 -1.8 C -3 -1 -2.8 0.6 -4 1.8",
    toastD: "M -5.8 2.8 C -3.6 5 1 5.4 3.6 4.4 C 5 4 6 3.2 6.4 2.2",
    majorAxisUnits: 14,
  },
  // A small chunk: a crumbled lump.
  chunk: {
    outerD:
      "M -4.6 0.4 C -4.8 -2.6 -1.6 -3.8 1 -3.2 C 3.6 -3.4 4.8 -0.8 4.4 1.4 C 4.2 3.4 1.6 3.8 -0.4 3.4 C -2.6 3.8 -4.4 2.6 -4.6 0.4 Z",
    highlightD: "M -3.4 -0.4 C -3.2 -1.8 -1.4 -2.6 0.4 -2.2 C 1.4 -2.4 2.2 -1.8 2.4 -1.2 C 0.4 -0.6 -1.6 -0.4 -3.4 -0.4 Z",
    foldsD: "M 0.4 -3 C -0.6 -0.8 0.8 1 0 3.4",
    toastD: "M -3.6 2 C -2 3.6 1.4 3.8 3.4 2.6",
    majorAxisUnits: 9.4,
  },
};

/** A loose pinch, hand-broken: one half, one quarter, one chunk, all inside the 64x64 box. */
export const WALNUT_PIECE_PLACEMENTS: readonly WalnutPiecePlacement[] = [
  { id: "half", variant: "half", cx: 25, cy: 25, scale: 1, angle: -18 },
  { id: "quarter", variant: "quarter", cx: 44, cy: 43, scale: 1, angle: 24 },
  { id: "chunk", variant: "chunk", cx: 17, cy: 47, scale: 1, angle: -52 },
];

export const WALNUT_PALETTE: Readonly<Record<WalnutBakeState, WalnutPalette>> = {
  // Raw: pale cream-tan flesh, a thin papery brown skin edge.
  raw: {
    flesh: "#dcc08f",
    skin: "#8d6a3a",
    fold: "#9c7742",
    foldOpacity: 0.7,
    highlight: "#f1e1bd",
    highlightOpacity: 0.6,
    toast: "#b07a38",
    toastOpacity: 0,
    contactShadow: "#2a1a0c",
    contactShadowOpacity: 0.3,
    heatShrink: 1,
  },
  // Warmed: the flesh deepens to light honey, a first toasted rim.
  warming: {
    flesh: "#d2ab72",
    skin: "#835f31",
    fold: "#92692f",
    foldOpacity: 0.74,
    highlight: "#ecd5a4",
    highlightOpacity: 0.5,
    toast: "#b27631",
    toastOpacity: 0.45,
    contactShadow: "#2a190b",
    contactShadowOpacity: 0.32,
    heatShrink: 0.985,
  },
  // Roasted at the ideal bake: golden-brown toasted walnut with a darker rim.
  roasted: {
    flesh: "#b9854a",
    skin: "#6c4724",
    fold: "#7b5025",
    foldOpacity: 0.78,
    highlight: "#d9b478",
    highlightOpacity: 0.4,
    toast: "#8a5420",
    toastOpacity: 0.7,
    contactShadow: "#26150a",
    contactShadowOpacity: 0.35,
    heatShrink: 0.96,
  },
  // Over-baked: deep brown, scorched rim, shrunken pieces.
  charred: {
    flesh: "#6e4a28",
    skin: "#35200f",
    fold: "#3f2711",
    foldOpacity: 0.85,
    highlight: "#8d6a3f",
    highlightOpacity: 0.22,
    toast: "#24140a",
    toastOpacity: 0.85,
    contactShadow: "#1a0e06",
    contactShadowOpacity: 0.38,
    heatShrink: 0.925,
  },
};
