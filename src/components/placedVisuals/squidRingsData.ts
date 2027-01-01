/**
 * Geometry, rotation dispersion and bake-heat palette for the placed squid (イカ)
 * (Topping Visuals 2.0, Issue #824 Cycle 46 frutti-di-mare).
 *
 * Replaces the pink cartoon octopus emoji (🐙) that squid used on the pizza surface. On a pizza,
 * squid tube is sliced crosswise into plump, slightly oval HOLLOW RINGS (calamari rings): creamy
 * milky-white flesh with a thick springy wall (~6-7 mm), an open hollow center where the tomato
 * sauce or cheese shows through, a rounded 3D tubular edge, and delicate reddish-purple outer
 * thin-skin bands and chromatophore flecks along the rim. One placement is two distinctly sized
 * rings shingled naturally over each other (a wider mid-tube ring ~4.1 cm and a narrower tail-end
 * ring ~3.3 cm on a 30 cm pizza, avoiding a symmetrical figure-8 silhouette while keeping both
 * hollow centers open).
 *
 * The drawing box is 28% of the dough (1 viewBox unit is about 1.31 mm on a 30 cm pizza).
 *
 * Scaled via `SQUID_GLYPH_DIAMETER_RATIO` (28% of the dough diameter in PREPARE, BAKE and RESULT
 * and in every reference view), dispersed over +/-180 degrees by `stablePieceRotation` with
 * `SQUID_ROTATION_RANGE_DEGREES`, bake-heat responsive (`raw` -> `warming` -> `roasted` -> `charred`,
 * the same thresholds as the other placed drawings): translucent pearly ivory turns opaque milky
 * white as it firms up, then warm cream with appetizing fox-brown toasted rims and roasted spots,
 * and charred, dark-brown edges; each ring tightens and shrinks slightly about its own center.
 *
 * Pure data only -- no DOM, no React, no other cooking-method imports.
 */

export type SquidBakeState = "raw" | "warming" | "roasted" | "charred";
export type SquidRingTone = "back" | "front";

export const SQUID_GLYPH_DIAMETER_RATIO = 0.28;
export const SQUID_ROTATION_RANGE_DEGREES = 180;

export function squidBakeState(bakeHeat = 0): SquidBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

/** Squid rings tighten and shrink noticeably as they bake (scale about each ring's own center). */
export const SQUID_SHRINK: Readonly<Record<SquidBakeState, number>> = {
  raw: 1,
  warming: 0.96,
  roasted: 0.91,
  charred: 0.86,
};

const r1 = (n: number): number => Math.round(n * 10) / 10;

export interface SquidRing {
  readonly id: string;
  readonly tone: SquidRingTone;
  readonly cx: number;
  readonly cy: number;
  /** Outer major semi-axis in viewBox units. */
  readonly rx: number;
  /** Outer minor semi-axis in viewBox units. */
  readonly ry: number;
  /** Plump fleshy wall thickness in viewBox units (~6-7 mm on a 30 cm pizza). */
  readonly wall: number;
  /** Local rotation in degrees. */
  readonly angle: number;
  /** Organic wobble phase in radians. */
  readonly phase: number;
}

/**
 * Back to front: a wider mid-tube ring behind and a smaller, plump tail-end ring shingled cleanly
 * over its lower-right rim (natural asymmetry, both hollow centers kept open).
 */
export const SQUID_RINGS: readonly SquidRing[] = [
  { id: "back", tone: "back", cx: 25.5, cy: 25.5, rx: 16.0, ry: 13.6, wall: 5.4, angle: -24, phase: 0.8 },
  { id: "front", tone: "front", cx: 41.0, cy: 38.5, rx: 13.0, ry: 11.2, wall: 4.6, angle: 32, phase: 2.5 },
];

const STEPS = 72;

/** Subtle organic hand-cut wobble so each ring reads as real sliced squid, not a geometric ellipse. */
export function squidRuffle(t: number, phase: number): number {
  return 1 + 0.036 * Math.sin(2 * t + phase) + 0.022 * Math.cos(3 * t + phase * 1.6) + 0.011 * Math.sin(5 * t + phase * 2.3);
}

function localPoint(ring: SquidRing, t: number, inset: number): { x: number; y: number } {
  const wobble = squidRuffle(t, ring.phase);
  const rx = Math.max(1, ring.rx * wobble - inset);
  const ry = Math.max(1, ring.ry * wobble - inset);
  return { x: rx * Math.cos(t), y: ry * Math.sin(t) };
}

function loop(ring: SquidRing, inset: number, reverse = false): string {
  const pts: string[] = [];
  for (let i = 0; i < STEPS; i += 1) {
    const k = reverse ? STEPS - i : i;
    const p = localPoint(ring, (2 * Math.PI * k) / STEPS, inset);
    pts.push(`${r1(p.x)} ${r1(p.y)}`);
  }
  return `M${pts.join(" L")}Z`;
}

function arc(ring: SquidRing, inset: number, from: number, to: number): string {
  const pts: string[] = [];
  const n = 16;
  for (let i = 0; i <= n; i += 1) {
    const p = localPoint(ring, from + ((to - from) * i) / n, inset);
    pts.push(`${r1(p.x)} ${r1(p.y)}`);
  }
  return `M${pts.join(" L")}`;
}

export interface SquidRingGeometry {
  /** Whole ring body with the hollow middle cut out (even-odd) so sauce/cheese shows through. */
  readonly wallD: string;
  /** Midline ridge along the plump ring wall for the rounded 3D crown highlight. */
  readonly crownD: string;
  /** Crisp inner rim outline around the hollow center. */
  readonly innerEdgeD: string;
  /** Reddish-purple thin outer-skin membrane bands clinging to the outer rim. */
  readonly skinD: string;
  /** Fine reddish-purple pigment speckles near the outer skin rim. */
  readonly skinSpecks: readonly { cx: number; cy: number; r: number }[];
  /** Wet / oil specular gloss arcs along the plump upper curve. */
  readonly glossD: string;
  /** Browned rim arcs appearing from `roasted` onward. */
  readonly toastD: string;
  /** Small roasted / caramelized spots on the plump ring face (from `roasted`). */
  readonly spots: readonly { cx: number; cy: number; r: number }[];
}

export function squidRingGeometry(ring: SquidRing): SquidRingGeometry {
  const wallD = `${loop(ring, 0)} ${loop(ring, ring.wall, true)}`;
  const crownD = loop(ring, ring.wall * 0.48);
  const innerEdgeD = loop(ring, ring.wall);
  // Characteristic thin reddish-purple squid membrane along ~40% of the outer rim + fine speckles.
  const skinD = `${arc(ring, 0.45, 0.15 + ring.phase * 0.35, 1.45 + ring.phase * 0.35)} ${arc(ring, 0.45, 3.15 + ring.phase * 0.3, 4.25 + ring.phase * 0.3)}`;
  const skinSpecks = [0.35, 0.78, 1.25, 3.35, 3.78, 4.12].map((t, i) => {
    const p = localPoint(ring, t + ring.phase * 0.32, i % 2 === 0 ? 1.05 : 1.75);
    return { cx: r1(p.x), cy: r1(p.y), r: i % 2 === 0 ? 0.8 : 0.58 };
  });
  const glossD = `${arc(ring, ring.wall * 0.44, 3.6, 4.65)} ${arc(ring, ring.wall * 0.44, 0.5, 1.15)}`;
  const toastD = `${arc(ring, 0.55, 0.0 + ring.phase * 0.25, 1.55 + ring.phase * 0.25)} ${arc(ring, 0.55, 2.75 + ring.phase * 0.25, 4.35 + ring.phase * 0.25)} ${arc(ring, ring.wall - 0.45, 1.2, 2.5)}`;
  const spots = [0.45, 1.75, 3.05, 4.45, 5.45].map((t, i) => {
    const p = localPoint(ring, t + ring.phase * 0.35, ring.wall * (i % 2 === 0 ? 0.3 : 0.62));
    return { cx: r1(p.x), cy: r1(p.y), r: i % 3 === 0 ? 1.25 : 0.9 };
  });
  return { wallD, crownD, innerEdgeD, skinD, skinSpecks, glossD, toastD, spots };
}

export const SQUID_RING_GEOMETRIES: Readonly<Record<string, SquidRingGeometry>> = Object.fromEntries(
  SQUID_RINGS.map((ring) => [ring.id, squidRingGeometry(ring)]),
);

/** Extent of a ring's outer silhouette in the 64x64 box after its local rotation (sampled), for tests. */
export function squidRingBounds(ring: SquidRing): { minX: number; maxX: number; minY: number; maxY: number } {
  const rad = (ring.angle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < 360; i += 1) {
    const p = localPoint(ring, (2 * Math.PI * i) / 360, 0);
    const x = ring.cx + p.x * cos - p.y * sin;
    const y = ring.cy + p.x * sin + p.y * cos;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return { minX, maxX, minY, maxY };
}

export interface SquidPalette {
  readonly flesh: Readonly<Record<SquidRingTone, string>>;
  readonly fleshOpacity: number;
  readonly crown: string;
  readonly crownOpacity: number;
  readonly side: string;
  readonly outline: string;
  readonly innerEdge: string;
  readonly skin: string;
  readonly skinOpacity: number;
  readonly gloss: string;
  readonly glossOpacity: number;
  readonly toast: string;
  readonly toastOpacity: number;
  readonly char: string;
  readonly charOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
}

export const SQUID_PALETTE: Readonly<Record<SquidBakeState, SquidPalette>> = {
  raw: {
    // Raw squid: crisp pearly-white flesh with clear outer/inner rim definition and rose-plum skin accent.
    flesh: { back: "#e6ebf1", front: "#f5f7fa" },
    fleshOpacity: 0.94,
    crown: "#ffffff",
    crownOpacity: 0.82,
    side: "#a8b1be",
    outline: "#6c7484",
    innerEdge: "#7c8596",
    skin: "#b84d69",
    skinOpacity: 0.92,
    gloss: "#ffffff",
    glossOpacity: 0.72,
    toast: "#be7830",
    toastOpacity: 0,
    char: "#6a3814",
    charOpacity: 0,
    contactShadow: "#2b1c15",
    contactShadowOpacity: 0.36,
  },
  warming: {
    // As heat hits, squid turns opaque milky white and firms up.
    flesh: { back: "#f2ebde", front: "#fbf7ef" },
    fleshOpacity: 0.98,
    crown: "#ffffff",
    crownOpacity: 0.84,
    side: "#bfb3a0",
    outline: "#7d6a58",
    innerEdge: "#94806c",
    skin: "#c24854",
    skinOpacity: 0.94,
    gloss: "#fffdf7",
    glossOpacity: 0.7,
    toast: "#be7830",
    toastOpacity: 0,
    char: "#6a3814",
    charOpacity: 0,
    contactShadow: "#2b1c15",
    contactShadowOpacity: 0.38,
  },
  roasted: {
    // JUST bake: opaque warm ivory-cream with appetizing fox-brown toasted rims and coral-plum skin.
    flesh: { back: "#eedec2", front: "#f8f0dc" },
    fleshOpacity: 1,
    crown: "#fffaf0",
    crownOpacity: 0.8,
    side: "#b59670",
    outline: "#735032",
    innerEdge: "#8a6240",
    skin: "#b54242",
    skinOpacity: 0.94,
    gloss: "#fff8e2",
    glossOpacity: 0.56,
    toast: "#b96e25",
    toastOpacity: 0.92,
    char: "#854416",
    charOpacity: 0.68,
    contactShadow: "#24160e",
    contactShadowOpacity: 0.4,
  },
  charred: {
    // Overbaked: tightened tan rings with dark-brown scorched edges and blister spots.
    flesh: { back: "#c6ac84", front: "#d5bb94" },
    fleshOpacity: 1,
    crown: "#e6d2b0",
    crownOpacity: 0.5,
    side: "#896642",
    outline: "#4d2e15",
    innerEdge: "#623d1e",
    skin: "#6d302e",
    skinOpacity: 0.85,
    gloss: "#ebd8b2",
    glossOpacity: 0.28,
    toast: "#4d270e",
    toastOpacity: 0.94,
    char: "#2a1407",
    charOpacity: 0.86,
    contactShadow: "#1e120a",
    contactShadowOpacity: 0.42,
  },
};
