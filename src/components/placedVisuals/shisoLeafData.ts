/**
 * Geometry, rotation dispersion and bake-heat palette for the placed shiso (大葉) leaf
 * (Topping Visuals 2.0, Issue #824 Cycle 54 ikura-salmon-pizza).
 *
 * Replaces the selection icon (`ShisoLeaf`: an upright leaf with a dark outline, a floor-shadow
 * oval and a fixed size of the `xs` class -- about 1.5 cm on the pizza, i.e. a green speck) on the
 * pizza surface. A shiso leaf that is laid on a pizza as the finishing touch is one whole,
 * flat-lying leaf: broad ovate, a pointed tip, a sharply serrated edge, a pale midrib with
 * branching lateral veins, and a short cut stalk -- about 6 cm long (real shiso is 5-8 cm).
 *
 * Shiso is `bakeRoastResistant`, and on `ikura-salmon-pizza` / `yuzu-shrimp-pizza` it is POST_BAKE
 * (laid on after the oven, so it stays fresh green); the 4-stage `bakeHeat` curve (`raw` ->
 * `warming` -> `roasted` -> `charred`) only matters where it is baked (`shirasu-pizza`) and wilts
 * the leaf gently, with crisped brown tips only once it is burnt.
 *
 * Scaled via `SHISO_GLYPH_DIAMETER_RATIO` (26% of the dough diameter, a ~7.8 cm box whose leaf spans
 * ~6 cm on a 30 cm pizza) in PREPARE, BAKE and RESULT and in every reference view, and dispersed
 * over +/-180 degrees by `SHISO_ROTATION_RANGE_DEGREES` (`--shiso-rotation`).
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type ShisoBakeState = "raw" | "warming" | "roasted" | "charred";

export const SHISO_GLYPH_DIAMETER_RATIO = 0.26;
export const SHISO_ROTATION_RANGE_DEGREES = 180;

export function shisoBakeState(bakeHeat = 0): ShisoBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

/** Subtle heat wilting / shrinkage factor per bake state. */
export const SHISO_SHRINK: Readonly<Record<ShisoBakeState, number>> = {
  raw: 1,
  warming: 0.98,
  roasted: 0.95,
  charred: 0.9,
};

const r1 = (n: number): number => Math.round(n * 10) / 10;

const BASE_Y = 54.5;
const TIP_Y = 7.5;
const MID_X = 32;
const HALF_WIDTH = 19;
const TEETH_PER_SIDE = 11;

/** Half width of the blade at fraction `s` of its length from the base (0) to the tip (1): ovate, widest a little below the middle. */
function halfWidth(s: number): number {
  return HALF_WIDTH * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.78)), 0.85);
}

/** One side of the serrated edge, base to tip, as [x, y] points (`dir` = +1 right, -1 left). Teeth point toward the tip. */
function edgePoints(dir: 1 | -1): [number, number][] {
  const pts: [number, number][] = [];
  const steps = TEETH_PER_SIDE * 2;
  for (let k = 1; k <= steps; k += 1) {
    const s = 0.04 + (k / steps) * 0.9;
    const tooth = k % 2 === 0;
    const w = halfWidth(s) * (tooth ? 1.05 : 0.86);
    const y = BASE_Y - s * (BASE_Y - TIP_Y) - (tooth ? 0.9 : -0.4);
    pts.push([MID_X + dir * w, y]);
  }
  return pts;
}

const RIGHT = edgePoints(1);
const LEFT = edgePoints(-1);

const poly = (pts: readonly (readonly [number, number])[]): string => pts.map(([x, y]) => `${r1(x)} ${r1(y)}`).join(" L");

/** The whole serrated blade: base notch, up the right edge to the tip, down the left edge. */
export const SHISO_BLADE_D = `M${MID_X} ${BASE_Y} L${poly(RIGHT)} L${MID_X} ${TIP_Y} L${poly([...LEFT].reverse())}Z`;
/** The right half of the blade (lighter, the half the light falls on). */
export const SHISO_LIGHT_HALF_D = `M${MID_X} ${BASE_Y} L${poly(RIGHT)} L${MID_X} ${TIP_Y}Z`;
/** The cut stalk below the blade. */
export const SHISO_STALK_D = `M${MID_X} ${BASE_Y - 1} L${MID_X + 0.6} 61.2`;
/** The pale midrib. */
export const SHISO_MIDRIB_D = `M${MID_X} ${BASE_Y - 1} L${MID_X} ${TIP_Y + 5}`;
/** Branching lateral veins: five pairs, each curving up and out toward the toothed edge. */
export const SHISO_LATERAL_VEINS_D: string = [0.2, 0.36, 0.52, 0.67, 0.81]
  .flatMap((s) => {
    const y0 = BASE_Y - s * (BASE_Y - TIP_Y);
    const reach = halfWidth(s + 0.1) * 0.8;
    const yEnd = y0 - 6.5;
    return ([1, -1] as const).map(
      (dir) => `M${MID_X} ${r1(y0)} C${r1(MID_X + dir * reach * 0.35)} ${r1(y0 - 0.8)} ${r1(MID_X + dir * reach * 0.8)} ${r1(y0 - 2.6)} ${r1(MID_X + dir * reach)} ${r1(yEnd)}`,
    );
  })
  .join(" ");
/** Crisped, burnt tips along the edge (from `roasted` on): short dashes hugging the upper teeth of both sides. */
export const SHISO_TOAST_D: string = [...RIGHT.slice(10), ...LEFT.slice(10)]
  .filter((_, i) => i % 2 === 0)
  .map(([x, y]) => `M${r1(x)} ${r1(y)} l${x > MID_X ? -1.6 : 1.6} 1.8`)
  .join(" ");
/** A soft wet sheen on the lower-left of the right half. */
export const SHISO_SHEEN = { cx: 40.5, cy: 28, rx: 2.4, ry: 8.5, angle: 14 } as const;

export interface ShisoPalette {
  readonly leaf: string;
  readonly lightHalf: string;
  readonly outline: string;
  readonly veins: string;
  readonly veinsOpacity: number;
  readonly midrib: string;
  readonly stalk: string;
  readonly sheen: string;
  readonly sheenOpacity: number;
  readonly toast: string;
  readonly toastOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
}

export const SHISO_PALETTE: Readonly<Record<ShisoBakeState, ShisoPalette>> = {
  raw: { leaf: "#4f9d45", lightHalf: "#68b85a", outline: "#2f6b2c", veins: "#2f6b2c", veinsOpacity: 0.5, midrib: "#c4e2a4", stalk: "#6aa04a", sheen: "#e4f6cf", sheenOpacity: 0.45, toast: "#7a5a22", toastOpacity: 0, contactShadow: "#1e2a12", contactShadowOpacity: 0.22 },
  warming: { leaf: "#4a9440", lightHalf: "#62ad54", outline: "#2c6429", veins: "#2c6429", veinsOpacity: 0.5, midrib: "#bcdc98", stalk: "#66984a", sheen: "#e4f6cf", sheenOpacity: 0.5, toast: "#7a5a22", toastOpacity: 0, contactShadow: "#1e2a12", contactShadowOpacity: 0.22 },
  roasted: { leaf: "#458838", lightHalf: "#5ba04c", outline: "#295c26", veins: "#295c26", veinsOpacity: 0.5, midrib: "#b0cf8c", stalk: "#5f8f44", sheen: "#dcf0c2", sheenOpacity: 0.5, toast: "#8a6428", toastOpacity: 0.6, contactShadow: "#1e2a12", contactShadowOpacity: 0.24 },
  charred: { leaf: "#6a7a30", lightHalf: "#7f8c3a", outline: "#3f4018", veins: "#3f4018", veinsOpacity: 0.45, midrib: "#a8aa6c", stalk: "#6f7a3a", sheen: "#c9d29a", sheenOpacity: 0.3, toast: "#4a3010", toastOpacity: 0.8, contactShadow: "#14160a", contactShadowOpacity: 0.28 },
};

/** Furthest extent of the (unscaled) blade, for the bounds test. */
export function shisoBladeBounds(): { minX: number; maxX: number; minY: number; maxY: number } {
  const all = [...RIGHT, ...LEFT, [MID_X, TIP_Y], [MID_X, BASE_Y]] as [number, number][];
  return {
    minX: Math.min(...all.map((p) => p[0])),
    maxX: Math.max(...all.map((p) => p[0])),
    minY: Math.min(...all.map((p) => p[1])),
    maxY: Math.max(...all.map((p) => p[1])),
  };
}
