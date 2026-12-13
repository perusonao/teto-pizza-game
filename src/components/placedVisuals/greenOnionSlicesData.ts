/**
 * Geometry, rotation dispersion and bake-heat palette for the placed green onion (青ねぎ)
 * (Topping Visuals 2.0, Issue #824 Cycle 38 sichuan-eggplant-pizza).
 *
 * Replaces the selection icon (`GreenOnionSlices`, New Sauces Phase B-1: three big rings whose radius is 12 of 64 units, a heavy dark outline, a wall a third of the radius and a
 * floor-shadow oval) that green onion used on the pizza surface. On a pizza, green onion is sliced thinly crosswise (小口切り) and scattered as a loose pinch of SMALL HOLLOW
 * RINGS: each slice is a thin tube wall about 1 mm thick around an open middle where the sauce shows through, about 6-9 mm across (the green leaf of a Japanese green onion is
 * about 5-8 mm thick and a slice flattens a little). Most slices are round or slightly oval; some come from the paler lower part and show a second, smaller leaf inside; some
 * opened up into a C when cut; a few were pressed flat into a narrow two-layer sliver.
 *
 * One placement is a pinch of eighteen slices. The drawing box is 32% of the dough (1 viewBox unit is 1.5 mm on a 30 cm pizza), so a ring is about 4-6 units across and its
 * wall about 0.75 units.
 *
 * Scaled via `GREEN_ONION_GLYPH_DIAMETER_RATIO` (32% of the dough diameter in PREPARE, BAKE and RESULT and in every reference view), dispersed over +/-180 degrees by
 * `stablePieceRotation` with `GREEN_ONION_ROTATION_RANGE_DEGREES`, bake-heat responsive (`raw` -> `warming` -> `roasted` -> `charred`, the same thresholds as the other placed
 * drawings): green onion is `bakeRoastResistant`, so the fresh green only goes glossy, then wilts to a deeper, duller green with a few browned edges, and is dark and scorched at
 * the tips only when burnt; the slices shrink a little.
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type GreenOnionBakeState = "raw" | "warming" | "roasted" | "charred";
export type GreenOnionShape = "ring" | "double" | "split" | "flat";
export type GreenOnionTone = "deep" | "mid" | "pale";

export const GREEN_ONION_GLYPH_DIAMETER_RATIO = 0.32;
export const GREEN_ONION_ROTATION_RANGE_DEGREES = 180;
/** Wall thickness of a slice in viewBox units (about 1.1 mm on a 30 cm pizza). */
export const GREEN_ONION_WALL = 0.75;
/** Radius of the pinch inside the 64x64 box (slice centres; slices are kept clear of the box edge). */
export const GREEN_ONION_PINCH_RADIUS = 22;

export function greenOnionBakeState(bakeHeat = 0): GreenOnionBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

/** The slices wilt and shrink a little in the oven (each slice about its own centre). */
export const GREEN_ONION_SHRINK: Readonly<Record<GreenOnionBakeState, number>> = {
  raw: 1,
  warming: 0.98,
  roasted: 0.95,
  charred: 0.92,
};

export interface GreenOnionSlice {
  readonly id: string;
  readonly cx: number;
  readonly cy: number;
  /** Outer radius along the slice's long axis, in viewBox units. */
  readonly radius: number;
  /** A slice is a little oval: the short-axis radius as a fraction of `radius`. */
  readonly squash: number;
  readonly angle: number;
  readonly shape: GreenOnionShape;
  readonly tone: GreenOnionTone;
  /** For `split`: where the opening is (degrees) and how wide it is (degrees). */
  readonly gapAt: number;
  readonly gapWidth: number;
  /** Whether this slice's edge browns in the oven. */
  readonly toastEdge: boolean;
}

/** Shapes in drawing order (a pinch of eighteen: mostly plain rings). */
const SHAPE_PLAN: readonly GreenOnionShape[] = [
  "ring", "flat", "ring", "double", "ring", "split", "ring", "ring", "double",
  "ring", "split", "ring", "flat", "ring", "double", "ring", "split", "ring",
];
const TONE_PLAN: readonly GreenOnionTone[] = ["mid", "deep", "mid", "pale", "deep", "mid", "mid", "deep", "pale", "mid", "deep", "mid", "mid", "deep", "pale", "mid", "mid", "deep"];

/** Small deterministic pseudo-random sequence (so the art is identical on every render and in tests). */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const r2 = (n: number): number => Math.round(n * 100) / 100;

function buildSlices(): GreenOnionSlice[] {
  const rand = seeded(38);
  const placed: GreenOnionSlice[] = [];
  SHAPE_PLAN.forEach((shape, i) => {
    // Outer diameter 6-9 mm (radius 2-3 units); the paler lower part with a nested leaf is the thicker end of the stalk.
    const radius = r2(shape === "double" ? 2.7 + rand() * 0.35 : 2.0 + rand() * 0.85);
    const squash = r2(shape === "flat" ? 0.34 + rand() * 0.08 : 0.8 + rand() * 0.16);
    // A hand-scattered pinch: denser in the middle, loose and uneven at the rim, never two slices piled on each other.
    let cx = 32;
    let cy = 32;
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const r = GREEN_ONION_PINCH_RADIUS * Math.pow(rand(), 0.7);
      const a = rand() * Math.PI * 2;
      const x = 32 + r * Math.cos(a);
      const y = 32 + r * Math.sin(a) * 0.92;
      const clear = placed.every((p) => Math.hypot(p.cx - x, p.cy - y) > (p.radius + radius) * 0.95);
      cx = x;
      cy = y;
      if (clear) break;
    }
    placed.push({
      id: `g${i + 1}`,
      cx: r2(cx),
      cy: r2(cy),
      radius,
      squash,
      angle: Math.round(rand() * 360),
      shape,
      tone: shape === "double" ? "pale" : TONE_PLAN[i % TONE_PLAN.length],
      gapAt: Math.round(rand() * 360),
      gapWidth: shape === "split" ? Math.round(70 + rand() * 50) : 0,
      toastEdge: i % 3 === 1 || shape === "flat",
    });
  });
  return placed;
}

export const GREEN_ONION_SLICES: readonly GreenOnionSlice[] = buildSlices();

/**
 * An open arc of a slice's outline, `inset` units in from its outer edge, starting at `fromDeg` and running `sweepDeg` degrees (centred on the slice, before its rotation).
 * Used for the `split` slices (the wall minus its gap), the gloss and the browned edges.
 */
export function greenOnionArcD(slice: GreenOnionSlice, inset: number, fromDeg: number, sweepDeg: number): string {
  const rx = slice.radius - inset;
  const ry = slice.radius * slice.squash - inset;
  const start = (fromDeg * Math.PI) / 180;
  const end = ((fromDeg + sweepDeg) * Math.PI) / 180;
  const p = (t: number) => `${r2(rx * Math.cos(t))} ${r2(ry * Math.sin(t))}`;
  return `M ${p(start)} A ${r2(rx)} ${r2(ry)} 0 ${sweepDeg > 180 ? 1 : 0} 1 ${p(end)}`;
}

/** The arc a `split` slice keeps: everything but its gap. */
export function greenOnionSplitSpan(slice: GreenOnionSlice): { fromDeg: number; sweepDeg: number } {
  return { fromDeg: slice.gapAt + slice.gapWidth / 2, sweepDeg: 360 - slice.gapWidth };
}

/** Furthest reach of a slice from its centre (its long-axis outer radius plus the edge stroke). */
export function greenOnionReach(slice: GreenOnionSlice): number {
  return slice.radius + 0.2;
}

export interface GreenOnionPalette {
  /** The cut face of the wall, by tone. */
  readonly wall: Readonly<Record<GreenOnionTone, string>>;
  /** The thin skin line on the outside of the wall. */
  readonly skin: string;
  /** The pale membrane on the inside of the wall. */
  readonly inner: string;
  /** The nested leaf inside a `double` slice. */
  readonly core: string;
  readonly gloss: string;
  readonly glossOpacity: number;
  readonly toast: string;
  readonly toastOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
}

export const GREEN_ONION_PALETTE: Readonly<Record<GreenOnionBakeState, GreenOnionPalette>> = {
  raw: {
    wall: { deep: "#2f8a2c", mid: "#4fa83a", pale: "#a9cf7a" },
    skin: "#1f5e1c",
    inner: "#d8eeb6",
    core: "#e4f1c4",
    gloss: "#f4fde6",
    glossOpacity: 0.55,
    toast: "#7a5a1c",
    toastOpacity: 0,
    contactShadow: "#14260a",
    contactShadowOpacity: 0.24,
  },
  warming: {
    wall: { deep: "#2c8229", mid: "#4a9f37", pale: "#a0c672" },
    skin: "#1d5719",
    inner: "#d0e7aa",
    core: "#dcebb7",
    gloss: "#f6fde8",
    glossOpacity: 0.75,
    toast: "#7a5a1c",
    toastOpacity: 0,
    contactShadow: "#14260a",
    contactShadowOpacity: 0.26,
  },
  roasted: {
    wall: { deep: "#2c6a22", mid: "#46802f", pale: "#93ad5f" },
    skin: "#1e4416",
    inner: "#c3d498",
    core: "#cfd9a4",
    gloss: "#eef6d4",
    glossOpacity: 0.55,
    toast: "#6f4a18",
    toastOpacity: 0.6,
    contactShadow: "#1a2008",
    contactShadowOpacity: 0.28,
  },
  charred: {
    wall: { deep: "#2f4a1b", mid: "#3f5a22", pale: "#7a8a4c" },
    skin: "#1c2410",
    inner: "#a9ad7c",
    core: "#b3b488",
    gloss: "#dfe6c2",
    glossOpacity: 0.3,
    toast: "#2a1a0c",
    toastOpacity: 0.85,
    contactShadow: "#1a1a08",
    contactShadowOpacity: 0.3,
  },
};
