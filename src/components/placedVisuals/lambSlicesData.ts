/**
 * Geometry, rotation dispersion and bake-heat palette for the placed lamb (ラム)
 * (Topping Visuals 2.0, Issue #824 Cycle 58 new-zealand-lamb-pizza).
 *
 * Replaces the whole-sheep emoji (🐑) that lamb used on the pizza surface. On a New Zealand lamb pizza the lamb is roast lamb (leg / loin) cut across into small round
 * MEDALLIONS: each about 3.4 x 2.8 cm and 6 mm thick, with a rosy brick-red interior (lamb is darker and redder than pork), a creamy-white fat cap running round the edge, fine
 * lengthwise grain and a few flecks of herb crust (rosemary / pepper). One placement is a loose handful of three medallions lying a little over each other, so each reads as a
 * cut piece of roast lamb and not as a patty or a slice of pork (pork is a pale oblong; beef is a dark angular block).
 *
 * The drawing box is 30% of the dough (1 viewBox unit is about 1.4 mm on a 30 cm pizza).
 *
 * Scaled via `LAMB_GLYPH_DIAMETER_RATIO` (30% of the dough diameter in PREPARE, BAKE and RESULT and in every reference view), dispersed over +/-180 degrees by `stablePieceRotation`
 * with `LAMB_ROTATION_RANGE_DEGREES`, bake-heat responsive (`raw` -> `warming` -> `roasted` -> `charred`, the same thresholds as the other placed drawings): the red meat goes
 * through pink-brown to roasted brown, the fat turns translucent and glossy, the edge browns and, charred, blackens; each medallion shrinks a little about its own centre.
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type LambBakeState = "raw" | "warming" | "roasted" | "charred";
export type LambSliceTone = "back" | "mid" | "front";

export const LAMB_GLYPH_DIAMETER_RATIO = 0.3;
export const LAMB_ROTATION_RANGE_DEGREES = 180;

export function lambBakeState(bakeHeat = 0): LambBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

/** Each medallion shrinks a little in the oven (scale about its own centre). */
export const LAMB_SHRINK: Readonly<Record<LambBakeState, number>> = {
  raw: 1,
  warming: 0.98,
  roasted: 0.95,
  charred: 0.92,
};

const f = (n: number): string => (Math.round(n * 10) / 10).toString();
const r1 = (n: number): number => Math.round(n * 10) / 10;

export interface LambSlice {
  readonly id: string;
  readonly tone: LambSliceTone;
  readonly cx: number;
  readonly cy: number;
  /** Half-length / half-width of the medallion in viewBox units (slightly oval). */
  readonly rx: number;
  readonly ry: number;
  readonly angle: number;
  readonly phase: number;
}

/** Back to front, loosely overlapping. */
export const LAMB_SLICES: readonly LambSlice[] = [
  { id: "back", tone: "back", cx: 22, cy: 22, rx: 12.4, ry: 10.2, angle: -16, phase: 0.7 },
  { id: "mid", tone: "mid", cx: 42, cy: 28, rx: 12, ry: 10, angle: 14, phase: 2.3 },
  { id: "front", tone: "front", cx: 30, cy: 43, rx: 12.6, ry: 10.4, angle: -6, phase: 4.1 },
];

/** Radial factor of the slightly irregular, hand-cut outline at angle t. */
export function lambRuffle(t: number, phase: number): number {
  return 1 + 0.05 * Math.sin(2 * t + phase) + 0.035 * Math.cos(3 * t + phase * 1.7) + 0.02 * Math.sin(6 * t + phase * 2.3);
}

function point(rx: number, ry: number, t: number, phase: number, k: number): { x: number; y: number } {
  const r = lambRuffle(t, phase) * k;
  return { x: rx * r * Math.cos(t), y: ry * r * Math.sin(t) };
}
const fmt = (p: { x: number; y: number }): string => `${f(p.x)} ${f(p.y)}`;

/** The closed outline at radial scale k. */
function outline(rx: number, ry: number, phase: number, k = 1, points = 48): string {
  const pts: string[] = [];
  for (let i = 0; i < points; i += 1) pts.push(fmt(point(rx, ry, (2 * Math.PI * i) / points, phase, k)));
  return `M${pts.join(" L")}Z`;
}

const curve = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number): string => `M${f(x0)} ${f(y0)} Q${f(cx)} ${f(cy)} ${f(x1)} ${f(y1)}`;

export interface LambSliceGeometry {
  /** The whole medallion (fat cap included). */
  readonly outlineD: string;
  /** The lean meat face, inside the fat cap. */
  readonly meatD: string;
  readonly grainD: string;
  readonly glossD: string;
  readonly toastD: string;
  /** Herb-crust flecks (rosemary / pepper). */
  readonly flecks: readonly { cx: number; cy: number; r: number }[];
  readonly spots: readonly { cx: number; cy: number; r: number }[];
}

/** A medallion's drawing paths in its own frame (centred on 0). Computed once; the placement moves / rotates it. */
export function lambSliceGeometry(slice: LambSlice): LambSliceGeometry {
  const { rx, ry, phase } = slice;
  return {
    outlineD: outline(rx, ry, phase),
    meatD: outline(rx, ry, phase + 0.35, 0.8),
    grainD: [
      curve(-rx * 0.6, -ry * 0.34, -rx * 0.05, -ry * 0.5, rx * 0.55, -ry * 0.26),
      curve(-rx * 0.62, ry * 0.02, rx * 0.02, -ry * 0.1, rx * 0.6, ry * 0.08),
      curve(-rx * 0.5, ry * 0.4, rx * 0.04, ry * 0.3, rx * 0.5, ry * 0.46),
    ].join(" "),
    glossD: curve(-rx * 0.42, -ry * 0.5, -rx * 0.05, -ry * 0.64, rx * 0.34, -ry * 0.5),
    toastD: outline(rx, ry, phase, 0.965),
    flecks: [
      { cx: r1(-rx * 0.3), cy: r1(-ry * 0.2), r: 0.55 },
      { cx: r1(rx * 0.18), cy: r1(-ry * 0.42), r: 0.5 },
      { cx: r1(rx * 0.42), cy: r1(ry * 0.12), r: 0.6 },
      { cx: r1(-rx * 0.08), cy: r1(ry * 0.28), r: 0.5 },
      { cx: r1(-rx * 0.44), cy: r1(ry * 0.36), r: 0.45 },
    ],
    spots: [
      { cx: r1(rx * 0.78), cy: r1(-ry * 0.1), r: 1.1 },
      { cx: r1(-rx * 0.8), cy: r1(ry * 0.14), r: 1.0 },
      { cx: r1(-rx * 0.1), cy: r1(ry * 0.84), r: 0.9 },
      { cx: r1(rx * 0.3), cy: r1(-ry * 0.84), r: 0.9 },
    ],
  };
}

export const LAMB_GEOMETRIES: Readonly<Record<string, LambSliceGeometry>> = Object.fromEntries(LAMB_SLICES.map((slice) => [slice.id, lambSliceGeometry(slice)]));

/** The extent of a medallion's outline in the 64x64 box after its rotation (sampled), for keeping the pile inside the box. */
export function lambSliceBounds(slice: LambSlice): { minX: number; maxX: number; minY: number; maxY: number } {
  const a = (slice.angle * Math.PI) / 180;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < 360; i += 1) {
    const p = point(slice.rx, slice.ry, (2 * Math.PI * i) / 360, slice.phase, 1);
    const x = slice.cx + p.x * Math.cos(a) - p.y * Math.sin(a);
    const y = slice.cy + p.x * Math.sin(a) + p.y * Math.cos(a);
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return { minX, maxX, minY, maxY };
}

export interface LambPalette {
  readonly meat: Readonly<Record<LambSliceTone, string>>;
  readonly meatEdge: string;
  /** The thickness of the medallion seen at its lower edge. */
  readonly side: string;
  readonly fat: string;
  readonly fatOpacity: number;
  readonly fatEdge: string;
  readonly grain: string;
  readonly grainOpacity: number;
  readonly fleck: string;
  readonly gloss: string;
  readonly glossOpacity: number;
  readonly toast: string;
  readonly toastOpacity: number;
  readonly char: string;
  readonly charOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
}

export const LAMB_PALETTE: Readonly<Record<LambBakeState, LambPalette>> = {
  // Raw: rosy brick-red lean, creamy fat cap.
  raw: {
    meat: { back: "#b24c3d", mid: "#bb5646", front: "#c4604f" },
    meatEdge: "#7a2f24",
    side: "#8f3a2e",
    fat: "#f4e9d6",
    fatOpacity: 1,
    fatEdge: "#dcc7a6",
    grain: "#8d392c",
    grainOpacity: 0.5,
    fleck: "#3f4a22",
    gloss: "#ffe9de",
    glossOpacity: 0.32,
    toast: "#8a4a22",
    toastOpacity: 0,
    char: "#4a2210",
    charOpacity: 0,
    contactShadow: "#33150f",
    contactShadowOpacity: 0.28,
  },
  // Warmed: the red dulls toward rose-brown, the fat starts to turn translucent.
  warming: {
    meat: { back: "#a8553f", mid: "#b25f48", front: "#bb6951" },
    meatEdge: "#74392a",
    side: "#86402d",
    fat: "#efdfc4",
    fatOpacity: 0.92,
    fatEdge: "#d6b88f",
    grain: "#82402d",
    grainOpacity: 0.5,
    fleck: "#3a4420",
    gloss: "#ffe4d0",
    glossOpacity: 0.5,
    toast: "#8a4a22",
    toastOpacity: 0,
    char: "#4a2210",
    charOpacity: 0,
    contactShadow: "#33150f",
    contactShadowOpacity: 0.3,
  },
  // Roasted at the ideal bake: browned lamb, golden glossy fat, a browned edge.
  roasted: {
    meat: { back: "#8e5237", mid: "#99593c", front: "#a46143" },
    meatEdge: "#5d3220",
    side: "#6c3b25",
    fat: "#e6c98f",
    fatOpacity: 0.86,
    fatEdge: "#c3965a",
    grain: "#6c3a24",
    grainOpacity: 0.5,
    fleck: "#2f3a1a",
    gloss: "#ffecc4",
    glossOpacity: 0.46,
    toast: "#6e3a1c",
    toastOpacity: 0.7,
    char: "#4e2810",
    charOpacity: 0.55,
    contactShadow: "#2a140a",
    contactShadowOpacity: 0.32,
  },
  // Over-baked: dark brown, blackened edge, shrunken.
  charred: {
    meat: { back: "#664030", mid: "#6f4734", front: "#784e3a" },
    meatEdge: "#3b2216",
    side: "#46281a",
    fat: "#c99d62",
    fatOpacity: 0.8,
    fatEdge: "#8d6234",
    grain: "#452818",
    grainOpacity: 0.5,
    fleck: "#222a12",
    gloss: "#e9d0a4",
    glossOpacity: 0.28,
    toast: "#2c170b",
    toastOpacity: 0.85,
    char: "#1b0f08",
    charOpacity: 0.8,
    contactShadow: "#1c0e07",
    contactShadowOpacity: 0.34,
  },
};
