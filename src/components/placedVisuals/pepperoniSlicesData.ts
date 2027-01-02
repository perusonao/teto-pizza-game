/**
 * Geometry and palette for placed pepperoni slices (Topping Visuals 2.0, Issue #824, Cycle 7 pepperoni).
 *
 * Plain data module so the drawing component exports only a React component; `PepperoniSlices.test.tsx` pins
 * the cup-and-char bake states, meat/fat/rim contrast against tomato sauce and mozzarella, and 64x64 viewBox bounds.
 */
export interface PepperoniSlicePlacement {
  readonly id: "back" | "front";
  /** Centre in the 64x64 viewBox. */
  readonly cx: number;
  readonly cy: number;
  /** Uniform scale applied to the canonical ~36-unit-diameter slice geometry. */
  readonly scale: number;
  /** Rotation in degrees so the two slices have distinct organic ruffle phases. */
  readonly angle: number;
  /** Surface palette tier: front slice is slightly brighter, back slice is a shade deeper for overlap depth. */
  readonly tone: "front" | "back";
  /** Phase offset (radians) for the organic casing ruffle so the two slices never look stamped. */
  readonly rufflePhase: number;
}

export interface PepperoniFatFleck {
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
  readonly angle: number;
  readonly kind: "cream" | "warm";
}

export interface PepperoniSpiceSpeck {
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
}

export type PepperoniBakeState = "raw" | "cupping" | "cupped" | "charred";

/**
 * Dough-relative glyph box diameter for placed, cut, RESULT, and reference views.
 * With two overlapping slices of ~32–35 viewBox units inside the 64x64 box, each individual slice spans
 * ~13.5–15.0% of the pizza diameter (matching real 1.6–1.8 in pepperoni on a 12 in pizza: 13.3–15.0%).
 */
export const PEPPERONI_GLYPH_DIAMETER_RATIO = 0.275;

/** Canonical local-space outer radius (including curled rim stroke) used for 64x64 viewBox bounds checks. */
export const SLICE_LOCAL_RADIUS = 18.6;

/** Two slightly overlapping round pepperoni slices with staggered scale, angle and ruffle phase. */
export const PEPPERONI_SLICES: readonly PepperoniSlicePlacement[] = [
  { id: "back", cx: 40.5, cy: 22.5, scale: 0.9, angle: 28, tone: "back", rufflePhase: 1.15 },
  { id: "front", cx: 23.2, cy: 40.5, scale: 0.98, angle: -19, tone: "front", rufflePhase: 0.0 },
];

/**
 * Palette per bake state. Brick/paprika cured red stays clearly distinct from brighter tomato sauce
 * (`#c73b2e`), earthy brown sausage slices (`#8f3f2e`/`#b95e47`), and pale melted mozzarella (`#faf6ea`).
 * Note: PizzaStage's standard `toppingPieceStyle` roast filter also applies on top during BAKE/RESULT,
 * so the baked/cupped hues keep clear paprika richness rather than going muddy brown.
 */
export const PEPPERONI_PALETTE = {
  raw: {
    rimOuter: { front: "#5c140e", back: "#4d100b" },
    curledWall: { front: "#821d14", back: "#701810" },
    meat: { front: "#b5261a", back: "#9e1f15" },
    cupShadow: { front: "#881b12", back: "#77160f" },
    rimHighlight: "#ea7b54",
    fatCream: "#fae0cc",
    fatWarm: "#ebb192",
    spice: "#69150d",
    charArc: "#4a100a",
    oilPool: "#e87e4d",
    oilGlint: "#ffdfc6",
    curlAmount: 0.35,
    rimStrokeWidth: 1.45,
    cupShadowOpacity: 0.24,
    rimHighlightOpacity: 0.42,
    charOpacity: 0,
    oilOpacity: 0.14,
  },
  cupping: {
    rimOuter: { front: "#4c100a", back: "#400d08" },
    curledWall: { front: "#721810", back: "#62140d" },
    meat: { front: "#ae2317", back: "#981d13" },
    cupShadow: { front: "#7c170f", back: "#6c130c" },
    rimHighlight: "#ef8252",
    fatCream: "#f6d7be",
    fatWarm: "#e6a785",
    spice: "#5e120b",
    charArc: "#3b0b07",
    oilPool: "#ec854b",
    oilGlint: "#ffe2c6",
    curlAmount: 0.68,
    rimStrokeWidth: 1.65,
    cupShadowOpacity: 0.44,
    rimHighlightOpacity: 0.62,
    charOpacity: 0.46,
    oilOpacity: 0.36,
  },
  cupped: {
    rimOuter: { front: "#3d0b07", back: "#320905" },
    curledWall: { front: "#63140d", back: "#54100a" },
    meat: { front: "#a62015", back: "#901a11" },
    cupShadow: { front: "#71140d", back: "#61100a" },
    rimHighlight: "#f58c56",
    fatCream: "#f4cfb2",
    fatWarm: "#e29e79",
    spice: "#520f09",
    charArc: "#2b0704",
    oilPool: "#f28e4f",
    oilGlint: "#ffe7ce",
    curlAmount: 0.98,
    rimStrokeWidth: 1.85,
    cupShadowOpacity: 0.6,
    rimHighlightOpacity: 0.84,
    charOpacity: 0.78,
    oilOpacity: 0.62,
  },
  charred: {
    rimOuter: { front: "#360a06", back: "#2c0805" },
    curledWall: { front: "#54120c", back: "#470f0a" },
    meat: { front: "#962116", back: "#821c12" },
    cupShadow: { front: "#63120b", back: "#540f09" },
    rimHighlight: "#cf6038",
    fatCream: "#dca682",
    fatWarm: "#c68360",
    spice: "#470c07",
    charArc: "#220503",
    oilPool: "#d6753f",
    oilGlint: "#f2cca8",
    curlAmount: 1.08,
    rimStrokeWidth: 1.9,
    cupShadowOpacity: 0.68,
    rimHighlightOpacity: 0.46,
    charOpacity: 0.88,
    oilOpacity: 0.34,
  },
} as const;

/** Scattered small irregular pork-fat marbling flecks inside the cured meat face (local space, r <= 12.5). */
export const PEPPERONI_FAT_FLECKS: readonly PepperoniFatFleck[] = [
  { cx: -6.8, cy: -5.4, rx: 1.65, ry: 1.05, angle: -25, kind: "cream" },
  { cx: 1.2, cy: -8.0, rx: 1.4, ry: 0.9, angle: 18, kind: "warm" },
  { cx: 7.2, cy: -3.5, rx: 1.75, ry: 1.15, angle: 40, kind: "cream" },
  { cx: -8.2, cy: 2.3, rx: 1.3, ry: 0.95, angle: 12, kind: "warm" },
  { cx: -1.4, cy: -0.9, rx: 1.55, ry: 0.95, angle: -38, kind: "cream" },
  { cx: 5.6, cy: 4.7, rx: 1.45, ry: 1.05, angle: -15, kind: "cream" },
  { cx: -3.1, cy: 7.2, rx: 1.6, ry: 0.95, angle: 26, kind: "warm" },
  { cx: 2.6, cy: 1.7, rx: 1.15, ry: 0.85, angle: 55, kind: "warm" },
  { cx: -5.1, cy: 3.3, rx: 1.05, ry: 0.8, angle: -10, kind: "cream" },
  { cx: 4.0, cy: -6.0, rx: 1.0, ry: 0.75, angle: 70, kind: "warm" },
];

/** Fine dark paprika / peppercorn specks adding cured-salami grain. */
export const PEPPERONI_SPICE_SPECKS: readonly PepperoniSpiceSpeck[] = [
  { cx: -4.0, cy: -7.6, r: 0.75 },
  { cx: 5.2, cy: -1.2, r: 0.8 },
  { cx: -6.2, cy: -0.4, r: 0.7 },
  { cx: 0.4, cy: 5.4, r: 0.8 },
  { cx: -0.8, cy: 9.2, r: 0.7 },
  { cx: 8.2, cy: 1.6, r: 0.75 },
];

/** Map continuous bakeHeat (0 = raw, 1 = ideal target centre, 2 = burnt) to discrete cup-and-char tiers. */
export function pepperoniBakeState(bakeHeat = 0): PepperoniBakeState {
  if (bakeHeat < 0.42) return "raw";
  if (bakeHeat < 0.72) return "cupping";
  if (bakeHeat < 1.55) return "cupped";
  return "charred";
}

/** Smooth closed ruffled circle path in local space centered at (0, 0). */
export function ruffledDiscPath(baseRadius: number, curlAmount: number, phase: number, samples = 24): string {
  const pts: [number, number][] = [];
  for (let i = 0; i < samples; i += 1) {
    const theta = (i / samples) * Math.PI * 2;
    const ripple =
      curlAmount *
      (0.55 * Math.sin(theta * 5 + phase) +
        0.35 * Math.cos(theta * 3 - phase * 1.4) +
        0.25 * Math.sin(theta * 7 + phase * 0.7));
    const r = baseRadius + ripple;
    pts.push([Math.cos(theta) * r, Math.sin(theta) * r]);
  }
  const n = pts.length;
  const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(pts[n - 1], pts[0]);
  const segments = pts.map((p, i) => {
    const next = mid(p, pts[(i + 1) % n]);
    return `Q ${p[0].toFixed(2)} ${p[1].toFixed(2)} ${next[0].toFixed(2)} ${next[1].toFixed(2)}`;
  });
  return `M ${start[0].toFixed(2)} ${start[1].toFixed(2)} ${segments.join(" ")} Z`;
}

/** Open curved arc along the ruffled perimeter for upturned-rim highlights and crispy char edges. */
export function ruffledArcPath(
  baseRadius: number,
  curlAmount: number,
  phase: number,
  startDeg: number,
  endDeg: number,
  steps = 8,
): string {
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i += 1) {
    const deg = startDeg + ((endDeg - startDeg) * i) / steps;
    const theta = (deg * Math.PI) / 180;
    const ripple =
      curlAmount *
      (0.55 * Math.sin(theta * 5 + phase) +
        0.35 * Math.cos(theta * 3 - phase * 1.4) +
        0.25 * Math.sin(theta * 7 + phase * 0.7));
    const r = baseRadius + ripple;
    pts.push([Math.cos(theta) * r, Math.sin(theta) * r]);
  }
  return `M ${pts.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join(" L ")}`;
}
