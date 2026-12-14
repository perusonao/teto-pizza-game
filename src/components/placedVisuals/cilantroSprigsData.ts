/**
 * Geometry and bake palette for the placed cilantro (パクチー) cluster (Topping Visuals 2.0,
 * Issue #824 Cycle 48 thai-chicken-pizza).
 *
 * Fresh cilantro on a Thai Chicken Pizza is scattered as loose, flat-lying torn leaflets and a
 * short tender sprig tip -- distinctive broad three-lobed scalloped fan leaves with delicate
 * radiating palmate veins and pale-green tender stems -- instead of the tiny upright standing
 * selection icon (`CilantroLeaf`, fixed 0 deg, floor shadow oval, `xs` size) on the pizza surface.
 *
 * Cilantro is `bakeRoastResistant`, so the 4-stage `bakeHeat` curve (`raw` -> `warming` ->
 * `roasted` -> `charred`) gently wilts and deepens the green, adds an oil sheen and subtle
 * crisped scalloped tips at JUST bake while staying clearly fresh herb green unless burnt.
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type CilantroBakeState = "raw" | "warming" | "roasted" | "charred";
export type CilantroTone = "deep" | "mid" | "bright";
export type CilantroLeafVariant = "wideFan" | "cleftTri" | "smallFan";

/**
 * Placed glyph box width as a fraction of dough diameter (30%, matching `ArugulaLeaves`,
 * `ChickenChunks`, `BellPepperStrips` and `LemonSlices`). On a 30 cm pizza the 64x64 box spans
 * 9.0 cm, so individual three-lobed cilantro leaflets measure ~1.7-2.6 cm across and read clearly
 * over peanut sauce, melted mozzarella and roasted chicken at both 390x844 and 360x800.
 */
export const CILANTRO_GLYPH_DIAMETER_RATIO = 0.30;

/** Full +/-180 degree deterministic rotation dispersion so the two clusters never look stamped. */
export const CILANTRO_ROTATION_RANGE_DEGREES = 180;

/** Subtle heat wilting/shrinkage factor per bake state. */
export const CILANTRO_SHRINK: Readonly<Record<CilantroBakeState, number>> = {
  raw: 1,
  warming: 0.98,
  roasted: 0.94,
  charred: 0.88,
};

export interface CilantroLeafGeometry {
  readonly outlineD: string;
  readonly veinsD: string;
  readonly sheen: {
    readonly cx: number;
    readonly cy: number;
    readonly rx: number;
    readonly ry: number;
    readonly angle: number;
  };
  /** Furthest point of the unscaled silhouette from its local origin (0, 0). */
  readonly reach: number;
  /** Approximate visual span across the leaflet in viewBox units at scale 1. */
  readonly spanUnits: number;
}

/** Three distinct botanical cilantro leaflet silhouettes (scalloped 3-lobed fan leaves), centred on (0, 0). */
export const CILANTRO_LEAF_GEOMETRIES: Readonly<Record<CilantroLeafVariant, CilantroLeafGeometry>> = {
  wideFan: {
    outlineD:
      "M 0 6.5 C -2.2 5.2 -4.6 4.4 -6.8 2.4 C -8.6 0.8 -8.8 -1.2 -7.2 -2.2 C -6.4 -2.7 -5.6 -2.4 -4.8 -1.8 C -5.5 -3.6 -4.8 -5.4 -3.2 -5.8 C -2.1 -6.0 -1.2 -5.1 -0.8 -4.0 C -1.4 -5.9 -0.6 -7.8 0.6 -8.0 C 2.0 -8.2 3.0 -6.4 2.3 -4.5 C 3.4 -5.8 5.2 -5.8 6.0 -4.4 C 6.8 -3.0 5.9 -1.2 4.6 -0.6 C 6.2 -0.8 7.8 0.3 7.4 1.9 C 7.0 3.6 4.4 4.6 2.0 5.4 Z",
    veinsD:
      "M 0 5.2 Q -3.0 2.5 -5.8 0.2 M 0 5.2 Q -1.5 -0.8 -2.8 -4.2 M 0 5.2 Q 0.4 -1.0 0.6 -5.8 M 0 5.2 Q 2.4 0.4 4.8 -2.8 M 0 5.2 Q 3.2 2.4 5.6 1.2",
    sheen: { cx: -1.2, cy: -2.4, rx: 2.1, ry: 1.0, angle: -24 },
    reach: 9.2,
    spanUnits: 16.4,
  },
  cleftTri: {
    outlineD:
      "M -0.4 6.2 C -2.6 5.0 -5.4 3.8 -6.8 1.5 C -7.8 -0.2 -6.8 -2.0 -5.2 -2.1 C -4.1 -2.2 -3.2 -1.3 -2.5 -0.2 C -3.4 -2.5 -3.6 -5.2 -2.0 -6.6 C -0.8 -7.6 0.7 -7.4 1.4 -6.0 C 1.9 -5.0 1.6 -3.8 1.2 -2.6 C 2.6 -4.2 4.8 -4.6 6.0 -3.2 C 7.2 -1.8 6.6 0.4 4.8 1.4 C 5.8 1.8 6.1 3.1 4.9 4.0 C 3.5 5.0 1.4 5.5 -0.4 6.2 Z",
    veinsD:
      "M -0.2 5.0 Q -2.8 2.4 -5.2 -0.4 M -0.2 5.0 Q -0.6 -0.8 -0.4 -5.4 M -0.2 5.0 Q 2.6 0.6 4.8 -2.0",
    sheen: { cx: 1.3, cy: -1.7, rx: 1.8, ry: 0.9, angle: 26 },
    reach: 8.2,
    spanUnits: 14.6,
  },
  smallFan: {
    outlineD:
      "M 0 4.8 C -2.0 3.8 -4.4 2.8 -5.4 0.8 C -6.0 -0.6 -5.0 -2.0 -3.6 -1.9 C -2.9 -1.8 -2.2 -1.2 -1.8 -0.5 C -2.3 -2.2 -1.6 -4.2 -0.1 -4.6 C 1.4 -5.0 2.6 -3.5 2.1 -1.6 C 3.2 -2.6 4.8 -2.3 5.4 -0.9 C 6.0 0.5 4.8 2.2 3.0 3.2 C 1.8 3.9 0.9 4.4 0 4.8 Z",
    veinsD:
      "M 0 3.8 Q -2.2 1.8 -4.0 -0.4 M 0 3.8 Q 0.1 -0.2 0.2 -3.4 M 0 3.8 Q 2.2 1.4 3.8 -0.4",
    sheen: { cx: -0.6, cy: -1.2, rx: 1.4, ry: 0.75, angle: -18 },
    reach: 6.2,
    spanUnits: 11.4,
  },
};

export interface CilantroStemSpec {
  readonly id: string;
  readonly d: string;
  readonly strokeWidth: number;
}

/** Delicate flat-lying tender pale-green cilantro stems underneath the leaflets. */
export const CILANTRO_STEMS: readonly CilantroStemSpec[] = [
  { id: "sprig-main", d: "M 14.5 46.5 Q 23.5 39.5 31.0 30.5", strokeWidth: 1.35 },
  { id: "sprig-branch", d: "M 22.8 40.0 Q 20.5 34.5 18.2 30.2", strokeWidth: 1.05 },
  { id: "loose-stem", d: "M 41.0 24.5 Q 45.2 27.5 49.0 32.5", strokeWidth: 1.1 },
];

export interface CilantroLeafPlacement {
  readonly id: string;
  readonly variant: CilantroLeafVariant;
  readonly cx: number;
  readonly cy: number;
  readonly angle: number;
  readonly scale: number;
  readonly tone: CilantroTone;
  readonly toastEdge: boolean;
}

/**
 * Seven flat-lying leaflets arranged as a loose hand-scattered pinch around a short leafy sprig,
 * leaving open breathing room so peanut sauce, melted mozzarella and chicken show between leaves.
 */
export const CILANTRO_LEAVES: readonly CilantroLeafPlacement[] = [
  { id: "l1", variant: "wideFan", cx: 17.5, cy: 25.5, angle: -42, scale: 0.96, tone: "deep", toastEdge: true },
  { id: "l2", variant: "cleftTri", cx: 34.5, cy: 17.0, angle: 16, scale: 1.02, tone: "mid", toastEdge: true },
  { id: "l3", variant: "smallFan", cx: 48.5, cy: 23.0, angle: 58, scale: 0.95, tone: "bright", toastEdge: false },
  { id: "l4", variant: "cleftTri", cx: 48.0, cy: 40.5, angle: 124, scale: 0.96, tone: "deep", toastEdge: true },
  { id: "l5", variant: "wideFan", cx: 29.5, cy: 48.5, angle: -158, scale: 0.94, tone: "mid", toastEdge: false },
  { id: "l6", variant: "smallFan", cx: 15.0, cy: 41.0, angle: -108, scale: 0.92, tone: "deep", toastEdge: true },
  { id: "l7", variant: "wideFan", cx: 32.0, cy: 31.5, angle: -24, scale: 1.06, tone: "bright", toastEdge: true },
];

/** Conservative bounding box of a single leaflet in the 64x64 viewBox. */
export function cilantroLeafBounds(leaf: CilantroLeafPlacement): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
} {
  const r = CILANTRO_LEAF_GEOMETRIES[leaf.variant].reach * leaf.scale;
  return {
    minX: leaf.cx - r,
    maxX: leaf.cx + r,
    minY: leaf.cy - r,
    maxY: leaf.cy + r,
  };
}

export interface CilantroPalette {
  readonly leaf: Readonly<Record<CilantroTone, string>>;
  readonly outline: string;
  readonly veins: string;
  readonly veinsOpacity: number;
  readonly stem: string;
  readonly stemOutline: string;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
  readonly sheen: string;
  readonly sheenOpacity: number;
  readonly edgeToast: string;
  readonly edgeToastOpacity: number;
}

export const CILANTRO_PALETTE: Readonly<Record<CilantroBakeState, CilantroPalette>> = {
  raw: {
    leaf: { deep: "#2e7f2a", mid: "#479f35", bright: "#67ba45" },
    outline: "#1c5420",
    veins: "#b8e688",
    veinsOpacity: 0.72,
    stem: "#88c452",
    stemOutline: "#2b6b28",
    contactShadow: "#1b3315",
    contactShadowOpacity: 0.22,
    sheen: "#e6f8c8",
    sheenOpacity: 0.34,
    edgeToast: "#666b22",
    edgeToastOpacity: 0,
  },
  warming: {
    leaf: { deep: "#297325", mid: "#3f912f", bright: "#5cae3d" },
    outline: "#184b1c",
    veins: "#a8db79",
    veinsOpacity: 0.65,
    stem: "#7bb549",
    stemOutline: "#255e22",
    contactShadow: "#192d14",
    contactShadowOpacity: 0.24,
    sheen: "#f2fce0",
    sheenOpacity: 0.44,
    edgeToast: "#666b22",
    edgeToastOpacity: 0,
  },
  roasted: {
    leaf: { deep: "#246421", mid: "#367d28", bright: "#4e9933" },
    outline: "#153f17",
    veins: "#95c96c",
    veinsOpacity: 0.56,
    stem: "#6ca03f",
    stemOutline: "#204f1e",
    contactShadow: "#182612",
    contactShadowOpacity: 0.26,
    sheen: "#f7fde8",
    sheenOpacity: 0.48,
    edgeToast: "#656820",
    edgeToastOpacity: 0.58,
  },
  charred: {
    leaf: { deep: "#273516", mid: "#36461d", bright: "#4a5a26" },
    outline: "#18220d",
    veins: "#7d8b52",
    veinsOpacity: 0.36,
    stem: "#56632d",
    stemOutline: "#222c12",
    contactShadow: "#13170d",
    contactShadowOpacity: 0.30,
    sheen: "#d8dec4",
    sheenOpacity: 0.20,
    edgeToast: "#3c2511",
    edgeToastOpacity: 0.86,
  },
};

/** Maps continuous `bakeHeat` (0 = raw, 1 = ideal target center, 2 = burnt) into discrete visual states for cilantro. */
export function cilantroBakeState(bakeHeat = 0): CilantroBakeState {
  if (bakeHeat < 0.25) return "raw";
  if (bakeHeat < 0.65) return "warming";
  if (bakeHeat < 1.35) return "roasted";
  return "charred";
}
