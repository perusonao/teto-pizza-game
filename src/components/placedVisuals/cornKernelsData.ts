/**
 * Pure layout and bake-palette data for the Topping Visuals 2.0 (Issue #824, Cycle 11 bambino)
 * placed sweetcorn kernel cluster (`CornKernels.tsx`).
 *
 * Real sweetcorn on pizza scatters as plump, golden-yellow rounded-wedge kernels with creamy-pale
 * cob-end bases and crisp glossy crowns that pick up subtle honey-brown roasted tip spots in the oven.
 */

export type CornBakeState = "raw" | "warmed" | "roasted" | "charred";
export type CornKernelTone = "bright" | "golden" | "warm";

export interface CornKernelPlacement {
  readonly id: string;
  readonly cx: number;
  readonly cy: number;
  readonly angle: number;
  readonly scale: number;
  readonly tone: CornKernelTone;
  /** Whether this exposed kernel picks up a light toasted tip spot during baking. */
  readonly roastable: boolean;
}

/**
 * Target placed glyph box width as a fraction of the pizza dough diameter.
 * 9 plump kernels span ~50/64 (~78%) of the viewBox with breathable gaps between them; at 0.27 of
 * dough diameter, each individual kernel measures ~3.5-4.3% of dough width (~10.5-13 mm on a 30 cm
 * pizza) -- crisp and unmistakable on mobile viewports while staying proportionate to real sweetcorn.
 */
export const CORN_GLYPH_DIAMETER_RATIO = 0.27;

/**
 * Nine organically scattered sweetcorn kernels with natural spacing, varied headings, and two gentle
 * neighbouring pairs so tomato sauce and melted mozzarella stay visible between kernels.
 */
export const CORN_KERNELS: readonly CornKernelPlacement[] = [
  { id: "k1", cx: 20.5, cy: 14.5, angle: -24, scale: 0.96, tone: "bright", roastable: true },
  { id: "k2", cx: 36.2, cy: 13.0, angle: 28, scale: 1.04, tone: "golden", roastable: false },
  { id: "k3", cx: 49.0, cy: 23.2, angle: 62, scale: 0.92, tone: "warm", roastable: true },
  { id: "k4", cx: 13.4, cy: 31.2, angle: -72, scale: 1.02, tone: "golden", roastable: false },
  { id: "k5", cx: 29.6, cy: 29.4, angle: 14, scale: 1.08, tone: "bright", roastable: true },
  { id: "k6", cx: 38.4, cy: 36.2, angle: -38, scale: 0.9, tone: "warm", roastable: false },
  { id: "k7", cx: 51.6, cy: 40.8, angle: 108, scale: 0.98, tone: "bright", roastable: true },
  { id: "k8", cx: 20.8, cy: 48.2, angle: 142, scale: 1.0, tone: "warm", roastable: true },
  { id: "k9", cx: 36.8, cy: 51.4, angle: -154, scale: 0.94, tone: "golden", roastable: false },
];

export interface CornBakePalette {
  readonly body: Record<CornKernelTone, string>;
  readonly baseTip: string;
  readonly outline: string;
  readonly highlight: string;
  readonly highlightOpacity: number;
  readonly roastSpot: string;
  readonly roastSpotOpacity: number;
  readonly shadow: string;
  readonly shadowOpacity: number;
}

export const CORN_PALETTE: Record<CornBakeState, CornBakePalette> = {
  raw: {
    body: { bright: "#ffe14d", golden: "#f7cb2d", warm: "#eeb61b" },
    baseTip: "#fff2b3",
    outline: "#b97c10",
    highlight: "#fffde6",
    highlightOpacity: 0.88,
    roastSpot: "#b56918",
    roastSpotOpacity: 0,
    shadow: "#6e3e08",
    shadowOpacity: 0.24,
  },
  warmed: {
    body: { bright: "#fcd63d", golden: "#f2be22", warm: "#e6a814" },
    baseTip: "#fce89e",
    outline: "#aa6f0e",
    highlight: "#fff9d6",
    highlightOpacity: 0.8,
    roastSpot: "#ae6215",
    roastSpotOpacity: 0.34,
    shadow: "#663707",
    shadowOpacity: 0.28,
  },
  roasted: {
    body: { bright: "#f7c92d", golden: "#eab018", warm: "#dc9910" },
    baseTip: "#f5dc88",
    outline: "#975d0b",
    highlight: "#fff3c2",
    highlightOpacity: 0.72,
    roastSpot: "#8d4310",
    roastSpotOpacity: 0.76,
    shadow: "#592d06",
    shadowOpacity: 0.32,
  },
  charred: {
    body: { bright: "#e4b01f", golden: "#d39212", warm: "#c07a0c" },
    baseTip: "#e3c36b",
    outline: "#784407",
    highlight: "#f7e3a1",
    highlightOpacity: 0.56,
    roastSpot: "#5c2508",
    roastSpotOpacity: 0.92,
    shadow: "#421e04",
    shadowOpacity: 0.36,
  },
};

/** Maps continuous `bakeHeat` (0 = raw, 1 = ideal target center, 2 = burnt) into discrete visual states for sweetcorn kernels. */
export function cornBakeState(bakeHeat = 0): CornBakeState {
  if (bakeHeat < 0.25) return "raw";
  if (bakeHeat < 0.65) return "warmed";
  if (bakeHeat < 1.35) return "roasted";
  return "charred";
}
