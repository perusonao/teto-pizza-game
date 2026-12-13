/**
 * Pure layout and bake-palette data for the Topping Visuals 2.0 (Issue #824, Cycle 28 pesto-gamberi)
 * placed shrimp (`ShrimpPlaced.tsx`).
 *
 * Shrimp on a pesto-gamberi pizza are peeled, deveined, tail-on shrimp that curl into a loose "C" in
 * the oven: a plump rounded head end where the shell was pulled off, five or six segments tapering
 * to a red fan tail, a coral-red back (the dorsal side) fading to a pearly white belly on the inside
 * of the curl. Raw they are translucent grey-pink; baked they turn opaque white with vivid coral
 * stripes, glossy with oil and pesto.
 */

export type ShrimpBakeState = "raw" | "warmed" | "cooked" | "charred";

/**
 * Target placed glyph box width as a fraction of the pizza dough diameter.
 * One curled shrimp spans ~37/64 of the viewBox, i.e. ~17% of the dough -- about 5 cm on a 30 cm
 * pizza, the size of a large (16/20-count) peeled shrimp curled on the pie, and close to the 29%
 * fresh-tomato slice pair it shares the pizza with. Two shrimp per piece keep three pieces from
 * reading as a sparse sprinkle.
 */
export const SHRIMP_GLYPH_DIAMETER_RATIO = 0.3;

/** Rotation dispersion so the three pieces never look like the same stamp. */
export const SHRIMP_ROTATION_RANGE_DEGREES = 180;

/** Segment boundaries along the body (0 = head end, 1 = tail joint). */
export const SHRIMP_SEGMENT_STOPS: readonly number[] = [0.17, 0.33, 0.48, 0.62, 0.75, 0.87];

export interface ShrimpGeometry {
  /** Whole body outline (head cap, dorsal edge, tail joint, belly edge). */
  readonly bodyD: string;
  /** Coral-red dorsal band: the outer half of the body. */
  readonly backD: string;
  /** Pale cut face where the head was pulled off (an ellipse, `angle` in degrees). */
  readonly cutFace: { readonly cx: number; readonly cy: number; readonly rx: number; readonly ry: number; readonly angle: number };
  /** Segment seams across the body, head to tail. */
  readonly seamDs: readonly string[];
  /** Fan tail (two lobes and a centre telson) at the tail joint. */
  readonly tailD: string;
  /** Darker tail tips. */
  readonly tailTipD: string;
  /** Wet highlight along the back. */
  readonly glossD: string;
  /** The deveining cut down the back. */
  readonly veinD: string;
}

interface CurlSpec {
  /** Radius of the body's centre line. */
  readonly radius: number;
  /** Start / end angle of the centre line in degrees (SVG: y down, clockwise positive). */
  readonly fromDeg: number;
  readonly toDeg: number;
  /** Body width at the head end and at the tail joint. */
  readonly headWidth: number;
  readonly tailWidth: number;
}

/** One curl, drawn around (0, 0); placements translate / rotate it. Head at the top-left, tail curling in at the bottom. */
export const SHRIMP_CURL: CurlSpec = { radius: 11.4, fromDeg: 182, toDeg: 392, headWidth: 12, tailWidth: 4.4 };

const r1 = (n: number) => Number(n.toFixed(1));
const pt = (x: number, y: number) => `${r1(x)} ${r1(y)}`;

interface Frame {
  readonly cx: number;
  readonly cy: number;
  /** Outward unit normal (towards the back / dorsal side). */
  readonly nx: number;
  readonly ny: number;
  /** Unit tangent pointing from head towards tail. */
  readonly tx: number;
  readonly ty: number;
  readonly width: number;
}

function frameAt(spec: CurlSpec, t: number): Frame {
  const deg = spec.fromDeg + (spec.toDeg - spec.fromDeg) * t;
  const a = (deg * Math.PI) / 180;
  const nx = Math.cos(a);
  const ny = Math.sin(a);
  const dir = spec.toDeg > spec.fromDeg ? 1 : -1;
  // The curl tightens a little towards the tail, as a baked shrimp does.
  const radius = spec.radius * (1 - 0.22 * t * t);
  // Plump through the first third, then tapering to the tail joint.
  const width = spec.tailWidth + (spec.headWidth - spec.tailWidth) * (1 - t ** 2.1);
  return { cx: radius * nx, cy: radius * ny, nx, ny, tx: -ny * dir, ty: nx * dir, width };
}

/** Point offset from the centre line: `side` 1 = dorsal edge, -1 = belly edge, 0 = centre line. The back bulges a little more than the belly. */
function edge(f: Frame, side: number): [number, number] {
  const k = side >= 0 ? 0.54 * side : 0.46 * side;
  return [f.cx + f.nx * f.width * k, f.cy + f.ny * f.width * k];
}

function rotate([x, y]: [number, number], deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
}

function along([x, y]: [number, number], [dx, dy]: [number, number], len: number): [number, number] {
  return [x + dx * len, y + dy * len];
}

/** A leaf-shaped lobe from `base` along unit `dir`. */
function leaf(base: [number, number], dir: [number, number], length: number, halfWidth: number): string {
  const [dx, dy] = dir;
  const [nx, ny] = [-dy, dx];
  const [tx, ty] = along(base, dir, length);
  const [mx, my] = along(base, dir, length * 0.55);
  return (
    `M ${pt(...base)} Q ${pt(mx + nx * halfWidth * 1.35, my + ny * halfWidth * 1.35)} ${pt(tx, ty)} ` +
    `Q ${pt(mx - nx * halfWidth * 1.35, my - ny * halfWidth * 1.35)} ${pt(...base)} Z`
  );
}

const SAMPLES = 28;

export function buildShrimpGeometry(spec: CurlSpec = SHRIMP_CURL): ShrimpGeometry {
  const frames = Array.from({ length: SAMPLES + 1 }, (_, i) => frameAt(spec, i / SAMPLES));
  const back = frames.map((f) => edge(f, 1));
  const belly = frames.map((f) => edge(f, -1));
  // The coral back covers the whole head segment, then settles to the outer half of the body.
  const mid = frames.map((f, i) => {
    const k = Math.min(1, i / SAMPLES / 0.16);
    const ease = k * k * (3 - 2 * k);
    return edge(f, -0.92 + (0.08 + 0.92) * ease);
  });
  const head = frames[0];
  const capRadius = r1(head.width / 2);

  const bodyD =
    `M ${pt(...back[0])} ` +
    back.slice(1).map((p) => `L ${pt(...p)}`).join(" ") +
    ` L ${pt(...belly[SAMPLES])} ` +
    belly.slice(0, SAMPLES).reverse().map((p) => `L ${pt(...p)}`).join(" ") +
    ` A ${capRadius} ${capRadius} 0 0 1 ${pt(...back[0])} Z`;

  // The dorsal colour wraps over the whole rounded head end; a pale cut face sits on its tip.
  const backD =
    `M ${pt(...belly[0])} A ${capRadius} ${capRadius} 0 0 1 ${pt(...back[0])} ` +
    back.slice(1).map((p) => `L ${pt(...p)}`).join(" ") +
    " " +
    mid.slice().reverse().map((p) => `L ${pt(...p)}`).join(" ") +
    " Z";
  const faceX = head.cx + head.nx * head.width * 0.04 - head.tx * head.width * 0.3;
  const faceY = head.cy + head.ny * head.width * 0.04 - head.ty * head.width * 0.3;
  const cutFace = { cx: r1(faceX), cy: r1(faceY), rx: r1(head.width * 0.2), ry: r1(head.width * 0.34), angle: r1((Math.atan2(head.ty, head.tx) * 180) / Math.PI) };

  const seamDs = SHRIMP_SEGMENT_STOPS.map((t) => {
    const f = frameAt(spec, t);
    const [ox, oy] = edge(f, 1.02);
    const [ix, iy] = edge(f, -0.9);
    // Bowed towards the tail, like the overlapping shell plates the segments grew under.
    const bow = f.width * 0.32;
    const [mx, my] = edge(f, 0.1);
    return `M ${pt(ox, oy)} Q ${pt(mx + f.tx * bow, my + f.ty * bow)} ${pt(ix, iy)}`;
  });

  const tail = frames[SAMPLES];
  // Fan tail: two uropod lobes splaying out from the tail joint, with the narrow telson between them.
  const joint: [number, number] = [tail.cx + tail.tx * 0.6, tail.cy + tail.ty * 0.6];
  const lobes = [
    leaf(joint, rotate([tail.tx, tail.ty], 30), 8.2, 2.6),
    leaf(joint, rotate([tail.tx, tail.ty], -30), 8.2, 2.6),
    leaf(joint, [tail.tx, tail.ty], 7, 1.4),
  ];
  const tips = [
    leaf(along(joint, rotate([tail.tx, tail.ty], 30), 4.8), rotate([tail.tx, tail.ty], 30), 3.4, 1.5),
    leaf(along(joint, rotate([tail.tx, tail.ty], -30), 4.8), rotate([tail.tx, tail.ty], -30), 3.4, 1.5),
  ];
  const tailD = lobes.join(" ");
  const tailTipD = tips.join(" ");

  const gloss = frames.filter((_, i) => i >= 2 && i <= Math.round(SAMPLES * 0.55)).map((f) => edge(f, 0.74));
  const glossD = `M ${pt(...gloss[0])} ` + gloss.slice(1).map((p) => `L ${pt(...p)}`).join(" ");
  const vein = frames.filter((_, i) => i >= 1 && i <= Math.round(SAMPLES * 0.8)).map((f) => edge(f, 0.5));
  const veinD = `M ${pt(...vein[0])} ` + vein.slice(1).map((p) => `L ${pt(...p)}`).join(" ");

  return { bodyD, backD, cutFace, seamDs, tailD, tailTipD, glossD, veinD };
}

export const SHRIMP_GEOMETRY: ShrimpGeometry = buildShrimpGeometry();

export interface ShrimpPlacement {
  readonly id: string;
  readonly cx: number;
  readonly cy: number;
  readonly angle: number;
  readonly scale: number;
}

/**
 * Two shrimp per piece, nested head-to-tail and a little apart, so a piece reads as "a couple of
 * shrimp" rather than one stamp. Drawn back to front.
 */
export const SHRIMP_PLACEMENTS: readonly ShrimpPlacement[] = [
  { id: "s1", cx: 22, cy: 22, angle: -10, scale: 0.94 },
  { id: "s2", cx: 42, cy: 42, angle: 200, scale: 1.0 },
];

/** Extent of one curl around its own origin, before placement scale (body and tail), used to keep the art inside the viewBox. */
export const SHRIMP_CURL_REACH = 19;

export interface ShrimpPalette {
  readonly flesh: string;
  readonly fleshOutline: string;
  readonly back: string;
  readonly backOpacity: number;
  readonly seam: string;
  readonly seamOpacity: number;
  readonly tail: string;
  readonly tailTip: string;
  readonly gloss: string;
  readonly glossOpacity: number;
  readonly vein: string;
  readonly veinOpacity: number;
  readonly shadow: string;
  readonly shadowOpacity: number;
  /** Darkened singe on the back once over-baked (0 = none). */
  readonly singeOpacity: number;
  /** Baked shrimp shrink a little as they firm up. */
  readonly shrink: number;
}

export const SHRIMP_PALETTE: Record<ShrimpBakeState, ShrimpPalette> = {
  raw: {
    flesh: "#e9d3cf",
    fleshOutline: "#a98a88",
    back: "#d9a8a4",
    backOpacity: 0.9,
    seam: "#9c7a7a",
    seamOpacity: 0.55,
    tail: "#c98b84",
    tailTip: "#8e5a57",
    gloss: "#ffffff",
    glossOpacity: 0.7,
    vein: "#8e6f70",
    veinOpacity: 0.35,
    shadow: "#2d2014",
    shadowOpacity: 0.28,
    singeOpacity: 0,
    shrink: 1,
  },
  warmed: {
    flesh: "#f6e1d8",
    fleshOutline: "#c07a62",
    back: "#f0a083",
    backOpacity: 0.95,
    seam: "#c0634a",
    seamOpacity: 0.6,
    tail: "#ec7a55",
    tailTip: "#b2432a",
    gloss: "#ffffff",
    glossOpacity: 0.72,
    vein: "#b0644f",
    veinOpacity: 0.35,
    shadow: "#2d2014",
    shadowOpacity: 0.3,
    singeOpacity: 0,
    shrink: 0.98,
  },
  cooked: {
    flesh: "#fff3ea",
    fleshOutline: "#c9603d",
    back: "#f27a4e",
    backOpacity: 1,
    seam: "#c4452a",
    seamOpacity: 0.7,
    tail: "#ea5530",
    tailTip: "#b02f17",
    gloss: "#ffffff",
    glossOpacity: 0.8,
    vein: "#b8452c",
    veinOpacity: 0.3,
    shadow: "#2d2014",
    shadowOpacity: 0.32,
    singeOpacity: 0,
    shrink: 0.96,
  },
  charred: {
    flesh: "#efd9c4",
    fleshOutline: "#8d3a1e",
    back: "#c8552e",
    backOpacity: 1,
    seam: "#7c2a14",
    seamOpacity: 0.75,
    tail: "#a63a1c",
    tailTip: "#4f1708",
    gloss: "#fff3e0",
    glossOpacity: 0.45,
    vein: "#6e2410",
    veinOpacity: 0.35,
    shadow: "#2d2014",
    shadowOpacity: 0.36,
    singeOpacity: 0.45,
    shrink: 0.94,
  },
};

/** Maps continuous `bakeHeat` (0 = raw, 1 = ideal target center, 2 = burnt) into discrete visual states for shrimp. */
export function shrimpBakeState(bakeHeat = 0): ShrimpBakeState {
  if (bakeHeat < 0.25) return "raw";
  if (bakeHeat < 0.65) return "warmed";
  if (bakeHeat < 1.35) return "cooked";
  return "charred";
}
