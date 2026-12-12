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
  "M -5 -12.4 C -2 -12.6 8 -9.6 13.6 -3 C 16.6 1.2 13.4 9 4.6 10.8 C -4.6 12.4 -13.2 9.4 -15 2.4 C -16.2 -3.4 -11.6 -9 -7.4 -11 C -6.6 -11.4 -5.8 -12.4 -5 -12.4 Z";

/** The dark hinge ligament running back from the beak along the top edge. */
export const CLAM_HINGE_D = "M -5.4 -11.2 Q -0.6 -11.2 4.4 -8.8";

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
  /** A second, inner fringe line: the mantle edge is a double frill. */
  readonly innerFringeD: string;
  /** Twin siphon tubes at the back end. */
  readonly siphonD: string;
  /** Wet highlight on the meat. */
  readonly glossD: string;
}

export const CLAM_MEAT: ClamMeatGeometry = {
  mantleD: "M -10.4 0.8 C -11 -4.8 -5.2 -8.4 0.4 -8.2 C 5.4 -8 10.6 -5.6 11.4 -0.6 C 12 4.2 8.6 7.8 2.6 8.4 C -3.4 9 -9.8 6.6 -10.4 0.8 Z",
  fringeD: "M -10 2.6 Q -8.6 6.6 -4.6 7.8 Q -0.6 9 3.2 8 Q 7.8 7.2 10 4.2 Q 11.6 1.8 11.2 -1.4",
  innerFringeD: "M -8.4 2.8 Q -6.8 5.6 -3.6 6.4 Q 0 7.2 3.4 6.4 Q 6.8 5.6 8.6 3.2",
  footD: "M -6.8 -1.6 C -5 -5.4 1.4 -6.2 5.2 -3.6 C 6.8 -2.4 6 -0.6 4 -0.8 C 0.8 -1.4 -2.6 -0.4 -4.6 1.4 C -6.2 2.6 -7.6 0.4 -6.8 -1.6 Z",
  siphonD: "M 9.6 -2.8 Q 12.2 -3 12.4 -1.4 Q 11 -1.2 9.8 -1 Z M 9.8 0 Q 12.2 0.2 12.2 1.8 Q 10.8 1.6 9.6 1.4 Z",
  glossD: "M -6.6 -3.6 Q -2.6 -7 3.4 -6.6",
};

/** Speckled outer-shell pattern along the rim: dashes of the darker pattern colour. */
export const CLAM_RIM_DASH = "0.8 1.4 1.6 1";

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
    shellOutline: "#5a4430",
    nacreStain: "#9d86ad",
    nacre: "#f2efe9",
    mantle: "#dcc9ae",
    mantleOpacity: 0.92,
    fringe: "#6f5644",
    foot: "#d29464",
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
    shellOutline: "#5a4430",
    nacreStain: "#9a7fa6",
    nacre: "#f4eee4",
    mantle: "#e6d4bc",
    mantleOpacity: 0.95,
    fringe: "#6f5340",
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
    shellOutline: "#533e2a",
    nacreStain: "#94789c",
    nacre: "#f6ecdc",
    mantle: "#f2e0c2",
    mantleOpacity: 1,
    fringe: "#704e33",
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
