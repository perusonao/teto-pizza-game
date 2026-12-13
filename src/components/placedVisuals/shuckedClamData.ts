/**
 * Pure layout and bake-palette data for the Topping Visuals 2.0 (Issue #824, Cycle 32 new-haven-apizza)
 * shucked clams (`ShuckedClams.tsx`).
 *
 * A New Haven white clam pie is made with freshly shucked littleneck clams: the meat goes on the pie out
 * of the shell, whole or chopped into pieces (Frank Pepe's recipe uses about 18 shucked littlenecks on a
 * 10-inch pie). So on this recipe the placed clam is the shucked meat, not the opened half shell the
 * vongole uses: a soft, lumpy oval of ivory mantle with a wavy darker lip, a plump pink-orange foot folded over
 * the middle and a cream adductor knob at each end, with a few chopped bits around it.
 * Raw the meat is translucent grey-beige and wet; baked it firms up, turns opaque ivory and orange and
 * shrinks; over-baked it dries and browns at the edges.
 */
import { CLAM_GLYPH_DIAMETER_RATIO, CLAM_ROTATION_RANGE_DEGREES } from "./clamPlacedData";

export type ShuckedClamBakeState = "raw" | "warmed" | "cooked" | "charred";

/** Recipes whose clams are shucked out of the shell (the New Haven white clam pie). Every other recipe keeps the half-shell clams. */
export const SHUCKED_CLAM_RECIPE_IDS: ReadonlySet<string> = new Set(["new-haven-apizza"]);

export function usesShuckedClams(recipeId?: string): boolean {
  return recipeId !== undefined && SHUCKED_CLAM_RECIPE_IDS.has(recipeId);
}

/**
 * The placed box keeps the clam's 28% of the dough diameter (PizzaStage and the reference views size
 * every clam by ingredient id). One meat spans ~20/64 of the box, i.e. ~9% of the dough: about 2.3 cm
 * on a 25 cm pie, the size of a shucked littleneck (shell 2.5-5 cm). Three meats and two chopped bits per
 * piece make the three taps about nine clams, the density of the real pie.
 */
export const SHUCKED_CLAM_GLYPH_DIAMETER_RATIO = CLAM_GLYPH_DIAMETER_RATIO;
export const SHUCKED_CLAM_ROTATION_RANGE_DEGREES = CLAM_ROTATION_RANGE_DEGREES;

export interface ShuckedClamGeometry {
  /** The plump, lumpy mantle body (no shell), about 1.3 times as long as it is wide. */
  readonly mantleD: string;
  /** The wavy, darker mantle lip along the belly (stroked). */
  readonly frillD: string;
  /** A second, inner wave of the lip. */
  readonly innerFrillD: string;
  /** The plump pink-orange foot folded across the middle. */
  readonly footD: string;
  /** Lighter fold on the foot. */
  readonly footFoldD: string;
  /** Wet highlight. */
  readonly glossD: string;
  /** The two cream adductor muscles, one at each end (low contrast: they are part of the meat). */
  readonly adductors: readonly { readonly cx: number; readonly cy: number; readonly rx: number; readonly ry: number }[];
}

export const SHUCKED_CLAM_MEAT: ShuckedClamGeometry = {
  mantleD:
    "M -10.6 -1.2 C -11.2 -5.6 -6.4 -8.6 -1.6 -8 C 1.2 -8.9 5.2 -8.2 7.6 -6.2 C 10.6 -4.4 12 -1 11 2.2 C 10.2 5.4 7.4 7.6 3.6 7.8 C 0.8 8.8 -3.4 8.6 -6.4 7 C -9.6 5.4 -10.2 2.2 -10.6 -1.2 Z",
  frillD: "M -10.2 0.4 Q -10 2.6 -8.6 4 Q -7.6 5.8 -5.6 6.6 Q -3.4 7.8 -0.8 7.6 Q 1.8 8.1 4 7.1 Q 6.6 6.7 8.6 4.9 Q 10.2 3.6 10.6 1.4",
  innerFrillD: "M -8.6 1.4 Q -7.8 3.4 -6 4.6 Q -3.8 5.8 -1 5.8 Q 2 6.1 4.4 5.2 Q 6.8 4.6 8.4 2.8",
  footD: "M -6.4 -2.4 C -5.2 -6 0.4 -6.8 4.6 -5 C 7.6 -3.8 8.2 -1 6.2 0.4 C 4.2 1.8 1 1.2 -1.4 2.4 C -3.8 3.8 -6.4 3.4 -7 1.4 C -7.4 0.2 -7 -1.2 -6.4 -2.4 Z",
  footFoldD: "M -4.6 -1.2 Q -1.2 -3.6 3.8 -3",
  glossD: "M -7.8 -4.4 Q -4 -7.2 1.4 -6.8",
  adductors: [
    { cx: -7.6, cy: 3.6, rx: 1.9, ry: 1.5 },
    { cx: 7.9, cy: 2.4, rx: 1.8, ry: 1.5 },
  ],
};

/** A chopped piece of clam: a soft lumpy nugget, part mantle and part foot. */
export const SHUCKED_CLAM_BIT = {
  bodyD: "M -3.2 -1.2 C -2.6 -3 0.2 -3.4 2 -2.6 C 3.8 -1.8 4 0.8 2.8 2.2 C 1.4 3.4 -1.6 3.2 -2.8 2 C -3.8 1 -3.6 -0.2 -3.2 -1.2 Z",
  footD: "M -0.9 -2 C 0.8 -2.6 2.6 -1.6 2.6 0 C 2.4 1.2 0.8 1.4 -0.2 0.8 C -1.2 0.2 -1.6 -1.2 -0.9 -2 Z",
  lipD: "M -3 0.8 Q -2.2 2.6 0 2.8 Q 1.8 2.8 2.8 1.8",
} as const;

/** Extent of one meat around its own origin, before placement scale. */
export const SHUCKED_CLAM_MEAT_REACH = 14;

export interface ShuckedClamPlacement {
  readonly id: string;
  readonly kind: "meat" | "bit";
  readonly cx: number;
  readonly cy: number;
  readonly angle: number;
  readonly scale: number;
  /** Non-uniform stretch so no two meats share an outline. */
  readonly stretch: readonly [number, number];
}

/** Three whole meats lying at different angles and two chopped bits beside them. Drawn back to front. */
export const SHUCKED_CLAM_PLACEMENTS: readonly ShuckedClamPlacement[] = [
  { id: "b1", kind: "bit", cx: 14.5, cy: 41, angle: 24, scale: 1.05, stretch: [1, 0.9] },
  { id: "m1", kind: "meat", cx: 22, cy: 23, angle: -28, scale: 0.88, stretch: [1, 0.94] },
  { id: "m2", kind: "meat", cx: 43, cy: 29, angle: 62, scale: 0.84, stretch: [0.94, 1.04] },
  { id: "m3", kind: "meat", cx: 31, cy: 44.5, angle: 166, scale: 0.9, stretch: [1.04, 0.92] },
  { id: "b2", kind: "bit", cx: 49, cy: 47.5, angle: -58, scale: 1.15, stretch: [0.92, 1] },
];

export interface ShuckedClamPalette {
  readonly mantle: string;
  readonly mantleOpacity: number;
  readonly frill: string;
  readonly foot: string;
  readonly adductor: string;
  /** Lighter fold on the foot. */
  readonly footFold: string;
  readonly gloss: string;
  readonly glossOpacity: number;
  /** Clam juice / oil sheen pooled around the meat on the white pie. */
  readonly juice: string;
  readonly juiceOpacity: number;
  readonly shadow: string;
  readonly shadowOpacity: number;
  /** Browned, dried edge once over-baked (0 = none). */
  readonly singe: string;
  readonly singeOpacity: number;
  /** The meat firms and shrinks as it cooks. */
  readonly meatScale: number;
}

export const SHUCKED_CLAM_PALETTE: Record<ShuckedClamBakeState, ShuckedClamPalette> = {
  raw: {
    mantle: "#d6c9b6",
    mantleOpacity: 0.84,
    frill: "#8c7a6a",
    foot: "#d79c86",
    adductor: "#e8ddcc",
    footFold: "#ecccbd",
    gloss: "#ffffff",
    glossOpacity: 0.8,
    juice: "#c9b48a",
    juiceOpacity: 0.28,
    shadow: "#2d2014",
    shadowOpacity: 0.22,
    singe: "#6b3a17",
    singeOpacity: 0,
    meatScale: 1,
  },
  warmed: {
    mantle: "#e2d4bd",
    mantleOpacity: 0.9,
    frill: "#8a7360",
    foot: "#dc966f",
    adductor: "#efe5d3",
    footFold: "#f0c8ae",
    gloss: "#ffffff",
    glossOpacity: 0.75,
    juice: "#cdb382",
    juiceOpacity: 0.24,
    shadow: "#2d2014",
    shadowOpacity: 0.25,
    singe: "#6b3a17",
    singeOpacity: 0,
    meatScale: 0.96,
  },
  cooked: {
    mantle: "#efdfc2",
    mantleOpacity: 1,
    frill: "#8e6b4e",
    foot: "#e4895a",
    adductor: "#f7eedc",
    footFold: "#f5bb94",
    gloss: "#fffaf0",
    glossOpacity: 0.7,
    juice: "#d2ad6c",
    juiceOpacity: 0.2,
    shadow: "#2d2014",
    shadowOpacity: 0.28,
    singe: "#6b3a17",
    singeOpacity: 0,
    meatScale: 0.9,
  },
  charred: {
    mantle: "#d5b084",
    mantleOpacity: 1,
    frill: "#62401f",
    foot: "#b3622f",
    adductor: "#e2caa2",
    footFold: "#cf8f5c",
    gloss: "#fff3e0",
    glossOpacity: 0.4,
    juice: "#a8763a",
    juiceOpacity: 0.18,
    shadow: "#2d2014",
    shadowOpacity: 0.32,
    singe: "#6b3a17",
    singeOpacity: 0.55,
    meatScale: 0.84,
  },
};

/** Maps continuous `bakeHeat` (0 = raw, 1 = ideal target center, 2 = burnt) into the four visual states (same thresholds as the half-shell clams). */
export function shuckedClamBakeState(bakeHeat = 0): ShuckedClamBakeState {
  if (bakeHeat < 0.25) return "raw";
  if (bakeHeat < 0.65) return "warmed";
  if (bakeHeat < 1.35) return "cooked";
  return "charred";
}
