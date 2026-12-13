/**
 * Geometry, rotation dispersion and bake-heat palette for the placed cucumber (きゅうり)
 * (Topping Visuals 2.0, Issue #824 Cycle 47 peking-duck-pizza; Fresh Audit row 65 / PR-0 Pilot 2).
 *
 * Replaces the kiwi emoji (🥝) that cucumber showed on the pizza and reference views. On a pizza,
 * cucumber is cut into thin crisp slices: a deep emerald-green thin skin with fine pale flecks,
 * watery pale mint-green outer flesh, a translucent three-chambered seed gel core (distinctive
 * cucumber trefoil placenta, never a solid white kiwi core), and tiny pale cream-white seeds
 * (never black). One placement is two overlapping thin slices — one nearly round and one cut
 * slightly on the slant — scaled at 28% of the dough diameter (~3.8–4.5 cm per slice on a 30 cm
 * pizza).
 *
 * Scaled via `CUCUMBER_GLYPH_DIAMETER_RATIO` (28% of the dough diameter in PREPARE, BAKE, RESULT
 * and every reference view), dispersed over +/-180 degrees by `stablePieceRotation` with
 * `CUCUMBER_ROTATION_RANGE_DEGREES`, and bake-heat responsive (`raw` -> `warming` -> `roasted` ->
 * `charred`, matching the other placed drawings). The roasted palette keeps crisp cool-green tones
 * to compensate for the stage CSS roast filter so baked slices remain unmistakably green cucumber.
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */
import { blobPath } from "./organicShapes";

export type CucumberBakeState = "raw" | "warming" | "roasted" | "charred";
export type CucumberSliceTone = "back" | "front";

export const CUCUMBER_GLYPH_DIAMETER_RATIO = 0.28;
export const CUCUMBER_ROTATION_RANGE_DEGREES = 180;

export function cucumberBakeState(bakeHeat = 0): CucumberBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

/** Subtle oven shrink about each slice's centre. */
export const CUCUMBER_SHRINK: Readonly<Record<CucumberBakeState, number>> = {
  raw: 1,
  warming: 0.98,
  roasted: 0.95,
  charred: 0.91,
};

const r1 = (n: number): number => Math.round(n * 10) / 10;

export interface CucumberSlice {
  readonly id: string;
  readonly tone: CucumberSliceTone;
  readonly cx: number;
  readonly cy: number;
  /** Half-width / half-height of the cut face in viewBox units. */
  readonly rx: number;
  readonly ry: number;
  readonly angle: number;
  readonly phase: number;
}

/** Back to front: two overlapping thin slices (round back slice + slightly slanted front slice). */
export const CUCUMBER_SLICES: readonly CucumberSlice[] = [
  { id: "back", tone: "back", cx: 24, cy: 25, rx: 16.2, ry: 15.0, angle: -18, phase: 0.7 },
  { id: "front", tone: "front", cx: 40, cy: 39, rx: 17.2, ry: 13.8, angle: 24, phase: 2.5 },
];

export interface CucumberSliceGeometry {
  readonly outlineD: string;
  readonly innerSkinD: string;
  readonly fleshD: string;
  readonly seedGelD: string;
  readonly placentaD: string;
  readonly rimBrowningD: string;
  readonly glossD: string;
  readonly skinFlecks: readonly { cx: number; cy: number; r: number }[];
  readonly seeds: readonly { cx: number; cy: number; rx: number; ry: number; angle: number }[];
  readonly spots: readonly { cx: number; cy: number; r: number }[];
}

/** Three-lobed translucent seed gel core characteristic of cucumber cross-sections. */
function trefoilCorePath(rx: number, ry: number, phase: number, points = 36): string {
  const pts: string[] = [];
  for (let i = 0; i < points; i += 1) {
    const t = (2 * Math.PI * i) / points;
    const lobe = 1 + 0.14 * Math.cos(3 * (t - phase * 0.6));
    const x = rx * 0.56 * lobe * Math.cos(t);
    const y = ry * 0.56 * lobe * Math.sin(t);
    pts.push(`${r1(x)} ${r1(y)}`);
  }
  return `M${pts.join(" L")}Z`;
}

/** A slice's drawing paths in its own frame (centred on 0). Computed once; placement translates/rotates it. */
export function cucumberSliceGeometry(slice: CucumberSlice): CucumberSliceGeometry {
  const { rx, ry, phase } = slice;
  const baseAngle = phase * 0.6;
  // Three placental divider lines radiating at 120-degree intervals into the three seed chambers.
  const placenta = [0, 1, 2].map((i) => {
    const a = baseAngle + (i * Math.PI * 2) / 3 + Math.PI / 3;
    const midR = 0.25;
    const endR = 0.5;
    return `M0 0 Q${r1(rx * midR * Math.cos(a + 0.12))} ${r1(ry * midR * Math.sin(a + 0.12))} ${r1(rx * endR * Math.cos(a))} ${r1(ry * endR * Math.sin(a))}`;
  });
  // Two pale teardrop-oval seeds tucked inside each of the three chambers (6 seeds per slice).
  const seeds: { cx: number; cy: number; rx: number; ry: number; angle: number }[] = [];
  for (let chamber = 0; chamber < 3; chamber += 1) {
    const chamberCenter = baseAngle + (chamber * Math.PI * 2) / 3;
    for (const offset of [-0.32, 0.32]) {
      const a = chamberCenter + offset;
      const radial = offset < 0 ? 0.34 : 0.31;
      seeds.push({
        cx: r1(rx * radial * Math.cos(a)),
        cy: r1(ry * radial * Math.sin(a)),
        rx: 1.55,
        ry: 0.78,
        angle: r1((a * 180) / Math.PI),
      });
    }
  }
  // Subtle pale green flecks around the dark emerald rind.
  const skinFlecks = [0.2, 1.3, 2.5, 3.8, 5.1].map((a, idx) => ({
    cx: r1((rx - 0.9) * Math.cos(a + phase)),
    cy: r1((ry - 0.9) * Math.sin(a + phase)),
    r: idx % 2 === 0 ? 0.55 : 0.42,
  }));
  const spotAt = (a: number, k: number, r: number) => ({
    cx: r1(rx * k * Math.cos(a + phase)),
    cy: r1(ry * k * Math.sin(a + phase)),
    r,
  });

  return {
    outlineD: blobPath(0, 0, rx, ry, phase, 0.025, 40),
    innerSkinD: blobPath(0, 0, r1(rx - 1.5), r1(ry - 1.5), phase + 0.3, 0.022, 40),
    fleshD: blobPath(0, 0, r1(rx - 2.3), r1(ry - 2.3), phase + 0.5, 0.022, 40),
    seedGelD: trefoilCorePath(rx, ry, phase),
    placentaD: placenta.join(" "),
    rimBrowningD: blobPath(0, 0, r1(rx - 2.5), r1(ry - 2.5), phase + 0.9, 0.035, 36),
    glossD: `M${r1(-rx * 0.72)} ${r1(-ry * 0.16)} Q${r1(-rx * 0.56)} ${r1(-ry * 0.68)} ${r1(rx * 0.08)} ${r1(-ry * 0.74)}`,
    skinFlecks,
    seeds,
    spots: [spotAt(0.5, 0.76, 1.35), spotAt(2.3, 0.74, 1.15), spotAt(4.0, 0.78, 1.25), spotAt(5.4, 0.7, 0.95)],
  };
}

export const CUCUMBER_SLICE_GEOMETRIES: Readonly<Record<string, CucumberSliceGeometry>> = Object.fromEntries(
  CUCUMBER_SLICES.map((s) => [s.id, cucumberSliceGeometry(s)]),
);

/** Sampled bounding box of a slice inside the 64x64 viewBox. */
export function cucumberSliceBounds(slice: CucumberSlice): { minX: number; maxX: number; minY: number; maxY: number } {
  const a = (slice.angle * Math.PI) / 180;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < 180; i += 1) {
    const t = (2 * Math.PI * i) / 180;
    const x0 = slice.rx * 1.03 * Math.cos(t);
    const y0 = slice.ry * 1.03 * Math.sin(t);
    const x = slice.cx + x0 * Math.cos(a) - y0 * Math.sin(a);
    const y = slice.cy + x0 * Math.sin(a) + y0 * Math.cos(a);
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return { minX, maxX, minY, maxY };
}

export interface CucumberPalette {
  readonly skin: string;
  readonly skinEdge: string;
  readonly skinFleck: string;
  readonly innerSkin: string;
  readonly flesh: Readonly<Record<CucumberSliceTone, string>>;
  readonly seedGel: string;
  readonly placenta: string;
  readonly seed: string;
  readonly seedEdge: string;
  readonly browning: string;
  readonly browningOpacity: number;
  readonly char: string;
  readonly charOpacity: number;
  readonly gloss: string;
  readonly glossOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
}

export const CUCUMBER_PALETTE: Readonly<Record<CucumberBakeState, CucumberPalette>> = {
  raw: {
    skin: "#236c2e",
    skinEdge: "#16491e",
    skinFleck: "#7ec472",
    innerSkin: "#7cc26f",
    flesh: { back: "#ddf3d0", front: "#e9f9df" },
    seedGel: "#c8ebb8",
    placenta: "#96cb85",
    seed: "#f7faea",
    seedEdge: "#b3d7a0",
    browning: "#c6a44b",
    browningOpacity: 0,
    char: "#5d441b",
    charOpacity: 0,
    gloss: "#ffffff",
    glossOpacity: 0.65,
    contactShadow: "#0e2211",
    contactShadowOpacity: 0.28,
  },
  warming: {
    skin: "#22682d",
    skinEdge: "#15451d",
    skinFleck: "#78bd6c",
    innerSkin: "#76bd6a",
    flesh: { back: "#d7f0c6", front: "#e3f6d6" },
    seedGel: "#bfe6ae",
    placenta: "#8dc47d",
    seed: "#f4f7e2",
    seedEdge: "#aad097",
    browning: "#c6a44b",
    browningOpacity: 0,
    char: "#5d441b",
    charOpacity: 0,
    gloss: "#ffffff",
    glossOpacity: 0.6,
    contactShadow: "#0e2211",
    contactShadowOpacity: 0.3,
  },
  // Keep crisp cool emerald & mint-jade tones so the oven CSS roast filter does not turn cucumber dull brown.
  roasted: {
    skin: "#1f612a",
    skinEdge: "#123e1a",
    skinFleck: "#6eb264",
    innerSkin: "#6cb362",
    flesh: { back: "#cde8ba", front: "#daf1c8" },
    seedGel: "#b5df9f",
    placenta: "#82ba72",
    seed: "#eff3d8",
    seedEdge: "#9fc68b",
    browning: "#be9238",
    browningOpacity: 0.38,
    char: "#76511c",
    charOpacity: 0.35,
    gloss: "#f6ffeb",
    glossOpacity: 0.5,
    contactShadow: "#0c1d0f",
    contactShadowOpacity: 0.32,
  },
  charred: {
    skin: "#1d4a22",
    skinEdge: "#0f2c13",
    skinFleck: "#588b50",
    innerSkin: "#5c8c50",
    flesh: { back: "#b9c897", front: "#c4d1a3" },
    seedGel: "#a4b884",
    placenta: "#778e5d",
    seed: "#dedbb8",
    seedEdge: "#8a9f70",
    browning: "#7a4e1c",
    browningOpacity: 0.8,
    char: "#39230f",
    charOpacity: 0.78,
    gloss: "#eaf0cf",
    glossOpacity: 0.32,
    contactShadow: "#0a160c",
    contactShadowOpacity: 0.35,
  },
};
