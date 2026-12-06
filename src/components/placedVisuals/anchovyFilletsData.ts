/**
 * Geometry and bake-heat palette for placed anchovy fillets (Topping Visuals 2.0, Issue #824,
 * Cycle 13 napoletana).
 *
 * Two slender, gently undulating oil-cured anchovy fillets (no head, eyes, or cartoon fins) with
 * warm reddish-umber salted flesh, a metallic silvery-slate dorsal skin strip, subtle chevron
 * muscle striations, and bake-driven tightening with glistening oil glaze and caramelized tail
 * tips -- replacing the whole blue fish emoji (🐟) on the pizza surface while leaving selection
 * art untouched.
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type AnchovyBakeState = "raw" | "warming" | "roasted" | "charred";
export type AnchovyFilletTone = "back" | "front";
export type AnchovyFilletVariant = "long" | "curved";

export interface AnchovyFilletGeometry {
  readonly outerD: string;
  readonly skinBandD: string;
  readonly silverSheenD: string;
  readonly spineLineD: string;
  readonly striationsD: string;
  readonly oilGlazeD: string;
  readonly roastEdgeD: string;
}

export interface AnchovyFilletPlacement {
  readonly id: string;
  readonly variant: AnchovyFilletVariant;
  /** Centre in the 64x64 viewBox. */
  readonly cx: number;
  readonly cy: number;
  /** Uniform scale applied to the local geometry. */
  readonly scale: number;
  /** Rotation in degrees for a natural, hand-laid pair. */
  readonly angle: number;
  /** Depth/lighting tier across the 2-fillet pair. */
  readonly tone: AnchovyFilletTone;
}

export interface AnchovyPalette {
  readonly outline: Readonly<Record<AnchovyFilletTone, string>>;
  readonly flesh: Readonly<Record<AnchovyFilletTone, string>>;
  readonly skin: Readonly<Record<AnchovyFilletTone, string>>;
  readonly silverSheen: string;
  readonly silverSheenOpacity: number;
  readonly spine: string;
  readonly striations: string;
  readonly oilGlaze: string;
  readonly oilGlazeOpacity: number;
  readonly oilHalo: string;
  readonly oilHaloOpacity: number;
  readonly roastEdge: string;
  readonly roastEdgeOpacity: number;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
  readonly heatShrink: number;
}

/**
 * Dough-relative glyph box diameter across PREPARE, CUT, RESULT, and reference views.
 * With two slender fillets spanning ~40-48 viewBox units inside the 64x64 box, individual fillets
 * measure ~17.5-21.0% of pizza diameter in length (~5.3-6.3 cm on a 30 cm Napoli pizza) and ~4.2%
 * in width (~1.3 cm), matching real oil-cured Italian anchovy fillets (`alici`) while giving 3
 * placements (6 fillets total) balanced presence beside melted mozzarella and scattered oregano.
 */
export const ANCHOVY_GLYPH_DIAMETER_RATIO = 0.28;

/** Orient each anchovy placement independently so fillets radiate organically like real Pizza Napoli. */
export const ANCHOVY_ROTATION_RANGE_DEGREES = 85;

/**
 * Two organically curved, headless cured anchovy fillet silhouettes centered at (0, 0):
 * - `long`: primary gently S-curved fillet (~48 x 9.5 units), bluntly rounded shoulder tapering to a delicate tail tip.
 * - `curved`: companion slightly shorter antiparallel fillet (~40 x 8.4 units) for a hand-laid non-stamp pair.
 */
export const ANCHOVY_FILLET_GEOMETRIES: Readonly<Record<AnchovyFilletVariant, AnchovyFilletGeometry>> = {
  long: {
    // Flatter dorsal edge + fuller tapered fish-fillet belly (~49 x 11.4 units) tapering to a delicate tail tip.
    outerD:
      "M -23.8 -1.8 C -23.2 -4.8 -17.8 -5.8 -10.2 -5.2 C -1.8 -4.6 6.2 -5.4 14.4 -3.2 C 19.2 -1.9 23.0 -0.3 25.0 1.4 C 22.4 2.9 18.0 3.3 12.6 2.9 C 4.2 2.4 -3.8 6.0 -13.0 5.6 C -19.6 5.3 -24.4 2.4 -23.8 -1.8 Z",
    // Metallic silvery-slate dorsal skin strip covering the upper ~38% of the fillet flank.
    skinBandD:
      "M -23.1 -1.9 C -22.4 -4.4 -17.2 -5.3 -10.0 -4.8 C -1.8 -4.2 6.0 -4.9 14.0 -2.9 C 18.2 -1.8 21.8 -0.4 23.8 1.2 C 20.6 1.2 16.6 0.3 12.2 -0.5 C 4.4 -1.9 -3.4 -0.4 -12.0 -0.9 C -17.8 -1.2 -21.5 -0.8 -23.1 -1.9 Z",
    // Broken natural specular silver flecks along the dorsal skin ridge (no continuous plastic stripe).
    silverSheenD:
      "M -18.8 -3.1 C -15.4 -3.8 -11.6 -3.8 -8.2 -3.3 M -1.6 -3.2 C 2.2 -3.6 6.2 -3.6 9.6 -2.9 M 14.6 -1.8 C 16.8 -1.2 18.6 -0.5 20.2 0.2",
    // Subtle dark lateral seam between dorsal silver skin and warm cured belly flesh.
    spineLineD: "M -20.8 -0.8 C -12.4 -0.3 -3.4 0.0 5.2 -0.8 C 11.4 -1.4 16.8 -0.3 22.0 1.1",
    // Clear angled chevron muscle-grain striations across the cured belly flesh.
    striationsD:
      "M -18.4 0.3 L -15.2 4.3 M -13.0 0.3 L -9.6 4.7 M -7.4 0.5 L -4.2 4.5 M -1.8 0.4 L 1.2 3.8 M 3.8 0.0 L 6.4 2.7 M 9.4 -0.3 L 11.6 2.1 M 14.8 0.2 L 16.4 2.0",
    // Small warm glistening oil-sheen flecks on the cured flesh (intensifying during baking).
    oilGlazeD:
      "M -14.8 2.2 C -12.6 2.1 -10.6 2.4 -8.8 2.1 M -2.4 1.9 C -0.4 1.7 1.4 1.9 3.0 1.5 M 8.8 0.9 C 10.6 0.8 12.2 1.1 13.6 1.4",
    // Crisp caramelized tail tip and thin shoulder corner accents when baked.
    roastEdgeD:
      "M 14.4 -3.2 C 19.2 -1.9 23.0 -0.3 25.0 1.4 C 22.4 2.9 18.0 3.3 13.8 3.0 M -23.8 -1.8 C -24.1 1.6 -21.0 4.2 -16.4 5.2",
  },
  curved: {
    // Companion antiparallel curved fillet (~41 x 10.2 units) for an organic hand-laid pair.
    outerD:
      "M 20.0 -1.2 C 19.4 -4.2 14.8 -5.0 8.4 -4.3 C 1.4 -3.5 -5.0 -5.0 -12.2 -2.8 C -16.2 -1.6 -19.4 0.0 -21.0 1.5 C -18.8 2.9 -15.0 3.2 -10.4 2.6 C -3.2 1.8 3.2 5.2 11.0 4.7 C 16.4 4.3 20.4 2.0 20.0 -1.2 Z",
    skinBandD:
      "M 19.3 -1.3 C 18.7 -3.8 14.2 -4.6 8.0 -3.9 C 1.4 -3.2 -4.8 -4.5 -11.8 -2.5 C -15.4 -1.4 -18.4 0.0 -20.0 1.3 C -17.2 1.2 -13.8 0.3 -10.0 -0.4 C -3.6 -1.7 2.8 -0.3 9.8 -0.7 C 14.6 -1.0 17.8 -0.5 19.3 -1.3 Z",
    silverSheenD:
      "M 15.8 -2.6 C 12.8 -3.3 9.6 -3.2 6.6 -2.8 M 0.8 -2.6 C -2.4 -3.1 -5.8 -3.1 -8.6 -2.4 M -12.8 -1.5 C -14.8 -0.9 -16.4 -0.2 -17.8 0.4",
    spineLineD: "M 17.4 -0.6 C 10.2 -0.1 2.8 0.1 -4.4 -0.8 C -9.6 -1.3 -14.0 -0.3 -18.4 1.1",
    striationsD:
      "M 15.2 0.3 L 12.4 3.8 M 10.2 0.3 L 7.4 4.0 M 5.0 0.4 L 2.4 3.6 M -0.2 0.2 L -2.6 2.8 M -5.4 -0.2 L -7.4 2.0 M -10.4 -0.1 L -12.0 1.7",
    oilGlazeD:
      "M 12.2 1.9 C 10.2 1.8 8.4 2.1 6.8 1.8 M 1.4 1.5 C -0.4 1.3 -2.0 1.5 -3.4 1.2 M -8.4 0.8 C -10.0 0.8 -11.4 1.0 -12.6 1.3",
    roastEdgeD:
      "M -12.2 -2.8 C -16.2 -1.6 -19.4 0.0 -21.0 1.5 C -18.8 2.9 -15.0 3.2 -11.2 2.7 M 20.0 -1.2 C 20.2 1.6 17.6 3.7 13.6 4.4",
  },
};

/**
 * Natural loose pair of 2 cured anchovy fillets inside the 64x64 viewBox (safely inside [6, 58]),
 * spaced with open sauce/cheese breathing room between them.
 */
export const ANCHOVY_FILLETS: readonly AnchovyFilletPlacement[] = [
  { id: "primary", variant: "long", cx: 31.5, cy: 22.5, scale: 1.0, angle: -14, tone: "front" },
  { id: "secondary", variant: "curved", cx: 33.0, cy: 44.0, scale: 0.96, angle: 13, tone: "back" },
];

/**
 * Four continuous-bake tiers (`raw` -> `warming` -> `roasted` -> `charred`):
 * warm rosy-umber cured flesh + matte-metallic silvery-slate skin tighten slightly under oven heat
 * while picking up subtle warm oil-glaze flecks and caramelized tail-tip browning.
 */
export const ANCHOVY_PALETTE: Readonly<Record<AnchovyBakeState, AnchovyPalette>> = {
  raw: {
    outline: { back: "#5e3d33", front: "#69453a" },
    flesh: { back: "#9e6657", front: "#ad7261" },
    skin: { back: "#94a2ae", front: "#a5b3bf" },
    silverSheen: "#dde6ee",
    silverSheenOpacity: 0.56,
    spine: "#663f35",
    striations: "#73463a",
    oilGlaze: "#f5e6c8",
    oilGlazeOpacity: 0.24,
    oilHalo: "#a6531e",
    oilHaloOpacity: 0.1,
    roastEdge: "#5c2e1e",
    roastEdgeOpacity: 0,
    contactShadow: "#4a1b12",
    contactShadowOpacity: 0.22,
    heatShrink: 1.0,
  },
  warming: {
    outline: { back: "#56362c", front: "#613e33" },
    flesh: { back: "#945c4d", front: "#a26756" },
    skin: { back: "#8d9aa6", front: "#9daab5" },
    silverSheen: "#e2eaf1",
    silverSheenOpacity: 0.64,
    spine: "#5d372d",
    striations: "#693e33",
    oilGlaze: "#f7e8ca",
    oilGlazeOpacity: 0.42,
    oilHalo: "#9a4918",
    oilHaloOpacity: 0.18,
    roastEdge: "#55291a",
    roastEdgeOpacity: 0.3,
    contactShadow: "#42170f",
    contactShadowOpacity: 0.25,
    heatShrink: 0.985,
  },
  roasted: {
    outline: { back: "#4d2f25", front: "#57362b" },
    flesh: { back: "#844e3f", front: "#935948" },
    skin: { back: "#84919c", front: "#94a1ac" },
    silverSheen: "#eaf1f7",
    silverSheenOpacity: 0.72,
    spine: "#522f25",
    striations: "#5e352a",
    oilGlaze: "#faeccb",
    oilGlazeOpacity: 0.62,
    oilHalo: "#8f3f12",
    oilHaloOpacity: 0.26,
    roastEdge: "#4c2214",
    roastEdgeOpacity: 0.6,
    contactShadow: "#3a130c",
    contactShadowOpacity: 0.28,
    heatShrink: 0.96,
  },
  charred: {
    outline: { back: "#351e17", front: "#3e241c" },
    flesh: { back: "#66392d", front: "#734234" },
    skin: { back: "#6a757f", front: "#78838e" },
    silverSheen: "#ccd5dd",
    silverSheenOpacity: 0.48,
    spine: "#3c2018",
    striations: "#48261d",
    oilGlaze: "#e6d2aa",
    oilGlazeOpacity: 0.42,
    oilHalo: "#692b0c",
    oilHaloOpacity: 0.3,
    roastEdge: "#30140b",
    roastEdgeOpacity: 0.86,
    contactShadow: "#2b0d07",
    contactShadowOpacity: 0.34,
    heatShrink: 0.93,
  },
};

/** Maps continuous `bakeHeat` (0 = raw, 1 = ideal target center, 2 = burnt) into discrete visual states for anchovy fillets. */
export function anchovyBakeState(bakeHeat = 0): AnchovyBakeState {
  if (bakeHeat < 0.25) return "raw";
  if (bakeHeat < 0.65) return "warming";
  if (bakeHeat < 1.35) return "roasted";
  return "charred";
}
