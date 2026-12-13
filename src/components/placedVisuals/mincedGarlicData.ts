/**
 * Pure layout and bake-palette data for the Topping Visuals 2.0 (Issue #824, Cycle 32 new-haven-apizza)
 * minced garlic (`MincedGarlic.tsx`).
 *
 * On a New Haven white clam pie the garlic is minced and scattered with the clams (Frank Pepe's and
 * MasterClass's recipes both call for minced cloves), not laid on as slices. So on this recipe the placed
 * garlic is a loose pinch of small irregular bits: ivory and slightly translucent raw, turning pale gold
 * and then toasted golden at the edges in the oven, browning only when over-baked.
 */
import { GARLIC_GLYPH_DIAMETER_RATIO, GARLIC_ROTATION_RANGE_DEGREES } from "./garlicSlicesData";

export type MincedGarlicBakeState = "raw" | "warming" | "toasted" | "charred";

/** Recipes whose garlic is minced (the New Haven white clam pie). Every other recipe keeps the shaved garlic slices. */
export const MINCED_GARLIC_RECIPE_IDS: ReadonlySet<string> = new Set(["new-haven-apizza"]);

export function usesMincedGarlic(recipeId?: string): boolean {
  return recipeId !== undefined && MINCED_GARLIC_RECIPE_IDS.has(recipeId);
}

/**
 * The placed box keeps the garlic's 23% of the dough diameter (PizzaStage and the reference views size
 * garlic by ingredient id): about 69 mm on a 30 cm pie, so one viewBox unit is about 1.1 mm. The bits
 * are 2.6-5.6 units long, i.e. about 3-6 mm -- coarsely minced garlic -- spread over a pinch about
 * 4.5 cm across.
 */
export const MINCED_GARLIC_GLYPH_DIAMETER_RATIO = GARLIC_GLYPH_DIAMETER_RATIO;
export const MINCED_GARLIC_ROTATION_RANGE_DEGREES = GARLIC_ROTATION_RANGE_DEGREES;

export const MINCED_GARLIC_BIT_COUNT = 22;
export const MINCED_GARLIC_SPREAD_RADIUS = 21;
export const MINCED_GARLIC_BIT_MIN = 2.6;
export const MINCED_GARLIC_BIT_MAX = 5.6;

export type MincedGarlicTone = "pale" | "mid" | "deep";

export interface MincedGarlicBit {
  readonly id: string;
  /** Closed polygon path in viewBox units. */
  readonly d: string;
  readonly cx: number;
  readonly cy: number;
  /** Longest extent of the bit, viewBox units. */
  readonly size: number;
  readonly tone: MincedGarlicTone;
}

/** mulberry32: a small deterministic PRNG returning [0, 1). */
function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round = (n: number): number => Math.round(n * 100) / 100;
const TONES: readonly MincedGarlicTone[] = ["pale", "mid", "deep"];

/** Builds the fixed pinch: an even, irregular spread (rejection of bits closer than their size), each bit a 5-6 sided nugget of its own size and turn. Deterministic. */
function buildBits(): MincedGarlicBit[] {
  const rand = prng(0x9a71c32);
  const bits: MincedGarlicBit[] = [];
  for (let attempt = 0; bits.length < MINCED_GARLIC_BIT_COUNT && attempt < 2000; attempt += 1) {
    const radius = MINCED_GARLIC_SPREAD_RADIUS * Math.sqrt(rand());
    const theta = rand() * Math.PI * 2;
    const cx = 32 + radius * Math.cos(theta);
    const cy = 32 + radius * Math.sin(theta) * 0.9;
    const size = MINCED_GARLIC_BIT_MIN + rand() * (MINCED_GARLIC_BIT_MAX - MINCED_GARLIC_BIT_MIN);
    if (bits.some((b) => Math.hypot(b.cx - cx, b.cy - cy) < (b.size + size) * 0.55 + 0.6)) continue;
    const sides = 5 + Math.floor(rand() * 2);
    const turn = rand() * Math.PI * 2;
    const elongation = 0.55 + rand() * 0.35;
    const points: string[] = [];
    for (let i = 0; i < sides; i += 1) {
      const a = turn + (i / sides) * Math.PI * 2 + (rand() - 0.5) * 0.5;
      const r = (size / 2) * (0.72 + rand() * 0.38);
      const lx = r * Math.cos(a);
      const ly = r * Math.sin(a) * elongation;
      points.push(`${round(cx + lx * Math.cos(turn) - ly * Math.sin(turn))} ${round(cy + lx * Math.sin(turn) + ly * Math.cos(turn))}`);
    }
    bits.push({ id: `g${bits.length + 1}`, d: `M ${points.join(" L ")} Z`, cx: round(cx), cy: round(cy), size: round(size), tone: TONES[Math.floor(rand() * 3)] });
  }
  return bits;
}

export const MINCED_GARLIC_BITS: readonly MincedGarlicBit[] = Object.freeze(buildBits());

export interface MincedGarlicPalette {
  readonly flesh: Readonly<Record<MincedGarlicTone, string>>;
  readonly fleshOpacity: number;
  readonly outline: string;
  readonly outlineOpacity: number;
  readonly highlight: string;
  readonly highlightOpacity: number;
  readonly shadow: string;
  readonly shadowOpacity: number;
}

export const MINCED_GARLIC_PALETTE: Record<MincedGarlicBakeState, MincedGarlicPalette> = {
  raw: {
    flesh: { pale: "#f6f0de", mid: "#efe6cc", deep: "#e7dcbc" },
    fleshOpacity: 0.9,
    outline: "#b9ab86",
    outlineOpacity: 0.75,
    highlight: "#ffffff",
    highlightOpacity: 0.7,
    shadow: "#3b2c18",
    shadowOpacity: 0.18,
  },
  warming: {
    flesh: { pale: "#f6ecd2", mid: "#f0dfb5", deep: "#e9d29c" },
    fleshOpacity: 0.95,
    outline: "#b89a5e",
    outlineOpacity: 0.75,
    highlight: "#fffaf0",
    highlightOpacity: 0.6,
    shadow: "#3b2c18",
    shadowOpacity: 0.2,
  },
  toasted: {
    flesh: { pale: "#f2dca6", mid: "#e8c47a", deep: "#d9a654" },
    fleshOpacity: 1,
    outline: "#a8772e",
    outlineOpacity: 0.85,
    highlight: "#fff4dc",
    highlightOpacity: 0.5,
    shadow: "#3b2c18",
    shadowOpacity: 0.22,
  },
  charred: {
    flesh: { pale: "#c9934d", mid: "#a8692c", deep: "#7c4519" },
    fleshOpacity: 1,
    outline: "#4f2c0e",
    outlineOpacity: 0.9,
    highlight: "#f2d2a0",
    highlightOpacity: 0.3,
    shadow: "#2a1c0f",
    shadowOpacity: 0.26,
  },
};

/** Maps continuous `bakeHeat` (0 = raw, 1 = ideal target center, 2 = burnt) into the four visual states (same thresholds as the garlic slices). */
export function mincedGarlicBakeState(bakeHeat = 0): MincedGarlicBakeState {
  if (bakeHeat < 0.25) return "raw";
  if (bakeHeat < 0.65) return "warming";
  if (bakeHeat < 1.35) return "toasted";
  return "charred";
}
