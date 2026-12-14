/**
 * Geometry, rotation dispersion and bake-heat palette for the placed burrata
 * (Topping Visuals 2.0, Issue #824 Cycle 51 pesto-burrata-pizza).
 *
 * Replaces the selection icon (`BurrataTornBall`: a whole ball standing upright, with a dark brown outline and a floor-shadow oval) on the pizza surface. A burrata that
 * is put on a pizza is torn open and laid flat: a soft ivory shell that has slumped into a low round pouch, and the creamy stracciatella from the inside spilling out of the
 * tear onto the sauce. Seen from above that is one pale round body with a ragged opening, a slightly yellower cream pool running out of it to one side, a few shredded
 * strands, and (once baked) a few golden spots -- no outline, no floor-shadow oval and no knotted top.
 *
 * Scaled via `BURRATA_GLYPH_DIAMETER_RATIO` (28% of the dough diameter in PREPARE, BAKE and RESULT and in every reference view -- one torn ~8 cm ball per piece on a 30 cm pizza),
 * dispersed over +/-180 degrees by `burrataPlacementRotation`, and bake-heat responsive (`raw` -> `warming` -> `roasted` -> `charred`).
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */
import { blobPath, hashedRotation } from "./organicShapes";

export type BurrataBakeState = "raw" | "warming" | "roasted" | "charred";

export const BURRATA_GLYPH_DIAMETER_RATIO = 0.28;
export const BURRATA_ROTATION_RANGE_DEGREES = 180;

export function burrataPlacementRotation(x: number, y: number): number {
  return hashedRotation(x, y, BURRATA_ROTATION_RANGE_DEGREES, 0x51b0a77a);
}

export function burrataBakeState(bakeHeat = 0): BurrataBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

/** The slumped shell: a wobbling round pouch, a little wider than tall. */
export const BURRATA_SHELL_D = blobPath(27, 29, 18.5, 16.5, 0.7, 0.07);
/** A slightly offset, lower-right copy of the shell used as its soft contact shadow on the sauce. */
export const BURRATA_SHADOW_D = blobPath(28.4, 30.8, 18.5, 16.5, 0.7, 0.07);
/** The cream that has run out of the tear toward the lower right, wider and flatter than the shell and tucked partly under it. */
export const BURRATA_POOL_D = blobPath(40, 41, 16.5, 12, 2.3, 0.12);
/** The ragged tear in the shell (a jagged hand-torn opening, deliberately not a round yolk-like disc, with a pale cream so it is never mistaken for an egg yolk). */
export const BURRATA_TEAR_D = "M20 24.4 L22.6 19.8 L26.2 21.6 L29.4 17.8 L33.2 21.4 L37.6 22.6 L36.2 27 L39.6 30.4 L34.6 33.2 L30 31.6 L25.8 35 L23 30.6 L19.2 29.4 Z";
/** Shredded stracciatella strands lying across the tear and over its lip, each a short soft stroke. */
export const BURRATA_STRANDS: readonly string[] = [
  "M24.4 26 C28 23.4 32 24.6 35.2 22.8",
  "M26.6 31 C31 28.6 36 30.4 40.6 34.4 C44.2 37.6 47.4 38.2 50.4 41.4",
  "M33.4 28 C38 29.2 42.6 33.2 44.6 38.8 C45.8 42 48.6 44.4 52 45.2",
  "M30 33.6 C33 36.4 37 38 39.4 42.4",
];
/** The folded, slightly translucent skin of the shell: two short creases on its far side. */
export const BURRATA_CREASES: readonly string[] = [
  "M13.2 31 C12.4 35.4 14.6 39.4 18.4 41.6",
  "M21.4 12.4 C25.6 10.8 30.6 11 34.4 13.2",
];
/** A wet highlight arc on the upper-left shoulder of the shell. */
export const BURRATA_HIGHLIGHT_D = "M14.4 22.4 C15.2 17.6 19 13.8 23.6 12.8";
/** Golden spots from `roasted` on: two on the shell, one on the pool (centre + radii). */
export const BURRATA_TOAST: readonly { readonly cx: number; readonly cy: number; readonly rx: number; readonly ry: number }[] = [
  { cx: 16.6, cy: 36.4, rx: 3.6, ry: 2.6 },
  { cx: 33.4, cy: 14.6, rx: 3, ry: 2.2 },
  { cx: 46.4, cy: 44.6, rx: 3.8, ry: 2.6 },
];

export interface BurrataPalette {
  readonly shell: string;
  readonly shellShade: string;
  readonly pool: string;
  readonly tear: string;
  readonly strand: string;
  readonly crease: string;
  readonly highlight: string;
  readonly highlightOpacity: number;
  readonly toast: string;
  readonly toastOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
  readonly rim: string;
  readonly rimOpacity: number;
}

export const BURRATA_PALETTE: Readonly<Record<BurrataBakeState, BurrataPalette>> = {
  raw: { shell: "#fcf8ec", shellShade: "#e8dfc4", pool: "#f7efd2", tear: "#f6ebc9", strand: "#fffdf4", crease: "#d8cba6", highlight: "#ffffff", highlightOpacity: 0.9, toast: "#e9c987", toastOpacity: 0, contactShadow: "#3b2a14", contactShadowOpacity: 0.2, rim: "#d3c8a4", rimOpacity: 0.5 },
  warming: { shell: "#f9f2de", shellShade: "#e5d8b4", pool: "#f4e9c6", tear: "#f3e5bd", strand: "#fffae8", crease: "#d4c59a", highlight: "#fffdf0", highlightOpacity: 0.95, toast: "#e9c987", toastOpacity: 0, contactShadow: "#3b2a14", contactShadowOpacity: 0.2, rim: "#cfc095", rimOpacity: 0.5 },
  roasted: { shell: "#f4e8c4", shellShade: "#ddc88c", pool: "#efdcab", tear: "#eddab0", strand: "#fbf0cc", crease: "#cdb57c", highlight: "#fff8df", highlightOpacity: 0.85, toast: "#d9a553", toastOpacity: 0.55, contactShadow: "#3b2a14", contactShadowOpacity: 0.22, rim: "#c8ab6a", rimOpacity: 0.5 },
  charred: { shell: "#e9d19c", shellShade: "#caa360", pool: "#e3c586", tear: "#e1c288", strand: "#efd9a6", crease: "#b98e4c", highlight: "#f8e8bb", highlightOpacity: 0.6, toast: "#a8692a", toastOpacity: 0.7, contactShadow: "#2a1b0b", contactShadowOpacity: 0.26, rim: "#a8803f", rimOpacity: 0.55 },
};
