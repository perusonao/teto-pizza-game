/**
 * Geometry, rotation dispersion and bake-heat palette for the placed spicy salami (サラミピカンテ)
 * (Topping Visuals 2.0, Issue #824 Cycle 49 diavola-pizza; Fresh Audit row 67).
 *
 * Replaces the cherry emoji (🍒) that `spicy-salami` showed on the pizza and reference views.
 * On Pizza Diavola, Italian *salame piccante* (e.g. Salame Piccante Napoletano / Spianata
 * Calabrese) is served as generous thin, slightly oval rustic slices (~5.1–5.3 x 4.4–4.6 cm on a
 * 30 cm pizza) — wider and deeper spiced crimson than American cup-and-char pepperoni, distinguished
 * by coarse irregular pearly-cream lard cubes (`lardo`), visible crushed red Calabrian chili flakes
 * (`peperoncino`) with tiny pale-gold chili seeds, dark cracked peppercorn specks, and ruffled
 * natural-casing edges that curl gently and glisten with fiery orange-red chili oil (`olio piccante`)
 * in the oven. One placement is a shingled pair of two overlapping slices.
 *
 * Scaled via `SPICY_SALAMI_GLYPH_DIAMETER_RATIO` (30% of the dough diameter in PREPARE, BAKE,
 * RESULT and every reference view), dispersed over +/-180 degrees by `stablePieceRotation` with
 * `SPICY_SALAMI_ROTATION_RANGE_DEGREES`, and bake-heat responsive (`raw` -> `warming` -> `roasted`
 * -> `charred`, matching the other placed drawings).
 *
 * Pure data only -- no DOM, no React, no cooking-method imports.
 */

export type SpicySalamiBakeState = "raw" | "warming" | "roasted" | "charred";
export type SpicySalamiTone = "back" | "front";

export const SPICY_SALAMI_GLYPH_DIAMETER_RATIO = 0.3;
export const SPICY_SALAMI_ROTATION_RANGE_DEGREES = 180;

export function spicySalamiBakeState(bakeHeat = 0): SpicySalamiBakeState {
  if (bakeHeat >= 1.25) return "charred";
  if (bakeHeat >= 0.65) return "roasted";
  if (bakeHeat >= 0.25) return "warming";
  return "raw";
}

/** Slight heat shrinkage as the thin natural casing contracts and curls in the oven. */
export const SPICY_SALAMI_SHRINK: Readonly<Record<SpicySalamiBakeState, number>> = {
  raw: 1,
  warming: 0.98,
  roasted: 0.95,
  charred: 0.91,
};

const f = (n: number): string => (Math.round(n * 100) / 100).toString();

export interface SpicySalamiSlice {
  readonly id: "back" | "front";
  readonly tone: SpicySalamiTone;
  /** Centre in the 64x64 viewBox. */
  readonly cx: number;
  readonly cy: number;
  /** Semi-axes of the slightly oval rustic slice in viewBox units. */
  readonly rx: number;
  readonly ry: number;
  /** Local rotation in degrees so the shingled pair feels hand-laid. */
  readonly angle: number;
  /** Phase offset (radians) for organic casing ruffle so the two slices never look stamped. */
  readonly phase: number;
}

/** Back to front, a natural shingled pair of two thin Italian spicy salami slices. */
export const SPICY_SALAMI_SLICES: readonly SpicySalamiSlice[] = [
  { id: "back", tone: "back", cx: 39.5, cy: 22.5, rx: 18.0, ry: 15.4, angle: 24, phase: 1.3 },
  { id: "front", tone: "front", cx: 23.5, cy: 40.5, rx: 18.8, ry: 16.0, angle: -18, phase: 3.7 },
];

export interface SpicySalamiFatCube {
  /** Normalized coordinates inside the meat face (in [-1, 1], scaled by inner semi-axes). */
  readonly nx: number;
  readonly ny: number;
  readonly rx: number;
  readonly ry: number;
  readonly angle: number;
  readonly kind: "cream" | "paprika";
}

/** Coarse, irregular Italian salami lard chunks (`lardo`), visibly larger than pepperoni's fine dots. */
export const SPICY_SALAMI_FAT_CUBES: readonly SpicySalamiFatCube[] = [
  { nx: -0.52, ny: -0.34, rx: 2.35, ry: 1.45, angle: -24, kind: "cream" },
  { nx: 0.08, ny: -0.58, rx: 2.05, ry: 1.35, angle: 16, kind: "paprika" },
  { nx: 0.56, ny: -0.26, rx: 2.45, ry: 1.5, angle: 34, kind: "cream" },
  { nx: -0.62, ny: 0.22, rx: 1.95, ry: 1.35, angle: 12, kind: "paprika" },
  { nx: -0.14, ny: -0.06, rx: 2.55, ry: 1.55, angle: -32, kind: "cream" },
  { nx: 0.42, ny: 0.36, rx: 2.25, ry: 1.4, angle: -18, kind: "cream" },
  { nx: -0.24, ny: 0.54, rx: 2.15, ry: 1.35, angle: 26, kind: "paprika" },
  { nx: 0.22, ny: 0.08, rx: 1.7, ry: 1.15, angle: 48, kind: "paprika" },
  { nx: -0.36, ny: 0.28, rx: 1.55, ry: 1.1, angle: -8, kind: "cream" },
  { nx: 0.34, ny: -0.44, rx: 1.65, ry: 1.1, angle: 62, kind: "cream" },
  { nx: 0.02, ny: 0.42, rx: 1.5, ry: 1.05, angle: -42, kind: "cream" },
];

export interface SpicySalamiChiliFlake {
  readonly nx: number;
  readonly ny: number;
  readonly size: number;
  readonly angle: number;
  readonly bright: boolean;
}

/** Crushed Calabrian red chili flakes (`peperoncino`) embedded across the cured meat face. */
export const SPICY_SALAMI_CHILI_FLAKES: readonly SpicySalamiChiliFlake[] = [
  { nx: -0.3, ny: -0.5, size: 1.6, angle: 18, bright: true },
  { nx: 0.36, ny: -0.14, size: 1.75, angle: -28, bright: true },
  { nx: -0.5, ny: -0.02, size: 1.45, angle: 46, bright: false },
  { nx: 0.06, ny: 0.24, size: 1.65, angle: -14, bright: true },
  { nx: -0.12, ny: -0.34, size: 1.35, angle: 72, bright: false },
  { nx: 0.56, ny: 0.14, size: 1.5, angle: 34, bright: true },
  { nx: -0.42, ny: 0.44, size: 1.55, angle: -52, bright: false },
  { nx: 0.2, ny: 0.56, size: 1.4, angle: 22, bright: true },
];

export interface SpicySalamiSeed {
  readonly nx: number;
  readonly ny: number;
  readonly angle: number;
}

/** Tiny pale golden chili pepper seeds next to the crushed chili flakes. */
export const SPICY_SALAMI_CHILI_SEEDS: readonly SpicySalamiSeed[] = [
  { nx: -0.22, ny: -0.46, angle: 30 },
  { nx: 0.44, ny: -0.08, angle: -40 },
  { nx: 0.13, ny: 0.29, angle: 15 },
  { nx: -0.35, ny: 0.49, angle: -22 },
];

export interface SpicySalamiPeppercorn {
  readonly nx: number;
  readonly ny: number;
  readonly r: number;
}

/** Cracked dark black peppercorn specks for artisanal cured-salami depth. */
export const SPICY_SALAMI_PEPPERCORNS: readonly SpicySalamiPeppercorn[] = [
  { nx: -0.04, ny: -0.66, r: 0.9 },
  { nx: 0.64, ny: -0.04, r: 0.85 },
  { nx: -0.66, ny: -0.18, r: 0.8 },
  { nx: -0.02, ny: 0.64, r: 0.85 },
];

/** Organic wavy ruffle modulation along an oval perimeter. */
function ruffleOffset(theta: number, curlAmount: number, phase: number): number {
  return (
    curlAmount *
    (0.54 * Math.sin(theta * 5 + phase) +
      0.34 * Math.cos(theta * 3 - phase * 1.3) +
      0.22 * Math.sin(theta * 7 + phase * 0.8))
  );
}

function ovalPoint(rx: number, ry: number, theta: number, curlAmount: number, phase: number, scale = 1): [number, number] {
  const ripple = ruffleOffset(theta, curlAmount, phase);
  return [Math.cos(theta) * (rx * scale + ripple), Math.sin(theta) * (ry * scale + ripple)];
}

/** Smooth closed ruffled oval path in local space centered at (0, 0). */
export function ruffledOvalPath(rx: number, ry: number, curlAmount: number, phase: number, scale = 1, samples = 28): string {
  const pts: [number, number][] = [];
  for (let i = 0; i < samples; i += 1) {
    pts.push(ovalPoint(rx, ry, (i / samples) * Math.PI * 2, curlAmount, phase, scale));
  }
  const n = pts.length;
  const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(pts[n - 1], pts[0]);
  const segments = pts.map((p, i) => {
    const next = mid(p, pts[(i + 1) % n]);
    return `Q ${f(p[0])} ${f(p[1])} ${f(next[0])} ${f(next[1])}`;
  });
  return `M ${f(start[0])} ${f(start[1])} ${segments.join(" ")} Z`;
}

/** Open curved arc along the ruffled oval perimeter for rim catch-lights and scorched crests. */
export function ruffledOvalArcPath(
  rx: number,
  ry: number,
  curlAmount: number,
  phase: number,
  startDeg: number,
  endDeg: number,
  scale = 1,
  steps = 10,
): string {
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i += 1) {
    const deg = startDeg + ((endDeg - startDeg) * i) / steps;
    pts.push(ovalPoint(rx, ry, (deg * Math.PI) / 180, curlAmount, phase, scale));
  }
  return `M ${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join(" L ")}`;
}

/** Irregular jagged diamond/shard path for a crushed red chili flake at local origin. */
export function chiliFlakePath(size: number): string {
  const s = size;
  return `M ${f(-s)} ${f(-0.22 * s)} L ${f(-0.15 * s)} ${f(-0.78 * s)} L ${f(s)} ${f(-0.12 * s)} L ${f(0.45 * s)} ${f(0.76 * s)} L ${f(-0.62 * s)} ${f(0.58 * s)} Z`;
}

/** Sampled bounding box of a slice in the 64x64 viewBox after rotation, including max curl and rim stroke. */
export function spicySalamiSliceBounds(slice: SpicySalamiSlice, bakeState: SpicySalamiBakeState = "raw"): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
} {
  const palette = SPICY_SALAMI_PALETTE[bakeState];
  const shrink = SPICY_SALAMI_SHRINK[bakeState];
  const a = (slice.angle * Math.PI) / 180;
  const pad = palette.rimStrokeWidth / 2;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < 180; i += 1) {
    const [px, py] = ovalPoint(slice.rx * shrink, slice.ry * shrink, (2 * Math.PI * i) / 180, palette.curlAmount, slice.phase, 1);
    const x = slice.cx + px * Math.cos(a) - py * Math.sin(a);
    const y = slice.cy + px * Math.sin(a) + py * Math.cos(a);
    minX = Math.min(minX, x - pad);
    maxX = Math.max(maxX, x + pad);
    minY = Math.min(minY, y - pad);
    maxY = Math.max(maxY, y + pad);
  }
  return { minX, maxX, minY, maxY };
}

export interface SpicySalamiPalette {
  readonly rimOuter: Readonly<Record<SpicySalamiTone, string>>;
  readonly casingWall: Readonly<Record<SpicySalamiTone, string>>;
  readonly meat: Readonly<Record<SpicySalamiTone, string>>;
  readonly curlShadow: Readonly<Record<SpicySalamiTone, string>>;
  readonly fatCream: string;
  readonly fatPaprika: string;
  readonly chiliBright: string;
  readonly chiliDeep: string;
  readonly chiliSeed: string;
  readonly peppercorn: string;
  readonly rimHighlight: string;
  readonly charArc: string;
  readonly chiliOil: string;
  readonly chiliOilGlint: string;
  readonly contactShadow: string;
  readonly contactShadowOpacity: number;
  readonly curlAmount: number;
  readonly rimStrokeWidth: number;
  readonly curlShadowOpacity: number;
  readonly rimHighlightOpacity: number;
  readonly charOpacity: number;
  readonly oilOpacity: number;
}

/**
 * Deeper spiced crimson-ruby palette than `PepperoniSlices` (`#c63324`) and tomato sauce (`#c73b2e`),
 * so slices pop crisply over both red tomato sauce and white melted mozzarella, while keeping rich
 * Calabrian chili-oil vibrancy under PizzaStage's oven roast filter.
 */
export const SPICY_SALAMI_PALETTE: Readonly<Record<SpicySalamiBakeState, SpicySalamiPalette>> = {
  raw: {
    rimOuter: { front: "#54110c", back: "#470e0a" },
    casingWall: { front: "#781811", back: "#67140e" },
    meat: { front: "#a12018", back: "#8e1b14" },
    curlShadow: { front: "#791610", back: "#6a120d" },
    fatCream: "#f8e4d0",
    fatPaprika: "#efbe9b",
    chiliBright: "#f23c16",
    chiliDeep: "#c4220a",
    chiliSeed: "#f8d47b",
    peppercorn: "#2b0d09",
    rimHighlight: "#de6840",
    charArc: "#3e0a06",
    chiliOil: "#f25f24",
    chiliOilGlint: "#ffdfc0",
    contactShadow: "#280805",
    contactShadowOpacity: 0.3,
    curlAmount: 0.42,
    rimStrokeWidth: 1.25,
    curlShadowOpacity: 0.22,
    rimHighlightOpacity: 0.34,
    charOpacity: 0,
    oilOpacity: 0.14,
  },
  warming: {
    rimOuter: { front: "#460d08", back: "#3b0b07" },
    casingWall: { front: "#6b150e", back: "#5b110c" },
    meat: { front: "#991d15", back: "#871911" },
    curlShadow: { front: "#6e130d", back: "#5f100b" },
    fatCream: "#f4d9be",
    fatPaprika: "#e9b088",
    chiliBright: "#f03812",
    chiliDeep: "#b81e09",
    chiliSeed: "#f4ca6c",
    peppercorn: "#240a07",
    rimHighlight: "#e67242",
    charArc: "#330805",
    chiliOil: "#f56822",
    chiliOilGlint: "#ffe2c2",
    contactShadow: "#240704",
    contactShadowOpacity: 0.33,
    curlAmount: 0.72,
    rimStrokeWidth: 1.45,
    curlShadowOpacity: 0.42,
    rimHighlightOpacity: 0.56,
    charOpacity: 0.38,
    oilOpacity: 0.38,
  },
  // Rich spiced crimson-mahogany with fiery chili-oil sheen & crisp dark curled crests at JUST bake.
  roasted: {
    rimOuter: { front: "#360906", back: "#2c0705" },
    casingWall: { front: "#5d110b", back: "#4e0e09" },
    meat: { front: "#8e1912", back: "#7c150f" },
    curlShadow: { front: "#60100a", back: "#520d08" },
    fatCream: "#efc9a2",
    fatPaprika: "#e29f72",
    chiliBright: "#e8340f",
    chiliDeep: "#a61a07",
    chiliSeed: "#edc05c",
    peppercorn: "#1e0705",
    rimHighlight: "#ee7d46",
    charArc: "#250503",
    chiliOil: "#f77225",
    chiliOilGlint: "#ffe8cc",
    contactShadow: "#1e0503",
    contactShadowOpacity: 0.36,
    curlAmount: 1.02,
    rimStrokeWidth: 1.65,
    curlShadowOpacity: 0.58,
    rimHighlightOpacity: 0.78,
    charOpacity: 0.74,
    oilOpacity: 0.64,
  },
  charred: {
    rimOuter: { front: "#210503", back: "#190402" },
    casingWall: { front: "#420b07", back: "#360906" },
    meat: { front: "#6f130d", back: "#5e100b" },
    curlShadow: { front: "#470a06", back: "#3b0805" },
    fatCream: "#d8aa80",
    fatPaprika: "#c28258",
    chiliBright: "#b8240a",
    chiliDeep: "#7a1105",
    chiliSeed: "#cfa14b",
    peppercorn: "#140403",
    rimHighlight: "#c85830",
    charArc: "#150302",
    chiliOil: "#d45c1e",
    chiliOilGlint: "#ebc49e",
    contactShadow: "#140302",
    contactShadowOpacity: 0.4,
    curlAmount: 1.12,
    rimStrokeWidth: 1.85,
    curlShadowOpacity: 0.7,
    rimHighlightOpacity: 0.44,
    charOpacity: 0.9,
    oilOpacity: 0.36,
  },
};
