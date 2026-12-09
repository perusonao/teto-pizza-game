/**
 * Scoring 3.0 finding 1 (a) (Issue #176, Owner decision 2026-12-06): a generated Reference's pieces are interleaved per ingredient
 * (`assignReferenceSlots`) for every total, no longer laid on the ring's consecutive slots in group order. Content-train tests
 * that pinned "the flat positions == `getReferenceSlots(n)` in order" now pin the two facts that order used to stand for:
 * the pieces occupy exactly the generator's slot set, and each group holds the slots the generator assigns it.
 *
 * Test-only; never imported by production code.
 */
import { assignReferenceSlots } from "../pizzaReferenceLayout";

type Point = { readonly x: number; readonly y: number };
type Group = { readonly ingredientId: string; readonly positions: readonly Point[] };

/** The positions `assignReferenceSlots` gives groups of the same ingredients and sizes, in the same group order. */
export function interleavedReferenceOf(groups: readonly Group[]): { x: number; y: number }[][] {
  return assignReferenceSlots(groups.map((g) => ({ ingredientId: g.ingredientId, count: g.positions.length }))).map((g) =>
    g.positions.map(({ x, y }) => ({ x, y })),
  );
}

/** `points` as plain `{ x, y }`, sorted, so two slot sets compare regardless of order. */
export function sortedSlots(points: readonly Point[]): { x: number; y: number }[] {
  return points.map(({ x, y }) => ({ x, y })).sort((a, b) => a.x - b.x || a.y - b.y);
}
