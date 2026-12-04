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
  /** Surface palette tier: front slice is slightly brighter cream, back slice is a shade warmer for depth. */
  readonly tone: "front" | "back";
}

/**
 * Warm champignon palette harmonized with `ButtonMushrooms` (`src/components/PilotIngredientIcons.tsx`):
 * `#b9895f` / `#d2aa7e` cap browns, `#f0dfc3` / `#f4e6ce` cream tones, and `#513a29` dark-brown contour.
 */
export const MUSHROOM_PALETTE = {
  outline: {
    front: "#513a29",
    back: "#5c422f",
  },
  capSkin: {
    front: "#c89b6e",
    back: "#b9895f",
  },
  flesh: {
    front: "#f6ebd8",
    back: "#eee0c5",
  },
  gill: {
    front: "#8a6240",
    back: "#7c5636",
  },
  gillLine: "#5a3c24",
  highlight: "#fff7ea",
  stemShade: "#dec7a4",
} as const;

/** Canonical local-space radius (half-width 20, half-height 18) used for viewBox bounds checks. */
export const SLICE_LOCAL_RADIUS = 20;

/** Two angled champignon cross-section slices that read clearly at both 28px (placed) and 21px (RESULT 0.75x). */
export const MUSHROOM_SLICES: readonly MushroomSlicePlacement[] = [
  { id: "back", cx: 43, cy: 21, scale: 0.78, angle: 34, tone: "back" },
  { id: "front", cx: 22, cy: 40, scale: 0.96, angle: -18, tone: "front" },
];
