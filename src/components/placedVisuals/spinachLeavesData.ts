/**
 * Geometry, rotation dispersion and bake-heat palette for the placed spinach
 * (Topping Visuals 2.0, Issue #824 Cycle 25 spinach-artichoke-pizza).
 *
 * Replaces the selection icon (`SpinachLeaves`: a bright two-leaf bunch on a stem) on the pizza surface. On a baked pizza spinach is a clump of wilted, slightly glossy,
 * DEEP green leaves that lie flat and overlap (real reference: `real-refs/spinach-pizza-baked-topdown.jpg`), not fresh bright sprigs with stems. The drawing is a clump of six
 * ovate leaves of three sizes in two dark greens, each with a lighter midrib, two side veins, a wilted ruffled edge and a small wet glint.
 *
 * Scaled via `SPINACH_GLYPH_DIAMETER_RATIO` (27% of the dough diameter in PREPARE, BAKE and RESULT and in every reference view, so one clump is about 8 cm on a 30 cm
 * pizza and a single leaf about 4-5 cm), dispersed over +/-180 degrees by `spinachPlacementRotation`, bake-heat responsive (`raw` -> `warming` -> `roasted` -> `charred`).
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */
import { hashedRotation, leafLine, leafPath } from "./organicShapes";

export type SpinachBakeState = "raw" | "warming" | "roasted" | "charred";
export type SpinachTone = "dark" | "mid";

export const SPINACH_GLYPH_DIAMETER_RATIO = 0.27;
export const SPINACH_ROTATION_RANGE_DEGREES = 180;

export function spinachPlacementRotation(x: number, y: number): number {
  return hashedRotation(x, y, SPINACH_ROTATION_RANGE_DEGREES, 0x4f1bbcdc);
}

export function spinachBakeState(bakeHeat = 0): SpinachBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

export interface SpinachLeaf {
  readonly id: string;
  readonly tone: SpinachTone;
  readonly bodyD: string;
  readonly ribD: string;
  readonly veinsD: string;
  readonly glint: { readonly cx: number; readonly cy: number; readonly rx: number; readonly ry: number; readonly angle: number };
}

function leaf(id: string, tone: SpinachTone, cx: number, cy: number, len: number, wid: number, angle: number, phase: number): SpinachLeaf {
  const a = (angle * Math.PI) / 180;
  return {
    id,
    tone,
    bodyD: leafPath(cx, cy, len, wid, angle, 0.78, 0.1, phase),
    ribD: leafLine(cx, cy, angle, len * 0.04, 0, len * 0.86, 0),
    veinsD: [
      leafLine(cx, cy, angle, len * 0.3, 0, len * 0.5, -wid * 0.62),
      leafLine(cx, cy, angle, len * 0.3, 0, len * 0.5, wid * 0.62),
      leafLine(cx, cy, angle, len * 0.52, 0, len * 0.7, -wid * 0.5),
      leafLine(cx, cy, angle, len * 0.52, 0, len * 0.7, wid * 0.5),
    ].join(" "),
    glint: { cx: cx + Math.cos(a) * len * 0.42 + Math.sin(a) * wid * 0.32, cy: cy + Math.sin(a) * len * 0.42 - Math.cos(a) * wid * 0.32, rx: len * 0.13, ry: wid * 0.12, angle },
  };
}

/** Back to front. Leaf bases are spread over the clump and the leaves point every which way, like a wilted heap pressed flat. */
export const SPINACH_LEAVES: readonly SpinachLeaf[] = [
  leaf("back-left", "dark", 24, 44, 22, 10.5, -150, 0.5),
  leaf("back-right", "dark", 40, 22, 21, 10, 15, 2.1),
  leaf("back-low", "dark", 22, 26, 20, 10, -40, 4.0),
  leaf("mid-low", "mid", 44, 42, 20, 10.5, 128, 1.3),
  leaf("mid-up", "mid", 30, 32, 22, 11, -78, 3.2),
  leaf("front", "mid", 28, 41, 19, 9.5, 18, 5.1),
];

export interface SpinachPalette {
  readonly leaf: Readonly<Record<SpinachTone, string>>;
  readonly outline: string;
  readonly rib: string;
  readonly ribOpacity: number;
  readonly glint: string;
  readonly glintOpacity: number;
  readonly edgeToast: string;
  readonly edgeToastOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
}

export const SPINACH_PALETTE: Readonly<Record<SpinachBakeState, SpinachPalette>> = {
  raw: { leaf: { dark: "#2d6a35", mid: "#3d8442" }, outline: "#1b4220", rib: "#8fc275", ribOpacity: 0.8, glint: "#d4f0b8", glintOpacity: 0.5, edgeToast: "#7a5a22", edgeToastOpacity: 0, contactShadow: "#10240f", contactShadowOpacity: 0.28 },
  warming: { leaf: { dark: "#275c2e", mid: "#357439" }, outline: "#193c1d", rib: "#7fb066", ribOpacity: 0.72, glint: "#c3e5a6", glintOpacity: 0.55, edgeToast: "#7a5a22", edgeToastOpacity: 0, contactShadow: "#10240f", contactShadowOpacity: 0.28 },
  roasted: { leaf: { dark: "#214f27", mid: "#2d6431" }, outline: "#16341a", rib: "#6c9b57", ribOpacity: 0.62, glint: "#b0d494", glintOpacity: 0.5, edgeToast: "#6e5420", edgeToastOpacity: 0.45, contactShadow: "#0d1d0c", contactShadowOpacity: 0.3 },
  charred: { leaf: { dark: "#1b3f20", mid: "#25542a" }, outline: "#10260f", rib: "#587f47", ribOpacity: 0.5, glint: "#98ba7e", glintOpacity: 0.32, edgeToast: "#4d3a12", edgeToastOpacity: 0.7, contactShadow: "#0a170a", contactShadowOpacity: 0.32 },
};
