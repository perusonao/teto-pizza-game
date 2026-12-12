/**
 * Geometry, rotation dispersion and bake-heat palette for the placed eggplant
 * (Topping Visuals 2.0, Issue #824 Cycle 34 ratatouille-pizza).
 *
 * Replaces the PR-P0 drawing on the pizza surface (`EggplantGlyph`, the Style Lock V2 icon of two round slices). That icon drew a skin ring about a fifth of the slice's
 * radius (about 7 mm on a 6 cm slice) with a heavy dark outline, every placement was the same stamp at the same angle, the baked states of its palette were never used
 * (only the generic roast filter touched it), and the reference views drew it at the default glyph size (about 6% of the dough) while the pizza drew it at 30%.
 *
 * On a pizza, eggplant is cut into ROUND SLICES about 1 cm thick from a globe eggplant: a thin, glossy deep-purple skin (about 1-2 mm) with a faint green-white layer
 * under it, pale cream, spongy flesh, and a loose zone of small tan seeds around the middle. One placement is two overlapping slices from the same eggplant: the front
 * slice about 6 cm across (20% of a 30 cm pizza, as before), the back one a little smaller (about 5.4 cm), the pair 30% of the dough.
 *
 * Scaled via `EGGPLANT_GLYPH_DIAMETER_RATIO` (30% of the dough diameter in PREPARE, BAKE and RESULT and in every reference view), dispersed over +/-180 degrees by
 * `stablePieceRotation` with `EGGPLANT_ROTATION_RANGE_DEGREES`, bake-heat responsive (`raw` -> `warming` -> `roasted` -> `charred`): the matte flesh turns glossy
 * and golden, the slices shrink a little, the skin dulls and wrinkles, the flesh browns at the rim and gets caramel spots and, charred, darkens at the edges.
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */
import { blobPath } from "./organicShapes";

export type EggplantBakeState = "raw" | "warming" | "roasted" | "charred";

export const EGGPLANT_GLYPH_DIAMETER_RATIO = 0.3;
export const EGGPLANT_ROTATION_RANGE_DEGREES = 180;
/** Width of the skin's dark edge stroke, in viewBox units. */
export const EGGPLANT_SKIN_EDGE_WIDTH = 0.7;

export function eggplantBakeState(bakeHeat = 0): EggplantBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

/** How much the slices shrink as the eggplant loses water in the oven. */
export const EGGPLANT_SHRINK: Readonly<Record<EggplantBakeState, number>> = { raw: 1, warming: 0.985, roasted: 0.96, charred: 0.94 };

const r1 = (n: number): number => Math.round(n * 10) / 10;

export interface EggplantSlice {
  readonly id: string;
  readonly cx: number;
  readonly cy: number;
  /** Radius of the slice's outline (skin) in viewBox units; 1 unit is about 1.4 mm on a 30 cm pizza. */
  readonly r: number;
  /** A globe eggplant's cross-section is not a perfect circle: rx = r * squash, ry = r / squash. */
  readonly squash: number;
  readonly angle: number;
  readonly phase: number;
}

/** The front slice spans 20% of the pizza (6 cm on 30 cm, the size PR-P0 set), outline and edge stroke included. */
export const EGGPLANT_FRONT_SLICE_DOUGH_RATIO = 0.2;
const FRONT_R = ((64 * EGGPLANT_FRONT_SLICE_DOUGH_RATIO) / EGGPLANT_GLYPH_DIAMETER_RATIO - EGGPLANT_SKIN_EDGE_WIDTH) / 2;

/** Back to front. The front slice is the larger one (about 6 cm), the back one about 5.4 cm. */
export const EGGPLANT_SLICES: readonly EggplantSlice[] = [
  { id: "back", cx: 24.5, cy: 24, r: 18.8, squash: 1.04, angle: -28, phase: 0.9 },
  { id: "front", cx: 39.5, cy: 39.5, r: FRONT_R, squash: 1.05, angle: 22, phase: 2.6 },
];

export interface EggplantSliceGeometry {
  readonly outlineD: string;
  readonly fleshD: string;
  readonly underSkinD: string;
  readonly seedZoneD: string;
  readonly rimBrowningD: string;
  readonly veinsD: string;
  readonly skinGlossD: string;
  readonly wrinklesD: string;
  readonly fleshSheen: { cx: number; cy: number; rx: number; ry: number };
  readonly seeds: readonly { cx: number; cy: number; rx: number; ry: number; angle: number }[];
  readonly spots: readonly { cx: number; cy: number; r: number }[];
}

/** A slice's drawing paths in its own frame (centred on 0). Computed once; placements move / rotate it. */
export function eggplantSliceGeometry(slice: EggplantSlice): EggplantSliceGeometry {
  const { r, squash, phase } = slice;
  const rx = r * squash;
  const ry = r / squash;
  // The skin is thin: about 1.6 units (2.2 mm) between the outline and the flesh.
  const skin = 1.6;
  // A loose zone of small seeds between about 20% and 60% of the radius, each seed pointing outward like the placenta lines it hangs on.
  const seeds = Array.from({ length: 26 }, (_, i) => {
    const a = i * 2.39996 + phase;
    const k = 0.1 + 0.5 * Math.sqrt((i * 0.75488 + phase * 0.13) % 1);
    return { cx: r1(rx * k * Math.cos(a)), cy: r1(ry * k * Math.sin(a)), rx: 0.78, ry: 0.46, angle: r1((a * 180) / Math.PI + (i % 3) * 25 - 25) };
  });
  const veins = Array.from({ length: 7 }, (_, i) => {
    const a = (i * Math.PI * 2) / 7 + phase * 0.5;
    const bend = 0.18 * (i % 2 === 0 ? 1 : -1);
    const p = (k: number, da: number) => `${r1(rx * k * Math.cos(a + da))} ${r1(ry * k * Math.sin(a + da))}`;
    return `M${p(0.14, 0)} Q${p(0.45, bend)} ${p(0.74, bend * 0.4)}`;
  });
  const wrinkles = Array.from({ length: 9 }, (_, i) => {
    const a = (i * Math.PI * 2) / 9 + phase * 1.3;
    const p = (k: number, da: number) => `${r1(rx * k * Math.cos(a + da))} ${r1(ry * k * Math.sin(a + da))}`;
    return `M${p(0.985, 0)} L${p(0.95, 0.04)}`;
  });
  const spotAt = (a: number, k: number, s: number) => ({ cx: r1(rx * k * Math.cos(a + phase)), cy: r1(ry * k * Math.sin(a + phase)), r: s });
  return {
    outlineD: blobPath(0, 0, r1(rx), r1(ry), phase, 0.012, 40),
    fleshD: blobPath(0, 0, r1(rx - skin), r1(ry - skin), phase, 0.012, 40),
    underSkinD: blobPath(0, 0, r1(rx - skin - 0.5), r1(ry - skin - 0.5), phase, 0.012, 40),
    seedZoneD: blobPath(0, 0, r1(rx * 0.64), r1(ry * 0.62), phase + 1.4, 0.04, 30),
    rimBrowningD: blobPath(0, 0, r1(rx - skin - 1.2), r1(ry - skin - 1.2), phase, 0.012, 40),
    veinsD: veins.join(" "),
    skinGlossD: `M${r1(-rx * 0.86)} ${r1(-ry * 0.42)} A${r1(rx - 0.6)} ${r1(ry - 0.6)} 0 0 1 ${r1(-rx * 0.3)} ${r1(-ry * 0.93)}`,
    wrinklesD: wrinkles.join(" "),
    fleshSheen: { cx: r1(-rx * 0.28), cy: r1(-ry * 0.3), rx: r1(rx * 0.32), ry: r1(ry * 0.16) },
    seeds,
    spots: [spotAt(0.3, 0.8, 1.6), spotAt(1.9, 0.72, 1.2), spotAt(3.3, 0.82, 1.5), spotAt(4.6, 0.68, 1.0), spotAt(5.5, 0.4, 0.9)],
  };
}

export const EGGPLANT_SLICE_GEOMETRIES: Readonly<Record<string, EggplantSliceGeometry>> = Object.fromEntries(
  EGGPLANT_SLICES.map((s) => [s.id, eggplantSliceGeometry(s)]),
);

/** The front slice's outer diameter (outline plus its edge stroke) in viewBox units, before any bake shrink. */
export function eggplantFrontSliceDiameter(): number {
  const front = EGGPLANT_SLICES[EGGPLANT_SLICES.length - 1];
  return 2 * front.r + EGGPLANT_SKIN_EDGE_WIDTH;
}

export interface EggplantPalette {
  readonly skin: string;
  readonly skinEdge: string;
  readonly underSkin: string;
  readonly flesh: string;
  readonly seedZone: string;
  readonly seed: string;
  readonly vein: string;
  readonly skinGlossOpacity: number;
  readonly sheen: string;
  readonly sheenOpacity: number;
  readonly browning: string;
  readonly browningOpacity: number;
  readonly char: string;
  readonly charOpacity: number;
  readonly wrinkleOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
}

export const EGGPLANT_PALETTE: Readonly<Record<EggplantBakeState, EggplantPalette>> = {
  raw: { skin: "#3e2052", skinEdge: "#1e0f28", underSkin: "#d3dba6", flesh: "#f2ebd2", seedZone: "#e8ddb8", seed: "#a38c5b", vein: "#d9cca2", skinGlossOpacity: 0.55, sheen: "#ffffff", sheenOpacity: 0, browning: "#b07a34", browningOpacity: 0, char: "#8a5a24", charOpacity: 0, wrinkleOpacity: 0, contactShadow: "#1a0f12", contactShadowOpacity: 0.26 },
  warming: { skin: "#3a1e4c", skinEdge: "#1c0e25", underSkin: "#d0cf94", flesh: "#ecdcaa", seedZone: "#e2cf9c", seed: "#9a8050", vein: "#d4bf8b", skinGlossOpacity: 0.42, sheen: "#fffbe6", sheenOpacity: 0.38, browning: "#b07a34", browningOpacity: 0, char: "#8a5a24", charOpacity: 0, wrinkleOpacity: 0.25, contactShadow: "#1a0f12", contactShadowOpacity: 0.28 },
  roasted: { skin: "#301a3e", skinEdge: "#180b20", underSkin: "#c2ad6a", flesh: "#deb468", seedZone: "#d3a55c", seed: "#86642f", vein: "#c69c57", skinGlossOpacity: 0.26, sheen: "#fff3cc", sheenOpacity: 0.32, browning: "#a1632a", browningOpacity: 0.5, char: "#7c481b", charOpacity: 0.42, wrinkleOpacity: 0.55, contactShadow: "#1a0f12", contactShadowOpacity: 0.3 },
  charred: { skin: "#1f1227", skinEdge: "#0f0813", underSkin: "#9c7a45", flesh: "#bf8743", seedZone: "#ae7a3b", seed: "#6a4620", vein: "#a7773f", skinGlossOpacity: 0.12, sheen: "#f5dfae", sheenOpacity: 0.2, browning: "#5c3414", browningOpacity: 0.72, char: "#3a210f", charOpacity: 0.8, wrinkleOpacity: 0.8, contactShadow: "#140b0e", contactShadowOpacity: 0.32 },
};
