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

/** A pointed bract: base at (cx, baseY) with half-width w, tip at (cx, tipY), slightly bowed sides and a tiny curl at the tip. */
function scale(cx: number, baseY: number, tipY: number, w: number): string {
  const mid = (baseY + tipY) / 2;
  const r = (n: number) => Math.round(n * 10) / 10;
  return `M${r(cx - w)} ${r(baseY)} Q${r(cx - w * 1.25)} ${r(mid)} ${r(cx + 0.3)} ${r(tipY)} Q${r(cx + w * 1.25)} ${r(mid)} ${r(cx + w)} ${r(baseY)}Z`;
}

/** One quarter in its own frame (about 30 units across, centred on 0, the pointed stem end pointing +y); placements move / rotate / scale it. */
export const ARTICHOKE_QUARTER_GEOMETRY = {
  /** The plump back: a rounded teardrop. */
  bodyD: "M0 14 C-8 11 -15 4 -13.4 -3.5 Q-15 -8.5 -10.6 -11.6 Q-9.6 -16 -4.8 -14.8 Q-1.4 -17.6 3 -14.8 Q8.2 -16 10.6 -11.4 Q15.4 -8.4 13.6 -2.6 C12.6 6.4 7 11.6 0 14Z",
  /** The cut face: a smaller, lighter opening in the upper half; the scale rows below fold over its lower edge. */
  faceD: "M0 1 C-4.6 0 -7.4 -3 -6.4 -6.6 C-5.4 -10.4 -1.6 -11.6 1.2 -11 C5.4 -10.4 7.4 -7 6.6 -3.8 C5.8 -0.6 3.2 0.8 0 1Z",
  /** Fine leaf layers fanning out from the choke across the cut face. */
  faceLinesD: "M0 -3 L-4.6 -8.2 M0.4 -3 L-1.2 -10 M0.8 -3 L2.8 -9.8 M1.2 -3 L5.4 -6.6",
  /** The darker choke at the point of the heart. */
  chokeD: "M-2.6 -2.6 C-1.2 0.2 2 0.2 3.4 -2.6 C1.8 -3.8 -1.4 -3.8 -2.6 -2.6Z",
  highlightD: "M-10.4 -4 C-9.4 -9.2 -5 -12.2 0 -12.8",
  /** Overlapping pointed scale leaves, back row first (tips toward the open side), the way an artichoke's bracts stack. */
  scaleRows: [
    { fill: "back", d: [scale(-8, 2, -7, 3), scale(-2.7, 2, -8.5, 3), scale(2.7, 2, -8.5, 3), scale(8, 2, -7, 3)] },
    { fill: "mid", d: [scale(-9, 6.5, -2.5, 3.2), scale(-4.5, 6.5, -4, 3.2), scale(0, 6.5, -4.5, 3.2), scale(4.5, 6.5, -4, 3.2), scale(9, 6.5, -2.5, 3.2)] },
    { fill: "front", d: [scale(-4.2, 10, 2.5, 3.1), scale(0, 10.6, 1.5, 3.2), scale(4.2, 10, 2.5, 3.1)] },
  ],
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
  { id: "rear", tone: "back", cx: 41, cy: 24, scale: 1.12, angle: -48 },
  { id: "front", tone: "front", cx: 27, cy: 40, scale: 1.28, angle: 162 },
];

export interface ArtichokePalette {
  readonly body: Readonly<Record<ArtichokeTone, string>>;
  readonly face: Readonly<Record<ArtichokeTone, string>>;
  readonly outline: string;
  readonly petalRow: string;
  readonly scale: Readonly<{ back: string; mid: string; front: string }>;
  readonly choke: string;
  readonly highlight: string;
  readonly highlightOpacity: number;
  readonly edgeToast: string;
  readonly edgeToastOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
}

export const ARTICHOKE_PALETTE: Readonly<Record<ArtichokeBakeState, ArtichokePalette>> = {
  raw: { body: { front: "#8f9a5e", back: "#818d52" }, face: { front: "#ece6ad", back: "#ddd79a" }, outline: "#58632f", petalRow: "#6f7d3d", scale: { back: "#b9bb86", mid: "#c8c996", front: "#d6d5a4" }, choke: "#8a8d4a", highlight: "#e9efc0", highlightOpacity: 0.7, edgeToast: "#8b6a2a", edgeToastOpacity: 0, contactShadow: "#2a2c10", contactShadowOpacity: 0.26 },
  warming: { body: { front: "#8b955a", back: "#7d884f" }, face: { front: "#e8dfa2", back: "#d9cf92" }, outline: "#545e2c", petalRow: "#6a7739", scale: { back: "#b4b680", mid: "#c3c48f", front: "#d0cf9d" }, choke: "#868845", highlight: "#e3e8b6", highlightOpacity: 0.66, edgeToast: "#8b6a2a", edgeToastOpacity: 0, contactShadow: "#2a2c10", contactShadowOpacity: 0.26 },
  roasted: { body: { front: "#848d54", back: "#778249" }, face: { front: "#e2d594", back: "#d2c485" }, outline: "#4f5629", petalRow: "#646f34", scale: { back: "#aaa974", mid: "#b9b883", front: "#c6c48f" }, choke: "#7e7f3f", highlight: "#dce2ad", highlightOpacity: 0.56, edgeToast: "#92652a", edgeToastOpacity: 0.55, contactShadow: "#262710", contactShadowOpacity: 0.28 },
  charred: { body: { front: "#7a8049", back: "#6c7640" }, face: { front: "#d2bf7c", back: "#c1ae6e" }, outline: "#454a23", petalRow: "#5b6330", scale: { back: "#98925f", mid: "#a6a06b", front: "#b3ab76" }, choke: "#6f6d35", highlight: "#cdd29d", highlightOpacity: 0.4, edgeToast: "#6b431a", edgeToastOpacity: 0.75, contactShadow: "#21220e", contactShadowOpacity: 0.3 },
};
