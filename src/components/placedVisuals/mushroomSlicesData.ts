/**
 * Geometry and palette for placed sliced champignons (Topping Visuals 2.0, Issue #824, funghi / mushroom).
 *
 * Plain data module so the drawing component exports only a React component; `MushroomSlices.test.tsx` pins the
 * palette harmony with `button-mushrooms`, the cap/flesh/gill contrast, and the 64x64 viewBox bounds.
 */
export interface MushroomSlicePlacement {
  readonly id: "back" | "front";
  /** Centre in the 64x64 viewBox. */
  readonly cx: number;
  readonly cy: number;
  /** Uniform scale applied to the canonical ~40x36 slice geometry. */
  readonly scale: number;
  /** Rotation in degrees. */
  readonly angle: number;
  /** Surface palette tier: front slice is slightly lighter, back slice is a shade darker for depth. */
  readonly tone: "front" | "back";
}

/** Dough-relative size for placed, cut, RESULT, and reference views. */
export const MUSHROOM_GLYPH_DIAMETER_RATIO = 0.265;

/** Toasted tan cut faces, darker cap skin and browned gills. */
export const MUSHROOM_PALETTE = {
  outline: {
    front: "#513a29",
    back: "#5c422f",
  },
  capSkin: {
    front: "#ab784c",
    back: "#956440",
  },
  flesh: {
    front: "#d7b791",
    back: "#caa77e",
  },
  gill: {
    front: "#67452e",
    back: "#62412d",
  },
  cutEdge: {
    front: "#a57750",
    back: "#8c6141",
  },
  gillLine: "#5a3c24",
  highlight: "#e5cbaa",
  stemShade: "#a67a55",
} as const;

/** Canonical local-space radius (half-width 20, half-height 18) used for viewBox bounds checks. */
export const SLICE_LOCAL_RADIUS = 20;

/** Two angled champignon cross-section slices with different angles and sizes for a natural overlap. */
export const MUSHROOM_SLICES: readonly MushroomSlicePlacement[] = [
  { id: "back", cx: 43, cy: 21, scale: 0.78, angle: 34, tone: "back" },
  { id: "front", cx: 22, cy: 40, scale: 0.96, angle: -18, tone: "front" },
];
