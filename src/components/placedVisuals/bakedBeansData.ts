/**
 * Pure layout and bake-palette data for the Topping Visuals 2.0 (Issue #824, Cycle 26 full-english-pizza)
 * placed baked beans (`BakedBeans.tsx`).
 *
 * Real baked beans on a full English pizza sit as one glossy spoonful: plump pale-orange haricot beans
 * packed together in a thick red-orange tomato sauce that spreads a little past them, turning deeper and
 * stickier with a few toasted skins in the oven.
 */

export type BakedBeansState = "raw" | "warmed" | "roasted" | "charred";
export type BakedBeanTone = "light" | "mid" | "deep";

export interface BakedBeanPlacement {
  readonly id: string;
  readonly cx: number;
  readonly cy: number;
  readonly angle: number;
  readonly scale: number;
  readonly tone: BakedBeanTone;
  /** Whether this exposed bean picks up a toasted skin spot during baking. */
  readonly toastable: boolean;
}

/**
 * Target placed glyph box width as a fraction of the pizza dough diameter.
 * The sauce pool spans ~58/64 of the viewBox (~27% of the dough, a generous spoonful) and one bean is
 * ~14/64 long (~6.5% of the dough, ~2 cm on a 30 cm pizza) -- deliberately a little larger than a real
 * haricot bean so it stays readable on a phone.
 */
export const BAKED_BEANS_GLYPH_DIAMETER_RATIO = 0.3;

/** Rotation dispersion so two spoonfuls never look like the same stamp. */
export const BAKED_BEANS_ROTATION_RANGE_DEGREES = 180;

/** Irregular spoonful-shaped sauce pool behind the beans. */
export const BAKED_BEANS_SAUCE_D =
  "M 9.5 20 C 13 10 22 8.5 29 6 C 37 2.5 48 7 50.5 14 C 55 18.5 62 23 60.5 32 C 62 41 55 44.5 51 49.5 C 46 57.5 37 55.5 30.5 59.5 C 21 61.5 15 54 11.5 48.5 C 4 44.5 3 36 5.5 31 C 3.5 26 6.5 22.5 9.5 20 Z";

/** Drawn back to front: the later beans sit on top of the heap. */
export const BAKED_BEANS: readonly BakedBeanPlacement[] = [
  { id: "b1", cx: 22.5, cy: 15.5, angle: -22, scale: 0.96, tone: "mid", toastable: false },
  { id: "b2", cx: 38.0, cy: 13.0, angle: 16, scale: 1.0, tone: "deep", toastable: true },
  { id: "b3", cx: 13.8, cy: 28.5, angle: 74, scale: 0.94, tone: "deep", toastable: false },
  { id: "b4", cx: 49.5, cy: 25.0, angle: 52, scale: 0.98, tone: "mid", toastable: false },
  { id: "b5", cx: 16.5, cy: 43.0, angle: 28, scale: 1.0, tone: "mid", toastable: true },
  { id: "b6", cx: 50.0, cy: 39.5, angle: -64, scale: 1.0, tone: "deep", toastable: false },
  { id: "b7", cx: 27.5, cy: 50.0, angle: -12, scale: 0.98, tone: "deep", toastable: false },
  { id: "b8", cx: 41.0, cy: 48.0, angle: 34, scale: 0.96, tone: "mid", toastable: true },
  { id: "b9", cx: 27.0, cy: 26.5, angle: 38, scale: 1.06, tone: "light", toastable: true },
  { id: "b10", cx: 39.5, cy: 28.0, angle: -34, scale: 1.04, tone: "light", toastable: false },
  { id: "b11", cx: 24.5, cy: 37.5, angle: -52, scale: 1.0, tone: "light", toastable: false },
  { id: "b12", cx: 37.0, cy: 39.0, angle: 8, scale: 1.08, tone: "light", toastable: true },
];

export interface BakedBeansPalette {
  readonly sauce: string;
  readonly sauceRim: string;
  readonly sauceGloss: string;
  readonly bean: Record<BakedBeanTone, string>;
  readonly beanOutline: string;
  readonly highlight: string;
  readonly highlightOpacity: number;
  readonly toast: string;
  readonly toastOpacity: number;
  readonly shadow: string;
  readonly shadowOpacity: number;
}

export const BAKED_BEANS_PALETTE: Record<BakedBeansState, BakedBeansPalette> = {
  raw: {
    sauce: "#d9541f",
    sauceRim: "#b23c12",
    sauceGloss: "#ff9a5c",
    bean: { light: "#f9b563", mid: "#f2a24c", deep: "#e68b38" },
    beanOutline: "#a94a14",
    highlight: "#fff0d2",
    highlightOpacity: 0.86,
    toast: "#8a360c",
    toastOpacity: 0,
    shadow: "#6e2205",
    shadowOpacity: 0.34,
  },
  warmed: {
    sauce: "#cf4a1a",
    sauceRim: "#a5340f",
    sauceGloss: "#ff9152",
    bean: { light: "#f7ac56", mid: "#ee9741", deep: "#de7f2f" },
    beanOutline: "#9d4111",
    highlight: "#ffeac6",
    highlightOpacity: 0.84,
    toast: "#8a360c",
    toastOpacity: 0.28,
    shadow: "#661f05",
    shadowOpacity: 0.36,
  },
  roasted: {
    sauce: "#bb3c12",
    sauceRim: "#8c2a0a",
    sauceGloss: "#ff8844",
    bean: { light: "#f2a048", mid: "#e68a34", deep: "#d27224" },
    beanOutline: "#8a360d",
    highlight: "#ffe2b4",
    highlightOpacity: 0.92,
    toast: "#7a2c08",
    toastOpacity: 0.7,
    shadow: "#551904",
    shadowOpacity: 0.4,
  },
  charred: {
    sauce: "#8f2c0c",
    sauceRim: "#5f1a05",
    sauceGloss: "#d0642c",
    bean: { light: "#cd7a2e", mid: "#b96520", deep: "#a25216" },
    beanOutline: "#642306",
    highlight: "#f2c48a",
    highlightOpacity: 0.6,
    toast: "#431504",
    toastOpacity: 0.9,
    shadow: "#341002",
    shadowOpacity: 0.44,
  },
};

/** Maps continuous `bakeHeat` (0 = raw, 1 = ideal target center, 2 = burnt) into discrete visual states for baked beans. */
export function bakedBeansState(bakeHeat = 0): BakedBeansState {
  if (bakeHeat < 0.25) return "raw";
  if (bakeHeat < 0.65) return "warmed";
  if (bakeHeat < 1.35) return "roasted";
  return "charred";
}
