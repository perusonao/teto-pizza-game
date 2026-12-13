/**
 * Geometry and bake palette for the placed oregano scatter (Topping Visuals 2.0, Issue #824; Cycle 8 marinara, refreshed
 * in Cycle 31 chilean-napolitana).
 *
 * Oregano on a pizza is dried, crumbled oregano rubbed between the fingers over the pie: a loose pinch of small crumbled
 * leaf pieces (some curled), finer flecks, dust-like specks and a few short stalk bits, in grey-olive to dusty sage
 * greens. Cycle 8 drew it as 28 hand-placed flakes with one fixed look; Cycle 31 brings the flakes closer to real size,
 * makes the pinch denser towards the middle and feathered at the edge, and makes it follow the bake and turn per piece
 * like the other herb scatters (rosemary, parsley). The selection icon (`oregano-flakes` mound) is untouched.
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type OreganoBakeState = "raw" | "warmed" | "toasted" | "charred";
export type OreganoFlakeTone = "deep" | "olive" | "sage" | "dusty" | "dry";
export type OreganoShape = "crumb" | "curl" | "fleck" | "stalk" | "speck";

/**
 * Placed glyph box width as a fraction of dough diameter across PREPARE, CUT, RESULT, and references (unchanged since
 * Cycle 8; the rosemary and parsley scatters match it). One viewBox unit is 0.34 / 64 = 0.53% of the dough, about 1.6 mm
 * on a 30 cm pizza. Crumbled dried oregano is mostly 1-4 mm: the crumbs here span ~2.6-3.8 units (4-6 mm, the largest
 * pieces in a pinch), the flecks ~1.6-2 units and the specks ~1 unit, so a pinch reads as fine herb dust and crumbs over
 * the cheese rather than as cut leaves. (Cycle 8's largest shreds spanned ~6 units, about 10 mm.)
 */
export const OREGANO_GLYPH_DIAMETER_RATIO = 0.34;

/** Rotation dispersion so two pinches never look like the same stamp (same as the rosemary and parsley scatters). */
export const OREGANO_ROTATION_RANGE_DEGREES = 180;

/** Silhouettes centred on (0, 0) at scale 1. */
export const OREGANO_SHAPES: Readonly<Record<OreganoShape, string>> = {
  // A crumbled leaf piece: an irregular torn polygon with one rounded edge (the leaf margin).
  crumb: "M -1.6 -0.4 Q -1.1 -1.3 -0.1 -1.1 L 0.9 -1.3 L 1.7 -0.3 L 1.2 0.5 L 1.4 1 L 0.2 1.2 Q -0.9 1.3 -1.5 0.6 Z",
  // A leaf fragment that dried curled: a thick crescent.
  curl: "M -1.7 0.4 Q -0.8 -1.4 1.0 -1.0 Q 1.8 -0.7 1.6 0.1 Q 0.6 -0.4 -0.3 0.3 Q -0.9 0.9 -1.7 0.4 Z",
  fleck: "M -0.9 -0.3 L 0 -0.8 L 0.9 -0.4 L 0.7 0.5 L -0.4 0.7 Z",
  // A short dried stalk bit.
  stalk: "M -1.6 -0.22 L 1.6 -0.3 L 1.65 0.18 L -1.55 0.26 Z",
  speck: "M -0.5 -0.3 L 0.3 -0.5 L 0.55 0.15 L -0.1 0.5 L -0.55 0.2 Z",
};

/** Furthest point of any silhouette from its centre (unscaled). */
export const OREGANO_SHAPE_REACH = 1.9;

export interface OreganoFlake {
  readonly id: string;
  readonly cx: number;
  readonly cy: number;
  readonly angle: number;
  readonly scale: number;
  readonly shape: OreganoShape;
  readonly tone: OreganoFlakeTone;
  readonly opacity: number;
  /** Whether this piece browns at the edge in the oven. */
  readonly toastEdge: boolean;
}

/** Shapes in drawing order. 52 pieces: 11 crumbs, 6 curls, 13 flecks, 5 stalks, 17 specks. */
const SHAPE_PLAN: readonly OreganoShape[] = [
  "crumb", "speck", "fleck", "curl", "speck", "crumb", "fleck", "speck", "stalk", "crumb",
  "speck", "fleck", "curl", "speck", "crumb", "fleck", "speck", "crumb", "speck", "fleck",
  "curl", "speck", "stalk", "crumb", "fleck", "speck", "crumb", "speck", "fleck", "curl",
  "speck", "crumb", "fleck", "speck", "stalk", "fleck", "speck", "crumb", "speck", "fleck",
  "curl", "speck", "fleck", "speck", "crumb", "speck", "fleck", "curl", "stalk", "crumb",
  "fleck", "stalk",
];
const TONES: readonly OreganoFlakeTone[] = ["olive", "deep", "sage", "olive", "dusty", "deep", "dry", "sage", "olive"];
const SHAPE_SCALE: Readonly<Record<OreganoShape, number>> = { crumb: 1.05, curl: 1.0, fleck: 1.05, stalk: 0.9, speck: 1.0 };

/** Small deterministic pseudo-random sequence (so the art is identical on every render and in tests). */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const r1 = (n: number) => Number(n.toFixed(1));

/** Radius of the pinch inside the 64x64 box (pieces are kept clear of the box edge). */
export const OREGANO_PINCH_RADIUS = 26;

function buildFlakes(): OreganoFlake[] {
  const rand = seeded(31);
  const n = SHAPE_PLAN.length;
  return SHAPE_PLAN.map((shape, i) => {
    // Sunflower spread with a power above 0.5: denser where the fingers rubbed, feathering out towards the rim.
    const r = OREGANO_PINCH_RADIUS * Math.pow((i + 0.5) / n, 0.62) * (0.88 + rand() * 0.12);
    const a = (i * 137.508 + (rand() - 0.5) * 30) * (Math.PI / 180);
    const scale = SHAPE_SCALE[shape] * (0.85 + rand() * 0.3);
    const outer = i >= n * 0.75;
    return {
      id: `o${i + 1}`,
      cx: r1(32 + r * Math.cos(a)),
      cy: r1(32 + r * Math.sin(a)),
      angle: Math.round(rand() * 360),
      scale: Number(scale.toFixed(2)),
      shape,
      tone: TONES[i % TONES.length],
      // The outer pieces fade a little, like dust at the edge of a pinch.
      opacity: Number((outer ? 0.8 + rand() * 0.1 : 0.9 + rand() * 0.1).toFixed(2)),
      toastEdge: shape === "crumb" || (shape === "curl" && i % 2 === 0),
    };
  });
}

export const OREGANO_FLAKES: readonly OreganoFlake[] = buildFlakes();

export interface OreganoPalette {
  readonly tones: Readonly<Record<OreganoFlakeTone, string>>;
  /** Thin edge on the crumbs and curls only (no cartoon outline on the dust). */
  readonly edge: string;
  readonly edgeOpacity: number;
  /** Browned edge on the pieces that toast (opacity 0 = none). */
  readonly toast: string;
  readonly toastOpacity: number;
  /** Tiny oil glint on the crumbs as the cheese fat reaches them. */
  readonly sheenOpacity: number;
}

export const OREGANO_PALETTE: Readonly<Record<OreganoBakeState, OreganoPalette>> = {
  // Dried oregano straight from the jar: grey-olive and dusty sage, a few darker and a few straw-brown bits.
  raw: {
    tones: { deep: "#34461b", olive: "#4f6328", sage: "#6f8441", dusty: "#8b9a5c", dry: "#6e5f2f" },
    edge: "#1f2c0d",
    edgeOpacity: 0.4,
    toast: "#5a4317",
    toastOpacity: 0,
    sheenOpacity: 0,
  },
  // Warmed in the oil from the cheese: a touch deeper and glossier, still clearly green.
  warmed: {
    tones: { deep: "#2f4118", olive: "#485c24", sage: "#667a3b", dusty: "#7f8f53", dry: "#67582b" },
    edge: "#1c280b",
    edgeOpacity: 0.42,
    toast: "#5a4317",
    toastOpacity: 0,
    sheenOpacity: 0.35,
  },
  // Baked: darker olive with browned crumb edges (the oven toasts dried herbs quickly).
  toasted: {
    tones: { deep: "#2b3916", olive: "#43511f", sage: "#5c6c33", dusty: "#728047", dry: "#5f4d24" },
    edge: "#1b240b",
    edgeOpacity: 0.45,
    toast: "#5e4216",
    toastOpacity: 0.6,
    sheenOpacity: 0.4,
  },
  // Over-baked: scorched brown-black herb bits.
  charred: {
    tones: { deep: "#231d0e", olive: "#33301a", sage: "#45401f", dusty: "#544b28", dry: "#3d2a12" },
    edge: "#140f06",
    edgeOpacity: 0.5,
    toast: "#2a170a",
    toastOpacity: 0.85,
    sheenOpacity: 0.15,
  },
};

/** Maps continuous `bakeHeat` (0 = raw, 1 = ideal target centre, 2 = burnt) to the oregano's visual state. */
export function oreganoBakeState(bakeHeat = 0): OreganoBakeState {
  if (bakeHeat < 0.25) return "raw";
  if (bakeHeat < 0.65) return "warmed";
  if (bakeHeat < 1.35) return "toasted";
  return "charred";
}
