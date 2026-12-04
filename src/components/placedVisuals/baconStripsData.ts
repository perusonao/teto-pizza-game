/**
 * Geometry and palette for placed cut bacon strips (Topping Visuals 2.0, Issue #824, breakfast-pizza / bacon).
 *
 * Plain data module so the drawing component exports only a React component; `BaconStrips.test.tsx` pins the
 * palette harmony with `bacon-rashers`, lean/fat/edge contrast, and the 64x64 viewBox bounds.
 */
export interface BaconStripPlacement {
  readonly id: "back" | "front";
  /** Centre in the 64x64 viewBox. */
  readonly cx: number;
  readonly cy: number;
  /** Uniform scale applied to the canonical ~44x22 wavy cut-strip geometry. */
  readonly scale: number;
  /** Rotation in degrees. */
  readonly angle: number;
  /** Surface palette tier: front strip is slightly brighter rosy-red, back strip is slightly deeper for depth. */
  readonly tone: "front" | "back";
  /** Horizontal flip so the two cut strips have distinct organic wave phases instead of looking stamped. */
  readonly flipX?: boolean;
}

/**
 * Cured bacon palette harmonized with `BaconRashers` (`src/components/PilotIngredientIcons.tsx`: `#d94d4f`,
 * `#f7ddca`, `#5b1a1c`). Lean meat uses rosy-crimson tones (distinct from tomato sauce `#c73b2e`) that read
 * as fresh-cut bacon when placed and deepen into warm browned-red under `toppingPieceStyle`'s roast filter
 * at RESULT; wavy cream-ivory fat bands and a dark smoked curled thickness edge give strong separation on
 * both tomato sauce and melted mozzarella.
 */
export const BACON_PALETTE = {
  outline: {
    front: "#5b1a1c",
    back: "#4f1517",
  },
  /** Curled bottom thickness lip and crisp browned edge. */
  thicknessEdge: {
    front: "#762323",
    back: "#641c1d",
  },
  /** Primary cured lean meat bands (rosy crimson). */
  lean: {
    front: "#cf4950",
    back: "#b93c44",
  },
  /** Deeper lower lean stripe for layered meat depth. */
  leanDeep: {
    front: "#ad343b",
    back: "#972b32",
  },
  /** Translucent warm peachy-amber transition framing the rendered fat ribbon. */
  fatTransition: {
    front: "#e6b398",
    back: "#d6a085",
  },
  /** Primary cream-ivory fat layer. */
  fatCream: {
    front: "#fbe9d4",
    back: "#f1d9bf",
  },
  /** Subtle glistening highlight along the curled fat crest. */
  fatHighlight: "#fff8ef",
} as const;

/** Canonical local-space half-extents (including outline stroke and wave curl) used for 64x64 viewBox checks. */
export const STRIP_LOCAL_HALF_WIDTH = 22.8;
export const STRIP_LOCAL_HALF_HEIGHT = 13.5;

/**
 * Two staggered, wavy cut tanzaku bacon strips with distinct orientations and wave phases (avoiding any
 * V/chevron `<` silhouette) sized cleanly for 32px (placed) and 24px (RESULT 0.75x).
 */
export const BACON_STRIPS: readonly BaconStripPlacement[] = [
  { id: "back", cx: 28, cy: 22, scale: 0.9, angle: -26, tone: "back", flipX: true },
  { id: "front", cx: 36, cy: 44, scale: 0.96, angle: -11, tone: "front", flipX: false },
];
