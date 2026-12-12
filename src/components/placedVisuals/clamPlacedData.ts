/**
 * Pure layout and bake-palette data for the Topping Visuals 2.0 (Issue #824, Cycle 30 vongole)
 * placed clams (`ClamPlaced.tsx`).
 *
 * Clams on a pizza alle vongole are small asari / Manila clams (Ruditapes philippinarum) opened in
 * the pan and laid on the pie in the half shell: one valve lying cup-up, its glossy white inside stained
 * violet towards the edge, a thin rim of the brown-and-cream patterned outside showing at the margin,
 * and the plump clam inside -- an ivory mantle with a darker frilled edge around a tan-orange foot.
 * Raw the meat is translucent grey-beige; baked it firms up, turns opaque ivory and orange, and shrinks
 * a little in its shell; over-baked it dries and browns at the edges.
 */

export type ClamBakeState = "raw" | "warmed" | "cooked" | "charred";

/**
 * Target placed glyph box width as a fraction of the pizza dough diameter.
 * One half shell spans ~31/64 of the viewBox, i.e. ~13.5% of the dough -- about 4 cm on a 30 cm
 * pizza, the length of a medium Manila clam (3.8-4.5 cm market grade). Two shells per piece keep the
 * three pieces from reading as a sparse sprinkle, close to the 30% shrimp pair of Cycle 28.
 */
export const CLAM_GLYPH_DIAMETER_RATIO = 0.28;

/** Rotation dispersion so the three pieces never look like the same stamp. */
export const CLAM_ROTATION_RANGE_DEGREES = 180;

/**
 * One valve outline around (0, 0): the beak (umbo) at the top, slightly towards the front, a rounded
 * longer back end on the right and a fuller belly edge at the bottom -- the elongated oval of an asari,
 * about 1.4 times as long as it is tall.
 */
export const CLAM_VALVE_D =
  "M -4 -11.5 C 2 -12.2 11 -8.4 14.6 -1.2 C 16.2 4.2 11.2 10.4 3 11.2 C -6 11.8 -13.6 8 -15.2 1 C -15.8 -5 -10.2 -11 -4 -11.5 Z";

/** Extent of one valve around its own origin, before placement scale. */
export const CLAM_VALVE_REACH = 18;

/** How much of the outline the inside of the shell takes up; the rest is the outer rim. */
export const CLAM_NACRE_SCALE = 0.86;

/** The violet stain sits along the margin; the bright white middle covers the rest, pulled towards the beak. */
export const CLAM_NACRE_CORE = { scale: 0.7, dx: -1.4, dy: -1.2 } as const;

export interface ClamMeatGeometry {
  /** The ivory mantle: the plump body filling the cup. */
  readonly mantleD: string;
  /** The frilled mantle edge (stroked, not filled). */
  readonly fringeD: string;
  /** The tan-orange foot folded across the body. */
  readonly footD: string;
  /** Dark siphon tips at the back end. */
  readonly siphonD: string;
  /** Wet highlight on the meat. */
  readonly glossD: string;
}

export const CLAM_MEAT: ClamMeatGeometry = {
  mantleD: "M -9 1.4 C -9.6 -4.6 -3.6 -7.6 2.6 -7 C 8.6 -6.4 11.6 -2.2 10.6 2.6 C 9.6 7 3.8 8.4 -1.6 8 C -6.2 7.6 -8.6 5.2 -9 1.4 Z",
  fringeD: "M -8.6 3.4 Q -7.4 6.4 -4.6 7.2 Q -1.4 8.6 1.6 7.8 Q 5 8 7.4 6 Q 10 4.4 10.2 1.6",
  footD: "M -5.4 0.6 C -4.6 -3.4 0.4 -4.8 4 -3.4 C 6.6 -2.4 6.8 0.4 4.6 1.8 C 1.6 3.6 -3 3.6 -5.4 0.6 Z",
  siphonD: "M 9.4 -1.6 Q 11.4 -1.2 11.6 0.6 Q 10.4 0.4 9.6 0.8 Z",
  glossD: "M -3.4 -4.4 Q 0.4 -5.8 4.2 -4.6",
};

/** Speckled outer-shell pattern along the rim: dashes of the darker pattern colour. */
export const CLAM_RIM_DASH = "1.3 1.7";

export interface ClamPlacement {
  readonly id: string;
  readonly cx: number;
  readonly cy: number;
  readonly angle: number;
  readonly scale: number;
}

/**
 * Two half shells per piece, the second turned around and nested against the first, as clams settle
 * on the pie. Drawn back to front.
 */
export const CLAM_PLACEMENTS: readonly ClamPlacement[] = [
  { id: "c1", cx: 24, cy: 24, angle: -18, scale: 0.94 },
  { id: "c2", cx: 41, cy: 41, angle: 158, scale: 1.0 },
];

export interface ClamPalette {
  /** Outside of the shell, showing as the rim. */
  readonly shellOuter: string;
  readonly shellPattern: string;
  readonly shellOutline: string;
  /** Violet stain at the inner margin. */
  readonly nacreStain: string;
  /** Glossy white middle of the inside. */
  readonly nacre: string;
  readonly mantle: string;
  readonly mantleOpacity: number;
  readonly fringe: string;
  readonly foot: string;
  readonly siphon: string;
  readonly gloss: string;
  readonly glossOpacity: number;
  readonly shadow: string;
  readonly shadowOpacity: number;
  /** Browned, dried meat edge once over-baked (0 = none). */
  readonly singeOpacity: number;
  readonly singe: string;
  /** The meat firms and shrinks in its shell as it cooks. */
  readonly meatScale: number;
}

export const CLAM_PALETTE: Record<ClamBakeState, ClamPalette> = {
  raw: {
    shellOuter: "#b49a76",
    shellPattern: "#5f4a33",
    shellOutline: "#3f2f1e",
    nacreStain: "#9d86ad",
    nacre: "#f2efe9",
    mantle: "#d5c5b4",
    mantleOpacity: 0.88,
    fringe: "#8a7562",
    foot: "#cf9b74",
    siphon: "#6a5446",
    gloss: "#ffffff",
    glossOpacity: 0.75,
    shadow: "#2d2014",
    shadowOpacity: 0.3,
    singeOpacity: 0,
    singe: "#7a4a22",
    meatScale: 1,
  },
  warmed: {
    shellOuter: "#ae9370",
    shellPattern: "#5a452f",
    shellOutline: "#3f2f1e",
    nacreStain: "#9a7fa6",
    nacre: "#f4eee4",
    mantle: "#e6d4bc",
    mantleOpacity: 0.95,
    fringe: "#8c6f55",
    foot: "#dc9a64",
    siphon: "#6a4c3a",
    gloss: "#ffffff",
    glossOpacity: 0.75,
    shadow: "#2d2014",
    shadowOpacity: 0.32,
    singeOpacity: 0,
    singe: "#7a4a22",
    meatScale: 0.97,
  },
  cooked: {
    shellOuter: "#a88a63",
    shellPattern: "#55402a",
    shellOutline: "#3a2a1a",
    nacreStain: "#94789c",
    nacre: "#f6ecdc",
    mantle: "#f2e0c2",
    mantleOpacity: 1,
    fringe: "#8f6a48",
    foot: "#e2914f",
    siphon: "#664530",
    gloss: "#ffffff",
    glossOpacity: 0.82,
    shadow: "#2d2014",
    shadowOpacity: 0.34,
    singeOpacity: 0,
    singe: "#7a4a22",
    meatScale: 0.93,
  },
  charred: {
    shellOuter: "#8c6c48",
    shellPattern: "#3e2b18",
    shellOutline: "#2a1c0f",
    nacreStain: "#7c6070",
    nacre: "#e9d6b8",
    mantle: "#d6b48a",
    mantleOpacity: 1,
    fringe: "#6b4426",
    foot: "#b4672e",
    siphon: "#3f2614",
    gloss: "#fff3e0",
    glossOpacity: 0.45,
    shadow: "#2d2014",
    shadowOpacity: 0.38,
    singeOpacity: 0.5,
    singe: "#6b3a17",
    meatScale: 0.86,
  },
};

/** Maps continuous `bakeHeat` (0 = raw, 1 = ideal target center, 2 = burnt) into discrete visual states for clams. */
export function clamBakeState(bakeHeat = 0): ClamBakeState {
  if (bakeHeat < 0.25) return "raw";
  if (bakeHeat < 0.65) return "warmed";
  if (bakeHeat < 1.35) return "cooked";
  return "charred";
}
