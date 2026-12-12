/**
 * Geometry and bake palette for the placed parsley scatter (Topping Visuals 2.0, Issue #824 Cycle 30
 * vongole).
 *
 * Parsley on a pizza alle vongole is chopped flat-leaf (Italian) parsley scattered over the pie: a
 * loose pinch of torn leaf pieces with toothed edges, small chopped bits, fine specks and a few short
 * stem pieces, all a fresh bright green. Replaces the clover emoji (no dedicated selection icon) on the
 * pizza surface. Parsley is `bakeRoastResistant`, so the bake only deepens the green a little, adds an
 * oil sheen and crisps a few edges; it stays green unless burnt.
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type ParsleyBakeState = "raw" | "warmed" | "cooked" | "charred";
export type ParsleyTone = "deep" | "mid" | "bright" | "light";
export type ParsleyShape = "leaf" | "chunk" | "fleck" | "stem";

/**
 * Placed glyph box width as a fraction of dough diameter, matching the oregano / rosemary herb scatters.
 * The torn leaf pieces span ~6.5-9 viewBox units (~3.5-5% of the dough, 10-15 mm on a 30 cm pizza),
 * the chopped bits and specks 1-3%: the size of roughly chopped parsley. Two placements read as a
 * hand-scattered pinch over the clams rather than two clover stamps.
 */
export const PARSLEY_GLYPH_DIAMETER_RATIO = 0.34;

/** Rotation dispersion so the two pinches never look like the same stamp. */
export const PARSLEY_ROTATION_RANGE_DEGREES = 180;

/** Silhouettes centred on (0, 0) at scale 1. */
export const PARSLEY_SHAPES: Readonly<Record<ParsleyShape, string>> = {
  // A torn flat-leaf piece: rounded scalloped lobes, not spiky points.
  leaf: "M -3 1.8 Q -3.6 0 -2.4 -0.8 Q -2.8 -2.1 -1.2 -2.2 Q -0.8 -3.4 0.6 -2.6 Q 1.8 -3 2.6 -1.8 Q 3.4 -0.9 2.8 0.2 Q 3.2 1.3 2 1.8 Q 1 2.8 -0.2 2.2 Q -1.6 2.8 -3 1.8 Z",
  // A chopped bit with a torn, uneven edge.
  chunk: "M -1.8 -0.8 Q -1.2 -2 0.4 -1.7 Q 2 -1.2 1.8 0.3 Q 1.2 0.6 1.4 1.3 Q 0.6 1.9 -0.4 1.5 Q -1.6 1.7 -2 0.6 Q -2.3 -0.2 -1.8 -0.8 Z",
  fleck: "M -1 -0.5 Q 0 -1.3 1.1 -0.4 Q 1 0.8 0 1 Q -1.2 0.7 -1 -0.5 Z",
  stem: "M -2.2 -0.35 L 2.2 -0.45 L 2.3 0.3 L -2.1 0.4 Z",
};

/** The pale midrib across a torn leaf piece. */
export const PARSLEY_MIDRIB_D = "M -2.2 1.4 Q 0 0.2 1.8 -1.4";

/** Furthest point of any silhouette from its centre (unscaled). */
export const PARSLEY_SHAPE_REACH = 3.65;

export interface ParsleyFlake {
  readonly id: string;
  readonly cx: number;
  readonly cy: number;
  readonly angle: number;
  readonly scale: number;
  readonly shape: ParsleyShape;
  readonly tone: ParsleyTone;
  /** Whether this piece's edge crisps in the oven. */
  readonly toastEdge: boolean;
}

/** Shapes in drawing order: stems and specks under the leaf pieces. */
const SHAPE_PLAN: readonly ParsleyShape[] = [
  "stem", "fleck", "chunk", "leaf", "fleck", "chunk", "fleck", "leaf", "chunk", "stem",
  "fleck", "leaf", "chunk", "fleck", "chunk", "leaf", "fleck", "chunk", "fleck", "leaf",
  "chunk", "stem", "fleck", "leaf", "chunk", "fleck",
];
const TONES: readonly ParsleyTone[] = ["mid", "deep", "bright", "mid", "light", "deep", "bright", "mid"];
const SHAPE_SCALE: Readonly<Record<ParsleyShape, number>> = { leaf: 1.25, chunk: 1.1, fleck: 1, stem: 0.95 };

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
export const PARSLEY_PINCH_RADIUS = 25;

function buildFlakes(): ParsleyFlake[] {
  const rand = seeded(30);
  const n = SHAPE_PLAN.length;
  return SHAPE_PLAN.map((shape, i) => {
    // Sunflower spread with jitter: even coverage, no clumps, thinning towards the rim.
    const r = PARSLEY_PINCH_RADIUS * Math.sqrt((i + 0.5) / n) * (0.9 + rand() * 0.1);
    const a = (i * 137.508 + (rand() - 0.5) * 24) * (Math.PI / 180);
    const scale = SHAPE_SCALE[shape] * (0.85 + rand() * 0.3);
    return {
      id: `p${i + 1}`,
      cx: r1(32 + r * Math.cos(a)),
      cy: r1(32 + r * Math.sin(a)),
      angle: Math.round(rand() * 360),
      scale: Number(scale.toFixed(2)),
      shape,
      tone: TONES[i % TONES.length],
      toastEdge: shape === "leaf" || (shape === "chunk" && i % 3 === 0),
    };
  });
}

export const PARSLEY_FLAKES: readonly ParsleyFlake[] = buildFlakes();

export interface ParsleyPalette {
  readonly tones: Readonly<Record<ParsleyTone, string>>;
  readonly edge: string;
  readonly midrib: string;
  readonly midribOpacity: number;
  /** Crisped edge colour on the pieces that toast (opacity 0 = none). */
  readonly toast: string;
  readonly toastOpacity: number;
  /** Oil sheen dot on the leaf pieces. */
  readonly sheenOpacity: number;
}

export const PARSLEY_PALETTE: Record<ParsleyBakeState, ParsleyPalette> = {
  raw: {
    tones: { deep: "#1f6a26", mid: "#2f8a2f", bright: "#47a53b", light: "#78c25a" },
    edge: "#14481a",
    midrib: "#b7e39a",
    midribOpacity: 0.65,
    toast: "#5b6a1d",
    toastOpacity: 0,
    sheenOpacity: 0,
  },
  warmed: {
    tones: { deep: "#1d6324", mid: "#2b822c", bright: "#409c37", light: "#6db552" },
    edge: "#134417",
    midrib: "#a9d88c",
    midribOpacity: 0.55,
    toast: "#5b6a1d",
    toastOpacity: 0,
    sheenOpacity: 0.45,
  },
  cooked: {
    tones: { deep: "#1b5a21", mid: "#287627", bright: "#3a8f33", light: "#62a64b" },
    edge: "#123d15",
    midrib: "#9cc983",
    midribOpacity: 0.5,
    toast: "#5f6420",
    toastOpacity: 0.55,
    sheenOpacity: 0.55,
  },
  charred: {
    tones: { deep: "#273f18", mid: "#35501c", bright: "#465f22", light: "#5f6f2c" },
    edge: "#1c2a0e",
    midrib: "#8a935e",
    midribOpacity: 0.35,
    toast: "#4a2f12",
    toastOpacity: 0.85,
    sheenOpacity: 0.25,
  },
};

/** Maps continuous `bakeHeat` (0 = raw, 1 = ideal target center, 2 = burnt) into discrete visual states for parsley. */
export function parsleyBakeState(bakeHeat = 0): ParsleyBakeState {
  if (bakeHeat < 0.25) return "raw";
  if (bakeHeat < 0.65) return "warmed";
  if (bakeHeat < 1.35) return "cooked";
  return "charred";
}
