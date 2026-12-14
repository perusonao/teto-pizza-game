/**
 * Geometry and 4-stage bake palette for placed paprika powder scatter (Topping Visuals 2.0,
 * Issue #824, Cycle 50 goulash-pizza).
 *
 * Replaces the small triangular `paprika-powder-pile` mound + detached floor-shadow oval
 * (rendered at ~6.8% dough width) on the pizza and reference views with an authentic, dusted
 * sprinkle of Hungarian paprika powder: subtle dispersed micro-dusting wisps under a dense-core,
 * feathered scatter of 84 fine crimson-vermilion powder grains, tiny clumps, coarse flecks, and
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
  clump: "M -1.30 -0.35 Q -0.90 -1.10 0.05 -1.05 Q 1.00 -1.00 1.28 -0.18 Q 1.15 0.78 0.22 1.00 Q -0.82 1.10 -1.25 0.42 Z",
  // Tiny coarse crushed paprika fleck.
  flake: "M -1.02 -0.38 L 0.14 -0.92 L 1.06 -0.22 L 0.62 0.68 L -0.52 0.78 Z",
  // Medium ground spice grain.
  grain: "M -0.72 -0.24 Q -0.36 -0.74 0.32 -0.66 Q 0.76 -0.32 0.66 0.36 Q 0.22 0.74 -0.48 0.58 Z",
  // Micro-fine powder speck.
  speck: "M -0.46 -0.20 Q -0.10 -0.50 0.38 -0.34 Q 0.52 0.14 0.16 0.46 Q -0.36 0.48 -0.46 -0.20 Z",
};

/** Furthest point of any unscaled silhouette from (0, 0). */
export const PAPRIKA_GRAIN_REACH = 1.4;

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
 * Very faint, broken-up micro-dusting wisps beneath the grains (never a solid pink blob) so the
 * white sour-cream base catches a whisper of warm red paprika bloom around the dense grain core.
 */
export const PAPRIKA_DUST_CLOUDS: readonly PaprikaDustCloud[] = [
  { id: "c1", cx: 29.0, cy: 29.5, rx: 9.2, ry: 5.4, angle: -24, tone: "vermilion", opacityScale: 0.9 },
  { id: "c2", cx: 36.4, cy: 33.8, rx: 8.6, ry: 5.0, angle: 31, tone: "crimson", opacityScale: 0.82 },
  { id: "c3", cx: 26.2, cy: 36.8, rx: 7.4, ry: 4.6, angle: -12, tone: "amber", opacityScale: 0.7 },
  { id: "c4", cx: 35.8, cy: 25.6, rx: 6.8, ry: 4.4, angle: 44, tone: "vermilion", opacityScale: 0.68 },
  { id: "c5", cx: 31.8, cy: 39.2, rx: 7.8, ry: 4.5, angle: 14, tone: "crimson", opacityScale: 0.62 },
  { id: "c6", cx: 22.8, cy: 31.2, rx: 6.2, ry: 3.8, angle: -38, tone: "vermilion", opacityScale: 0.52 },
  { id: "c7", cx: 40.8, cy: 29.4, rx: 6.0, ry: 3.8, angle: 18, tone: "amber", opacityScale: 0.5 },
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

/** 84 deterministic powder particles: 12 small clumps, 18 flecks, 28 grains, 26 fine specks. */
const GRAIN_PLAN: readonly PaprikaGrainShape[] = [
  "clump", "grain", "speck", "flake", "grain", "speck", "clump", "grain",
  "flake", "speck", "grain", "speck", "clump", "flake", "grain", "speck",
  "grain", "clump", "speck", "flake", "grain", "speck", "grain", "flake",
  "clump", "speck", "grain", "flake", "speck", "grain", "clump", "grain",
  "flake", "speck", "grain", "speck", "flake", "grain", "clump", "speck",
  "grain", "flake", "speck", "grain", "clump", "speck", "flake", "grain",
  "speck", "grain", "flake", "clump", "speck", "grain", "flake", "speck",
  "grain", "flake", "speck", "clump", "grain", "speck", "flake", "grain",
  "speck", "grain", "flake", "speck", "clump", "grain", "speck", "flake",
  "grain", "speck", "grain", "flake", "speck", "clump", "grain", "speck",
  "flake", "grain", "speck", "grain",
];

const TONES: readonly PaprikaGrainTone[] = [
  "crimson", "vermilion", "deep", "bright", "crimson", "vermilion", "amber", "deep", "bright",
];

const SHAPE_SCALE: Readonly<Record<PaprikaGrainShape, number>> = {
  clump: 1.04,
  flake: 1.02,
  grain: 1.08,
  speck: 1.06,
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
    // Sunflower spiral with exponent 0.70: denser powder core that feathers organically outward.
    const r = PAPRIKA_SCATTER_RADIUS * Math.pow((i + 0.5) / n, 0.7) * (0.82 + rand() * 0.18);
    const a = (i * 137.508 + (rand() - 0.5) * 36) * (Math.PI / 180);
    const scale = SHAPE_SCALE[shape] * (0.82 + rand() * 0.36);
    const outer = i >= n * 0.7;
    return {
      id: `p${i + 1}`,
      cx: r1(32 + r * Math.cos(a)),
      cy: r1(32 + r * Math.sin(a)),
      angle: Math.round(rand() * 360),
      scale: Number(scale.toFixed(2)),
      shape,
      tone: TONES[i % TONES.length],
      opacity: Number((outer ? 0.76 + rand() * 0.16 : 0.9 + rand() * 0.1).toFixed(2)),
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
 * Subtle low-opacity dust veil avoids a solid pink stain while vibrant crimson-vermilion grains
 * stay crisp and vivid on both white sour-cream and under the oven roast CSS filter.
 */
export const PAPRIKA_POWDER_PALETTE: Readonly<Record<PaprikaPowderBakeState, PaprikaPowderPalette>> = {
  raw: {
    tones: {
      deep: "#9f190e",
      crimson: "#cc2412",
      vermilion: "#e43b16",
      bright: "#f25722",
      amber: "#de6222",
    },
    dustOpacity: 0.09,
    toast: "#6e140a",
    toastOpacity: 0,
    sheenOpacity: 0,
  },
  warming: {
    tones: {
      deep: "#94170c",
      crimson: "#c22010",
      vermilion: "#db3413",
      bright: "#eb4e1d",
      amber: "#d4581d",
    },
    dustOpacity: 0.1,
    toast: "#621209",
    toastOpacity: 0.18,
    sheenOpacity: 0.28,
  },
  roasted: {
    tones: {
      deep: "#82140a",
      crimson: "#b01c0d",
      vermilion: "#cc2d11",
      bright: "#de4317",
      amber: "#c24b17",
    },
    dustOpacity: 0.11,
    toast: "#4e1007",
    toastOpacity: 0.52,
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
    dustOpacity: 0.1,
    toast: "#240804",
    toastOpacity: 0.85,
    sheenOpacity: 0.14,
  },
};
