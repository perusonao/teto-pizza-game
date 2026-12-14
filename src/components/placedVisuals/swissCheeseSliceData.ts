/**
 * Geometry, rotation dispersion and bake-heat palette for the placed Swiss cheese
 * (Topping Visuals 2.0, Issue #824 Cycle 59 cuban-pizza).
 *
 * Replaces the generic `.pizza-cheese` disc (a flat 20x20 px single-colour circle with a white ring, which read as a stray pale dot) on the pizza surface. Swiss (Emmental-style)
 * cheese goes on a Cuban pizza as a flat slice: from above that is a soft-cornered, slightly uneven pale-yellow square with a visible cut edge (thickness) and the cheese's
 * signature round "eyes" -- a few holes of different sizes through which the pizza underneath shows. No outline ring, no melt pool: the slice only softens, glosses and browns in the oven.
 *
 * Scaled via `SWISS_CHEESE_GLYPH_DIAMETER_RATIO` (30% of the dough diameter in PREPARE, BAKE and RESULT and in every reference view -- a ~9 cm slice per piece on a 30 cm pizza, two slices
 * on the Cuban pizza), dispersed over +/-180 degrees by `swissCheesePlacementRotation`, and bake-heat responsive (`raw` -> `warming` -> `roasted` -> `charred`).
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */
import { hashedRotation } from "./organicShapes";

export type SwissCheeseBakeState = "raw" | "warming" | "roasted" | "charred";

export const SWISS_CHEESE_GLYPH_DIAMETER_RATIO = 0.3;
export const SWISS_CHEESE_ROTATION_RANGE_DEGREES = 180;

export function swissCheesePlacementRotation(x: number, y: number): number {
  return hashedRotation(x, y, SWISS_CHEESE_ROTATION_RANGE_DEGREES, 0x5a15c4e1);
}

export function swissCheeseBakeState(bakeHeat = 0): SwissCheeseBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

/** The slice outline: a soft-cornered, slightly skewed square (cut by hand, never a perfect box). */
export const SWISS_SLICE_D =
  "M19 12.6 Q30 13.4 47.2 15.4 Q52.4 16 51.8 21 Q50.6 33 49 47 Q48.5 52.2 43.5 51.8 Q30 50.4 16 48.4 Q10.8 47.8 11.4 42.6 Q12.4 30 13.6 17 Q14 12.2 19 12.6 Z";

/** The same outline shifted toward the lower right: the visible cut edge / thickness of the slice. */
export const SWISS_EDGE_D =
  "M20.2 14.2 Q31 15 48.4 17 Q53.6 17.6 53 22.6 Q51.8 34.6 50.2 48.6 Q49.7 53.8 44.7 53.4 Q31.2 52 17.2 50 Q12 49.4 12.6 44.2 Q13.6 31.6 14.8 18.6 Q15.2 13.8 20.2 14.2 Z";

export interface SwissEye {
  readonly id: string;
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
}

/** The "eyes" (holes), largest first. All sit well inside the slice outline. */
export const SWISS_EYES: readonly SwissEye[] = [
  { id: "e1", cx: 26, cy: 26, rx: 5.2, ry: 4.7 },
  { id: "e2", cx: 37, cy: 38, rx: 6, ry: 5.2 },
  { id: "e3", cx: 41.5, cy: 23, rx: 3.4, ry: 3.1 },
  { id: "e4", cx: 22, cy: 41, rx: 3, ry: 2.8 },
  { id: "e5", cx: 45, cy: 43.5, rx: 2.3, ry: 2.1 },
  { id: "e6", cx: 31, cy: 19.5, rx: 1.8, ry: 1.6 },
];

/** A soft highlight along the top-left of the slice face. */
export const SWISS_HIGHLIGHT_D = "M17 18 Q18 15.6 22 15.8 Q34 16.6 44 18";

/** Golden blisters from `roasted` on: centre and radii, set where the slice is nearest the edges and the eyes (those brown first). */
export const SWISS_TOAST: readonly { readonly cx: number; readonly cy: number; readonly rx: number; readonly ry: number }[] = [
  { cx: 46.5, cy: 20.5, rx: 3.4, ry: 2.6 },
  { cx: 17, cy: 31, rx: 2.8, ry: 3.4 },
  { cx: 30, cy: 46.5, rx: 3.6, ry: 2.4 },
  { cx: 47, cy: 33, rx: 2.4, ry: 3 },
];

export interface SwissCheesePalette {
  readonly body: string;
  readonly edge: string;
  readonly rim: string;
  readonly rimOpacity: number;
  readonly eyeInner: string;
  readonly eyeInnerOpacity: number;
  readonly eyeLip: string;
  readonly eyeLipOpacity: number;
  readonly highlight: string;
  readonly highlightOpacity: number;
  readonly toast: string;
  readonly toastOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
}

export const SWISS_CHEESE_PALETTE: Readonly<Record<SwissCheeseBakeState, SwissCheesePalette>> = {
  raw: { body: "#f6e7a8", edge: "#d9c070", rim: "#c8ac5a", rimOpacity: 0.55, eyeInner: "#5a3d1a", eyeInnerOpacity: 0.38, eyeLip: "#fff6cf", eyeLipOpacity: 0.7, highlight: "#fffbe6", highlightOpacity: 0.8, toast: "#dba94f", toastOpacity: 0, contactShadow: "#33281a", contactShadowOpacity: 0.22 },
  warming: { body: "#f5e29a", edge: "#d6b862", rim: "#c4a24f", rimOpacity: 0.55, eyeInner: "#5a3d1a", eyeInnerOpacity: 0.4, eyeLip: "#fff2bd", eyeLipOpacity: 0.75, highlight: "#fff9d6", highlightOpacity: 0.85, toast: "#dba94f", toastOpacity: 0, contactShadow: "#33281a", contactShadowOpacity: 0.22 },
  roasted: { body: "#efd488", edge: "#c99a45", rim: "#b98a3a", rimOpacity: 0.6, eyeInner: "#4a3014", eyeInnerOpacity: 0.45, eyeLip: "#f9e4a0", eyeLipOpacity: 0.65, highlight: "#fff1bd", highlightOpacity: 0.7, toast: "#c98a32", toastOpacity: 0.55, contactShadow: "#33281a", contactShadowOpacity: 0.24 },
  charred: { body: "#dcb46a", edge: "#a97430", rim: "#8f6024", rimOpacity: 0.65, eyeInner: "#33200c", eyeInnerOpacity: 0.5, eyeLip: "#e8c985", eyeLipOpacity: 0.55, highlight: "#ecd08e", highlightOpacity: 0.5, toast: "#7a4a16", toastOpacity: 0.7, contactShadow: "#261b0c", contactShadowOpacity: 0.28 },
};
