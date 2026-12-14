/**
 * Geometry, rotation dispersion and bake-heat palette for the placed Swiss cheese
 * (Topping Visuals 2.0, Issue #824 Cycle 57 cuban-pizza).
 *
 * Replaces the generic `.pizza-cheese` disc (a flat single-colour circle with a white ring) on the pizza surface. Swiss (Emmental-type) cheese goes on a Cuban sandwich-style pizza as
 * thin, hand-laid slices: a pale ivory-yellow face, a slightly darker cut rim, and the round "eyes" (holes) the cheese is known for. Two slices lie overlapping, each rotated a little,
 * and in the oven they soften, shine and go golden at the edges and around the holes -- but keep their slice shape (they slump, they do not run into a pool).
 *
 * Scaled via `SWISS_CHEESE_GLYPH_DIAMETER_RATIO` (30% of the dough diameter in PREPARE, BAKE and RESULT and in every reference view -- the "l" size class, about 9 cm for the pair on a 30 cm
 * pizza), dispersed over +/-180 degrees by `swissCheesePlacementRotation`, and bake-heat responsive (`raw` -> `warming` -> `roasted` -> `charred`).
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */
import { hashedRotation } from "./organicShapes";

export type SwissCheeseBakeState = "raw" | "warming" | "roasted" | "charred";

export const SWISS_CHEESE_GLYPH_DIAMETER_RATIO = 0.3;
export const SWISS_CHEESE_ROTATION_RANGE_DEGREES = 180;

export function swissCheesePlacementRotation(x: number, y: number): number {
  return hashedRotation(x, y, SWISS_CHEESE_ROTATION_RANGE_DEGREES, 0x5a15c4e5);
}

export function swissCheeseBakeState(bakeHeat = 0): SwissCheeseBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

export interface SwissSlice {
  readonly id: string;
  /** Outline: a slightly irregular, soft-cornered square slice (hand-cut, not a perfect polygon). */
  readonly d: string;
  /** The same slice shifted toward the lower right: its thickness edge. */
  readonly edgeD: string;
  readonly holes: readonly { readonly cx: number; readonly cy: number; readonly rx: number; readonly ry: number }[];
}

/** A soft-cornered quadrilateral from four corners (clockwise from top-left), pulled in by `r` at each corner. */
function sliceOutline(pts: readonly (readonly [number, number])[], r: number): string {
  const f = (n: number) => (Math.round(n * 10) / 10).toString();
  const n = pts.length;
  const parts: string[] = [];
  for (let i = 0; i < n; i += 1) {
    const [px, py] = pts[(i + n - 1) % n];
    const [cx, cy] = pts[i];
    const [nx, ny] = pts[(i + 1) % n];
    const toPrev = Math.hypot(px - cx, py - cy);
    const toNext = Math.hypot(nx - cx, ny - cy);
    const ax = cx + ((px - cx) / toPrev) * r;
    const ay = cy + ((py - cy) / toPrev) * r;
    const bx = cx + ((nx - cx) / toNext) * r;
    const by = cy + ((ny - cy) / toNext) * r;
    parts.push(`${i === 0 ? "M" : "L"}${f(ax)} ${f(ay)} Q${f(cx)} ${f(cy)} ${f(bx)} ${f(by)}`);
  }
  return `${parts.join(" ")}Z`;
}

const shift = (pts: readonly (readonly [number, number])[], dx: number, dy: number) => pts.map(([x, y]) => [x + dx, y + dy] as const);

const BACK_PTS = [[9, 17], [41, 11], [46, 41], [14, 47]] as const;
const FRONT_PTS = [[24, 27], [56, 24], [58, 54], [27, 56]] as const;

/** Two overlapping slices, back one first. */
export const SWISS_SLICES: readonly SwissSlice[] = [
  {
    id: "back",
    d: sliceOutline(BACK_PTS, 3.2),
    edgeD: sliceOutline(shift(BACK_PTS, 1.2, 1.7), 3.2),
    holes: [
      { cx: 21, cy: 26, rx: 3.6, ry: 3.2 },
      { cx: 34, cy: 22, rx: 2.2, ry: 2 },
      { cx: 31, cy: 36, rx: 3, ry: 2.7 },
    ],
  },
  {
    id: "front",
    d: sliceOutline(FRONT_PTS, 3.2),
    edgeD: sliceOutline(shift(FRONT_PTS, 1.2, 1.7), 3.2),
    holes: [
      { cx: 48, cy: 36, rx: 3.8, ry: 3.4 },
      { cx: 38, cy: 47, rx: 2.4, ry: 2.2 },
      { cx: 49, cy: 49, rx: 1.8, ry: 1.7 },
    ],
  },
];

/** Golden spots from `roasted` on: slice id -> position and radii (the edges and corners brown first). */
export const SWISS_TOAST: readonly { readonly sliceId: string; readonly cx: number; readonly cy: number; readonly rx: number; readonly ry: number }[] = [
  { sliceId: "back", cx: 13, cy: 20, rx: 3.6, ry: 2.6 },
  { sliceId: "back", cx: 40, cy: 36, rx: 3, ry: 4 },
  { sliceId: "front", cx: 54, cy: 29, rx: 3, ry: 3.2 },
  { sliceId: "front", cx: 31, cy: 52, rx: 3.4, ry: 2.6 },
];

export interface SwissCheesePalette {
  readonly body: string;
  readonly rim: string;
  readonly rimOpacity: number;
  readonly edge: string;
  readonly hole: string;
  readonly holeRim: string;
  readonly highlight: string;
  readonly highlightOpacity: number;
  readonly toast: string;
  readonly toastOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
}

export const SWISS_CHEESE_PALETTE: Readonly<Record<SwissCheeseBakeState, SwissCheesePalette>> = {
  raw: { body: "#f6e7a6", rim: "#d9c26a", rimOpacity: 0.8, edge: "#dfc878", hole: "#c9ae5a", holeRim: "#e9d890", highlight: "#fff8d0", highlightOpacity: 0.7, toast: "#d9a74a", toastOpacity: 0, contactShadow: "#33281a", contactShadowOpacity: 0.2 },
  warming: { body: "#f3df94", rim: "#d2b45a", rimOpacity: 0.8, edge: "#d8bc66", hole: "#c2a24c", holeRim: "#e6d07e", highlight: "#fff4c0", highlightOpacity: 0.8, toast: "#d9a74a", toastOpacity: 0, contactShadow: "#33281a", contactShadowOpacity: 0.2 },
  roasted: { body: "#eed27c", rim: "#c9a044", rimOpacity: 0.85, edge: "#cfae56", hole: "#b88f38", holeRim: "#dcbe66", highlight: "#fff0b0", highlightOpacity: 0.85, toast: "#cf9632", toastOpacity: 0.6, contactShadow: "#33281a", contactShadowOpacity: 0.22 },
  charred: { body: "#e2bb62", rim: "#a97a2c", rimOpacity: 0.9, edge: "#b88c3c", hole: "#9a6e28", holeRim: "#c9a24c", highlight: "#f2dc98", highlightOpacity: 0.6, toast: "#94601c", toastOpacity: 0.75, contactShadow: "#261b0c", contactShadowOpacity: 0.26 },
};
