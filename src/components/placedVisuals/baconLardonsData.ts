/**
 * Pure layout and bake-palette data for the Topping Visuals 2.0 (Issue #824, Cycle 37 flammkuchen)
 * bacon lardons (`BaconLardons.tsx`).
 *
 * A tarte flambée (Flammkuchen) is topped with smoked bacon cut into lardons: short batons of slab
 * bacon, about 2-3 cm long and 5-8 mm thick, scattered over the fromage-blanc layer with thinly sliced
 * onion. So on this recipe the placed bacon is a loose scatter of lardons, not the long wavy tanzaku
 * strips (`BaconStrips`) the other recipes use. Each baton shows the slab's layers along its length: a
 * rosy cured lean band and a creamy fat band, with a darker cut side under it for thickness.
 * Raw it is pink and opaque white; in the oven the fat turns translucent golden and renders onto the
 * sauce, the lean darkens to a smoked mahogany and the edges crisp and brown; over-baked it goes dark.
 *
 * Plain data module so the drawing component exports only a React component.
 */
import { BACON_GLYPH_DIAMETER_RATIO, BACON_ROTATION_RANGE_DEGREES, baconBakeState, type BaconBakeState } from "./baconStripsData";

/** Recipes whose bacon is cut into lardons (the Alsatian tarte flambée). Every other recipe keeps the bacon strips. */
export const BACON_LARDON_RECIPE_IDS: ReadonlySet<string> = new Set(["flammkuchen"]);

export function usesBaconLardons(recipeId?: string): boolean {
  return recipeId !== undefined && BACON_LARDON_RECIPE_IDS.has(recipeId);
}

/**
 * The placed box keeps the bacon's 27% of the dough diameter (PizzaStage and the reference views size
 * every bacon piece by ingredient id). On a 30 cm pizza the box is about 8.1 cm, so one viewBox unit is
 * about 1.3 mm: a 20-unit lardon is about 2.5 cm long and a 5.6-unit one about 7 mm wide.
 */
export const BACON_LARDON_GLYPH_DIAMETER_RATIO = BACON_GLYPH_DIAMETER_RATIO;
export const BACON_LARDON_ROTATION_RANGE_DEGREES = BACON_ROTATION_RANGE_DEGREES;

/** The lardons use the bacon strips' bake thresholds, so both bacon drawings change state at the same heat. */
export type BaconLardonBakeState = BaconBakeState;
export const baconLardonBakeState = baconBakeState;

export interface BaconLardonPlacement {
  readonly id: string;
  /** Centre in the 64x64 viewBox. */
  readonly cx: number;
  readonly cy: number;
  /** Length and width of the baton's top face in viewBox units. */
  readonly length: number;
  readonly width: number;
  /** Rotation in degrees. */
  readonly angle: number;
  /** Share of the width that is lean (the rest is fat), 0..1. */
  readonly leanShare: number;
  /** Which long side the lean band lies on. */
  readonly leanSide: "top" | "bottom";
  /** Slight bow of the long sides (viewBox units), so the batons are not ruler-straight. */
  readonly bend: number;
  /** Slant of the cut ends (viewBox units), so the ends are knife cuts, not square stamps. */
  readonly slant: number;
}

/** Seven lardons per piece, loosely scattered and differently turned: three taps put about twenty on the tart. */
export const BACON_LARDONS: readonly BaconLardonPlacement[] = [
  { id: "a", cx: 22, cy: 20, length: 20, width: 5.6, angle: -32, leanShare: 0.55, leanSide: "top", bend: 0.6, slant: 0.8 },
  { id: "b", cx: 40.5, cy: 15.5, length: 18, width: 5.2, angle: 18, leanShare: 0.4, leanSide: "bottom", bend: -0.5, slant: -0.7 },
  { id: "c", cx: 45, cy: 33, length: 21, width: 6, angle: 74, leanShare: 0.6, leanSide: "top", bend: 0.7, slant: 0.5 },
  { id: "d", cx: 27, cy: 35, length: 19, width: 5.8, angle: 8, leanShare: 0.5, leanSide: "bottom", bend: -0.6, slant: 0.9 },
  { id: "e", cx: 16.5, cy: 46.5, length: 16, width: 5.4, angle: 58, leanShare: 0.35, leanSide: "top", bend: 0.4, slant: -0.6 },
  { id: "f", cx: 35, cy: 49.5, length: 20, width: 5.6, angle: -14, leanShare: 0.65, leanSide: "bottom", bend: 0.5, slant: -0.8 },
  { id: "g", cx: 50.5, cy: 50, length: 14, width: 5, angle: -48, leanShare: 0.5, leanSide: "top", bend: -0.4, slant: 0.6 },
];

/** How far below the top face the darker cut side shows (thickness), in viewBox units. */
export const BACON_LARDON_SIDE_DEPTH = 1.3;

const r = (n: number): number => Math.round(n * 100) / 100;

/**
 * A baton's outline in local coordinates centred at (0, 0): a rounded rectangle whose long sides bow by
 * `bend` and whose ends are cut at a slant. `top` / `bottom` (local y) clip it to a lengthwise band.
 */
export function lardonPath(length: number, width: number, bend: number, slant: number, top = -width / 2, bottom = width / 2): string {
  const a = length / 2;
  const half = width / 2;
  const rad = Math.min(1.1, (bottom - top) * 0.3);
  // x of the cut end at a given local y (the ends slant from the top edge to the bottom edge)
  const endX = (y: number, sign: 1 | -1) => sign * a + slant * (-y / half) * 0.5;
  const t0 = top;
  const t1 = bottom;
  return [
    `M ${r(endX(t0, -1) + rad)} ${r(t0)}`,
    `C ${r(-a / 3)} ${r(t0 + bend)} ${r(a / 3)} ${r(t0 + bend)} ${r(endX(t0, 1) - rad)} ${r(t0)}`,
    `Q ${r(endX(t0, 1))} ${r(t0)} ${r(endX(t0 + rad, 1))} ${r(t0 + rad)}`,
    `L ${r(endX(t1 - rad, 1))} ${r(t1 - rad)}`,
    `Q ${r(endX(t1, 1))} ${r(t1)} ${r(endX(t1, 1) - rad)} ${r(t1)}`,
    `C ${r(a / 3)} ${r(t1 + bend)} ${r(-a / 3)} ${r(t1 + bend)} ${r(endX(t1, -1) + rad)} ${r(t1)}`,
    `Q ${r(endX(t1, -1))} ${r(t1)} ${r(endX(t1 - rad, -1))} ${r(t1 - rad)}`,
    `L ${r(endX(t0 + rad, -1))} ${r(t0 + rad)}`,
    `Q ${r(endX(t0, -1))} ${r(t0)} ${r(endX(t0, -1) + rad)} ${r(t0)}`,
    "Z",
  ].join(" ");
}

/** The lean band's local y range for a placement. */
export function leanBand(p: BaconLardonPlacement): { top: number; bottom: number } {
  const half = p.width / 2;
  const leanWidth = p.width * p.leanShare;
  return p.leanSide === "top" ? { top: -half, bottom: -half + leanWidth } : { top: half - leanWidth, bottom: half };
}

/** The farthest any lardon reaches from its centre (outline, side and shadow), for viewBox checks. */
export function lardonReach(p: BaconLardonPlacement): number {
  return Math.hypot(p.length / 2 + Math.abs(p.slant), p.width / 2 + Math.abs(p.bend)) + BACON_LARDON_SIDE_DEPTH + 0.8;
}

export interface BaconLardonPalette {
  /** The cured lean band. */
  readonly lean: string;
  /** Darker grain lines in the lean. */
  readonly grain: string;
  /** The fat band. */
  readonly fat: string;
  readonly fatOpacity: number;
  /** The cut side under the top face (thickness). */
  readonly side: string;
  /** Thin outline. */
  readonly outline: string;
  /** Wet / rendered-fat highlight on the fat band. */
  readonly gloss: string;
  readonly glossOpacity: number;
  /** Browned, crisped edges. */
  readonly crisp: string;
  readonly crispOpacity: number;
  /** Rendered fat spreading onto the sauce around the baton. */
  readonly renderedFat: string;
  readonly renderedFatOpacity: number;
  readonly shadow: string;
  readonly shadowOpacity: number;
  /** The batons shrink a little as the fat renders out. */
  readonly shrink: number;
}

/**
 * - `raw`: smoked cured lean, rosy pink-red; firm opaque white fat.
 * - `warming`: the lean deepens, the fat starts to turn ivory and glossy.
 * - `roasted` (the target bake): smoked mahogany-red lean, translucent golden fat, browned crisp edges and
 *   a little rendered fat on the sauce. Darker and browner than the bright pepperoni and the pink ham.
 * - `charred`: dark brown lean, amber fat, dark crisp edges.
 */
export const BACON_LARDON_PALETTE: Readonly<Record<BaconLardonBakeState, BaconLardonPalette>> = {
  raw: {
    lean: "#c9505a",
    grain: "#9b3039",
    fat: "#f7ebdd",
    fatOpacity: 1,
    side: "#a8424a",
    outline: "#6e2328",
    gloss: "#ffffff",
    glossOpacity: 0.5,
    crisp: "#5a1e14",
    crispOpacity: 0,
    renderedFat: "#e9b76a",
    renderedFatOpacity: 0,
    shadow: "#3d1414",
    shadowOpacity: 0.24,
    shrink: 1,
  },
  warming: {
    lean: "#b5404a",
    grain: "#86262f",
    fat: "#f3dfc0",
    fatOpacity: 0.95,
    side: "#923640",
    outline: "#5f1c20",
    gloss: "#fff8e8",
    glossOpacity: 0.62,
    crisp: "#5a1e14",
    crispOpacity: 0.3,
    renderedFat: "#e9b76a",
    renderedFatOpacity: 0.14,
    shadow: "#381212",
    shadowOpacity: 0.27,
    shrink: 0.96,
  },
  roasted: {
    lean: "#94352f",
    grain: "#5e1c18",
    fat: "#ebc488",
    fatOpacity: 0.9,
    side: "#6e2a1c",
    outline: "#4a1810",
    gloss: "#fff1d0",
    glossOpacity: 0.72,
    crisp: "#5a2410",
    crispOpacity: 0.85,
    renderedFat: "#e3a955",
    renderedFatOpacity: 0.26,
    shadow: "#2f0f0c",
    shadowOpacity: 0.32,
    shrink: 0.9,
  },
  charred: {
    lean: "#5f2219",
    grain: "#3a110c",
    fat: "#c48f51",
    fatOpacity: 0.92,
    side: "#43170f",
    outline: "#2a0d08",
    gloss: "#f4d9ad",
    glossOpacity: 0.45,
    crisp: "#2b0c06",
    crispOpacity: 0.95,
    renderedFat: "#c98a3f",
    renderedFatOpacity: 0.3,
    shadow: "#220907",
    shadowOpacity: 0.38,
    shrink: 0.85,
  },
};
