/**
 * Geometry, rotation dispersion and bake-heat palette for the placed bell pepper (パプリカ)
 * (Topping Visuals 2.0, Issue #824 Cycle 33 pesto-vegetariana).
 *
 * Replaces the selection icon (`BellPepperQuarter`: one small red quarter pepper with a green stem, about 3% of the dough on the pizza). On a pizza, bell pepper is cut into thin STRIPS:
 * a glossy red skin on the outside, a pale orange-yellow cut flesh edge on the inside of the arch, and no stem. One placement is a loose pile of four curved strips lying at different
 * angles, each about 5 cm long and 1 cm wide (17% x 3% of the dough on a 30 cm pizza), so they read as paprika and not as a tomato or a chilli.
 *
 * Scaled via `BELL_PEPPER_GLYPH_DIAMETER_RATIO` (30% of the dough diameter in PREPARE, BAKE and RESULT and in every reference view), dispersed over +/-180 degrees by `stablePieceRotation`
 * with `BELL_PEPPER_ROTATION_RANGE_DEGREES`, bake-heat responsive (`raw` -> `warming` -> `roasted` -> `charred`): the red deepens and wrinkles into blisters, the gloss fades to a
 * pan-roasted sheen, and the tips char.
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type BellPepperBakeState = "raw" | "warming" | "roasted" | "charred";

export const BELL_PEPPER_GLYPH_DIAMETER_RATIO = 0.3;
export const BELL_PEPPER_ROTATION_RANGE_DEGREES = 180;

export function bellPepperBakeState(bakeHeat = 0): BellPepperBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

const r1 = (n: number): number => Math.round(n * 10) / 10;

export interface BellPepperStrip {
  readonly id: string;
  readonly cx: number;
  readonly cy: number;
  readonly angle: number;
  /** Length along the strip. */
  readonly len: number;
  /** Arch height of the centre line (negative bows the other way). */
  readonly bow: number;
  /** Widest half-width. */
  readonly half: number;
}

/** Back to front. Four strips, crossing loosely like a small pile. */
export const BELL_PEPPER_STRIPS: readonly BellPepperStrip[] = [
  { id: "s1", cx: 31, cy: 19, angle: -26, len: 38, bow: 3.4, half: 3.3 },
  { id: "s2", cx: 36, cy: 31, angle: 14, len: 36, bow: -3.2, half: 3.4 },
  { id: "s3", cx: 27, cy: 42, angle: 38, len: 34, bow: 3, half: 3.1 },
  { id: "s4", cx: 37, cy: 48, angle: -12, len: 32, bow: -2.6, half: 3 },
];

const STEPS = 14;

/** Half-width along the strip (t in 0..1): a rounded body that tapers to blunt cut ends. */
function halfWidth(t: number, half: number): number {
  return half * Math.pow(Math.sin(Math.PI * (0.06 + 0.88 * t)), 0.42);
}

/** Centre-line height at x in -len/2..len/2: a shallow arch. */
function arch(x: number, len: number, bow: number): number {
  const u = (2 * x) / len;
  return bow * (1 - u * u);
}

export interface BellPepperStripGeometry {
  /** The whole strip outline. */
  readonly bodyD: string;
  /** The pale cut-flesh band along the lower (inner) edge. */
  readonly fleshD: string;
  /** A long soft gloss line along the upper (outer) side. */
  readonly glossD: string;
  /** Blister marks along the skin. */
  readonly blisters: readonly { cx: number; cy: number; rx: number; ry: number }[];
  /** The two cut ends, for charring. */
  readonly tips: readonly { cx: number; cy: number; r: number }[];
}

export function bellPepperStripGeometry(strip: BellPepperStrip): BellPepperStripGeometry {
  const { len, bow, half } = strip;
  const top: string[] = [];
  const bottom: string[] = [];
  const flesh: string[] = [];
  for (let i = 0; i <= STEPS; i += 1) {
    const t = i / STEPS;
    const x = -len / 2 + len * t;
    const c = arch(x, len, bow);
    const w = halfWidth(t, half);
    top.push(`${r1(x)} ${r1(c - w)}`);
    bottom.push(`${r1(x)} ${r1(c + w)}`);
  }
  const bodyD = `M${top.join(" L")} L${[...bottom].reverse().join(" L")}Z`;
  // the flesh band: the lower 34% of the width, drawn slightly shorter than the strip
  const fleshTop: string[] = [];
  const fleshBottom: string[] = [];
  for (let i = 1; i < STEPS; i += 1) {
    const t = i / STEPS;
    const x = -len / 2 + len * t;
    const c = arch(x, len, bow);
    const w = halfWidth(t, half);
    fleshTop.push(`${r1(x)} ${r1(c + w * 0.34)}`);
    fleshBottom.push(`${r1(x)} ${r1(c + w * 0.98)}`);
  }
  const fleshD = `M${fleshTop.join(" L")} L${[...fleshBottom].reverse().join(" L")}Z`;
  const gloss: string[] = [];
  for (let i = 2; i <= STEPS - 3; i += 1) {
    const t = i / STEPS;
    const x = -len / 2 + len * t;
    const c = arch(x, len, bow);
    const w = halfWidth(t, half);
    gloss.push(`${r1(x)} ${r1(c - w * 0.46)}`);
  }
  const blisters = [0.22, 0.4, 0.58, 0.76].map((t, i) => {
    const x = -len / 2 + len * t;
    const c = arch(x, len, bow);
    const w = halfWidth(t, half);
    return { cx: r1(x), cy: r1(c + (i % 2 === 0 ? -0.18 : 0.12) * w), rx: i % 2 === 0 ? 1.6 : 1.1, ry: i % 2 === 0 ? 0.8 : 0.6 };
  });
  const tipAt = (t: number) => {
    const x = -len / 2 + len * t;
    return { cx: r1(x), cy: r1(arch(x, len, bow)), r: r1(half * 0.7) };
  };
  return { bodyD, fleshD, glossD: `M${gloss.join(" L")}`, blisters, tips: [tipAt(0.04), tipAt(0.96)] };
}

export const BELL_PEPPER_STRIP_GEOMETRIES: Readonly<Record<string, BellPepperStripGeometry>> = Object.fromEntries(
  BELL_PEPPER_STRIPS.map((s) => [s.id, bellPepperStripGeometry(s)]),
);

export interface BellPepperPalette {
  readonly skin: string;
  readonly skinEdge: string;
  readonly flesh: string;
  readonly gloss: string;
  readonly glossOpacity: number;
  readonly blister: string;
  readonly blisterOpacity: number;
  readonly tipChar: string;
  readonly tipCharOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
}

export const BELL_PEPPER_PALETTE: Readonly<Record<BellPepperBakeState, BellPepperPalette>> = {
  raw: { skin: "#d8352b", skinEdge: "#9a1f1a", flesh: "#f6c27a", gloss: "#ffe3d8", glossOpacity: 0.75, blister: "#7a1410", blisterOpacity: 0, tipChar: "#4a1a10", tipCharOpacity: 0, contactShadow: "#2a0d08", contactShadowOpacity: 0.28 },
  warming: { skin: "#d02f25", skinEdge: "#92201a", flesh: "#f1b86c", gloss: "#ffd9cc", glossOpacity: 0.66, blister: "#7a1410", blisterOpacity: 0, tipChar: "#4a1a10", tipCharOpacity: 0, contactShadow: "#2a0d08", contactShadowOpacity: 0.3 },
  roasted: { skin: "#bd2a20", skinEdge: "#82181a", flesh: "#e8a95b", gloss: "#f6c3b4", glossOpacity: 0.5, blister: "#5a1410", blisterOpacity: 0.55, tipChar: "#4a1a10", tipCharOpacity: 0.4, contactShadow: "#240b07", contactShadowOpacity: 0.32 },
  charred: { skin: "#a4231b", skinEdge: "#6a1114", flesh: "#d89648", gloss: "#e1ab9a", glossOpacity: 0.32, blister: "#2e0b08", blisterOpacity: 0.8, tipChar: "#2a0f08", tipCharOpacity: 0.8, contactShadow: "#200a06", contactShadowOpacity: 0.34 },
};
