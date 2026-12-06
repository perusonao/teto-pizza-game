/**
 * Design §2.5 / §4.3 worked examples, pinned. P1-P5 give each axis a 0-1 "how well" and read the total under plan B (decided, O-1)
 * and, for the record, plan A -- the numbers the Owner decided on, so the design text and the code can never disagree.
 */
import { describe, expect, it } from "vitest";
import { combineAxesV3, type AxisUnits } from "./combine";
import { SCORING_V3_WEIGHT_PROFILES, type ScoringV3WeightProfile } from "./constants";

const B = SCORING_V3_WEIGHT_PROFILES.STANDARD;
const A: ScoringV3WeightProfile = { id: "STANDARD", dough: 20, sauce: 20, count: 20, layout: 20, bake: 20 };

const CASES: ReadonlyArray<{ name: string; units: AxisUnits; planB: number; planA: number; stars: number }> = [
  { name: "P1 上手", units: { dough: 1, sauce: 0.95, count: 1, layout: 0.9, bake: 1 }, planB: 96.75, planA: 97, stars: 5 },
  { name: "P2 ふつう", units: { dough: 0.7, sauce: 0.8, count: 1, layout: 0.75, bake: 0.85 }, planB: 82.5, planA: 82, stars: 4 },
  { name: "P3 生地だけ雑", units: { dough: 0.45, sauce: 0.95, count: 1, layout: 0.9, bake: 1 }, planB: 88.5, planA: 86, stars: 4 },
  { name: "P4 具材 1 グループが 2/3", units: { dough: 0.9, sauce: 0.85, count: 0.67, layout: 0.7, bake: 0.85 }, planB: 79.15, planA: 79.4, stars: 4 },
  { name: "P5 焼きが窓の端", units: { dough: 0.9, sauce: 0.9, count: 1, layout: 0.85, bake: 0.7 }, planB: 87, planA: 87, stars: 4 },
];

describe("Scoring 3.0 composition: design §2.5 P1-P5", () => {
  it("plan B (decided) is 15 / 25 / 20 / 20 / 20 and NO_SAUCE moves the sauce's 25 to count and layout half each (O-1 / O-4)", () => {
    expect(B).toMatchObject({ dough: 15, sauce: 25, count: 20, layout: 20, bake: 20 });
    expect(SCORING_V3_WEIGHT_PROFILES.NO_SAUCE).toMatchObject({ dough: 15, sauce: 0, count: 32.5, layout: 32.5, bake: 20 });
    for (const p of Object.values(SCORING_V3_WEIGHT_PROFILES)) {
      expect(p.dough + p.sauce + p.count + p.layout + p.bake).toBe(100);
    }
  });

  it.each(CASES)("$name: plan B $planB (★$stars), plan A $planA", ({ units, planB, planA, stars }) => {
    const b = combineAxesV3(units, B);
    expect(b.totalScore).toBeCloseTo(planB, 6);
    expect(b.stars).toBe(stars);
    expect(combineAxesV3(units, A).totalScore).toBeCloseTo(planA, 6);
  });

  it("§4.3: P2 (82.5) cut slightly unevenly (-2) is 80.5, a forgotten cut (-6) 76.5 -- both still ★4", () => {
    const p2 = CASES[1].units;
    expect(combineAxesV3(p2, B, 2)).toMatchObject({ baseScore: 82.5, totalScore: 80.5, stars: 4 });
    expect(combineAxesV3(p2, B, 6)).toMatchObject({ baseScore: 82.5, totalScore: 76.5, stars: 4 });
  });

  it("the deduction never takes the total below 0, and a non-finite deduction is ignored", () => {
    const zero: AxisUnits = { dough: 0, sauce: 0, count: 0.1, layout: 0, bake: 0 };
    expect(combineAxesV3(zero, B, 10).totalScore).toBe(0);
    expect(combineAxesV3(CASES[0].units, B, Number.NaN).totalScore).toBeCloseTo(96.75, 6);
  });

  it("★5 still needs a bake inside the window (capStarsForBake is unchanged, O-9)", () => {
    const all: AxisUnits = { dough: 1, sauce: 1, count: 1, layout: 1, bake: 1 };
    expect(combineAxesV3(all, B, 0, "perfect").stars).toBe(5);
    expect(combineAxesV3(all, B, 0, "raw").stars).toBe(4);
  });

  it("NO_SAUCE: at equal skill (sauce = count = layout) a no-sauce pizza lands on the same total as a sauce pizza", () => {
    for (const u of [0.3, 0.62, 0.9]) {
      const units: AxisUnits = { dough: 0.8, sauce: u, count: u, layout: u, bake: 0.85 };
      expect(combineAxesV3(units, SCORING_V3_WEIGHT_PROFILES.NO_SAUCE).totalScore).toBeCloseTo(combineAxesV3(units, B).totalScore, 9);
    }
  });
});
