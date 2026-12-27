import { describe, expect, it } from "vitest";
import { RECIPES } from "../data/recipes";
import { FREE_COOK_BAKE_TARGET } from "../data/freeCook";
import { BAKE_LEVEL5_LABEL, JUST_HALF_WIDTH_PT, classifyBake, classifyBake5, isNearMiss, justBand } from "./bake";

const T = { start: 48, end: 88 }; // centre 68; the Issue #469 worked example re-based to the 40pt window (plan A)

describe("classifyBake5 (Issue #469)", () => {
  it("labels the five levels in the spec order", () => {
    expect(BAKE_LEVEL5_LABEL).toEqual({
      raw: "生焼け",
      underdone: "惜しい（焼き不足）",
      just: "ジャスト",
      overdone: "惜しい（焼きすぎ）",
      burnt: "焦げ",
    });
  });

  it("pins the just half-width at 7pt", () => {
    expect(JUST_HALF_WIDTH_PT).toBe(7);
  });

  it("classifies the worked example, including every boundary", () => {
    expect(classifyBake5(0, T)).toBe("raw");
    expect(classifyBake5(47.99, T)).toBe("raw");
    expect(classifyBake5(48, T)).toBe("underdone"); // start is inside the window
    expect(classifyBake5(60.99, T)).toBe("underdone");
    expect(classifyBake5(61, T)).toBe("just"); // c-7 inclusive
    expect(classifyBake5(68, T)).toBe("just");
    expect(classifyBake5(75, T)).toBe("just"); // c+7 inclusive
    expect(classifyBake5(75.01, T)).toBe("overdone");
    expect(classifyBake5(88, T)).toBe("overdone"); // end is inside the window
    expect(classifyBake5(88.01, T)).toBe("burnt");
    expect(classifyBake5(100, T)).toBe("burnt");
  });

  it("fails closed to raw for non-finite input", () => {
    for (const v of [Number.NaN, Infinity, -Infinity]) expect(classifyBake5(v, T)).toBe("raw");
  });

  it("classifyBake also fails closed to raw for non-finite input (consistent with classifyBake5)", () => {
    for (const v of [Number.NaN, Infinity, -Infinity]) expect(classifyBake(v, T)).toBe("raw");
  });

  it("agrees with classifyBake for every recipe window (underdone/just/overdone <=> perfect)", () => {
    expect(RECIPES.length).toBeGreaterThan(0);
    for (const { bakeTarget: t } of RECIPES) {
      const c = (t.start + t.end) / 2;
      const samples = [
        -1, 0, t.start - 0.01, t.start, c - JUST_HALF_WIDTH_PT - 0.01, c - JUST_HALF_WIDTH_PT, c, c + JUST_HALF_WIDTH_PT,
        c + JUST_HALF_WIDTH_PT + 0.01, t.end, t.end + 0.01, 100,
      ];
      for (const v of samples) {
        const level = classifyBake5(v, t);
        const coarse = classifyBake(v, t);
        if (coarse === "perfect") expect(["underdone", "just", "overdone"]).toContain(level);
        else expect(level).toBe(coarse);
      }
      expect(classifyBake5(t.start, t)).toBe("underdone");
      expect(classifyBake5(c - JUST_HALF_WIDTH_PT, t)).toBe("just");
      expect(classifyBake5(c, t)).toBe("just");
      expect(classifyBake5(c + JUST_HALF_WIDTH_PT, t)).toBe("just");
      expect(classifyBake5(t.end, t)).toBe("overdone");
    }
  });

  it("depends only on the window centre, not its position (shifted windows classify identically)", () => {
    for (const offset of [0, 10, 20]) {
      const t = { start: 35 + offset, end: 75 + offset };
      expect(classifyBake5(t.start + 6, t)).toBe("underdone");
      expect(classifyBake5(t.start + 20, t)).toBe("just");
      expect(classifyBake5(t.start + 34, t)).toBe("overdone");
    }
  });
});

describe("justBand (Issue #481): the meter band is exactly the judged JUST range", () => {
  it("is centre +-7 for the worked example", () => {
    expect(justBand(T)).toEqual({ start: 61, end: 75 });
  });

  it("matches classifyBake5 at and just outside both ends for every recipe", () => {
    for (const r of RECIPES) {
      const b = justBand(r.bakeTarget);
      expect(classifyBake5(b.start, r.bakeTarget)).toBe("just");
      expect(classifyBake5(b.end, r.bakeTarget)).toBe("just");
      expect(classifyBake5(b.start - 0.01, r.bakeTarget)).toBe("underdone");
      expect(classifyBake5(b.end + 0.01, r.bakeTarget)).toBe("overdone");
      expect(b.end - b.start).toBe(2 * JUST_HALF_WIDTH_PT);
    }
  });

  it("isNearMiss is true only for underdone / overdone", () => {
    expect(["raw", "underdone", "just", "overdone", "burnt"].map((l) => isNearMiss(l as never))).toEqual([
      false, true, false, true, false,
    ]);
    expect(isNearMiss(null)).toBe(false);
  });
});

describe("the FREE Cooking generic window (#520): 48-88, centre 68", () => {
  it("uses the existing classifyBake5 boundaries on FREE_COOK_BAKE_TARGET", () => {
    expect(FREE_COOK_BAKE_TARGET).toEqual({ start: 48, end: 88 });
    const at = (v: number) => classifyBake5(v, FREE_COOK_BAKE_TARGET);
    expect([47.99, 48, 60.99, 61, 68, 75, 75.01, 88, 88.01].map(at)).toEqual([
      "raw", "underdone", "underdone", "just", "just", "just", "overdone", "overdone", "burnt",
    ]);
    expect(justBand(FREE_COOK_BAKE_TARGET)).toEqual({ start: 61, end: 75 });
  });
});
