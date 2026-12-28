import { describe, expect, it } from "vitest";
import { MARGHERITA_REFERENCE } from "../data/referencePizza";
import type { PlacedTopping } from "../state/pizzaState";
import { clamp01, distanceSimilarity, matchReferencePositions, scorePieceGroup, smoothstep } from "./referenceMatching";

const mozzarella = MARGHERITA_REFERENCE.pieceGroups[0];

function pieces(points: readonly { x: number; y: number }[]): PlacedTopping[] {
  return points.map((point, index) => ({ id: `piece-${index}`, ingredientId: "mozzarella", ...point }));
}

describe("permutation-invariant reference matching", () => {
  it("gives exact target placement full credit independent of order and ids", () => {
    const exact = scorePieceGroup(pieces(mozzarella.positions), mozzarella);
    const reversed = scorePieceGroup(pieces([...mozzarella.positions].reverse()), mozzarella);
    expect(exact.quantitySimilarity).toBe(1);
    expect(exact.placementSimilarity).toBe(1);
    expect(reversed.placementSimilarity).toBe(exact.placementSimilarity);
  });

  it("finds the natural minimum-distance assignment", () => {
    const matches = matchReferencePositions(
      [{ x: 80, y: 50 }, { x: 20, y: 50 }],
      [{ x: 18, y: 50 }, { x: 82, y: 50 }],
      8,
      22,
    );
    expect(matches.map((match) => match.distance)).toEqual([2, 2]);
  });

  it("keeps placement separate from missing and extra count penalties", () => {
    const missing = scorePieceGroup(pieces(mozzarella.positions.slice(0, 2)), mozzarella);
    const extra = scorePieceGroup(
      pieces([...mozzarella.positions, { x: 5, y: 5 }]),
      mozzarella,
    );
    expect(missing.quantitySimilarity).toBe(0.75);
    expect(extra.quantitySimilarity).toBe(0.75);
    expect(missing.placementSimilarity).toBe(1);
    expect(extra.placementSimilarity).toBe(1);
  });

  it("returns not-evaluated placement for no pieces", () => {
    const empty = scorePieceGroup([], mozzarella);
    expect(empty.quantitySimilarity).toBe(0);
    expect(empty.placementSimilarity).toBeNull();
  });

  it("handles duplicate positions and ties deterministically", () => {
    const first = matchReferencePositions(
      [{ x: 50, y: 50 }, { x: 50, y: 50 }],
      [{ x: 50, y: 50 }, { x: 50, y: 50 }],
      8,
      22,
    );
    expect(first).toEqual(matchReferencePositions(
      [{ x: 50, y: 50 }, { x: 50, y: 50 }],
      [{ x: 50, y: 50 }, { x: 50, y: 50 }],
      8,
      22,
    ));
    expect(first.every((match) => match.similarity === 1)).toBe(true);
  });

  it("uses a forgiving plateau and continuous falloff", () => {
    expect(distanceSimilarity(8, 8, 22)).toBe(1);
    expect(distanceSimilarity(14, 8, 22)).toBeGreaterThan(0);
    expect(distanceSimilarity(14, 8, 22)).toBeLessThan(1);
    expect(distanceSimilarity(22, 8, 22)).toBe(0);
  });

  it("guards clamp01, smoothstep, and distanceSimilarity against non-finite and inverted bounds", () => {
    expect(clamp01(Number.NaN)).toBe(0);
    expect(clamp01(Number.POSITIVE_INFINITY)).toBe(0);
    expect(clamp01(Number.NEGATIVE_INFINITY)).toBe(0);
    expect(smoothstep(Number.NaN)).toBe(0);

    expect(distanceSimilarity(5, Number.NaN, 22)).toBe(0);
    expect(distanceSimilarity(5, 8, Number.NaN)).toBe(0);
    expect(distanceSimilarity(5, Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY)).toBe(0);
    expect(distanceSimilarity(5, 20, 10)).toBe(0);
    expect(distanceSimilarity(5, 10, 10)).toBe(0);
  });

  it("ignores non-finite coordinates without hanging and preserves original indices", () => {
    expect(
      matchReferencePositions([{ x: Number.NaN, y: 50 }], [{ x: 50, y: 50 }], 8, 22),
    ).toEqual([]);
    expect(
      matchReferencePositions([{ x: Number.POSITIVE_INFINITY, y: 50 }], [{ x: 50, y: 50 }], 8, 22),
    ).toEqual([]);

    const mixed = matchReferencePositions(
      [{ x: Number.NaN, y: 50 }, { x: 80, y: 50 }],
      [{ x: Number.POSITIVE_INFINITY, y: 50 }, { x: 82, y: 50 }],
      8,
      22,
    );
    expect(mixed).toHaveLength(1);
    expect(mixed[0].playerIndex).toBe(1);
    expect(mixed[0].referenceIndex).toBe(1);
    expect(mixed[0].distance).toBe(2);
    expect(mixed[0].similarity).toBe(1);
  });

  it("does not hang when coordinate differences overflow hypot to Infinity", () => {
    const overflow = matchReferencePositions(
      [{ x: 1e308, y: 0 }],
      [{ x: -1e308, y: 0 }],
      8,
      22,
    );
    expect(overflow).toEqual([]);
  });
});
