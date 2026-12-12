/**
 * Pure layout and bake-palette data for the Topping Visuals 2.0 (Issue #824, Cycle 32 new-haven-apizza)
 * shucked clams (`ShuckedClams.tsx`).
 *
 * A New Haven white clam pie is made with freshly shucked littleneck clams: the meat goes on the pie out
 * of the shell, whole or chopped into pieces (Frank Pepe's recipe uses about 18 shucked littlenecks on a
 * 10-inch pie). So on this recipe the placed clam is the shucked meat, not the opened half shell the
 * vongole uses: a plump oval of ivory mantle with a darker frilled margin, a tan-orange foot folded over
 * the middle, a cream adductor knob at each end and a dark siphon tip, with a few chopped bits around it.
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
  /** The plump mantle body, about 1.5 times as long as it is wide. */
  readonly mantleD: string;
  /** The darker frilled mantle margin along the belly (stroked). */
  readonly frillD: string;
  /** The tan-orange foot folded across the middle. */
  readonly footD: string;
  /** Dark siphon tip at the back end. */
  readonly siphonD: string;
  /** Wet highlight. */
  readonly glossD: string;
  /** The two cream adductor muscles, one at each end. */
  readonly adductors: readonly { readonly cx: number; readonly cy: number; readonly rx: number; readonly ry: number }[];
}

export const SHUCKED_CLAM_MEAT: ShuckedClamGeometry = {
  mantleD: "M -11.5 1 C -12 -4.6 -6.6 -8 -0.2 -7.8 C 6.2 -7.6 11.8 -4.4 12 0.4 C 12.2 5 7.6 8 1.2 8.2 C -5.6 8.4 -11 6 -11.5 1 Z",
  frillD: "M -11 2.4 Q -9.4 6.6 -4.4 7.6 Q 0.6 8.6 5.4 7.4 Q 10 6.2 11.6 2.2",
  footD: "M -7.8 -0.6 C -6.4 -4.6 0.6 -5.6 5.6 -3.2 C 8.2 -2 7.8 0.6 5 0.6 C 1.4 0.4 -3 1.4 -5.6 2.8 C -7.4 3.6 -8.6 1.4 -7.8 -0.6 Z",
  siphonD: "M 10.6 -2.6 Q 13.8 -2.4 13.8 -0.4 Q 12.2 -0.1 10.8 0 Z",
  glossD: "M -7.6 -4 Q -2.8 -7 3.6 -6.4",
  adductors: [
    { cx: -8.8, cy: 3.4, rx: 2.4, ry: 1.9 },
    { cx: 8.6, cy: 3, rx: 2.2, ry: 1.8 },
  ],
};

/** A chopped piece of clam: an irregular nugget, part mantle and part foot. */
export const SHUCKED_CLAM_BIT = {
  bodyD: "M -3.4 -1.6 L -0.6 -3.2 L 3 -2.4 L 3.8 0.8 L 1.2 3 L -2.8 2.6 L -3.9 0.6 Z",
  footD: "M -0.8 -2.3 L 2.5 -1.8 L 2.8 0.6 L 0.4 1.5 L -1.2 0.2 Z",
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
}

/** Three whole meats lying at different angles and two chopped bits beside them. Drawn back to front. */
export const SHUCKED_CLAM_PLACEMENTS: readonly ShuckedClamPlacement[] = [
  { id: "b1", kind: "bit", cx: 15.5, cy: 41, angle: 24, scale: 1 },
  { id: "m1", kind: "meat", cx: 22, cy: 23.5, angle: -24, scale: 0.86 },
  { id: "m2", kind: "meat", cx: 42.5, cy: 29, angle: 38, scale: 0.82 },
  { id: "m3", kind: "meat", cx: 31, cy: 44, angle: 172, scale: 0.88 },
  { id: "b2", kind: "bit", cx: 48.5, cy: 47, angle: -58, scale: 1.1 },
];

export interface ShuckedClamPalette {
  readonly mantle: string;
  readonly mantleOpacity: number;
  readonly frill: string;
  readonly foot: string;
  readonly adductor: string;
  readonly siphon: string;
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
    mantle: "#d8cab5",
    mantleOpacity: 0.86,
    frill: "#7b6a5c",
    foot: "#cf9a74",
    adductor: "#eee6d8",
    siphon: "#5e4a3e",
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
    mantle: "#e4d5bd",
    mantleOpacity: 0.92,
    frill: "#745e4c",
    foot: "#d9955f",
    adductor: "#f3eadb",
    siphon: "#5c4434",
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
    mantle: "#f1e1c4",
    mantleOpacity: 1,
    frill: "#6e5038",
    foot: "#e08b4b",
    adductor: "#fbf2e1",
    siphon: "#583a26",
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
    mantle: "#d7b386",
    mantleOpacity: 1,
    frill: "#5a3a22",
    foot: "#b0652c",
    adductor: "#e8d2ae",
    siphon: "#3a2414",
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
