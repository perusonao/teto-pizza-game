/**
 * Geometry, rotation dispersion and bake-heat palette for the placed goat cheese
 * (Topping Visuals 2.0, Issue #824 Cycle 55 california-style-pizza).
 *
 * Replaces the generic `.pizza-cheese` disc (a flat 20x20 px single-colour circle with a white ring, which read as a stray white dot) on the pizza surface. Fresh chevre is
 * crumbled over a pizza by hand: from above that is a loose, uneven pile of soft chalk-white crumbles of different sizes with a few fine crumbs around them -- matte, slightly
 * granular, with tiny pores, no outline ring and no melt pool (goat cheese slumps and browns where it is thick but never runs like mozzarella).
 *
 * Scaled via `GOAT_CHEESE_GLYPH_DIAMETER_RATIO` (24% of the dough diameter in PREPARE, BAKE and RESULT and in every reference view -- a ~7 cm pile per piece on a 30 cm pizza, two piles on
 * the California-style pizza), dispersed over +/-180 degrees by `goatCheesePlacementRotation`, and bake-heat responsive (`raw` -> `warming` -> `roasted` -> `charred`).
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */
import { blobPath, hashedRotation } from "./organicShapes";

export type GoatCheeseBakeState = "raw" | "warming" | "roasted" | "charred";

export const GOAT_CHEESE_GLYPH_DIAMETER_RATIO = 0.24;
export const GOAT_CHEESE_ROTATION_RANGE_DEGREES = 180;

export function goatCheesePlacementRotation(x: number, y: number): number {
  return hashedRotation(x, y, GOAT_CHEESE_ROTATION_RANGE_DEGREES, 0x60a7c4ee);
}

export function goatCheeseBakeState(bakeHeat = 0): GoatCheeseBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

export interface GoatCrumble {
  readonly id: string;
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
  /** Outline of the crumble: few points and a strong wobble so it reads as torn, not turned. */
  readonly d: string;
  /** The same crumble shifted toward the lower right: its soft thickness / shade layer. */
  readonly shadeD: string;
}

function crumble(id: string, cx: number, cy: number, rx: number, ry: number, phase: number, amp: number, points: number): GoatCrumble {
  return {
    id,
    cx,
    cy,
    rx,
    ry,
    d: blobPath(cx, cy, rx, ry, phase, amp, points),
    shadeD: blobPath(cx + 1.2, cy + 1.5, rx, ry, phase, amp, points),
  };
}

/** Six hand-crumbled lumps, largest first (drawn back to front in this order, the big ones underneath). */
export const GOAT_CRUMBLES: readonly GoatCrumble[] = [
  crumble("c1", 26, 26, 10.5, 8.6, 0.4, 0.17, 13),
  crumble("c2", 42, 31, 9.2, 8.2, 1.7, 0.18, 12),
  crumble("c3", 30, 43, 9.6, 7.6, 2.6, 0.17, 13),
  crumble("c4", 46, 46, 6.4, 5.6, 3.3, 0.2, 10),
  crumble("c5", 16, 40, 6.2, 5.2, 4.1, 0.2, 10),
  crumble("c6", 38, 17, 5.6, 4.8, 5.0, 0.2, 10),
];

/** Fine crumbs scattered around the lumps (centre + radii). */
export const GOAT_FINE_CRUMBS: readonly { readonly cx: number; readonly cy: number; readonly rx: number; readonly ry: number; readonly d: string }[] = [
  { cx: 51, cy: 20, rx: 2.3, ry: 2, d: blobPath(51, 20, 2.3, 2, 0.8, 0.22, 8) },
  { cx: 14, cy: 24, rx: 2.1, ry: 1.8, d: blobPath(14, 24, 2.1, 1.8, 2.1, 0.22, 8) },
  { cx: 54, cy: 36, rx: 1.8, ry: 1.6, d: blobPath(54, 36, 1.8, 1.6, 3.4, 0.22, 8) },
  { cx: 22, cy: 53, rx: 2.2, ry: 1.9, d: blobPath(22, 53, 2.2, 1.9, 4.2, 0.22, 8) },
  { cx: 37, cy: 55, rx: 1.8, ry: 1.5, d: blobPath(37, 55, 1.8, 1.5, 5.5, 0.22, 8) },
  { cx: 55, cy: 53, rx: 1.6, ry: 1.4, d: blobPath(55, 53, 1.6, 1.4, 0.3, 0.22, 8) },
  { cx: 10, cy: 32, rx: 1.6, ry: 1.4, d: blobPath(10, 32, 1.6, 1.4, 1.2, 0.22, 8) },
];

/** Pore / grain dots on a lump, as fractions of its radii from the centre. */
export const GOAT_PORES: readonly { readonly fx: number; readonly fy: number; readonly r: number }[] = [
  { fx: -0.34, fy: -0.12, r: 0.7 },
  { fx: 0.28, fy: 0.22, r: 0.6 },
  { fx: 0.04, fy: -0.4, r: 0.55 },
  { fx: -0.1, fy: 0.38, r: 0.5 },
];

/** Golden spots from `roasted` on: lump id -> offset fractions and a radius scale (toasting where the crumble is thickest and sticks up). */
export const GOAT_TOAST: readonly { readonly crumbleId: string; readonly fx: number; readonly fy: number; readonly s: number }[] = [
  { crumbleId: "c1", fx: -0.2, fy: -0.15, s: 0.42 },
  { crumbleId: "c2", fx: 0.18, fy: -0.2, s: 0.4 },
  { crumbleId: "c3", fx: -0.15, fy: 0.12, s: 0.38 },
  { crumbleId: "c4", fx: 0.05, fy: -0.1, s: 0.4 },
];

/** A soft top-left highlight on each large lump (offset fractions of the radii). */
export const GOAT_HIGHLIGHT_LUMPS: readonly string[] = ["c1", "c2", "c3"];

export interface GoatCheesePalette {
  readonly body: string;
  readonly shade: string;
  readonly rim: string;
  readonly rimOpacity: number;
  readonly pore: string;
  readonly poreOpacity: number;
  readonly highlight: string;
  readonly highlightOpacity: number;
  readonly toast: string;
  readonly toastOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
}

export const GOAT_CHEESE_PALETTE: Readonly<Record<GoatCheeseBakeState, GoatCheesePalette>> = {
  raw: { body: "#fbfaf4", shade: "#e4e0d0", rim: "#cfc9b6", rimOpacity: 0.55, pore: "#cbc5b0", poreOpacity: 0.7, highlight: "#ffffff", highlightOpacity: 0.85, toast: "#e3c487", toastOpacity: 0, contactShadow: "#33281a", contactShadowOpacity: 0.2 },
  warming: { body: "#f8f4e6", shade: "#e0d9c0", rim: "#cac1a4", rimOpacity: 0.55, pore: "#c6bca0", poreOpacity: 0.65, highlight: "#fffdf2", highlightOpacity: 0.8, toast: "#e3c487", toastOpacity: 0, contactShadow: "#33281a", contactShadowOpacity: 0.2 },
  roasted: { body: "#f3ead0", shade: "#d8cba4", rim: "#c4b384", rimOpacity: 0.55, pore: "#c2b082", poreOpacity: 0.55, highlight: "#fff8e0", highlightOpacity: 0.7, toast: "#d4a458", toastOpacity: 0.6, contactShadow: "#33281a", contactShadowOpacity: 0.22 },
  charred: { body: "#e8d8ad", shade: "#c9b27a", rim: "#a98a50", rimOpacity: 0.6, pore: "#b39a62", poreOpacity: 0.5, highlight: "#f4e6bc", highlightOpacity: 0.5, toast: "#9c6428", toastOpacity: 0.72, contactShadow: "#261b0c", contactShadowOpacity: 0.26 },
};
