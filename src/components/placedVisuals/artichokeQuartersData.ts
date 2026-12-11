/**
 * Geometry, rotation dispersion and bake-heat palette for the placed artichoke
 * (Topping Visuals 2.0, Issue #824 Cycle 25 spinach-artichoke-pizza).
 *
 * Replaces the selection icon (`ArtichokeQuarter`: a single small upright green bud) on the pizza surface. On a pizza, artichoke hearts are marinated QUARTERS lying on their
 * cut side: a plump rounded wedge whose curved back is rows of overlapping pale olive petals and whose cut face is a pale cream-yellow with a darker choke at the point
 * (real reference: `real-refs/artichoke-pizza-quartered-hearts.jpg`). The drawing is two such quarters that overlap, the rear one rotated against the front one.
 *
 * Scaled via `ARTICHOKE_GLYPH_DIAMETER_RATIO` (25% of the dough diameter in PREPARE, BAKE and RESULT and in every reference view, so one quarter is about 4 cm across on
 * a 30 cm pizza), dispersed over +/-180 degrees by `artichokePlacementRotation`, bake-heat responsive (`raw` -> `warming` -> `roasted` -> `charred`).
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */
import { hashedRotation } from "./organicShapes";

export type ArtichokeBakeState = "raw" | "warming" | "roasted" | "charred";
export type ArtichokeTone = "front" | "back";

export const ARTICHOKE_GLYPH_DIAMETER_RATIO = 0.25;
export const ARTICHOKE_ROTATION_RANGE_DEGREES = 180;

export function artichokePlacementRotation(x: number, y: number): number {
  return hashedRotation(x, y, ARTICHOKE_ROTATION_RANGE_DEGREES, 0x7d2c91a5);
}

export function artichokeBakeState(bakeHeat = 0): ArtichokeBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

/** One quarter in its own frame (about 30 units across, centred on 0, the pointed stem end pointing +y); placements move / rotate / scale it. */
export const ARTICHOKE_QUARTER_GEOMETRY = {
  /** The plump back: a rounded teardrop. */
  bodyD: "M0 14 C-8 11 -15 4 -13.4 -3.5 Q-15 -8.5 -10.6 -11.6 Q-9.6 -16 -4.8 -14.8 Q-1.4 -17.6 3 -14.8 Q8.2 -16 10.6 -11.4 Q15.4 -8.4 13.6 -2.6 C12.6 6.4 7 11.6 0 14Z",
  /** The cut face: a smaller, lighter teardrop shifted toward the open side. */
  faceD: "M-1 9.5 C-6 7.5 -10 2.5 -9 -3 C-8 -9 -3 -10.5 1 -10 C7 -9.5 9.5 -5 8.5 0 C7.5 5 4 8.5 -1 9.5Z",
  /** Layered petal rows hugging the rim between face and back. */
  petalRowsD: ["M12.2 -3 C12.4 4 8.4 9 2 12.4", "M10 -7.2 C10.6 -1 7.6 5.2 1.8 9", "M-11.8 -2 C-10.8 4 -6.4 8.8 -1 11.4"],
  /** Fine leaf layers fanning out from the choke across the cut face. */
  faceLinesD: "M0 3 L-5.4 -5.6 M0.6 3 L-1.4 -8 M1.2 3 L3.6 -7.6 M1.6 3.2 L6.6 -3.6",
  /** The darker choke at the point of the heart. */
  chokeD: "M-3.2 3 C-1.4 6.4 2.4 6.4 4.2 3 C2.2 1.8 -2 1.8 -3.2 3Z",
  highlightD: "M-10.4 -4 C-9.4 -9.2 -5 -12.2 0 -12.8",
} as const;

export interface ArtichokePlacement {
  readonly id: string;
  readonly tone: ArtichokeTone;
  readonly cx: number;
  readonly cy: number;
  readonly scale: number;
  readonly angle: number;
}

/** Back to front: the rear quarter peeks out above and to the right of the front one. */
export const ARTICHOKE_QUARTERS: readonly ArtichokePlacement[] = [
  { id: "rear", tone: "back", cx: 40, cy: 25, scale: 0.92, angle: -48 },
  { id: "front", tone: "front", cx: 27, cy: 39, scale: 1.04, angle: 162 },
];

export interface ArtichokePalette {
  readonly body: Readonly<Record<ArtichokeTone, string>>;
  readonly face: Readonly<Record<ArtichokeTone, string>>;
  readonly outline: string;
  readonly petalRow: string;
  readonly choke: string;
  readonly highlight: string;
  readonly highlightOpacity: number;
  readonly edgeToast: string;
  readonly edgeToastOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
}

export const ARTICHOKE_PALETTE: Readonly<Record<ArtichokeBakeState, ArtichokePalette>> = {
  raw: { body: { front: "#a9b66b", back: "#98a85c" }, face: { front: "#ece6ad", back: "#ddd79a" }, outline: "#58632f", petalRow: "#6f7d3d", choke: "#8a8d4a", highlight: "#e9efc0", highlightOpacity: 0.7, edgeToast: "#8b6a2a", edgeToastOpacity: 0, contactShadow: "#2a2c10", contactShadowOpacity: 0.26 },
  warming: { body: { front: "#a2ae63", back: "#91a056" }, face: { front: "#e8dfa2", back: "#d9cf92" }, outline: "#545e2c", petalRow: "#6a7739", choke: "#868845", highlight: "#e3e8b6", highlightOpacity: 0.66, edgeToast: "#8b6a2a", edgeToastOpacity: 0, contactShadow: "#2a2c10", contactShadowOpacity: 0.26 },
  roasted: { body: { front: "#98a45c", back: "#879650" }, face: { front: "#e2d594", back: "#d2c485" }, outline: "#4f5629", petalRow: "#646f34", choke: "#7e7f3f", highlight: "#dce2ad", highlightOpacity: 0.56, edgeToast: "#92652a", edgeToastOpacity: 0.55, contactShadow: "#262710", contactShadowOpacity: 0.28 },
  charred: { body: { front: "#8c944f", back: "#7b8745" }, face: { front: "#d2bf7c", back: "#c1ae6e" }, outline: "#454a23", petalRow: "#5b6330", choke: "#6f6d35", highlight: "#cdd29d", highlightOpacity: 0.4, edgeToast: "#6b431a", edgeToastOpacity: 0.75, contactShadow: "#21220e", contactShadowOpacity: 0.3 },
};
