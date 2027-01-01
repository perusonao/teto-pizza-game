import { describe, expect, it } from "vitest";
import { createIdealDoughShape, type DoughShape } from "../doughShape";
import { DOUGH_CENTER } from "../pizzaCoordinates";
import { LAYOUT_OVERLAP_DISTANCE, LAYOUT_SINGLE_PIECE_DEFAULT } from "./constants";
import { cellEvenness, isCheeseIngredient, pairDistanceCredit, scoreLayoutAxisV3 } from "./layoutAxis";

const ROUND = createIdealDoughShape();
const polar = (ingredientId: string, deg: number, r: number) => ({
  ingredientId,
  x: DOUGH_CENTER + Math.cos((deg * Math.PI) / 180) * r,
  y: DOUGH_CENTER + Math.sin((deg * Math.PI) / 180) * r,
});
const groupUnit = (pieces: ReturnType<typeof polar>[], ids: string[], shape: DoughShape = ROUND) =>
  scoreLayoutAxisV3(pieces, ids, shape);

describe("Scoring 3.0 layout axis (draft §3, 11-26 approval 1, O-8)", () => {
  it("cell evenness: 1 for the best spread of n pieces, 0 for all in one cell", () => {
    expect(cellEvenness([1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0])).toBe(1);
    expect(cellEvenness([3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])).toBe(0);
    expect(cellEvenness(new Array(12).fill(1))).toBe(1);
  });

  it("6 pieces spread all round score high; 6 bunched on one side score low", () => {
    const even = [0, 60, 120, 180, 240, 300].map((d, i) => polar("salami", d + 30, i % 2 === 0 ? 20 : 38));
    const bunched = [0, 10, 20, 30, 40, 50].map((d) => polar("salami", d, 30));
    const a = groupUnit(even, ["salami"]).unit;
    const b = groupUnit(bunched, ["salami"]).unit;
    expect(a).toBeGreaterThan(0.95);
    expect(b).toBeLessThan(0.5);
  });

  it("two pieces: credit grows with the gap, full at half the diameter; overlapping = 0", () => {
    expect(pairDistanceCredit(polar("x", 0, 24), polar("x", 180, 24), ROUND)).toBe(1);
    expect(pairDistanceCredit(polar("x", 0, 20), polar("x", 0, 20 + LAYOUT_OVERLAP_DISTANCE / 2), ROUND)).toBe(0);
    const mid = pairDistanceCredit(polar("x", 0, 13.5), polar("x", 180, 13.5), ROUND);
    expect(mid).toBeCloseTo(0.5, 9);
  });

  it("one piece: the default 0.8, less the overflow penalty when it is off the dough", () => {
    expect(groupUnit([polar("egg", 0, 0)], ["egg"]).unit).toBeCloseTo(LAYOUT_SINGLE_PIECE_DEFAULT, 9);
    expect(groupUnit([polar("egg", 0, 52)], ["egg"]).unit).toBeCloseTo(LAYOUT_SINGLE_PIECE_DEFAULT - 0.5, 9);
  });

  it("groups are averaged by piece count", () => {
    const axis = groupUnit([polar("egg", 0, 0), polar("ham", 0, 24), polar("ham", 180, 24)], ["egg", "ham"]);
    expect(axis.unit).toBeCloseTo((1 * 0.8 + 2 * 1) / 3, 9);
  });

  it("O-8: a topping lying on a cheese is not penalised", () => {
    const pieces = [polar("mozzarella", 0, 24), polar("mozzarella", 180, 24), polar("basil", 0, 24), polar("basil", 180, 24)];
    const axis = groupUnit(pieces, ["mozzarella", "basil"]);
    expect(axis.groups.every((g) => g.overlappingPieces === 0)).toBe(true);
    expect(axis.unit).toBe(1);
  });

  it("O-8: a cheese on another cheese group's piece is penalised", () => {
    expect(isCheeseIngredient("mozzarella") && isCheeseIngredient("gorgonzola")).toBe(true);
    const pieces = [polar("mozzarella", 0, 24), polar("mozzarella", 180, 24), polar("gorgonzola", 0, 25), polar("gorgonzola", 180, 25)];
    const axis = groupUnit(pieces, ["mozzarella", "gorgonzola"]);
    expect(axis.groups.map((g) => g.overlappingPieces)).toEqual([2, 2]);
    expect(axis.unit).toBeCloseTo(0.5, 9);
  });

  it("a lopsided dough is judged on its own outline (only the dough axis pays for the outline)", () => {
    const wide: DoughShape = { radii: [56, 50, 40, 50, 56, 50, 40, 50] };
    const pieces = [polar("ham", 0, 50), polar("ham", 180, 50)];
    const axis = groupUnit(pieces, ["ham"], wide);
    expect(axis.groups[0].overflowingPieces).toBe(0);
    expect(axis.unit).toBe(1);
  });

  it("Issue #1447: pieces skewed to one half or one quadrant drop sharply even when occupying distinct cells", () => {
    // 6 pieces in 6 distinct cells on the right half only (left half completely empty)
    const rightHalf6 = [-75, -45, -15, 15, 45, 75].map((d, i) => polar("salami", d, i % 2 === 0 ? 20 : 38));
    expect(groupUnit(rightHalf6, ["salami"]).unit).toBeLessThan(0.5);

    // 3 pieces in 3 distinct cells in one quadrant (3/4 of pizza empty)
    const oneQuadrant3 = [10, 40, 80].map((d, i) => polar("basil", d, i === 1 ? 38 : 22));
    expect(groupUnit(oneQuadrant3, ["basil"]).unit).toBeLessThan(0.45);

    // 2 pieces both shoved to one side of the pizza
    const oneSidePair = [polar("ham", 0, 36), polar("ham", 70, 36)];
    expect(groupUnit(oneSidePair, ["ham"]).unit).toBeLessThan(0.5);
  });
});
