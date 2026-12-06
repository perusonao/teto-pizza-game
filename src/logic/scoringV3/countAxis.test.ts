import { describe, expect, it } from "vitest";
import { countSimilarity, scoreCountAxisV3 } from "./countAxis";

const piece = (ingredientId: string, i = 0) => ({ ingredientId, x: 30 + i, y: 50 });
const many = (id: string, n: number) => Array.from({ length: n }, (_, i) => piece(id, i * 5));

describe("Scoring 3.0 count axis (draft §2, O-14)", () => {
  it("一致度 = 1 - |placed - target| / (target + 1); none placed = 0", () => {
    expect(countSimilarity(3, 3)).toBe(1);
    expect(countSimilarity(2, 3)).toBeCloseTo(0.75, 9);
    expect(countSimilarity(1, 2)).toBeCloseTo(2 / 3, 9);
    expect(countSimilarity(0, 2)).toBe(0);
  });

  it("shortage and excess cost the same (no whole-pizza tax)", () => {
    expect(countSimilarity(2, 3)).toBe(countSimilarity(4, 3));
  });

  it("the axis is the plain mean over groups, and cheese is an ordinary group (12-06)", () => {
    const axis = scoreCountAxisV3([...many("mozzarella", 2), ...many("basil", 1)], [
      { ingredientId: "mozzarella", targetCount: 2 },
      { ingredientId: "basil", targetCount: 2 },
    ]);
    expect(axis.groups[0].similarity).toBe(1);
    expect(axis.groups[1].similarity).toBeCloseTo(2 / 3, 9);
    expect(axis.unit).toBeCloseTo((1 + 2 / 3) / 2, 9);
  });

  it("an ingredient that is not one of the groups is not counted (O-13: the gate's job)", () => {
    const targets = [{ ingredientId: "mozzarella", targetCount: 2 }];
    expect(scoreCountAxisV3([...many("mozzarella", 2), piece("pineapple")], targets).unit).toBe(1);
  });
});
