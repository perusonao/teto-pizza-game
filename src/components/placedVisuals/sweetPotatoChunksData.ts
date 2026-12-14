/**
 * Geometry, rotation dispersion and bake-heat palette for the placed sweet potato (さつまいも)
 * (Topping Visuals 2.0, Issue #824 Cycle 58 new-zealand-lamb-pizza).
 *
 * Replaces the whole roasted-sweet-potato emoji (🍠) that sweet-potato used on the pizza surface. On a pizza, sweet potato is cut into bite-size ROASTED CHUNKS: rounded cubes /
 * wedges about 2.2 cm across, with a golden-orange flesh, a thin purple-red skin left on one side, fine fibrous veins and a soft sheen. One placement is a loose handful of four
 * chunks tumbled together, so each reads as a cut piece of the vegetable and not as a whole tuber or a slice of meat.
 *
 * The drawing box is 30% of the dough (1 viewBox unit is about 1.4 mm on a 30 cm pizza), so a chunk is about 15 units across.
 *
 * Scaled via `SWEET_POTATO_GLYPH_DIAMETER_RATIO` (30% of the dough diameter in PREPARE, BAKE and RESULT and in every reference view), dispersed over +/-180 degrees by
 * `stablePieceRotation` with `SWEET_POTATO_ROTATION_RANGE_DEGREES`, bake-heat responsive (`raw` -> `warming` -> `roasted` -> `charred`, the same thresholds as the other placed
 * drawings): the flesh deepens from pale gold to amber, caramel spots and darker edges appear and, charred, the chunks blacken; each chunk shrinks a little about its own centre.
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type SweetPotatoBakeState = "raw" | "warming" | "roasted" | "charred";

export const SWEET_POTATO_GLYPH_DIAMETER_RATIO = 0.3;
export const SWEET_POTATO_ROTATION_RANGE_DEGREES = 180;

export function sweetPotatoBakeState(bakeHeat = 0): SweetPotatoBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

/** Each chunk shrinks a little in the oven (scale about its own centre). */
export const SWEET_POTATO_SHRINK: Readonly<Record<SweetPotatoBakeState, number>> = {
  raw: 1,
  warming: 0.98,
  roasted: 0.95,
  charred: 0.92,
};

const f = (n: number): string => (Math.round(n * 10) / 10).toString();
const r1 = (n: number): number => Math.round(n * 10) / 10;

export interface SweetPotatoChunk {
  readonly id: string;
  readonly cx: number;
  readonly cy: number;
  /** Half-width / half-height of the chunk in viewBox units. */
  readonly rx: number;
  readonly ry: number;
  readonly angle: number;
  readonly phase: number;
}

/** A loose tumble of four chunks. */
export const SWEET_POTATO_CHUNKS: readonly SweetPotatoChunk[] = [
  { id: "a", cx: 21, cy: 21, rx: 7.8, ry: 7, angle: -20, phase: 0.6 },
  { id: "b", cx: 42, cy: 22, rx: 7.2, ry: 7.4, angle: 16, phase: 2.1 },
  { id: "c", cx: 22, cy: 42, rx: 7.4, ry: 7, angle: 24, phase: 3.7 },
  { id: "d", cx: 43, cy: 43, rx: 7.8, ry: 7.2, angle: -10, phase: 5.0 },
];

/** Radial factor of the slightly irregular, hand-cut outline at angle t. */
export function sweetPotatoRuffle(t: number, phase: number): number {
  return 1 + 0.06 * Math.sin(2 * t + phase) + 0.04 * Math.cos(3 * t + phase * 1.6) + 0.025 * Math.sin(5 * t + phase * 2.2);
}

/** A rounded square (a super-ellipse): a cut cube has fairly straight sides and softened corners. */
const EXPONENT = 0.62;
const sgnPow = (v: number): number => Math.sign(v) * Math.abs(v) ** EXPONENT;

function point(rx: number, ry: number, t: number, phase: number, k: number): { x: number; y: number } {
  const r = sweetPotatoRuffle(t, phase) * k;
  return { x: rx * r * sgnPow(Math.cos(t)), y: ry * r * sgnPow(Math.sin(t)) };
}
const fmt = (p: { x: number; y: number }): string => `${f(p.x)} ${f(p.y)}`;

function outline(rx: number, ry: number, phase: number, k = 1, points = 40): string {
  const pts: string[] = [];
  for (let i = 0; i < points; i += 1) pts.push(fmt(point(rx, ry, (2 * Math.PI * i) / points, phase, k)));
  return `M${pts.join(" L")}Z`;
}

/** An open stretch of the outline from t0 to t1 at radial scale k. */
function arc(rx: number, ry: number, phase: number, t0: number, t1: number, k: number, steps = 14): string {
  const pts: string[] = [];
  for (let i = 0; i <= steps; i += 1) pts.push(fmt(point(rx, ry, t0 + ((t1 - t0) * i) / steps, phase, k)));
  return `M${pts.join(" L")}`;
}

const curve = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number): string => `M${f(x0)} ${f(y0)} Q${f(cx)} ${f(cy)} ${f(x1)} ${f(y1)}`;

export interface SweetPotatoChunkGeometry {
  readonly outlineD: string;
  /** The purple-red skin left along one side (stroked). */
  readonly skinD: string;
  /** Fine fibrous veins in the flesh (stroked, no fill). */
  readonly veinsD: string;
  readonly glossD: string;
  /** Roasted edge along the cut sides, shown from `roasted` on. */
  readonly toastD: string;
  /** Caramel spots (from `roasted`). */
  readonly spots: readonly { cx: number; cy: number; r: number }[];
}

export function sweetPotatoChunkGeometry(chunk: SweetPotatoChunk): SweetPotatoChunkGeometry {
  const { rx, ry, phase } = chunk;
  return {
    outlineD: outline(rx, ry, phase),
    // The skin runs round the lower-right quarter of the chunk.
    skinD: arc(rx, ry, phase, -0.1, 1.75, 0.97),
    veinsD: [
      curve(-rx * 0.5, -ry * 0.5, -rx * 0.1, -ry * 0.1, -rx * 0.3, ry * 0.45),
      curve(rx * 0.02, -ry * 0.62, rx * 0.12, -ry * 0.1, -rx * 0.04, ry * 0.3),
      curve(rx * 0.44, -ry * 0.34, rx * 0.3, -ry * 0.02, rx * 0.2, ry * 0.2),
    ].join(" "),
    glossD: curve(-rx * 0.62, -ry * 0.62, -rx * 0.2, -ry * 0.78, rx * 0.2, -ry * 0.66),
    toastD: arc(rx, ry, phase, 2.2, 5.6, 0.95, 18),
    spots: [
      { cx: r1(-rx * 0.4), cy: r1(-ry * 0.2), r: 0.9 },
      { cx: r1(rx * 0.1), cy: r1(-ry * 0.5), r: 0.7 },
      { cx: r1(-rx * 0.1), cy: r1(ry * 0.3), r: 0.8 },
    ],
  };
}

export const SWEET_POTATO_GEOMETRIES: Readonly<Record<string, SweetPotatoChunkGeometry>> = Object.fromEntries(
  SWEET_POTATO_CHUNKS.map((chunk) => [chunk.id, sweetPotatoChunkGeometry(chunk)]),
);

/** The extent of a chunk's outline in the 64x64 box after its rotation (sampled), for keeping the pile inside the box. */
export function sweetPotatoChunkBounds(chunk: SweetPotatoChunk): { minX: number; maxX: number; minY: number; maxY: number } {
  const a = (chunk.angle * Math.PI) / 180;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < 360; i += 1) {
    const p = point(chunk.rx, chunk.ry, (2 * Math.PI * i) / 360, chunk.phase, 1);
    const x = chunk.cx + p.x * Math.cos(a) - p.y * Math.sin(a);
    const y = chunk.cy + p.x * Math.sin(a) + p.y * Math.cos(a);
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return { minX, maxX, minY, maxY };
}

export interface SweetPotatoPalette {
  readonly flesh: string;
  readonly edge: string;
  readonly skin: string;
  readonly vein: string;
  readonly veinOpacity: number;
  readonly gloss: string;
  readonly glossOpacity: number;
  readonly toast: string;
  readonly toastOpacity: number;
  readonly spot: string;
  readonly spotOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
}

export const SWEET_POTATO_PALETTE: Readonly<Record<SweetPotatoBakeState, SweetPotatoPalette>> = {
  // Raw: bright golden-orange flesh, purple-red skin.
  raw: {
    flesh: "#f0b04a",
    edge: "#b87a22",
    skin: "#8a3550",
    vein: "#d98c2b",
    veinOpacity: 0.55,
    gloss: "#fff0c8",
    glossOpacity: 0.5,
    toast: "#b0641a",
    toastOpacity: 0,
    spot: "#7a3d12",
    spotOpacity: 0,
    contactShadow: "#3a2410",
    contactShadowOpacity: 0.26,
  },
  warming: {
    flesh: "#eaa241",
    edge: "#ad701e",
    skin: "#7f304a",
    vein: "#cf8227",
    veinOpacity: 0.55,
    gloss: "#ffeab8",
    glossOpacity: 0.5,
    toast: "#b0641a",
    toastOpacity: 0,
    spot: "#7a3d12",
    spotOpacity: 0,
    contactShadow: "#3a2410",
    contactShadowOpacity: 0.28,
  },
  // Roasted at the ideal bake: amber flesh, caramel spots, a darker roasted edge.
  roasted: {
    flesh: "#dc8a34",
    edge: "#8e5116",
    skin: "#6a2840",
    vein: "#b8691f",
    veinOpacity: 0.5,
    gloss: "#ffe0a0",
    glossOpacity: 0.42,
    toast: "#7a3f10",
    toastOpacity: 0.7,
    spot: "#6a3410",
    spotOpacity: 0.6,
    contactShadow: "#2e1a0a",
    contactShadowOpacity: 0.3,
  },
  charred: {
    flesh: "#9c5a24",
    edge: "#4f2a0e",
    skin: "#3f1a2a",
    vein: "#7a4318",
    veinOpacity: 0.5,
    gloss: "#d8b27a",
    glossOpacity: 0.24,
    toast: "#2a1408",
    toastOpacity: 0.85,
    spot: "#2a1408",
    spotOpacity: 0.8,
    contactShadow: "#1f1007",
    contactShadowOpacity: 0.32,
  },
};
