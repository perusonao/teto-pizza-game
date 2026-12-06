/**
 * Scoring 3.0 count axis (draft §2, O-14): per ingredient group, how close the placed count is to the target count, then the plain
 * mean over groups. Shortage and excess cost the same (no whole-pizza tax like Scoring 2.0's Q, which this axis replaces). The
 * "一致度" is Scoring 2.0's own `quantitySimilarity` formula (../referenceMatching.ts): 1 - |player - target| / (target + 1).
 * Cheese groups are ordinary groups here (12-06: cheese is judged inside count and layout). A piece of an ingredient that is not
 * one of the groups is not counted: an unrequested ingredient is the gate's job (O-13).
 */
import type { SafeTopping } from "../scoringV2/boundary";
import { safeUnit } from "../scoringV2/tolerance";
import type { CountAxisV3, CountGroupV3 } from "./types";

export interface CountTarget {
  ingredientId: string;
  targetCount: number;
}

export function countSimilarity(playerCount: number, targetCount: number): number {
  if (playerCount <= 0) return 0;
  return safeUnit(1 - Math.abs(playerCount - targetCount) / (targetCount + 1));
}

/** `targets` must be non-empty (the caller fails closed otherwise). */
export function scoreCountAxisV3(toppings: readonly SafeTopping[], targets: readonly CountTarget[]): CountAxisV3 {
  const groups: CountGroupV3[] = targets.map((t) => {
    const playerCount = toppings.filter((p) => p.ingredientId === t.ingredientId).length;
    return { ingredientId: t.ingredientId, targetCount: t.targetCount, playerCount, similarity: countSimilarity(playerCount, t.targetCount) };
  });
  const unit = groups.length === 0 ? 0 : groups.reduce((s, g) => s + g.similarity, 0) / groups.length;
  return { available: true, groups, unit: safeUnit(unit) };
}
