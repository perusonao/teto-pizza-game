/**
 * Geometry and 4-stage bake palette for placed paprika powder scatter (Topping Visuals 2.0,
 * Issue #824, Cycle 50 goulash-pizza).
 *
 * Replaces the small triangular `paprika-powder-pile` mound + detached floor-shadow oval
 * (rendered at ~6.8% dough width) on the pizza and reference views with an authentic, dusted
 * sprinkle of Hungarian paprika powder: soft translucent red-orange dusting clouds under a
 * feathered scatter of 64 fine powder grains, tiny clumps, coarse chili-paprika flecks, and
 * micro-specks (~8-9 cm dusting span on a 30 cm pizza, 34% box matching OreganoScatter /
 * RosemaryScatter / ParsleyScatter), +/-180 deg deterministic rotation dispersion, and 4-stage
 * `bakeHeat` response (vibrant crimson-vermilion raw -> warmed oil-bloomed spice -> deep roasted
 * Hungarian paprika -> dark charred spice).
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type PaprikaPowderBakeState = "raw" | "warming" | "roasted" | "charred";
export type PaprikaGrainTone = "deep" | "crimson" | "vermilion" | "bright" | "amber";
export type PaprikaGrainShape = "clump" | "flake" | "grain" | "speck";

/**
 * Placed glyph box width as a fraction of dough diameter across PREPARE, CUT, RESULT, and references.
 * Matches the herb/spice scatters (OreganoScatter, RosemaryScatter, ParsleyScatter = 34%).
 */
export const PAPRIKA_POWDER_GLYPH_DIAMETER_RATIO = 0.34;

/** Deterministic rotation dispersion so two pinches never look like identical stamps. */
export const PAPRIKA_POWDER_ROTATION_RANGE_DEGREES = 180;

export function paprikaPowderBakeState(bakeHeat = 0): PaprikaPowderBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

/** Organic grain silhouettes centered at (0, 0) at scale 1. */
export const PAPRIKA_GRAIN_SHAPES: Readonly<Record<PaprikaGrainShape, string>> = {
  // Small soft clump of fine paprika powder (irregular rounded polygon).
  clump: "M -1.35 -0.35 Q -0.95 -1.15 0.05 -1.10 Q 1.05 -1.05 1.35 -0.20 Q 1.20 0.80 0.25 1.05 Q -0.85 1.15 -1.30 0.45 Z",
  // Tiny coarse crushed paprika fleck.
  flake: "M -1.05 -0.40 L 0.15 -0.95 L 1.10 -0.25 L 0.65 0.70 L -0.55 0.80 Z",
  // Medium ground spice grain.
  grain: "M -0.68 -0.22 Q -0.35 -0.70 0.30 -0.62 Q 0.72 -0.30 0.62 0.35 Q 0.20 0.70 -0.45 0.55 Z",
  // Micro-fine powder speck.
  speck: "M -0.42 -0.18 Q -0.10 -0.46 0.34 -0.30 Q 0.48 0.12 0.14 0.42 Q -0.32 0.44 -0.42 -0.18 Z",
};

/** Furthest point of any unscaled silhouette from (0, 0). */
export const PAPRIKA_GRAIN_REACH = 1.45;

export interface PaprikaDustCloud {
  readonly id: string;
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
  readonly angle: number;
  readonly tone: "crimson" | "vermilion" | "amber";
  readonly opacityScale: number;
}

/**
 * Soft overlapping powder-dusting clouds beneath the grains (no stroke, no drop shadow) so the
 * spice reads unmistakably as dusted powder on white sour-cream and red sauces alike.
 */
export const PAPRIKA_DUST_CLOUDS: readonly PaprikaDustCloud[] = [
  { id: "c1", cx: 31.8, cy: 32.0, rx: 14.5, ry: 11.8, angle: -14, tone: "vermilion", opacityScale: 1.0 },
  { id: "c2", cx: 28.4, cy: 29.8, rx: 9.8, ry: 7.6, angle: 22, tone: "crimson", opacityScale: 0.92 },
  { id: "c3", cx: 36.2, cy: 34.8, rx: 10.6, ry: 8.0, angle: -28, tone: "amber", opacityScale: 0.78 },
  { id: "c4", cx: 33.4, cy: 27.6, rx: 7.4, ry: 5.8, angle: 36, tone: "vermilion", opacityScale: 0.72 },
  { id: "c5", cx: 27.2, cy: 36.4, rx: 8.2, ry: 6.2, angle: -8, tone: "crimson", opacityScale: 0.68 },
];

export interface PaprikaGrain {
  readonly id: string;
  readonly cx: number;
  readonly cy: number;
  readonly angle: number;
  readonly scale: number;
  readonly shape: PaprikaGrainShape;
  readonly tone: PaprikaGrainTone;
  readonly opacity: number;
  readonly toastEdge: boolean;
}

/** 64 deterministic powder particles: 10 small clumps, 14 flecks, 20 grains, 20 fine specks. */
const GRAIN_PLAN: readonly PaprikaGrainShape[] = [
  "clump", "grain", "speck", "flake", "grain", "speck", "clump", "speck",
  "flake", "grain", "speck", "grain", "clump", "speck", "flake", "grain",
  "speck", "grain", "clump", "flake", "speck", "grain", "speck", "flake",
  "grain", "clump", "speck", "grain", "flake", "speck", "grain", "clump",
  "flake", "speck", "grain", "speck", "flake", "grain", "clump", "speck",
  "grain", "flake", "speck", "grain", "clump", "speck", "flake", "grain",
  "speck", "grain", "flake", "clump", "speck", "grain", "flake", "speck",
  "grain", "flake", "speck", "clump", "grain", "speck", "flake", "speck",
];

const TONES: readonly PaprikaGrainTone[] = [
  "crimson", "vermilion", "deep", "bright", "crimson", "amber", "vermilion", "deep", "bright",
];

const SHAPE_SCALE: Readonly<Record<PaprikaGrainShape, number>> = {
  clump: 1.05,
  flake: 1.0,
  grain: 1.05,
  speck: 1.0,
};

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const r1 = (n: number) => Number(n.toFixed(1));

/** Maximum scatter radius inside the 64x64 box (keeps every particle comfortably clear of edges). */
export const PAPRIKA_SCATTER_RADIUS = 25.5;

function buildGrains(): PaprikaGrain[] {
  const rand = seeded(50);
  const n = GRAIN_PLAN.length;
  return GRAIN_PLAN.map((shape, i) => {
    // Sunflower spiral with exponent > 0.5: concentrated where shaken, feathering naturally outward.
    const r = PAPRIKA_SCATTER_RADIUS * Math.pow((i + 0.5) / n, 0.66) * (0.86 + rand() * 0.14);
    const a = (i * 137.508 + (rand() - 0.5) * 32) * (Math.PI / 180);
    const scale = SHAPE_SCALE[shape] * (0.84 + rand() * 0.34);
    const outer = i >= n * 0.72;
    return {
      id: `p${i + 1}`,
      cx: r1(32 + r * Math.cos(a)),
      cy: r1(32 + r * Math.sin(a)),
      angle: Math.round(rand() * 360),
      scale: Number(scale.toFixed(2)),
      shape,
      tone: TONES[i % TONES.length],
      opacity: Number((outer ? 0.72 + rand() * 0.16 : 0.88 + rand() * 0.12).toFixed(2)),
      toastEdge: shape === "clump" || (shape === "flake" && i % 2 === 0),
    };
  });
}

export const PAPRIKA_GRAINS: readonly PaprikaGrain[] = buildGrains();

export interface PaprikaPowderPalette {
  readonly tones: Readonly<Record<PaprikaGrainTone, string>>;
  readonly dustOpacity: number;
  readonly toast: string;
  readonly toastOpacity: number;
  readonly sheenOpacity: number;
}

/**
 * Hungarian paprika palette across 4 bake stages.
 * Stays vibrant crimson-vermilion when raw, deepens into warm oil-bloomed paprika red when
 * warming/roasted (resisting washed-out orange under the oven CSS filter), and darkens on char.
 */
export const PAPRIKA_POWDER_PALETTE: Readonly<Record<PaprikaPowderBakeState, PaprikaPowderPalette>> = {
  raw: {
    tones: {
      deep: "#9c1e12",
      crimson: "#c52916",
      vermilion: "#de3e1b",
      bright: "#ef5926",
      amber: "#d96528",
    },
    dustOpacity: 0.2,
    toast: "#6e160c",
    toastOpacity: 0,
    sheenOpacity: 0,
  },
  warming: {
    tones: {
      deep: "#8f1b10",
      crimson: "#b82413",
      vermilion: "#d33717",
      bright: "#e45122",
      amber: "#cc5b22",
    },
    dustOpacity: 0.23,
    toast: "#63140b",
    toastOpacity: 0.18,
    sheenOpacity: 0.28,
  },
  roasted: {
    tones: {
      deep: "#7a160c",
      crimson: "#a31e10",
      vermilion: "#be2e13",
      bright: "#d1441b",
      amber: "#b54b1b",
    },
    dustOpacity: 0.26,
    toast: "#4a1008",
    toastOpacity: 0.56,
    sheenOpacity: 0.36,
  },
  charred: {
    tones: {
      deep: "#421109",
      crimson: "#58170d",
      vermilion: "#6b1f12",
      bright: "#7a2b18",
      amber: "#662815",
    },
    dustOpacity: 0.22,
    toast: "#240804",
    toastOpacity: 0.85,
    sheenOpacity: 0.14,
  },
};
