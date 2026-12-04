/**
 * Geometry and palette of the placed egg (Topping Visuals 2.0 PR-P0-Egg, Issue #824; design: docs/reports/TETO_TOPPING-VISUALS-2_Fresh-Audit.md §3).
 * A plain data module so the drawing component file exports only a component; the SVG test pins these numbers (one connected, asymmetric, wavy white;
 * one round yolk set off-centre inside it; the yolk / white / cheese colour separation).
 */

/** Yolk: body, rim and outline (vivid orange-yellow so it still reads at ~24 CSS px on RESULT), plus the glossy highlight. */
export const EGG_YOLK = { body: "#ffb300", rim: "#e68a00", outline: "#9e5200", highlight: "#fff3c4" } as const;
/** White: a clean blue-leaning white (hue-separated from mozzarella's warm cream), a cooler edge band, and the thin browned edge. */
export const EGG_WHITE = { body: "#fafcff", band: "#e8eef7", edge: "#d8c29d" } as const;

/** Centre of the white in the 64x64 viewBox. */
export const WHITE_CENTRE = { cx: 31.5, cy: 33 } as const;
/** Base radii of the white (x, y) before the waves -- slightly wide, so the outline is not a circle. */
const WHITE_RX = 25;
const WHITE_RY = 22.5;
/** Waves on the white's radius: [harmonic, amplitude (fraction of radius), phase in radians]. Mixed harmonics => asymmetric, soft, wavy. */
const WHITE_WAVES: readonly (readonly [number, number, number])[] = [
  [2, 0.06, 0.7],
  [3, 0.07, 2.1],
  [5, 0.035, 0.4],
  [7, 0.02, 1.3],
];
/** Number of outline samples (smoothed into cubic Béziers). */
const WHITE_SAMPLES = 28;

/** Yolk: one round yolk, set right of the white's centre with white visible all around it (margin pinned by the SVG test). */
export const YOLK = { cx: 36, cy: 33, r: 11.5 } as const;

/** Radius of the white at angle `t` (radians), relative to WHITE_CENTRE, scaled by `scale`. */
function whiteRadius(t: number, scale: number): { x: number; y: number } {
  const wave = WHITE_WAVES.reduce((sum, [k, a, p]) => sum + a * Math.sin(k * t + p), 1);
  return { x: Math.cos(t) * WHITE_RX * wave * scale, y: Math.sin(t) * WHITE_RY * wave * scale };
}

/** The white's outline as sample points in viewBox coordinates. `scale` < 1 gives the inner (body) outline inside the edge band. */
export function whitePoints(scale = 1): readonly (readonly [number, number])[] {
  return Array.from({ length: WHITE_SAMPLES }, (_, i) => {
    const t = (i / WHITE_SAMPLES) * Math.PI * 2;
    const { x, y } = whiteRadius(t, scale);
    return [WHITE_CENTRE.cx + x, WHITE_CENTRE.cy + y] as const;
  });
}

const r = (n: number): string => (Math.round(n * 100) / 100).toString();

/** A closed, smooth path through the points (Catmull-Rom converted to cubic Béziers). */
export function smoothClosedPath(points: readonly (readonly [number, number])[]): string {
  const n = points.length;
  const at = (i: number) => points[(i + n) % n];
  let d = `M ${r(at(0)[0])} ${r(at(0)[1])}`;
  for (let i = 0; i < n; i += 1) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${r(c1[0])} ${r(c1[1])} ${r(c2[0])} ${r(c2[1])} ${r(p2[0])} ${r(p2[1])}`;
  }
  return `${d} Z`;
}
