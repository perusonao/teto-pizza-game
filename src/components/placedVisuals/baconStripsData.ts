/**
 * Geometry and bake-heat palette for placed cut bacon strips (Topping Visuals 2.0, Issue #824,
 * Cycle 4 breakfast-pizza / Cycle 17 meat-lovers).
 *
 * Plain data module so the drawing component exports only a React component; `BaconStrips.test.tsx`
 * pins the dough-relative scale, 4-tier bake progression (`raw` -> `warming` -> `roasted` -> `charred`),
 * palette harmony with `bacon-rashers`, lean/fat/edge contrast, and 64x64 viewBox bounds.
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */
export type BaconBakeState = "raw" | "warming" | "roasted" | "charred";
export type BaconStripTone = "front" | "back";

export interface BaconStripPlacement {
  readonly id: "back" | "front";
  /** Centre in the 64x64 viewBox. */
  readonly cx: number;
  readonly cy: number;
  /** Uniform scale applied to the canonical ~44x22 wavy cut-strip geometry. */
  readonly scale: number;
  /** Rotation in degrees. */
  readonly angle: number;
  /** Surface palette tier: front strip is slightly brighter, back strip is slightly deeper for depth. */
  readonly tone: BaconStripTone;
  /** Horizontal flip so the two cut strips have distinct organic wave phases instead of looking stamped. */
  readonly flipX?: boolean;
}

export interface BaconPalette {
  readonly outline: Readonly<Record<BaconStripTone, string>>;
  /** Curled bottom thickness lip and crisp browned underside rim. */
  readonly thicknessEdge: Readonly<Record<BaconStripTone, string>>;
  /** Primary cured lean meat bands. */
  readonly lean: Readonly<Record<BaconStripTone, string>>;
  /** Deeper lower lean stripe for layered meat depth. */
  readonly leanDeep: Readonly<Record<BaconStripTone, string>>;
  /** Fine cured-meat grain striations inside the lean bands. */
  readonly grain: string;
  /** Translucent warm peachy-amber transition framing the rendered fat ribbon. */
  readonly fatTransition: Readonly<Record<BaconStripTone, string>>;
  /** Primary cream-to-golden-amber fat layer. */
  readonly fatCream: Readonly<Record<BaconStripTone, string>>;
  /** Subtle glistening highlight along the curled fat crest. */
  readonly fatHighlight: string;
  /** Caramelized crisp edge accent on curled crests and cut ends during bake. */
  readonly roastEdge: string;
  readonly roastEdgeOpacity: number;
  /** Rendered fat-sheen glints along the wavy ribbon during bake. */
  readonly renderedGloss: string;
  readonly renderedGlossOpacity: number;
  /** Contact shadow grounding each strip onto tomato sauce / melted cheese. */
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
  /** Slight heat shrinkage as bacon curls and crisps in the oven. */
  readonly heatShrink: number;
}

/**
 * Dough-relative glyph box diameter across PREPARE, CUT, RESULT, and reference views.
 * With two staggered wavy cut strips spanning ~40–44 viewBox units each inside the 64x64 box,
 * each individual cut strip spans ~17–18.5% of the pizza diameter (~5.1–5.5 cm on a 30 cm pizza),
 * matching real cut pizza bacon strips and balancing pepperoni (27.5%), ham (28%), and sausage (24%)
 * on meat-lovers as well as sunny-side-up egg (34%) on breakfast-pizza.
 */
export const BACON_GLYPH_DIAMETER_RATIO = 0.27;

/** Full rotation dispersion so multiple bacon placements orient organically instead of looking stamped. */
export const BACON_ROTATION_RANGE_DEGREES = 180;

/**
 * Bake-heat palettes for placed bacon strips:
 * - `raw`: harmonized with `BaconRashers` (`src/components/PilotIngredientIcons.tsx`: `#d94d4f`,
 *   `#f7ddca`, `#5b1a1c`) — fresh cured rosy-crimson lean + pale cream-ivory fat ribbon.
 * - `warming`: lean deepens and fat turns warm golden-ivory as edges start curling.
 * - `roasted` (JUST bake): classic crispy oven-baked pizza bacon — rich smoked mahogany-crimson lean,
 *   translucent warm golden-cream rendered fat with glistening sheen, and caramelized dark crisp rims.
 *   Clearly distinct from bright paprika-red pepperoni, rosy-pink ham, and dark earthy sausage.
 * - `charred`: deeply browned smoky mahogany lean with dark crisped edges.
 */
export const BACON_BAKE_PALETTE: Readonly<Record<BaconBakeState, BaconPalette>> = {
  raw: {
    outline: { front: "#5b1a1c", back: "#4f1517" },
    thicknessEdge: { front: "#762323", back: "#641c1d" },
    lean: { front: "#cf4950", back: "#b93c44" },
    leanDeep: { front: "#ad343b", back: "#972b32" },
    grain: "#8a242b",
    fatTransition: { front: "#e6b398", back: "#d6a085" },
    fatCream: { front: "#fbe9d4", back: "#f1d9bf" },
    fatHighlight: "#fff8ef",
    roastEdge: "#4a1410",
    roastEdgeOpacity: 0,
    renderedGloss: "#fff5e2",
    renderedGlossOpacity: 0,
    contactShadow: "#3d1212",
    contactShadowOpacity: 0.22,
    heatShrink: 1,
  },
  warming: {
    outline: { front: "#521617", back: "#461113" },
    thicknessEdge: { front: "#6b1e1d", back: "#591818" },
    lean: { front: "#b83a40", back: "#a23036" },
    leanDeep: { front: "#96292f", back: "#812127" },
    grain: "#751d22",
    fatTransition: { front: "#dea17f", back: "#ce906e" },
    fatCream: { front: "#f6ddba", back: "#ebd0a8" },
    fatHighlight: "#fff6e5",
    roastEdge: "#4a130e",
    roastEdgeOpacity: 0.36,
    renderedGloss: "#fff6e2",
    renderedGlossOpacity: 0.34,
    contactShadow: "#381010",
    contactShadowOpacity: 0.27,
    heatShrink: 0.98,
  },
  roasted: {
    outline: { front: "#451211", back: "#390e0e" },
    thicknessEdge: { front: "#5d1816", back: "#4d1312" },
    lean: { front: "#9d2d2e", back: "#882426" },
    leanDeep: { front: "#7b1f21", back: "#68191b" },
    grain: "#5c1416",
    fatTransition: { front: "#d6926a", back: "#c4815b" },
    fatCream: { front: "#f0d0a0", back: "#e3bf8c" },
    fatHighlight: "#fff3da",
    roastEdge: "#3e0e0a",
    roastEdgeOpacity: 0.8,
    renderedGloss: "#fff4d9",
    renderedGlossOpacity: 0.72,
    contactShadow: "#310c0c",
    contactShadowOpacity: 0.33,
    heatShrink: 0.955,
  },
  charred: {
    outline: { front: "#2e0a09", back: "#240707" },
    thicknessEdge: { front: "#43100e", back: "#360c0b" },
    lean: { front: "#731e1e", back: "#611819" },
    leanDeep: { front: "#551314", back: "#460f10" },
    grain: "#3b0b0c",
    fatTransition: { front: "#b37450", back: "#a06544" },
    fatCream: { front: "#d6ad78", back: "#c59a65" },
    fatHighlight: "#f3dcba",
    roastEdge: "#270705",
    roastEdgeOpacity: 0.94,
    renderedGloss: "#f7dfb8",
    renderedGlossOpacity: 0.56,
    contactShadow: "#240808",
    contactShadowOpacity: 0.38,
    heatShrink: 0.925,
  },
};

/** Default (raw) palette alias kept for direct palette contract tests. */
export const BACON_PALETTE = BACON_BAKE_PALETTE.raw;

/** Map continuous bakeHeat (0 = raw, 1 = ideal target centre, 2 = burnt) to discrete crisp/roast tiers. */
export function baconBakeState(bakeHeat = 0): BaconBakeState {
  if (bakeHeat < 0.42) return "raw";
  if (bakeHeat < 0.72) return "warming";
  if (bakeHeat < 1.55) return "roasted";
  return "charred";
}

/** Canonical local-space half-extents (including outline stroke and wave curl) used for 64x64 viewBox checks. */
export const STRIP_LOCAL_HALF_WIDTH = 22.8;
export const STRIP_LOCAL_HALF_HEIGHT = 13.5;

/**
 * Two staggered, wavy cut tanzaku bacon strips with distinct orientations and wave phases (avoiding any
 * V/chevron `<` silhouette), sized generously inside the 64x64 viewBox for dough-scaled rendering.
 */
export const BACON_STRIPS: readonly BaconStripPlacement[] = [
  { id: "back", cx: 28, cy: 21.5, scale: 0.92, angle: -25, tone: "back", flipX: true },
  { id: "front", cx: 36, cy: 44.5, scale: 0.98, angle: -10, tone: "front", flipX: false },
];
