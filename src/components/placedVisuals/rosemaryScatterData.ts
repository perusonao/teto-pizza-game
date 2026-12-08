/**
 * Geometry, rotation dispersion, and bake-heat palette for the placed rosemary scatter
 * (Topping Visuals 2.0, Issue #824 Cycle 22 pizza-bianca).
 *
 * Replaces the upright twin-stemmed V-shaped selection icon (`RosemarySprigs` + floating floor
 * shadow) on the pizza surface with natural flat-lying aromatic rosemary: two short leafy sprig
 * tips (slender woody stems with opposite pine-like needles) surrounded by 11 scattered loose
 * needles of varied length, curvature, and upper/silvery-underside orientation.
 *
 * Scaled via `ROSEMARY_GLYPH_DIAMETER_RATIO` (34% of dough diameter, matching `OreganoScatter` so
 * individual pine needles span ~5–7% of the dough = ~15–21mm on a 30cm pizza), dispersed across
 * +/-180 degrees with deterministic coordinate hashing, and bake-heat responsive (`raw` ->
 * `warming` -> `roasted` -> `charred`) while preserving unmistakable green herb identity
 * (`bakeRoastResistant`).
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type RosemaryBakeState = "raw" | "warming" | "roasted" | "charred";
export type RosemaryNeedleTone = "dark" | "mid" | "light";

export interface RosemaryNeedlePlacement {
  readonly id: string;
  readonly cx: number;
  readonly cy: number;
  readonly angle: number;
  readonly length: number;
  readonly halfWidth: number;
  /** Gentle lateral bow along the needle mid-point (viewBox units; 0 = straight). */
  readonly curve: number;
  readonly tone: RosemaryNeedleTone;
  /** Whether the pale silvery-sage midrib highlight runs along the needle face. */
  readonly showMidrib: boolean;
  /** Whether the tip browns/crisps selectively in the oven. */
  readonly toastTip: boolean;
}

export interface RosemarySprigNeedle {
  readonly id: string;
  /** Position along the sprig stem [0..1] (0 = base, 1 = tip). */
  readonly t: number;
  /** Side of the stem: -1 = left, +1 = right, 0 = terminal tip needle. */
  readonly side: -1 | 0 | 1;
  readonly length: number;
  readonly halfWidth: number;
  readonly splayDeg: number;
  readonly tone: RosemaryNeedleTone;
  readonly toastTip: boolean;
}

export interface RosemarySprigPlacement {
  readonly id: string;
  readonly x0: number;
  readonly y0: number;
  readonly cx: number;
  readonly cy: number;
  readonly x1: number;
  readonly y1: number;
  readonly stemWidth: number;
  readonly needles: readonly RosemarySprigNeedle[];
}

export interface RosemaryPalette {
  readonly needle: Readonly<Record<RosemaryNeedleTone, string>>;
  readonly outline: string;
  readonly outlineWidth: number;
  readonly midrib: string;
  readonly midribOpacity: number;
  readonly stem: string;
  readonly stemOutline: string;
  readonly tipToast: string;
  readonly tipToastOpacity: number;
  readonly oilGloss: string;
  readonly oilGlossOpacity: number;
  readonly shadow: string;
  readonly shadowOpacity: number;
}

/**
 * Placed glyph box width as a fraction of dough diameter across PREPARE, CUT, RESULT, and references.
 * Matches `OreganoScatter` (0.34): each individual rosemary needle spans ~9–13 / 64 of the box
 * (~4.8–6.9% of dough diameter, matching real ~15–21mm rosemary needles on a 30cm Pizza Bianca).
 */
export const ROSEMARY_GLYPH_DIAMETER_RATIO = 0.34;

/** Full-circle (+/-180 deg) deterministic rotation dispersion for placed rosemary scatter clusters. */
export const ROSEMARY_ROTATION_RANGE_DEGREES = 180;

/**
 * Deterministic placement angle in [-ROSEMARY_ROTATION_RANGE_DEGREES, +ROSEMARY_ROTATION_RANGE_DEGREES].
 * Uses a splitmix-style avalanche on both coordinates so symmetric positions (such as Pizza Bianca's
 * (30, 62) and (70, 62) plus (50, 28)) disperse widely instead of appearing as identical stamps.
 */
export function rosemaryPlacementRotation(x: number, y: number): number {
  const xi = Math.round(x * 100);
  const yi = Math.round(y * 100);
  let h = (Math.imul(xi, 0x9e3779b1) ^ Math.imul(yi, 0x85ebca77) ^ 0x6b2f1c3d) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return ((h / 0xffffffff) * 2 - 1) * ROSEMARY_ROTATION_RANGE_DEGREES;
}

/**
 * Two short flat-lying rosemary sprig tips (primary diagonal tip + shorter broken secondary tip)
 * that give instant rosemary botanical identity without any upright icon silhouette.
 */
export const ROSEMARY_SPRIGS: readonly RosemarySprigPlacement[] = [
  {
    id: "sprig-primary",
    x0: 20.5,
    y0: 36.5,
    cx: 30.5,
    cy: 29.0,
    x1: 40.0,
    y1: 23.0,
    stemWidth: 1.45,
    needles: [
      { id: "p-l1", t: 0.2, side: -1, length: 9.2, halfWidth: 1.25, splayDeg: -38, tone: "dark", toastTip: false },
      { id: "p-r1", t: 0.26, side: 1, length: 9.0, halfWidth: 1.25, splayDeg: 35, tone: "mid", toastTip: true },
      { id: "p-l2", t: 0.48, side: -1, length: 10.0, halfWidth: 1.3, splayDeg: -32, tone: "light", toastTip: true },
      { id: "p-r2", t: 0.54, side: 1, length: 9.8, halfWidth: 1.3, splayDeg: 33, tone: "dark", toastTip: false },
      { id: "p-l3", t: 0.76, side: -1, length: 8.6, halfWidth: 1.2, splayDeg: -26, tone: "mid", toastTip: true },
      { id: "p-r3", t: 0.82, side: 1, length: 8.4, halfWidth: 1.2, splayDeg: 27, tone: "light", toastTip: true },
      { id: "p-tip", t: 1.0, side: 0, length: 8.2, halfWidth: 1.15, splayDeg: -3, tone: "mid", toastTip: true },
    ],
  },
  {
    id: "sprig-secondary",
    x0: 39.5,
    y0: 47.0,
    cx: 34.5,
    cy: 43.0,
    x1: 27.5,
    y1: 42.5,
    stemWidth: 1.3,
    needles: [
      { id: "s-l1", t: 0.28, side: -1, length: 8.2, halfWidth: 1.15, splayDeg: -36, tone: "mid", toastTip: false },
      { id: "s-r1", t: 0.34, side: 1, length: 8.0, halfWidth: 1.15, splayDeg: 34, tone: "light", toastTip: true },
      { id: "s-l2", t: 0.68, side: -1, length: 7.8, halfWidth: 1.15, splayDeg: -29, tone: "dark", toastTip: true },
      { id: "s-r2", t: 0.74, side: 1, length: 7.6, halfWidth: 1.1, splayDeg: 28, tone: "mid", toastTip: false },
      { id: "s-tip", t: 1.0, side: 0, length: 7.4, halfWidth: 1.1, splayDeg: 4, tone: "light", toastTip: true },
    ],
  },
];

/**
 * Eleven loose aromatic rosemary needles scattered organically at varied radii (no circular halo)
 * including natural fallen pairs and varied lengths inside [4, 60] of the 64x64 viewBox.
 */
export const ROSEMARY_LOOSE_NEEDLES: readonly RosemaryNeedlePlacement[] = [
  // Upper-left loose pair (two needles fallen near each other at oblique angles)
  { id: "n-ul-a", cx: 16.5, cy: 18.0, angle: -22, length: 11.4, halfWidth: 1.25, curve: 0.7, tone: "dark", showMidrib: true, toastTip: true },
  { id: "n-ul-b", cx: 21.5, cy: 13.5, angle: 34, length: 8.6, halfWidth: 1.15, curve: -0.4, tone: "light", showMidrib: true, toastTip: false },
  // Upper-right stray + near-sprig needle
  { id: "n-ur-outer", cx: 47.5, cy: 14.5, angle: 58, length: 10.8, halfWidth: 1.2, curve: 0.5, tone: "mid", showMidrib: true, toastTip: true },
  { id: "n-ur-inner", cx: 36.5, cy: 16.5, angle: -52, length: 8.2, halfWidth: 1.1, curve: -0.3, tone: "dark", showMidrib: false, toastTip: false },
  // Mid-left closer to primary sprig base (breaks outer ring)
  { id: "n-left-mid", cx: 12.0, cy: 33.5, angle: 66, length: 10.2, halfWidth: 1.2, curve: -0.6, tone: "mid", showMidrib: true, toastTip: true },
  // Lower-left pair reaching outward asymmetrically
  { id: "n-ll-a", cx: 15.0, cy: 48.5, angle: -38, length: 11.6, halfWidth: 1.25, curve: 0.7, tone: "dark", showMidrib: true, toastTip: true },
  { id: "n-ll-b", cx: 23.0, cy: 52.5, angle: 14, length: 9.0, halfWidth: 1.15, curve: -0.5, tone: "light", showMidrib: true, toastTip: false },
  // Center-right inner cluster between sprigs (eliminates hollow core/ring)
  { id: "n-mid-a", cx: 43.0, cy: 33.5, angle: 78, length: 9.4, halfWidth: 1.15, curve: -0.4, tone: "mid", showMidrib: true, toastTip: false },
  { id: "n-mid-b", cx: 52.0, cy: 36.5, angle: -42, length: 10.6, halfWidth: 1.2, curve: 0.6, tone: "dark", showMidrib: true, toastTip: true },
  // Bottom-right asymmetric tail needles
  { id: "n-br-a", cx: 48.5, cy: 49.5, angle: -12, length: 10.0, halfWidth: 1.2, curve: 0.5, tone: "light", showMidrib: true, toastTip: true },
  { id: "n-br-b", cx: 37.0, cy: 55.5, angle: -58, length: 8.4, halfWidth: 1.1, curve: 0.4, tone: "dark", showMidrib: false, toastTip: false },
];

/**
 * Build a tapered pine-like rosemary needle SVG path centered at (0, 0) along the x-axis from
 * -length/2 to +length/2 with a gentle organic bow.
 */
export function needlePath(length: number, halfWidth: number, curve = 0): string {
  const hl = length / 2;
  const hw = halfWidth;
  return (
    `M ${(-hl).toFixed(2)} 0 ` +
    `C ${(-hl * 0.55).toFixed(2)} ${(-hw + curve * 0.4).toFixed(2)} ${(hl * 0.45).toFixed(2)} ${(-hw * 0.95 + curve).toFixed(2)} ${hl.toFixed(2)} ${(curve * 0.25).toFixed(2)} ` +
    `C ${(hl * 0.45).toFixed(2)} ${(hw * 0.95 + curve).toFixed(2)} ${(-hl * 0.55).toFixed(2)} ${(hw + curve * 0.4).toFixed(2)} ${(-hl).toFixed(2)} 0 Z`
  );
}

/** Build the delicate midrib highlight line along a centered needle. */
export function needleMidribPath(length: number, curve = 0): string {
  const hl = length * 0.36;
  return `M ${(-hl).toFixed(2)} ${(curve * 0.1).toFixed(2)} Q 0 ${(curve * 0.65).toFixed(2)} ${hl.toFixed(2)} ${(curve * 0.2).toFixed(2)}`;
}

/** Build the selective roasted tip stroke covering only the slender outer 26% apex of a centered needle. */
export function needleTipPath(length: number, curve = 0): string {
  const startX = length * 0.24;
  const endX = length * 0.49;
  return `M ${startX.toFixed(2)} ${(curve * 0.42).toFixed(2)} Q ${((startX + endX) / 2).toFixed(2)} ${(curve * 0.36).toFixed(2)} ${endX.toFixed(2)} ${(curve * 0.25).toFixed(2)}`;
}

/** Evaluate a quadratic Bezier stem point and tangent angle (degrees) at parameter t in [0, 1]. */
export function sprigPointAndAngle(sprig: RosemarySprigPlacement, t: number): { x: number; y: number; angleDeg: number } {
  const mt = 1 - t;
  const x = mt * mt * sprig.x0 + 2 * mt * t * sprig.cx + t * t * sprig.x1;
  const y = mt * mt * sprig.y0 + 2 * mt * t * sprig.cy + t * t * sprig.y1;
  const dx = 2 * mt * (sprig.cx - sprig.x0) + 2 * t * (sprig.x1 - sprig.cx);
  const dy = 2 * mt * (sprig.cy - sprig.y0) + 2 * t * (sprig.y1 - sprig.cy);
  return { x, y, angleDeg: (Math.atan2(dy, dx) * 180) / Math.PI };
}

export const ROSEMARY_PALETTE: Readonly<Record<RosemaryBakeState, RosemaryPalette>> = {
  raw: {
    needle: { dark: "#2f6841", mid: "#478758", light: "#7eb086" },
    outline: "#1d4329",
    outlineWidth: 0.6,
    midrib: "#c0dec4",
    midribOpacity: 0.72,
    stem: "#7c6b47",
    stemOutline: "#473c26",
    tipToast: "#785322",
    tipToastOpacity: 0,
    oilGloss: "#eef7dc",
    oilGlossOpacity: 0.28,
    shadow: "#5a491d",
    shadowOpacity: 0.18,
  },
  warming: {
    needle: { dark: "#2c5f38", mid: "#437b4b", light: "#76a273" },
    outline: "#1b3c23",
    outlineWidth: 0.62,
    midrib: "#b0cba6",
    midribOpacity: 0.64,
    stem: "#6f5a38",
    stemOutline: "#3e311d",
    tipToast: "#7d5120",
    tipToastOpacity: 0.3,
    oilGloss: "#f4edc0",
    oilGlossOpacity: 0.42,
    shadow: "#4d3c16",
    shadowOpacity: 0.21,
  },
  roasted: {
    needle: { dark: "#264e2a", mid: "#3b6837", light: "#6b8d58" },
    outline: "#18301a",
    outlineWidth: 0.65,
    midrib: "#9ab382",
    midribOpacity: 0.52,
    stem: "#5b4324",
    stemOutline: "#332312",
    tipToast: "#6e4216",
    tipToastOpacity: 0.64,
    oilGloss: "#f7e7a6",
    oilGlossOpacity: 0.54,
    shadow: "#423010",
    shadowOpacity: 0.25,
  },
  charred: {
    needle: { dark: "#1e381e", mid: "#2e4c28", light: "#4f643e" },
    outline: "#122012",
    outlineWidth: 0.7,
    midrib: "#70805c",
    midribOpacity: 0.38,
    stem: "#3b2712",
    stemOutline: "#221509",
    tipToast: "#361907",
    tipToastOpacity: 0.88,
    oilGloss: "#c8b778",
    oilGlossOpacity: 0.22,
    shadow: "#2b1d08",
    shadowOpacity: 0.3,
  },
};

export function rosemaryBakeState(bakeHeat = 0): RosemaryBakeState {
  if (bakeHeat < 0.25) return "raw";
  if (bakeHeat < 0.65) return "warming";
  if (bakeHeat < 1.35) return "roasted";
  return "charred";
}
