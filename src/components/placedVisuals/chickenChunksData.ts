/**
 * Geometry and bake-heat palette for placed chicken (Topping Visuals 2.0, Issue #824 Cycle 27 pesto-pollo).
 *
 * Replaces the bone-in drumstick emoji on the pizza surface with three boneless grilled pieces, as in the real references
 * (`docs/reports/topping-visuals-2/real-refs/pesto-chicken-pizza.jpg`, `grilled-chicken-pizza-pieces.jpg`): irregular torn / diced
 * shapes, pale ivory meat with visible fibre, a golden-brown crust on one side, grill marks and pepper / herb flecks.
 *
 * Pure data only -- no DOM, no React.
 */

export type ChickenBakeState = "raw" | "warming" | "roasted" | "charred";

export interface ChickenChunk {
  readonly id: string;
  /** Outline in the 64x64 viewBox. */
  readonly bodyD: string;
  /** The lighter cut face inside the outline. */
  readonly faceD: string;
  /** The golden-brown crust along one side. */
  readonly crustD: string;
  /** Meat fibre lines on the cut face. */
  readonly fibreD: string;
  /** Irregular browned patches on the cut face. */
  readonly brownedD: string;
  /** A short grill mark. */
  readonly grillD: string;
  /** Pepper / herb flecks as [cx, cy, r, kind]. */
  readonly flecks: readonly (readonly [number, number, number, "pepper" | "herb"])[];
}

/**
 * Placed glyph box width as a fraction of dough diameter. The largest piece spans about 34 of 64 units, so it covers about 18% of the
 * pizza and the smallest about 12% -- the upper end of the 10-18% seen on the references, so the meat reads clearly on a phone.
 */
export const CHICKEN_GLYPH_DIAMETER_RATIO = 0.34;

/** Full-circle (+/-180 deg) deterministic rotation dispersion, so neighbouring placements do not look stamped. */
export const CHICKEN_ROTATION_RANGE_DEGREES = 180;

export const CHICKEN_CHUNKS: readonly ChickenChunk[] = [
  {
    id: "large",
    bodyD:
      "M 7 22 C 8 15 14 13 19 10 C 25 6.5 31 9 35 12 C 40 13.5 41.5 18 40 23 C 41.5 28 38 33 32 33.5 C 27 37 20 36 16 33 C 10 33 6 28 7 22 Z",
    faceD:
      "M 11 21.5 C 12 17 17 16 21 13.5 C 25.5 11 30 13 33 15.5 C 36.5 17 37 20 36 23 C 36.5 26.5 34 29.5 30 29.5 C 26 32 21 31.5 18 29.5 C 13.5 29 10.5 25.5 11 21.5 Z",
    crustD:
      "M 7.6 24.5 C 8 29 12 32.6 16.4 32.6 C 20.6 35.8 27 36.4 31.8 33 C 36 32.6 39 29.8 39.8 26.4 C 36 28.6 34.2 30.4 30.2 30.2 C 26 32.8 20.6 32.4 17.6 30.2 C 13 29.8 9.4 27.4 7.6 24.5 Z",
    fibreD: "M 14.5 22 C 19 19 23 18.5 28 16.5 M 15.5 26 C 21 23.5 27 23.5 33 20 M 22 28.5 C 26 27.5 29.5 26.5 32.5 24.5",
    brownedD:
      "M 25 13.5 C 29 12.5 34 15 35 18.5 C 32 19.5 31 17.5 28.5 18 C 26.5 18 24 15.5 25 13.5 Z M 13 23.5 C 15.5 22.5 18 24.5 17.5 27 C 15 28.5 12.5 26.5 13 23.5 Z",
    grillD: "M 22 20 C 24 22 25.5 24 26.5 26.5",
    flecks: [
      [15, 19, 0.9, "pepper"],
      [24, 21.5, 0.75, "herb"],
      [31, 27, 0.85, "pepper"],
      [20, 28, 0.7, "herb"],
      [30, 15.5, 0.65, "pepper"],
    ],
  },
  {
    id: "medium",
    bodyD:
      "M 33 36 C 36 31 42 32.5 46 30 C 51 29 55 33 56 37.5 C 59.5 41 58 47 54 49.5 C 52 54.5 45 56 41 53 C 35.5 53.5 31.5 49 33 44.5 C 30.5 41.5 31 38.5 33 36 Z",
    faceD:
      "M 36.5 37.5 C 39 34.5 43 35.5 46.5 33.5 C 50 33 52.5 36 53 39 C 55.5 41.5 54.5 45.5 51.5 47 C 50 50.5 45 51.5 42 49.5 C 38 49.8 35.5 47 36.5 44 C 34.8 42 35 39.5 36.5 37.5 Z",
    crustD:
      "M 56 37.8 C 59.2 41.2 57.8 46.8 54 49.2 C 52 54.2 45.2 55.6 41.2 52.8 C 37.4 53.2 34.4 51 33.4 48.2 C 36.4 49.4 38.4 51 42 50 C 45.4 52.2 50.4 50.8 52 47.4 C 55.6 45.6 56.6 41.8 56 37.8 Z",
    fibreD: "M 39 40 C 43 39.5 46.5 37.5 50 37 M 38.5 44.5 C 43 45 47.5 43 52 42 M 42.5 48 C 45 48 47.5 47.2 49.5 46",
    brownedD:
      "M 45 34.5 C 49 33.5 52.5 36.5 52.5 39.5 C 50 40.5 49 38 47 38 C 45.5 37.5 44 36 45 34.5 Z M 38 45 C 40.5 44.5 43 46.5 42.5 48.5 C 40 49.5 37.5 47.5 38 45 Z",
    grillD: "M 45 41 C 47 42.5 48.5 44.5 49 46.5",
    flecks: [
      [43, 42, 0.85, "pepper"],
      [49, 45, 0.7, "herb"],
      [39, 47, 0.65, "pepper"],
      [51, 38, 0.6, "herb"],
    ],
  },
  {
    id: "small",
    bodyD:
      "M 11 44 C 12 39.5 17 38 21 39.5 C 26 39 29.5 43 28.5 47.5 C 30 52 26 56.5 21.5 55.5 C 17 58 11.5 55 11.5 50.5 C 9.5 48.5 9.5 46 11 44 Z",
    faceD:
      "M 14 45 C 15 42 18 41.5 21 42.5 C 24.5 42 26.5 45 26 47.5 C 27 50.5 24.5 53 21.5 52.5 C 18.5 54.5 14.5 52.5 14.5 49.5 C 13 48 13 46.5 14 45 Z",
    crustD:
      "M 11.2 44.4 C 9.8 46.2 9.9 48.6 11.8 50.6 C 11.8 54.6 17 57.4 21.4 55.2 C 24.6 55.8 27.4 54 28.4 51.6 C 25.8 52.6 24.4 53.8 21.6 53 C 18 55 13.8 52.8 14 49.8 C 12 48.2 11.4 46.4 11.2 44.4 Z",
    fibreD: "M 15.5 46.5 C 18.5 45.5 21 45.5 24.5 44.5 M 16 50 C 19 49.5 22 49.5 25 48.5",
    brownedD: "M 20 43 C 23 42.5 25.8 44.5 25.5 46.8 C 23.5 47.2 22.8 45.6 21 45.6 C 20 45.2 19.4 44 20 43 Z",
    grillD: "M 17.5 49.5 C 19 50.5 20.5 51 22 51",
    flecks: [
      [17, 48, 0.7, "pepper"],
      [23, 47, 0.6, "herb"],
    ],
  },
];

export interface ChickenPalette {
  readonly outline: string;
  readonly side: string;
  readonly face: string;
  readonly crust: string;
  readonly crustOpacity: number;
  readonly fibre: string;
  readonly fibreOpacity: number;
  readonly grill: string;
  readonly grillOpacity: number;
  readonly pepper: string;
  readonly herb: string;
  readonly gloss: string;
  readonly glossOpacity: number;
  readonly shadow: string;
  readonly shadowOpacity: number;
}

/**
 * The pieces go on already grilled, so `raw` (just placed) is pale ivory with a light golden crust; baking deepens the crust and grill
 * marks, and overbaking turns them dark.
 */
export const CHICKEN_PALETTE: Readonly<Record<ChickenBakeState, ChickenPalette>> = {
  raw: {
    outline: "#946636",
    side: "#ead0ab",
    face: "#fbeedb",
    crust: "#c98a45",
    crustOpacity: 0.85,
    fibre: "#d2a877",
    fibreOpacity: 0.85,
    grill: "#a2642b",
    grillOpacity: 0.45,
    pepper: "#4a3520",
    herb: "#4f6b2a",
    gloss: "#fffaf0",
    glossOpacity: 0.65,
    shadow: "#2b1a08",
    shadowOpacity: 0.28,
  },
  warming: {
    outline: "#7f4f22",
    side: "#e3b878",
    face: "#f6dfb6",
    crust: "#bd7832",
    crustOpacity: 0.92,
    fibre: "#c99a63",
    fibreOpacity: 0.85,
    grill: "#8f5220",
    grillOpacity: 0.58,
    pepper: "#402d19",
    herb: "#475f25",
    gloss: "#fff8e9",
    glossOpacity: 0.7,
    shadow: "#261606",
    shadowOpacity: 0.3,
  },
  roasted: {
    outline: "#6e3f17",
    side: "#dca55a",
    face: "#f2d29b",
    crust: "#a95f1f",
    crustOpacity: 1,
    fibre: "#bb8244",
    fibreOpacity: 0.85,
    grill: "#6f3a12",
    grillOpacity: 0.72,
    pepper: "#332312",
    herb: "#3d511f",
    gloss: "#fff3db",
    glossOpacity: 0.75,
    shadow: "#201205",
    shadowOpacity: 0.34,
  },
  charred: {
    outline: "#3d210b",
    side: "#a56a30",
    face: "#c9995f",
    crust: "#63330e",
    crustOpacity: 1,
    fibre: "#8a5a2a",
    fibreOpacity: 0.8,
    grill: "#2f1705",
    grillOpacity: 0.92,
    pepper: "#1d1207",
    herb: "#28330f",
    gloss: "#ecd0a6",
    glossOpacity: 0.45,
    shadow: "#160b03",
    shadowOpacity: 0.4,
  },
};

export function chickenBakeState(bakeHeat = 0): ChickenBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}
