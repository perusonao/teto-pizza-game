/**
 * Geometry, rotation dispersion and bake-heat palette for the placed zucchini
 * (Topping Visuals 2.0, Issue #824 Cycle 33 pesto-vegetariana).
 *
 * Replaces the whole-cucumber emoji (🥒) the zucchini used on the pizza surface, which sat at the default glyph size (about 3% of the dough) and read as a small pickle. On a pizza,
 * zucchini is sliced into thin COINS: a dark-green skin ring around pale, slightly translucent cream-green flesh with a faint seed ring in the middle (three placental lines and a ring of
 * small cream seeds). One placement is a loose shingle of three coins -- two cut square, one cut on the slant so it is an oval -- overlapping the way sliced zucchini lies on pesto.
 * A coin is about 4 cm across (3.7 to 4 cm on a 30 cm pizza), the pile as a whole 30% of the dough.
 *
 * Scaled via `ZUCCHINI_GLYPH_DIAMETER_RATIO` (30% of the dough diameter in PREPARE, BAKE and RESULT and in every reference view), dispersed over +/-180 degrees by
 * `stablePieceRotation` with `ZUCCHINI_ROTATION_RANGE_DEGREES`, bake-heat responsive (`raw` -> `warming` -> `roasted` -> `charred`): the flesh turns glassy and yellower, the rim browns,
 * golden-brown spots appear and, charred, the edges blacken.
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */
import { blobPath } from "./organicShapes";

export type ZucchiniBakeState = "raw" | "warming" | "roasted" | "charred";

export const ZUCCHINI_GLYPH_DIAMETER_RATIO = 0.3;
export const ZUCCHINI_ROTATION_RANGE_DEGREES = 180;

export function zucchiniBakeState(bakeHeat = 0): ZucchiniBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

const r1 = (n: number): number => Math.round(n * 10) / 10;

export interface ZucchiniCoin {
  readonly id: string;
  readonly cx: number;
  readonly cy: number;
  /** Half-width / half-height of the cut face in viewBox units (a slanted cut is an oval). */
  readonly rx: number;
  readonly ry: number;
  readonly angle: number;
  readonly phase: number;
}

/** Back to front. The front coin is cut on the slant (oval); the other two are nearly round. */
export const ZUCCHINI_COINS: readonly ZucchiniCoin[] = [
  { id: "back", cx: 43, cy: 22, rx: 12.4, ry: 11.6, angle: -24, phase: 0.6 },
  { id: "mid", cx: 24, cy: 31, rx: 12.8, ry: 12.2, angle: 18, phase: 2.1 },
  { id: "front", cx: 40, cy: 44, rx: 13.2, ry: 9.4, angle: 64, phase: 3.7 },
];

export interface ZucchiniCoinGeometry {
  readonly outlineD: string;
  readonly fleshD: string;
  readonly ringD: string;
  readonly coreD: string;
  readonly rimBrowningD: string;
  readonly glossD: string;
  readonly spokesD: string;
  readonly seeds: readonly { cx: number; cy: number; rx: number; ry: number; angle: number }[];
  readonly spots: readonly { cx: number; cy: number; r: number }[];
}

/** A coin's drawing paths in its own frame (centred on 0). Computed once; placements move / rotate it. */
export function zucchiniCoinGeometry(coin: ZucchiniCoin): ZucchiniCoinGeometry {
  const { rx, ry, phase } = coin;
  const seeds = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI * 2) / 8 + phase;
    const k = i % 2 === 0 ? 0.34 : 0.27;
    return { cx: r1(rx * k * Math.cos(a)), cy: r1(ry * k * Math.sin(a)), rx: 1.15, ry: 0.65, angle: r1((a * 180) / Math.PI + 90) };
  });
  const spokes = [0, 1, 2].map((i) => {
    const a = (i * Math.PI * 2) / 3 + phase * 0.7;
    return `M0 0 L${r1(rx * 0.46 * Math.cos(a))} ${r1(ry * 0.46 * Math.sin(a))}`;
  });
  const spotAt = (a: number, k: number, r: number) => ({ cx: r1(rx * k * Math.cos(a + phase)), cy: r1(ry * k * Math.sin(a + phase)), r });
  return {
    outlineD: blobPath(0, 0, rx, ry, phase, 0.035, 36),
    fleshD: blobPath(0, 0, r1(rx - 1.7), r1(ry - 1.7), phase + 0.4, 0.03, 36),
    ringD: blobPath(0, 0, r1(rx * 0.62), r1(ry * 0.62), phase + 1, 0.05, 28),
    coreD: blobPath(0, 0, r1(rx * 0.44), r1(ry * 0.44), phase + 2, 0.09, 24),
    rimBrowningD: blobPath(0, 0, r1(rx - 2.6), r1(ry - 2.6), phase + 0.8, 0.05, 36),
    glossD: `M${r1(-rx * 0.74)} ${r1(-ry * 0.2)} Q${r1(-rx * 0.62)} ${r1(-ry * 0.66)} ${r1(-rx * 0.12)} ${r1(-ry * 0.8)}`,
    spokesD: spokes.join(" "),
    seeds,
    spots: [spotAt(0.4, 0.74, 1.5), spotAt(2.4, 0.7, 1.1), spotAt(4.1, 0.76, 1.4), spotAt(5.3, 0.66, 0.9)],
  };
}

export const ZUCCHINI_COIN_GEOMETRIES: Readonly<Record<string, ZucchiniCoinGeometry>> = Object.fromEntries(
  ZUCCHINI_COINS.map((c) => [c.id, zucchiniCoinGeometry(c)]),
);

export interface ZucchiniPalette {
  readonly skin: string;
  readonly skinEdge: string;
  readonly flesh: string;
  readonly ring: string;
  readonly core: string;
  readonly seed: string;
  readonly spoke: string;
  readonly browning: string;
  readonly browningOpacity: number;
  readonly char: string;
  readonly charOpacity: number;
  readonly gloss: string;
  readonly glossOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
}

export const ZUCCHINI_PALETTE: Readonly<Record<ZucchiniBakeState, ZucchiniPalette>> = {
  raw: { skin: "#3f7a34", skinEdge: "#2a5624", flesh: "#e9efbd", ring: "#d3e49c", core: "#dde8a8", seed: "#f7f4d6", spoke: "#b9c98c", browning: "#c9a14a", browningOpacity: 0, char: "#5a3a14", charOpacity: 0, gloss: "#ffffff", glossOpacity: 0.55, contactShadow: "#14260f", contactShadowOpacity: 0.28 },
  warming: { skin: "#3b7430", skinEdge: "#285222", flesh: "#e4ecab", ring: "#cfe18f", core: "#d8e49a", seed: "#f3efc6", spoke: "#b2c47f", browning: "#c9a14a", browningOpacity: 0, char: "#5a3a14", charOpacity: 0, gloss: "#ffffff", glossOpacity: 0.5, contactShadow: "#14260f", contactShadowOpacity: 0.3 },
  roasted: { skin: "#376b2c", skinEdge: "#244c1f", flesh: "#dfe39b", ring: "#c9d985", core: "#d3dd8f", seed: "#ece5b4", spoke: "#aabb77", browning: "#c58f33", browningOpacity: 0.6, char: "#7b4c1b", charOpacity: 0.55, gloss: "#fffbe0", glossOpacity: 0.42, contactShadow: "#14260f", contactShadowOpacity: 0.32 },
  charred: { skin: "#2f5a26", skinEdge: "#1c3a18", flesh: "#d5c986", ring: "#bdc775", core: "#c8c97f", seed: "#dfd4a0", spoke: "#9aa268", browning: "#8a5a1e", browningOpacity: 0.85, char: "#3d2410", charOpacity: 0.8, gloss: "#f2e9c0", glossOpacity: 0.3, contactShadow: "#10200c", contactShadowOpacity: 0.34 },
};
