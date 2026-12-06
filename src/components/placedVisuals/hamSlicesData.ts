/**
 * Pure layout and bake-palette data for the Topping Visuals 2.0 (Issue #824, Cycle 11 bambino)
 * placed cooked-ham slices (`HamSlices.tsx`).
 *
 * Real pizza cooked ham (`prosciutto cotto` / sliced loin ham) is cut into thin, flat-lying
 * fan-wedge / quarter-round slices with crisp knife-cut straight sides, a thin pale fat rind along
 * the curved outer rim, fine marbled grain, and lightly curled golden-brown toasted corners after
 * baking.
 */

export type HamBakeState = "raw" | "warmed" | "roasted" | "charred";
export type HamSliceTone = "back" | "front";

export interface HamSlicePlacement {
  readonly id: string;
  readonly cx: number;
  readonly cy: number;
  readonly angle: number;
  readonly scale: number;
  readonly flipX?: boolean;
  readonly tone: HamSliceTone;
}

/**
 * Target placed glyph box width as a fraction of the pizza dough diameter.
 * Two overlapping thin cut ham slices span ~54/64 (~84%) of the viewBox, so 0.28 puts the paired
 * ham cluster at ~23.6% of dough diameter (individual slice ~14.5-16%, ~4.4-4.8 cm on a 30 cm pizza).
 */
export const HAM_GLYPH_DIAMETER_RATIO = 0.28;

/**
 * Two organically overlapped quarter-cut thin ham slices filling the 64x64 viewBox cleanly without
 * clipping. Contrasting angles and flip make the two cut slices read as hand-placed layers.
 */
export const HAM_SLICES: readonly HamSlicePlacement[] = [
  { id: "ham-back", cx: 24.5, cy: 26.0, angle: -24, scale: 0.98, tone: "back" },
  { id: "ham-front", cx: 39.0, cy: 38.5, angle: 22, scale: 1.04, flipX: true, tone: "front" },
];

export interface HamBakePalette {
  readonly meat: Record<HamSliceTone, string>;
  readonly meatGrain: Record<HamSliceTone, string>;
  readonly fatRim: Record<HamSliceTone, string>;
  readonly marbling: string;
  readonly marblingOpacity: number;
  readonly outline: Record<HamSliceTone, string>;
  readonly highlight: string;
  readonly highlightOpacity: number;
  readonly foldShadow: string;
  readonly foldShadowOpacity: number;
  readonly toastEdge: string;
  readonly toastEdgeOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
}

export const HAM_PALETTE: Record<HamBakeState, HamBakePalette> = {
  raw: {
    meat: { back: "#e79197", front: "#f2a4aa" },
    meatGrain: { back: "#d97b83", front: "#e58c93" },
    fatRim: { back: "#f5e3da", front: "#fbf0e8" },
    marbling: "#fdecef",
    marblingOpacity: 0.68,
    outline: { back: "#b35f67", front: "#bf6971" },
    highlight: "#fff3f4",
    highlightOpacity: 0.44,
    foldShadow: "#b9616a",
    foldShadowOpacity: 0.18,
    toastEdge: "#b86b3a",
    toastEdgeOpacity: 0,
    contactShadow: "#6d2930",
    contactShadowOpacity: 0.2,
  },
  warmed: {
    meat: { back: "#e08589", front: "#ec989c" },
    meatGrain: { back: "#cf6f75", front: "#dd8086" },
    fatRim: { back: "#efd7c4", front: "#f7e4d4" },
    marbling: "#fae1e0",
    marblingOpacity: 0.62,
    outline: { back: "#a45357", front: "#b05c60" },
    highlight: "#ffeeeb",
    highlightOpacity: 0.4,
    foldShadow: "#a9555b",
    foldShadowOpacity: 0.22,
    toastEdge: "#b56934",
    toastEdgeOpacity: 0.42,
    contactShadow: "#632428",
    contactShadowOpacity: 0.24,
  },
  roasted: {
    meat: { back: "#d57778", front: "#e48b8c" },
    meatGrain: { back: "#c06265", front: "#d17375" },
    fatRim: { back: "#e4c2a1", front: "#efd1b4" },
    marbling: "#f5d6d2",
    marblingOpacity: 0.56,
    outline: { back: "#8e4441", front: "#9c4d49" },
    highlight: "#ffe7e0",
    highlightOpacity: 0.34,
    foldShadow: "#964648",
    foldShadowOpacity: 0.26,
    toastEdge: "#92441c",
    toastEdgeOpacity: 0.84,
    contactShadow: "#551f21",
    contactShadowOpacity: 0.28,
  },
  charred: {
    meat: { back: "#be6260", front: "#cd7370" },
    meatGrain: { back: "#a54a49", front: "#b85a58" },
    fatRim: { back: "#cca076", front: "#dab088" },
    marbling: "#e8c4bc",
    marblingOpacity: 0.48,
    outline: { back: "#6a2e28", front: "#78362f" },
    highlight: "#f7d6ca",
    highlightOpacity: 0.26,
    foldShadow: "#783130",
    foldShadowOpacity: 0.32,
    toastEdge: "#56210d",
    toastEdgeOpacity: 0.94,
    contactShadow: "#3f1414",
    contactShadowOpacity: 0.34,
  },
};

/** Maps continuous `bakeHeat` (0 = raw, 1 = ideal target center, 2 = burnt) into discrete visual states for cooked ham slices. */
export function hamBakeState(bakeHeat = 0): HamBakeState {
  if (bakeHeat < 0.25) return "raw";
  if (bakeHeat < 0.65) return "warmed";
  if (bakeHeat < 1.35) return "roasted";
  return "charred";
}
