/**
 * Scoring 3.0 layout axis -- balance, never the Reference's own positions (draft §3, O-14; 11-26 approval 1).
 *
 * Per ingredient group, on the player's own dough (`doughShape`, so a lopsided dough is judged on its own outline -- the dough
 * axis alone pays for the outline):
 * - 3+ pieces (SECTORS): evenness over 6 sectors x inner / outer ring (equal-area split at radius / sqrt 2), normalised between the
 *   best and the worst possible spread of that many pieces, plus centering (how far the group's centroid sits from the centre).
 * - 2 pieces (PAIR): the gap between them vs the dough's diameter; overlapping = 0.
 * - 1 piece (SINGLE): evenness is not measured; LAYOUT_SINGLE_PIECE_DEFAULT (0.8) before penalties.
 * Every group then loses the overlap and the overflow (off-the-dough) penalties. Groups are averaged by piece count.
 *
 * O-8 (cheese): a cheese piece overlapping another cheese piece (any cheese group) is penalised; a topping lying on a cheese is not.
 * A non-cheese piece only counts overlaps inside its own group.
 */
import { getIngredient } from "../../data/ingredients";
import { doughShapeRadiusAtAngle, isInsideDoughShape, type DoughShape } from "../doughShape";
import { DOUGH_CENTER } from "../pizzaCoordinates";
import type { SafeTopping } from "../scoringV2/boundary";
import { safeUnit } from "../scoringV2/tolerance";
import {
  LAYOUT_CENTERING_WEIGHT,
  LAYOUT_CENTROID_ZERO_FRACTION,
  LAYOUT_EVENNESS_WEIGHT,
  LAYOUT_OVERFLOW_PENALTY,
  LAYOUT_OVERLAP_DISTANCE,
  LAYOUT_OVERLAP_PENALTY,
  LAYOUT_PAIR_FULL_FRACTION,
  LAYOUT_SECTORS,
  LAYOUT_SINGLE_PIECE_DEFAULT,
} from "./constants";
import type { LayoutAxisV3, LayoutGroupMethod, LayoutGroupV3 } from "./types";

const CELLS = LAYOUT_SECTORS * 2;

export function isCheeseIngredient(ingredientId: string): boolean {
  return getIngredient(ingredientId)?.category === "cheese";
}

function angleOf(p: SafeTopping): number {
  const a = Math.atan2(p.y - DOUGH_CENTER, p.x - DOUGH_CENTER);
  return a < 0 ? a + Math.PI * 2 : a;
}

function meanRadius(shape: DoughShape): number {
  return shape.radii.reduce((s, r) => s + r, 0) / shape.radii.length;
}

/** Which of the 12 cells (sector x ring) a piece falls in. The ring split is equal-area: radius-at-that-angle / sqrt 2. */
export function cellOf(p: SafeTopping, shape: DoughShape): number {
  const angle = angleOf(p);
  const sector = Math.min(LAYOUT_SECTORS - 1, Math.floor(angle / ((Math.PI * 2) / LAYOUT_SECTORS)));
  const r = Math.hypot(p.x - DOUGH_CENTER, p.y - DOUGH_CENTER);
  const outer = r > doughShapeRadiusAtAngle(shape, angle) / Math.SQRT2;
  return sector * 2 + (outer ? 1 : 0);
}

/** Sum of |count - n / CELLS| over the cells. */
function dispersion(counts: readonly number[], n: number): number {
  const expected = n / CELLS;
  return counts.reduce((s, c) => s + Math.abs(c - expected), 0);
}

/** 1 = as even as `n` pieces can be over the 12 cells, 0 = all in one cell. */
export function cellEvenness(counts: readonly number[]): number {
  const n = counts.reduce((s, c) => s + c, 0);
  if (n <= 1) return 1;
  const best = Array.from({ length: CELLS }, (_, i) => Math.floor(n / CELLS) + (i < n % CELLS ? 1 : 0));
  const worst = Array.from({ length: CELLS }, (_, i) => (i === 0 ? n : 0));
  const dMin = dispersion(best, n);
  const dMax = dispersion(worst, n);
  if (dMax <= dMin) return 1;
  return safeUnit(1 - (dispersion(counts, n) - dMin) / (dMax - dMin));
}

/** 1 at the centre, 0 when the centroid is LAYOUT_CENTROID_ZERO_FRACTION of the dough radius away. */
export function centering(pieces: readonly SafeTopping[], shape: DoughShape): number {
  if (pieces.length === 0) return 1;
  const cx = pieces.reduce((s, p) => s + p.x, 0) / pieces.length;
  const cy = pieces.reduce((s, p) => s + p.y, 0) / pieces.length;
  const offset = Math.hypot(cx - DOUGH_CENTER, cy - DOUGH_CENTER);
  return safeUnit(1 - offset / (LAYOUT_CENTROID_ZERO_FRACTION * meanRadius(shape)));
}

/**
 * Issue #1447: angular balance around the dough center (1 - mean resultant length).
 * 1 when pieces are evenly distributed around 360°, 0 when all pieces lie along the same ray.
 */
export function angularBalance(pieces: readonly SafeTopping[]): number {
  if (pieces.length <= 1) return 1;
  let sumCos = 0;
  let sumSin = 0;
  for (const p of pieces) {
    const dx = p.x - DOUGH_CENTER;
    const dy = p.y - DOUGH_CENTER;
    const r = Math.hypot(dx, dy);
    if (r < 1e-6) continue;
    sumCos += dx / r;
    sumSin += dy / r;
  }
  const resultant = Math.hypot(sumCos, sumSin) / pieces.length;
  return safeUnit(1 - resultant);
}

/** 0 when overlapping, 1 at LAYOUT_PAIR_FULL_FRACTION of the dough's diameter or more, linear between. */
export function pairDistanceCredit(a: SafeTopping, b: SafeTopping, shape: DoughShape): number {
  const d = Math.hypot(a.x - b.x, a.y - b.y);
  if (d < LAYOUT_OVERLAP_DISTANCE) return 0;
  const full = LAYOUT_PAIR_FULL_FRACTION * 2 * meanRadius(shape);
  if (full <= LAYOUT_OVERLAP_DISTANCE) return 1;
  return safeUnit((d - LAYOUT_OVERLAP_DISTANCE) / (full - LAYOUT_OVERLAP_DISTANCE));
}

function overlaps(a: SafeTopping, b: SafeTopping): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y) < LAYOUT_OVERLAP_DISTANCE;
}

/**
 * Issue #1447: smooth skew multiplier. Balanced placements (`balance >= 0.55`, including every
 * hand-authored Reference) incur no extra penalty (1.0); genuinely one-sided / skewed placements
 * (`balance < 0.55`) scale down linearly toward `floor`, preventing high cellEvenness or wide pair
 * gap on one side of the pizza from masking a lopsided layout.
 */
function skewGate(balance: number, floor: number): number {
  const threshold = 0.55;
  if (balance >= threshold) return 1;
  return floor + (1 - floor) * (balance / threshold);
}

function scoreGroup(
  ingredientId: string,
  pieces: readonly SafeTopping[],
  cheesePieces: readonly SafeTopping[],
  shape: DoughShape,
): LayoutGroupV3 {
  const isCheese = isCheeseIngredient(ingredientId);
  const n = pieces.length;
  // O-8: a cheese is checked against every cheese piece (its own group included); anything else against its own group.
  const others = isCheese ? cheesePieces : pieces;
  const overlappingPieces = pieces.filter((p) => others.some((o) => o !== p && overlaps(p, o))).length;
  const overflowingPieces = pieces.filter((p) => !isInsideDoughShape(shape, p.x, p.y)).length;

  let method: LayoutGroupMethod;
  let base: number;
  if (n === 0) {
    method = "NONE";
    base = 0;
  } else if (n === 1) {
    method = "SINGLE";
    base = LAYOUT_SINGLE_PIECE_DEFAULT;
  } else if (n === 2) {
    method = "PAIR";
    base = pairDistanceCredit(pieces[0], pieces[1], shape);
  } else {
    method = "SECTORS";
    const counts = new Array<number>(CELLS).fill(0);
    for (const p of pieces) counts[cellOf(p, shape)] += 1;
    const spreadBalance = 0.5 * centering(pieces, shape) + 0.5 * angularBalance(pieces);
    base = LAYOUT_EVENNESS_WEIGHT * cellEvenness(counts) + LAYOUT_CENTERING_WEIGHT * spreadBalance;
  }
  const unit =
    n === 0
      ? 0
      : safeUnit(base - LAYOUT_OVERLAP_PENALTY * (overlappingPieces / n) - LAYOUT_OVERFLOW_PENALTY * (overflowingPieces / n));
  return { ingredientId, isCheese, pieceCount: n, method, base: safeUnit(base), overlappingPieces, overflowingPieces, unit };
}

/** `groupIds` are the recipe's piece groups (must be non-empty; the caller fails closed otherwise). */
export function scoreLayoutAxisV3(toppings: readonly SafeTopping[], groupIds: readonly string[], shape: DoughShape): LayoutAxisV3 {
  const cheesePieces = toppings.filter((p) => isCheeseIngredient(p.ingredientId));
  const groups = groupIds.map((id) =>
    scoreGroup(
      id,
      toppings.filter((p) => p.ingredientId === id),
      cheesePieces,
      shape,
    ),
  );
  const pieces = groups.reduce((s, g) => s + g.pieceCount, 0);
  const rawUnit = pieces === 0 ? 0 : groups.reduce((s, g) => s + g.pieceCount * g.unit, 0) / pieces;
  const groupIdSet = new Set(groupIds);
  const scoredPieces = toppings.filter((p) => groupIdSet.has(p.ingredientId));
  const overallBalance =
    scoredPieces.length < 2
      ? 1
      : scoredPieces.length === 2
        ? centering(scoredPieces, shape)
        : 0.5 * centering(scoredPieces, shape) + 0.5 * angularBalance(scoredPieces);
  const unit = rawUnit * skewGate(overallBalance, 0.2);
  return { available: true, groups, unit: safeUnit(unit) };
}
