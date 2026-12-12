/**
 * Geometry, rotation dispersion and bake-heat palette for the placed green pepper (ピーマン)
 * (Topping Visuals 2.0, Issue #824 Cycle 36 veggie-supreme-pizza).
 *
 * Replaces the selection icon (`GreenPepperStrips`, the Issue #733 R1 rings: two thick rings whose wall is about 38% of the radius, a heavy dark outline and a floor-shadow oval) that
 * green pepper used on the pizza surface at the default glyph size. On a pizza, a Japanese green pepper is sliced crosswise into THIN RINGS: a lobed outline with three or four soft
 * bulges, a wall only 3-4 mm thick (a thin glossy dark-green skin on the outside, a paler green cut face), a hollow middle where the sauce and cheese show through, and small whitish
 * pith ridges where the lobes meet. One placement is three rings lying loosely over each other; each ring is about 4.2-4.6 cm across on a 30 cm pizza (a pepper is about 5 cm wide
 * and a slice flattens a little), so the drawing box is 30% of the dough (1 viewBox unit is about 1.4 mm) and the wall is about 2.5 units.
 *
 * Scaled via `GREEN_PEPPER_GLYPH_DIAMETER_RATIO` (30% of the dough diameter in PREPARE, BAKE and RESULT and in every reference view), dispersed over +/-180 degrees by
 * `stablePieceRotation` with `GREEN_PEPPER_ROTATION_RANGE_DEGREES`, bake-heat responsive (`raw` -> `warming` -> `roasted` -> `charred`): the bright green goes glossy, then softens
 * to a duller olive green with browned blister spots along the skin, and charred, dark scorch marks; the rings wilt and shrink a little.
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type GreenPepperBakeState = "raw" | "warming" | "roasted" | "charred";

export const GREEN_PEPPER_GLYPH_DIAMETER_RATIO = 0.3;
export const GREEN_PEPPER_ROTATION_RANGE_DEGREES = 180;
/** Wall thickness of a ring in viewBox units (about 3.5 mm on a 30 cm pizza). */
export const GREEN_PEPPER_WALL = 2.5;
/** Width of the dark glossy skin band on the outside of the wall. */
export const GREEN_PEPPER_SKIN = 0.85;

export function greenPepperBakeState(bakeHeat = 0): GreenPepperBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

/** The rings soften and shrink a little in the oven (scale about the box centre). */
export const GREEN_PEPPER_SHRINK: Readonly<Record<GreenPepperBakeState, number>> = {
  raw: 1,
  warming: 0.985,
  roasted: 0.955,
  charred: 0.93,
};

const r1 = (n: number): number => Math.round(n * 10) / 10;

export interface GreenPepperRing {
  readonly id: string;
  readonly cx: number;
  readonly cy: number;
  /** Mean outer radius in viewBox units. */
  readonly radius: number;
  /** Number of lobes (a green pepper has three or four). */
  readonly lobes: 3 | 4;
  /** Lobe depth as a fraction of the radius. */
  readonly amp: number;
  /** Lobe phase in radians. */
  readonly rot: number;
  /** A slice is slightly oval: y radius as a fraction of the x radius. */
  readonly squash: number;
}

/** Back to front. Three rings lying loosely over each other. */
export const GREEN_PEPPER_RINGS: readonly GreenPepperRing[] = [
  { id: "r1", cx: 22, cy: 23.5, radius: 15.2, lobes: 4, amp: 0.05, rot: 0.25, squash: 0.92 },
  { id: "r2", cx: 42.5, cy: 30, radius: 14.2, lobes: 3, amp: 0.06, rot: 0.9, squash: 0.94 },
  { id: "r3", cx: 30, cy: 44, radius: 14.8, lobes: 4, amp: 0.045, rot: 0.55, squash: 0.9 },
];

const STEPS = 96;

/** Outer radius of a ring at angle t (before the oval squash). */
function outerRadius(ring: GreenPepperRing, t: number): number {
  // shallow rounded lobes plus a slow off-round wobble, so no two rings share a perfect outline
  const c = Math.cos(ring.lobes * (t + ring.rot));
  return ring.radius * (1 + ring.amp * c + 0.03 * Math.cos(t + 2 * ring.rot));
}

function point(ring: GreenPepperRing, t: number, inset: number): { x: number; y: number } {
  const r = outerRadius(ring, t) - inset;
  return { x: ring.cx + r * Math.cos(t), y: ring.cy + r * Math.sin(t) * ring.squash };
}

function loop(ring: GreenPepperRing, inset: number, reverse = false): string {
  const pts: string[] = [];
  for (let i = 0; i < STEPS; i += 1) {
    const k = reverse ? STEPS - i : i;
    const p = point(ring, (2 * Math.PI * k) / STEPS, inset);
    pts.push(`${r1(p.x)} ${r1(p.y)}`);
  }
  return `M${pts.join(" L")}Z`;
}

function arc(ring: GreenPepperRing, inset: number, from: number, to: number): string {
  const pts: string[] = [];
  const n = 14;
  for (let i = 0; i <= n; i += 1) {
    const p = point(ring, from + ((to - from) * i) / n, inset);
    pts.push(`${r1(p.x)} ${r1(p.y)}`);
  }
  return `M${pts.join(" L")}`;
}

export interface GreenPepperRingGeometry {
  /** The whole wall: outer outline with the hollow middle cut out (even-odd), so the pizza shows through. */
  readonly wallD: string;
  /** The paler cut face inside the skin band (also with the hollow cut out). */
  readonly faceD: string;
  /** The inner edge of the wall, a thin darker line. */
  readonly innerEdgeD: string;
  /** Two short wet highlights along the cut face. */
  readonly glossD: string;
  /** Whitish pith ridges where the lobes meet, on the inside of the wall. */
  readonly pith: readonly { cx: number; cy: number; rx: number; ry: number; angle: number }[];
  /** Blister / browned spots along the skin (shown from `roasted`). */
  readonly blisters: readonly { cx: number; cy: number; r: number }[];
  /** Scorch arcs along the outer edge (faint from `roasted`, dark when `charred`). */
  readonly scorchD: string;
  /** Extent of the outer outline, for tests. */
  readonly bounds: { readonly minX: number; readonly maxX: number; readonly minY: number; readonly maxY: number };
}

export function greenPepperRingGeometry(ring: GreenPepperRing): GreenPepperRingGeometry {
  const wallD = `${loop(ring, 0)} ${loop(ring, GREEN_PEPPER_WALL, true)}`;
  const faceD = `${loop(ring, GREEN_PEPPER_SKIN)} ${loop(ring, GREEN_PEPPER_WALL, true)}`;
  const innerEdgeD = loop(ring, GREEN_PEPPER_WALL);
  const mid = (GREEN_PEPPER_SKIN + GREEN_PEPPER_WALL) / 2;
  const glossD = `${arc(ring, mid, 3.55, 4.35)} ${arc(ring, mid, 0.35, 0.75)}`;
  const pith = Array.from({ length: ring.lobes }, (_, i) => {
    // the lobe valleys: cos(lobes * (t + rot)) = -1
    const t = (Math.PI * (2 * i + 1)) / ring.lobes - ring.rot;
    const p = point(ring, t, GREEN_PEPPER_WALL + 0.35);
    return { cx: r1(p.x), cy: r1(p.y), rx: 1.15, ry: 0.6, angle: r1((t * 180) / Math.PI + 90) };
  });
  const blisters = [0.4, 1.35, 2.2, 3.05, 4.0, 4.9, 5.75].map((t, i) => {
    const p = point(ring, t + ring.rot * 0.5, GREEN_PEPPER_SKIN * (i % 2 === 0 ? 0.7 : 1.4));
    return { cx: r1(p.x), cy: r1(p.y), r: i % 3 === 0 ? 0.95 : 0.7 };
  });
  const scorchD = `${arc(ring, 0.25, 0.9 + ring.rot, 1.6 + ring.rot)} ${arc(ring, 0.25, 3.9 + ring.rot, 4.5 + ring.rot)}`;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < 360; i += 1) {
    const p = point(ring, (2 * Math.PI * i) / 360, 0);
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  return { wallD, faceD, innerEdgeD, glossD, pith, blisters, scorchD, bounds: { minX, maxX, minY, maxY } };
}

export const GREEN_PEPPER_RING_GEOMETRIES: Readonly<Record<string, GreenPepperRingGeometry>> = Object.fromEntries(
  GREEN_PEPPER_RINGS.map((ring) => [ring.id, greenPepperRingGeometry(ring)]),
);

export interface GreenPepperPalette {
  readonly skin: string;
  readonly skinEdge: string;
  readonly face: string;
  readonly innerEdge: string;
  readonly pith: string;
  readonly pithOpacity: number;
  readonly gloss: string;
  readonly glossOpacity: number;
  readonly blister: string;
  readonly blisterOpacity: number;
  readonly scorch: string;
  readonly scorchOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
}

export const GREEN_PEPPER_PALETTE: Readonly<Record<GreenPepperBakeState, GreenPepperPalette>> = {
  raw: { skin: "#2f7a1f", skinEdge: "#1d4f13", face: "#7fbf4a", innerEdge: "#4f8f2c", pith: "#dfeeb4", pithOpacity: 0.65, gloss: "#effbd8", glossOpacity: 0.7, blister: "#6b5a1e", blisterOpacity: 0, scorch: "#2a1d0c", scorchOpacity: 0, contactShadow: "#1a2a0c", contactShadowOpacity: 0.26 },
  warming: { skin: "#2e741f", skinEdge: "#1c4a13", face: "#76b444", innerEdge: "#4a8629", pith: "#d9e8ad", pithOpacity: 0.6, gloss: "#f2fbdc", glossOpacity: 0.82, blister: "#6b5a1e", blisterOpacity: 0, scorch: "#2a1d0c", scorchOpacity: 0, contactShadow: "#1a2a0c", contactShadowOpacity: 0.28 },
  roasted: { skin: "#3f6a22", skinEdge: "#26421a", face: "#7e9f45", innerEdge: "#55752c", pith: "#d9dcae", pithOpacity: 0.5, gloss: "#e7f0c8", glossOpacity: 0.5, blister: "#6a4a1c", blisterOpacity: 0.6, scorch: "#3a2410", scorchOpacity: 0.35, contactShadow: "#1d2208", contactShadowOpacity: 0.3 },
  charred: { skin: "#3b5420", skinEdge: "#221f10", face: "#738a40", innerEdge: "#4c5f28", pith: "#c9c697", pithOpacity: 0.4, gloss: "#d9e2b6", glossOpacity: 0.32, blister: "#3a2410", blisterOpacity: 0.8, scorch: "#1e140a", scorchOpacity: 0.75, contactShadow: "#1a1a08", contactShadowOpacity: 0.32 },
};
