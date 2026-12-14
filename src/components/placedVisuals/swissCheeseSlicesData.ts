/**
 * Geometry, rotation dispersion and bake-heat palette for the placed Swiss cheese
 * (Topping Visuals 2.0, Issue #824 Cycle 56 cuban-pizza).
 *
 * Replaces the generic `.pizza-cheese` disc (a flat single-colour circle with a white ring) on the pizza surface. Swiss (Emmental-style) cheese goes on a Cuban pizza as sliced
 * cheese: from above that is a thin, softly rounded square slice of pale straw-yellow cheese, its characteristic round "eyes" (holes) showing the dough / sauce-darkened
 * shadow inside, with a second slice laid slightly askew and peeking out underneath. No melt pool and no outline ring; the slices only soften, blister and go golden in the oven.
 *
 * Scaled via `SWISS_CHEESE_GLYPH_DIAMETER_RATIO` (26% of the dough diameter in PREPARE, BAKE and RESULT and in every reference view -- a ~7.8 cm pair of slices per piece on a
 * 30 cm pizza, two pieces on the Cuban pizza), dispersed over +/-180 degrees by `swissCheesePlacementRotation`, and bake-heat responsive (`raw` -> `warming` -> `roasted` -> `charred`).
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */
import { hashedRotation } from "./organicShapes";

export type SwissCheeseBakeState = "raw" | "warming" | "roasted" | "charred";

export const SWISS_CHEESE_GLYPH_DIAMETER_RATIO = 0.26;
export const SWISS_CHEESE_ROTATION_RANGE_DEGREES = 180;

export function swissCheesePlacementRotation(x: number, y: number): number {
  return hashedRotation(x, y, SWISS_CHEESE_ROTATION_RANGE_DEGREES, 0x5a15c4ee);
}

export function swissCheeseBakeState(bakeHeat = 0): SwissCheeseBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

const f = (n: number): string => (Math.round(n * 10) / 10).toString();

/** A softly rounded, slightly irregular square slice centred on (cx, cy), `size` wide, rotated by `angleDeg`; `skew` pulls two corners so it is never a perfect square. */
function slicePath(cx: number, cy: number, size: number, angleDeg: number, skew: number, round: number): string {
  const h = size / 2;
  const base: readonly [number, number][] = [
    [-h, -h + skew],
    [h - skew, -h],
    [h, h - skew],
    [-h + skew, h],
  ];
  const a = (angleDeg * Math.PI) / 180;
  const pts = base.map(([x, y]) => [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)] as const);
  const mid = (p: readonly [number, number], q: readonly [number, number], t: number): readonly [number, number] => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const t = round / size;
  const segs: string[] = [];
  for (let i = 0; i < 4; i += 1) {
    const prev = pts[(i + 3) % 4];
    const cur = pts[i];
    const next = pts[(i + 1) % 4];
    const [sx, sy] = mid(cur, prev, t);
    const [ex, ey] = mid(cur, next, t);
    segs.push(`${i === 0 ? "M" : "L"}${f(sx)} ${f(sy)} Q${f(cur[0])} ${f(cur[1])} ${f(ex)} ${f(ey)}`);
  }
  return `${segs.join(" ")}Z`;
}

export interface SwissSlice {
  readonly id: string;
  readonly cx: number;
  readonly cy: number;
  readonly d: string;
  /** The same slice shifted toward the lower right: its thin thickness edge. */
  readonly edgeD: string;
}

function slice(id: string, cx: number, cy: number, size: number, angle: number, skew: number): SwissSlice {
  return {
    id,
    cx,
    cy,
    d: slicePath(cx, cy, size, angle, skew, 4.2),
    edgeD: slicePath(cx + 0.9, cy + 1.3, size, angle, skew, 4.2),
  };
}

/** Back slice first (drawn underneath), the front slice on top and a little smaller. */
export const SWISS_SLICES: readonly SwissSlice[] = [
  slice("back", 29, 31, 36, 21, 2.2),
  slice("front", 35, 35, 34, -9, 1.8),
];

/** Swiss "eyes" on a slice: absolute 64x64 coordinates and radius (the front slice carries the larger ones). */
export interface SwissEye {
  readonly slice: string;
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
}

export const SWISS_EYES: readonly SwissEye[] = [
  { slice: "front", cx: 30, cy: 29, r: 4.4 },
  { slice: "front", cx: 43, cy: 36, r: 3.2 },
  { slice: "front", cx: 34, cy: 44, r: 2.6 },
  { slice: "front", cx: 24, cy: 40, r: 1.7 },
  { slice: "front", cx: 44, cy: 24, r: 1.4 },
  { slice: "back", cx: 15, cy: 26, r: 2.6 },
  { slice: "back", cx: 22, cy: 15, r: 1.8 },
  { slice: "back", cx: 18, cy: 38, r: 1.4 },
];

/** Blisters from `roasted` on: golden-brown spots where the slice lifts and browns (slice id -> position, radius). */
export const SWISS_BLISTERS: readonly { readonly slice: string; readonly cx: number; readonly cy: number; readonly rx: number; readonly ry: number }[] = [
  { slice: "front", cx: 38, cy: 28, rx: 3.4, ry: 2.4 },
  { slice: "front", cx: 27, cy: 37, rx: 2.8, ry: 2 },
  { slice: "front", cx: 44, cy: 44, rx: 2.4, ry: 1.8 },
  { slice: "back", cx: 21, cy: 27, rx: 2.6, ry: 1.9 },
];

export interface SwissCheesePalette {
  readonly body: string;
  readonly backBody: string;
  readonly edge: string;
  readonly rim: string;
  readonly rimOpacity: number;
  readonly eye: string;
  readonly eyeShade: string;
  readonly eyeOpacity: number;
  readonly highlight: string;
  readonly highlightOpacity: number;
  readonly blister: string;
  readonly blisterOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
}

export const SWISS_CHEESE_PALETTE: Readonly<Record<SwissCheeseBakeState, SwissCheesePalette>> = {
  raw: { body: "#f6e7a6", backBody: "#efdc92", edge: "#d9c46f", rim: "#cdb55c", rimOpacity: 0.5, eye: "#8f7a3e", eyeShade: "#c8b062", eyeOpacity: 0.55, highlight: "#fffbe0", highlightOpacity: 0.8, blister: "#d9a64a", blisterOpacity: 0, contactShadow: "#33281a", contactShadowOpacity: 0.2 },
  warming: { body: "#f3e08f", backBody: "#ecd57d", edge: "#d4b95d", rim: "#c7aa4c", rimOpacity: 0.5, eye: "#86703a", eyeShade: "#c0a653", eyeOpacity: 0.55, highlight: "#fff8d2", highlightOpacity: 0.75, blister: "#d9a64a", blisterOpacity: 0, contactShadow: "#33281a", contactShadowOpacity: 0.2 },
  roasted: { body: "#eed27a", backBody: "#e6c86a", edge: "#c9a54a", rim: "#b8913c", rimOpacity: 0.55, eye: "#7a6230", eyeShade: "#b59541", eyeOpacity: 0.55, highlight: "#fff3c2", highlightOpacity: 0.65, blister: "#c98a35", blisterOpacity: 0.6, contactShadow: "#33281a", contactShadowOpacity: 0.22 },
  charred: { body: "#e0bd62", backBody: "#d6b155", edge: "#b08a3a", rim: "#946d28", rimOpacity: 0.6, eye: "#6a5226", eyeShade: "#a0802f", eyeOpacity: 0.55, highlight: "#f1dc9c", highlightOpacity: 0.45, blister: "#8f5a1f", blisterOpacity: 0.72, contactShadow: "#261b0c", contactShadowOpacity: 0.26 },
};
