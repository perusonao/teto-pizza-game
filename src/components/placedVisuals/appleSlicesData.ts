/**
 * Geometry, rotation dispersion and bake-heat palette for the placed apple
 * (Topping Visuals 2.0, Issue #824 Cycle 53 apple-cinnamon-dessert).
 *
 * Replaces the selection icon (`apple-dessert`: one small red wedge with a vertical line and a seed, which read as a red shield or a guitar pick at the `s` size) on the pizza surface.
 * A dessert pizza carries thin-sliced apple: two crescent (half-moon) slices lying loosely over each other, each with a thin red skin band along the outer arc, pale
 * cream flesh, a few fine fibre lines and a small tan core notch on the inner edge (no seed). In the oven the flesh turns translucent gold, then caramel, with browned
 * spots, and charred the skin and the tips blacken.
 *
 * Scaled via `APPLE_GLYPH_DIAMETER_RATIO` (30% of the dough diameter in PREPARE, BAKE and RESULT and in every reference view -- two slices of about 4.5 cm across the arc on a 30 cm pizza),
 * dispersed over +/-180 degrees by `stablePieceRotation` (`APPLE_ROTATION_RANGE_DEGREES`), and bake-heat responsive (`raw` -> `warming` -> `roasted` -> `charred`).
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type AppleBakeState = "raw" | "warming" | "roasted" | "charred";
export type AppleSliceId = "back" | "front";

export const APPLE_GLYPH_DIAMETER_RATIO = 0.3;
export const APPLE_ROTATION_RANGE_DEGREES = 180;

export function appleBakeState(bakeHeat = 0): AppleBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

export const APPLE_SHRINK: Readonly<Record<AppleBakeState, number>> = {
  raw: 1,
  warming: 0.99,
  roasted: 0.95,
  charred: 0.91,
};

const R = 15;

/** The whole slice (skin band included): a half disc whose flat side is hollowed into a shallow crescent, in local coordinates around (0, 0). */
export const APPLE_OUTLINE_D = `M${-R} 2 A${R} ${R} 0 0 1 ${R} 2 Q0 ${-0.3 * R} ${-R} 2Z`;
/** The flesh: the same crescent inset from the outer arc so a thin skin band remains. */
export const APPLE_FLESH_D = `M${-R + 2.2} 2.2 A${R - 2.4} ${R - 2.4} 0 0 1 ${R - 2.2} 2.2 Q0 ${-0.3 * R + 1.6} ${-R + 2.2} 2.2Z`;
/** The small tan core notch on the inner edge (the cut-away core of the slice, no seed). */
export const APPLE_CORE_D = "M-2.6 -0.3 Q0 -2.2 2.6 -0.3 Q0 1.2 -2.6 -0.3Z";
/** Fine fibre lines running from the core toward the skin. */
export const APPLE_FIBRES: readonly string[] = [
  "M-1.6 -1.8 C-5 -5.4 -7.4 -8.4 -8.6 -11.2",
  "M0 -2.6 C0 -6.4 0 -9.4 0 -12",
  "M1.6 -1.8 C5 -5.4 7.4 -8.4 8.6 -11.2",
];
/** Browned spots from `roasted` on (local coordinates). */
export const APPLE_TOAST: readonly { readonly cx: number; readonly cy: number; readonly rx: number; readonly ry: number }[] = [
  { cx: -7.4, cy: -4.2, rx: 2.4, ry: 1.7 },
  { cx: 6.2, cy: -6.6, rx: 2.8, ry: 1.9 },
  { cx: 1.4, cy: -10, rx: 1.9, ry: 1.3 },
];

export interface AppleSlice {
  readonly id: AppleSliceId;
  readonly cx: number;
  readonly cy: number;
  readonly angle: number;
  readonly tone: "light" | "mid";
}

/** Two slices lying over each other; `front` is drawn last. Every point (rotated, R = 15) stays inside the 64x64 box. */
export const APPLE_SLICES: readonly AppleSlice[] = [
  { id: "back", cx: 23, cy: 27, angle: -24, tone: "mid" },
  { id: "front", cx: 41, cy: 38, angle: 152, tone: "light" },
];

export interface ApplePalette {
  readonly skin: string;
  readonly skinEdge: string;
  readonly flesh: Readonly<Record<"light" | "mid", string>>;
  readonly fibre: string;
  readonly core: string;
  readonly toast: string;
  readonly toastOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
}

export const APPLE_PALETTE: Readonly<Record<AppleBakeState, ApplePalette>> = {
  raw: { skin: "#d8433a", skinEdge: "#a82d2a", flesh: { light: "#fbf4d6", mid: "#f6ecc4" }, fibre: "#e3d6a2", core: "#d9c48a", toast: "#d9a553", toastOpacity: 0, contactShadow: "#3b2a14", contactShadowOpacity: 0.2 },
  warming: { skin: "#cf3b33", skinEdge: "#9d2926", flesh: { light: "#f8ecc2", mid: "#f2e3b0" }, fibre: "#dccb92", core: "#d2b97a", toast: "#d9a553", toastOpacity: 0, contactShadow: "#3b2a14", contactShadowOpacity: 0.2 },
  roasted: { skin: "#b9332c", skinEdge: "#8a2420", flesh: { light: "#f0d99a", mid: "#e9ce86" }, fibre: "#d2b46c", core: "#bf9a56", toast: "#c98a3c", toastOpacity: 0.55, contactShadow: "#3b2a14", contactShadowOpacity: 0.22 },
  charred: { skin: "#7f221e", skinEdge: "#561613", flesh: { light: "#dcb870", mid: "#d2a95f" }, fibre: "#b58a46", core: "#9c733a", toast: "#8f5a22", toastOpacity: 0.7, contactShadow: "#2a1b0b", contactShadowOpacity: 0.26 },
};
