import type { ReferencePieceGroup } from "../data/referencePizza";
import type { PlacedTopping } from "../state/pizzaState";

export interface ReferenceMatch {
  playerIndex: number;
  referenceIndex: number;
  distance: number;
  similarity: number;
}

export interface PieceReferenceMetrics {
  ingredientId: string;
  targetCount: number;
  playerCount: number;
  quantitySimilarity: number;
  placementSimilarity: number | null;
  matches: readonly ReferenceMatch[];
}

/** Exported so other reviewed primitives (e.g. ./scoringV2) can reuse the exact same
 *  clamp/curve shape instead of redefining an equivalent one. */
export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function smoothstep(value: number): number {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

export function distanceSimilarity(distance: number, full: number, zero: number): number {
  if (
    !Number.isFinite(distance) ||
    !Number.isFinite(full) ||
    !Number.isFinite(zero) ||
    zero <= full ||
    distance >= zero
  ) {
    return 0;
  }
  if (distance <= full) return 1;
  return 1 - smoothstep((distance - full) / (zero - full));
}

function isFinitePoint(point: { x: number; y: number }): boolean {
  return Number.isFinite(point.x) && Number.isFinite(point.y);
}

/** Hungarian assignment for rows <= columns. Returns the selected column for each row. */
function minimumCostColumns(cost: readonly (readonly number[])[]): number[] {
  const rowCount = cost.length;
  if (rowCount === 0) return [];
  const columnCount = cost[0].length;
  const u = new Array<number>(rowCount + 1).fill(0);
  const v = new Array<number>(columnCount + 1).fill(0);
  const p = new Array<number>(columnCount + 1).fill(0);
  const way = new Array<number>(columnCount + 1).fill(0);

  for (let row = 1; row <= rowCount; row += 1) {
    p[0] = row;
    let column0 = 0;
    const minValue = new Array<number>(columnCount + 1).fill(Number.POSITIVE_INFINITY);
    const used = new Array<boolean>(columnCount + 1).fill(false);
    let aborted = false;
    do {
      used[column0] = true;
      const row0 = p[column0];
      let delta = Number.POSITIVE_INFINITY;
      let column1 = 0;
      for (let column = 1; column <= columnCount; column += 1) {
        if (used[column]) continue;
        const current = cost[row0 - 1][column - 1] - u[row0] - v[column];
        if (current < minValue[column]) {
          minValue[column] = current;
          way[column] = column0;
        }
        if (minValue[column] < delta) {
          delta = minValue[column];
          column1 = column;
        }
      }
      if (column1 === 0 || !Number.isFinite(delta)) {
        aborted = true;
        break;
      }
      for (let column = 0; column <= columnCount; column += 1) {
        if (used[column]) {
          u[p[column]] += delta;
          v[column] -= delta;
        } else {
          minValue[column] -= delta;
        }
      }
      column0 = column1;
    } while (p[column0] !== 0);

    if (aborted) continue;
    do {
      const column1 = way[column0];
      p[column0] = p[column1];
      column0 = column1;
    } while (column0 !== 0);
  }

  const result = new Array<number>(rowCount).fill(-1);
  for (let column = 1; column <= columnCount; column += 1) {
    if (p[column] > 0) result[p[column] - 1] = column - 1;
  }
  return result;
}

export function matchReferencePositions(
  player: readonly { x: number; y: number }[],
  reference: readonly { x: number; y: number }[],
  fullCreditRadius: number,
  zeroCreditRadius: number,
): ReferenceMatch[] {
  const validPlayer = player
    .map((point, index) => ({ point, index }))
    .filter(({ point }) => isFinitePoint(point));
  const validReference = reference
    .map((point, index) => ({ point, index }))
    .filter(({ point }) => isFinitePoint(point));
  if (validPlayer.length === 0 || validReference.length === 0) return [];
  const playerIsRows = validPlayer.length <= validReference.length;
  const rows = playerIsRows ? validPlayer : validReference;
  const columns = playerIsRows ? validReference : validPlayer;
  const costs = rows.map((row) =>
    columns.map((column) => Math.hypot(row.point.x - column.point.x, row.point.y - column.point.y)),
  );
  const assigned = minimumCostColumns(costs);
  const matches: ReferenceMatch[] = [];
  for (let rowIndex = 0; rowIndex < assigned.length; rowIndex += 1) {
    const columnIndex = assigned[rowIndex];
    if (columnIndex < 0) continue;
    const playerEntry = playerIsRows ? rows[rowIndex] : columns[columnIndex];
    const referenceEntry = playerIsRows ? columns[columnIndex] : rows[rowIndex];
    const distance = Math.hypot(
      playerEntry.point.x - referenceEntry.point.x,
      playerEntry.point.y - referenceEntry.point.y,
    );
    if (!Number.isFinite(distance)) continue;
    matches.push({
      playerIndex: playerEntry.index,
      referenceIndex: referenceEntry.index,
      distance,
      similarity: distanceSimilarity(distance, fullCreditRadius, zeroCreditRadius),
    });
  }
  return matches;
}

export function scorePieceGroup(
  toppings: readonly PlacedTopping[],
  group: ReferencePieceGroup,
): PieceReferenceMetrics {
  const player = toppings.filter((topping) => topping.ingredientId === group.ingredientId);
  const targetCount = group.positions.length;
  const playerCount = player.length;
  const quantitySimilarity =
    playerCount === 0
      ? 0
      : clamp01(1 - Math.abs(playerCount - targetCount) / (targetCount + 1));
  const matches = matchReferencePositions(
    player,
    group.positions,
    group.matching.fullCreditRadius,
    group.matching.zeroCreditRadius,
  );
  return {
    ingredientId: group.ingredientId,
    targetCount,
    playerCount,
    quantitySimilarity,
    placementSimilarity:
      matches.length === 0
        ? null
        : matches.reduce((sum, match) => sum + match.similarity, 0) / matches.length,
    matches,
  };
}

export function scorePieceGroups(
  toppings: readonly PlacedTopping[],
  groups: readonly ReferencePieceGroup[],
): PieceReferenceMetrics[] {
  return groups.map((group) => scorePieceGroup(toppings, group));
}
