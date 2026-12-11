/**
 * Geometry, rotation dispersion and bake-heat palette for the placed cream cheese
 * (Topping Visuals 2.0, Issue #824 Cycle 25 spinach-artichoke-pizza).
 *
 * Replaces the selection icon (`CreamCheeseBlock`: a block whose lower half is wrapped in grey foil) on the pizza surface. Cream cheese is not put on a pizza in its wrapper:
 * it goes on as soft ivory dollops that sag, spread and pick up a few golden spots in the oven. The drawing is three overlapping dollops, each with a swirled peak,
 * a faint shaded underside and a wet highlight, and no foil, no hard outline and no floor-shadow oval.
 *
 * Scaled via `CREAM_CHEESE_GLYPH_DIAMETER_RATIO` (24% of the dough diameter in PREPARE, BAKE and RESULT and in every reference view; the wrapper's bake melt-scale then spreads it
 * to roughly the mozzarella's size once baked), dispersed over +/-180 degrees by `creamCheesePlacementRotation`, and bake-heat responsive
 * (`raw` -> `warming` -> `roasted` -> `charred`).
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */
import { blobPath, hashedRotation } from "./organicShapes";

export type CreamCheeseBakeState = "raw" | "warming" | "roasted" | "charred";

export const CREAM_CHEESE_GLYPH_DIAMETER_RATIO = 0.24;
export const CREAM_CHEESE_ROTATION_RANGE_DEGREES = 180;

export function creamCheesePlacementRotation(x: number, y: number): number {
  return hashedRotation(x, y, CREAM_CHEESE_ROTATION_RANGE_DEGREES, 0x2b7e1516);
}

export function creamCheeseBakeState(bakeHeat = 0): CreamCheeseBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

export interface CreamCheeseDollop {
  readonly id: string;
  readonly bodyD: string;
  /** Slightly offset, lower-right copy of the body that reads as the dollop's shaded underside. */
  readonly shadeD: string;
  /** The swirled peak left by the spoon. */
  readonly peakD: string;
  /** A wet highlight arc on the upper-left shoulder. */
  readonly highlightD: string;
  /** A golden spot used from `roasted` on (centre + radii). */
  readonly toast: { readonly cx: number; readonly cy: number; readonly rx: number; readonly ry: number };
}

function dollop(id: string, cx: number, cy: number, rx: number, ry: number, phase: number): CreamCheeseDollop {
  return {
    id,
    bodyD: blobPath(cx, cy, rx, ry, phase),
    shadeD: blobPath(cx + 1.3, cy + 1.7, rx * 0.97, ry * 0.95, phase),
    peakD: `M${cx - 4.2} ${cy + 2.4} C${cx - 5} ${cy - 4.8} ${cx + 3.6} ${cy - 6.6} ${cx + 3.8} ${cy - 1.4} C${cx + 3.9} ${cy + 1.6} ${cx - 0.6} ${cy + 1.7} ${cx - 0.8} ${cy - 1.2}`,
    highlightD: `M${cx - rx * 0.62} ${cy - ry * 0.1} C${cx - rx * 0.6} ${cy - ry * 0.62} ${cx - rx * 0.12} ${cy - ry * 0.84} ${cx + rx * 0.3} ${cy - ry * 0.78}`,
    toast: { cx: cx + rx * 0.28, cy: cy + ry * 0.2, rx: rx * 0.3, ry: ry * 0.24 },
  };
}

/** Back to front: the two small dollops tuck behind the large one. */
export const CREAM_CHEESE_DOLLOPS: readonly CreamCheeseDollop[] = [
  dollop("rear-right", 46.5, 26, 11.5, 9.6, 1.9),
  dollop("front-low", 42.5, 46.5, 11.5, 9.4, 3.1),
  dollop("main", 28.5, 35.5, 16.5, 13.4, 0.4),
];

export interface CreamCheesePalette {
  readonly body: string;
  readonly shade: string;
  readonly peak: string;
  readonly highlight: string;
  readonly highlightOpacity: number;
  readonly toast: string;
  readonly toastOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
  readonly rim: string;
  readonly rimOpacity: number;
}

export const CREAM_CHEESE_PALETTE: Readonly<Record<CreamCheeseBakeState, CreamCheesePalette>> = {
  raw: { body: "#fbf6e6", shade: "#e6dcc0", peak: "#fffdf3", highlight: "#ffffff", highlightOpacity: 0.9, toast: "#e9c987", toastOpacity: 0, contactShadow: "#3b2a14", contactShadowOpacity: 0.2, rim: "#cfc29c", rimOpacity: 0.55 },
  warming: { body: "#f8f0d8", shade: "#e3d4aa", peak: "#fffae6", highlight: "#fffdf0", highlightOpacity: 0.95, toast: "#e9c987", toastOpacity: 0, contactShadow: "#3b2a14", contactShadowOpacity: 0.2, rim: "#cdb98a", rimOpacity: 0.5 },
  roasted: { body: "#f4e6c0", shade: "#dcc38a", peak: "#fbefcc", highlight: "#fff8df", highlightOpacity: 0.85, toast: "#d9a553", toastOpacity: 0.55, contactShadow: "#3b2a14", contactShadowOpacity: 0.22, rim: "#c8a866", rimOpacity: 0.5 },
  charred: { body: "#e8cf98", shade: "#c9a35e", peak: "#efd9a6", highlight: "#f8e8bb", highlightOpacity: 0.6, toast: "#a8692a", toastOpacity: 0.7, contactShadow: "#2a1b0b", contactShadowOpacity: 0.26, rim: "#a8803f", rimOpacity: 0.55 },
};
