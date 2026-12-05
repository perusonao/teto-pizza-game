/**
 * Geometry and dried-herb palette for the placed oregano scatter (Topping Visuals 2.0, Issue #824 Cycle 8).
 * Replaces the compact triangular OreganoPile mound on the pizza surface with a fine, airy sprinkle of
 * crushed dried Mediterranean oregano flakes (jagged dried leaf shreds, curled herb bits, and fine specks
 * in muted olive, dusty sage, deep herb-olive, and dried-leaf ochre) so rich tomato sauce reads cleanly
 * through the sprinkle without chunky cartoon borders.
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type OreganoFlakeTone = "deep" | "olive" | "sage" | "dusty" | "dry";

export interface OreganoFlake {
  readonly id: string;
  readonly cx: number;
  readonly cy: number;
  readonly angle: number;
  readonly scale: number;
  readonly shape: "shred" | "torn" | "fleck" | "twig" | "speck";
  readonly tone: OreganoFlakeTone;
  readonly opacity: number;
}

/**
 * Placed glyph box width as a fraction of dough diameter across PREPARE, CUT, RESULT, and references.
 * Individual dried herb flakes are fine (~1.5–4.5 viewBox units, ~0.8–2.4% of dough diameter), scattered
 * loosely across the 64x64 box so two marinara placements blend into a natural hand-pinched herb sprinkle
 * across the sauce without forming clumps or reaching the crust rim.
 */
export const OREGANO_GLYPH_DIAMETER_RATIO = 0.34;

export const OREGANO_COLORS: Readonly<Record<OreganoFlakeTone, string>> = {
  deep: "#2e4115",
  olive: "#476022",
  sage: "#6c843c",
  dusty: "#8fa25a",
  dry: "#685929",
};

/** Subtle edge tint (no heavy cartoon outline) keeping larger flakes crisp on dark tomato sauce. */
export const OREGANO_SOFT_EDGE = "#1f2c0d";

/** Five finely crumbled dried-oregano silhouettes centered at (0, 0). */
export const OREGANO_SHAPES: Readonly<Record<OreganoFlake["shape"], string>> = {
  shred: "M -2.8 -0.4 L -0.8 -1.5 L 2.2 -0.9 L 2.9 0.4 L 0.5 1.3 L -2.1 0.9 Z",
  torn: "M -2.1 -0.6 L 0.0 -1.8 L 1.9 -0.7 L 1.4 1.3 L -0.9 1.6 L -2.2 0.5 Z",
  fleck: "M -1.5 -0.3 L 0.1 -1.2 L 1.6 -0.2 L 0.6 1.0 L -1.2 0.8 Z",
  twig: "M -2.5 -0.3 L 2.4 -0.5 L 2.6 0.4 L -2.3 0.6 Z",
  speck: "M -0.9 -0.5 L 0.4 -0.9 L 1.0 0.2 L -0.2 0.9 L -1.0 0.3 Z",
};

/**
 * 28 finely scattered dried oregano flakes and specks inside [5..59] x [5..59] of the 64x64 viewBox.
 * Airy organic density (denser near the pinch center, feathering naturally outward).
 */
export const OREGANO_FLAKES: readonly OreganoFlake[] = [
  // Larger torn dried leaf fragments
  { id: "shred-1", cx: 22, cy: 19, angle: -26, scale: 1.05, shape: "shred", tone: "olive", opacity: 0.94 },
  { id: "shred-2", cx: 41, cy: 25, angle: 42, scale: 0.98, shape: "shred", tone: "deep", opacity: 0.92 },
  { id: "shred-3", cx: 30, cy: 38, angle: 12, scale: 1.08, shape: "shred", tone: "sage", opacity: 0.94 },
  { id: "shred-4", cx: 45, cy: 42, angle: -48, scale: 0.94, shape: "shred", tone: "olive", opacity: 0.9 },
  { id: "torn-1", cx: 33, cy: 23, angle: 64, scale: 0.96, shape: "torn", tone: "dusty", opacity: 0.92 },
  { id: "torn-2", cx: 19, cy: 35, angle: -18, scale: 1.0, shape: "torn", tone: "deep", opacity: 0.9 },
  { id: "torn-3", cx: 38, cy: 47, angle: 31, scale: 0.92, shape: "torn", tone: "sage", opacity: 0.92 },

  // Medium dried herb flecks
  { id: "fleck-1", cx: 31, cy: 13, angle: 22, scale: 1.0, shape: "fleck", tone: "sage", opacity: 0.9 },
  { id: "fleck-2", cx: 48, cy: 18, angle: -35, scale: 0.92, shape: "fleck", tone: "olive", opacity: 0.88 },
  { id: "fleck-3", cx: 13, cy: 27, angle: 54, scale: 0.95, shape: "fleck", tone: "dusty", opacity: 0.9 },
  { id: "fleck-4", cx: 28, cy: 30, angle: -62, scale: 0.9, shape: "fleck", tone: "deep", opacity: 0.92 },
  { id: "fleck-5", cx: 52, cy: 31, angle: 19, scale: 0.94, shape: "fleck", tone: "sage", opacity: 0.88 },
  { id: "fleck-6", cx: 22, cy: 46, angle: -40, scale: 0.98, shape: "fleck", tone: "olive", opacity: 0.9 },
  { id: "fleck-7", cx: 34, cy: 54, angle: 47, scale: 0.88, shape: "fleck", tone: "deep", opacity: 0.86 },
  { id: "fleck-8", cx: 43, cy: 34, angle: -15, scale: 0.94, shape: "fleck", tone: "dry", opacity: 0.88 },

  // Slender dried herb slivers / tiny stem bits
  { id: "twig-1", cx: 39, cy: 15, angle: -52, scale: 0.9, shape: "twig", tone: "dry", opacity: 0.84 },
  { id: "twig-2", cx: 25, cy: 27, angle: 34, scale: 0.88, shape: "twig", tone: "dusty", opacity: 0.88 },
  { id: "twig-3", cx: 36, cy: 33, angle: -74, scale: 0.92, shape: "twig", tone: "olive", opacity: 0.86 },
  { id: "twig-4", cx: 29, cy: 45, angle: 18, scale: 0.86, shape: "twig", tone: "dry", opacity: 0.84 },

  // Fine outer and filler crumbled herb specks
  { id: "speck-1", cx: 16, cy: 14, angle: 15, scale: 1.0, shape: "speck", tone: "deep", opacity: 0.84 },
  { id: "speck-2", cx: 26, cy: 9, angle: -30, scale: 0.9, shape: "speck", tone: "olive", opacity: 0.8 },
  { id: "speck-3", cx: 54, cy: 23, angle: 44, scale: 0.95, shape: "speck", tone: "deep", opacity: 0.82 },
  { id: "speck-4", cx: 9, cy: 36, angle: -22, scale: 0.92, shape: "speck", tone: "sage", opacity: 0.8 },
  { id: "speck-5", cx: 16, cy: 42, angle: 68, scale: 1.0, shape: "speck", tone: "dry", opacity: 0.84 },
  { id: "speck-6", cx: 49, cy: 48, angle: -12, scale: 0.94, shape: "speck", tone: "dusty", opacity: 0.84 },
  { id: "speck-7", cx: 27, cy: 55, angle: 28, scale: 0.9, shape: "speck", tone: "sage", opacity: 0.8 },
  { id: "speck-8", cx: 46, cy: 11, angle: -40, scale: 0.88, shape: "speck", tone: "dusty", opacity: 0.78 },
  { id: "speck-9", cx: 56, cy: 38, angle: 55, scale: 0.86, shape: "speck", tone: "olive", opacity: 0.78 },
];
