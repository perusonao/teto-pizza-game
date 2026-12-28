import { describe, expect, it } from "vitest";
import { COMPLETE_SIZE } from "./dough2Params";
import { DOUGH2_TEXT, coverageWord, cornersWord, dough2StatusText, isDough2ReadoutComplete, roundnessWord, sizeBarFill, sizeWord, unitBarFill } from "./dough2Readout";
import { dough2ReadoutStore, dough2SessionCommitted, dough2SessionFor, resetDough2SessionForTests, takeOffDoughHint, type Dough2Readout } from "./dough2Session";

const base: Dough2Readout = { active: true, square: false, size: 0.5, roundness: 1, cornersReached: 0, cornerReach: 0, coverage: 0, holeCells: 0, offDoughHint: false, gathering: false, roundnessUp: false, holding: false };

describe("Dough Shaping 2.0 read-out (Q5, Q7)", () => {
  it("no word or status line carries a number (Q7, #474)", () => {
    const all = [
      ...Object.values(DOUGH2_TEXT),
      ...[0.3, 0.7, 0.95, 1.2].map(sizeWord),
      ...[0.3, 0.6, 0.8, 0.95].map(roundnessWord),
      ...[0, 4].map(cornersWord),
      ...[0.5, 0.9, 1].map(coverageWord),
    ];
    for (const text of all) {
      expect(text).not.toMatch(/[0-9０-９%％]/);
      // Carried over from the removed legacy copy test (Issue #474): no score wording either.
      expect(text).not.toMatch(/点|スコア|Pitz|★/);
    }
  });

  it("the status line: the off-dough hint first, then holes, then the stage of the dough", () => {
    expect(dough2StatusText({ ...base, offDoughHint: true }, false)).toBe(DOUGH2_TEXT.offDough);
    expect(dough2StatusText({ ...base, holeCells: 2 }, true)).toBe(DOUGH2_TEXT.gather);
    expect(dough2StatusText(base, false)).toBe(DOUGH2_TEXT.press);
    expect(dough2StatusText({ ...base, size: 0.8 }, false)).toBe(DOUGH2_TEXT.spread);
    expect(dough2StatusText({ ...base, size: 0.95 }, true)).toBe(DOUGH2_TEXT.ready);
    expect(dough2StatusText({ ...base, square: true, size: 0.9, cornersReached: 2 }, false)).toBe(DOUGH2_TEXT.squareCorners);
    expect(dough2StatusText({ ...base, square: true, size: 0.9, cornersReached: 4 }, true)).toBe(DOUGH2_TEXT.squareReady);
  });

  it("round 2: a gather says what it does, and that it worked (after the off-dough hint, before holes)", () => {
    expect(dough2StatusText({ ...base, size: 0.8, gathering: true }, false)).toBe(DOUGH2_TEXT.gathering);
    expect(dough2StatusText({ ...base, size: 0.8, gathering: true, roundnessUp: true }, false)).toBe(DOUGH2_TEXT.gatheredRounder);
    expect(dough2StatusText({ ...base, size: 0.8, roundnessUp: true, holeCells: 2 }, false)).toBe(DOUGH2_TEXT.gatheredRounder);
    expect(dough2StatusText({ ...base, offDoughHint: true, gathering: true }, false)).toBe(DOUGH2_TEXT.offDough);
  });

  it("round 3: a held press says it is working while the finger is down (after the off-dough hint)", () => {
    expect(dough2StatusText({ ...base, size: 0.9, holding: true }, true)).toBe(DOUGH2_TEXT.holding);
    expect(dough2StatusText({ ...base, offDoughHint: true, holding: true }, false)).toBe(DOUGH2_TEXT.offDough);
  });

  it("the ring turns done at the completion size (Q3) / with every corner and the pan covered", () => {
    expect(isDough2ReadoutComplete({ ...base, size: COMPLETE_SIZE })).toBe(true);
    expect(isDough2ReadoutComplete({ ...base, size: COMPLETE_SIZE - 0.01 })).toBe(false);
    expect(isDough2ReadoutComplete({ ...base, square: true, cornersReached: 4, coverage: 0.95 })).toBe(true);
    expect(isDough2ReadoutComplete({ ...base, square: true, cornersReached: 3, coverage: 1 })).toBe(false);
  });

  it("guards words, bar fills, status text, and completion against non-finite values", () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(sizeBarFill(bad)).toBe(0);
      expect(unitBarFill(bad)).toBe(0);
      expect(sizeWord(bad)).toBe(sizeWord(0));
      expect(roundnessWord(bad)).toBe(roundnessWord(0));
      expect(cornersWord(bad)).toBe(cornersWord(0));
      expect(coverageWord(bad)).toBe(coverageWord(0));
      expect(isDough2ReadoutComplete({ ...base, size: bad })).toBe(false);
      expect(isDough2ReadoutComplete({ ...base, square: true, cornersReached: bad, coverage: 1 })).toBe(false);
      expect(isDough2ReadoutComplete({ ...base, square: true, cornersReached: 4, coverage: bad })).toBe(false);
    }
    expect(dough2StatusText({ ...base, size: Number.NaN }, false)).toBe(DOUGH2_TEXT.press);
    expect(dough2StatusText({ ...base, holeCells: Number.POSITIVE_INFINITY }, false)).toBe(DOUGH2_TEXT.press);
    expect(dough2StatusText({ ...base, square: true, size: 0.9, cornersReached: Number.NaN }, false)).toBe(DOUGH2_TEXT.squareCorners);
  });
});

describe("Dough Shaping 2.0 session (Q2, Q10)", () => {
  it("keeps its dough while the committed shape is its own; any other shape (reset, new round, restore) starts a fresh ball", () => {
    resetDough2SessionForTests();
    const initial = { radii: [1] };
    const first = dough2SessionFor("round", initial);
    expect(first.reset).toBe(true);
    first.session.dough.xs[0] += 3;
    const mine = { radii: [2] };
    dough2SessionCommitted(mine);
    const again = dough2SessionFor("round", mine);
    expect(again.reset).toBe(false);
    expect(again.session.dough).toBe(first.session.dough);
    const afterReset = dough2SessionFor("round", { radii: [1] });
    expect(afterReset.reset).toBe(true);
    expect(afterReset.session.dough).not.toBe(first.session.dough);
    expect(dough2SessionFor("square", { radii: [1] }).reset).toBe(true);
  });

  it("Q5: the off-dough hint is taken once per dough", () => {
    resetDough2SessionForTests();
    dough2SessionFor("round", {});
    expect(takeOffDoughHint()).toBe(true);
    expect(takeOffDoughHint()).toBe(false);
    dough2SessionFor("round", {});
    expect(takeOffDoughHint()).toBe(true);
    dough2ReadoutStore.set({ active: true });
    expect(dough2ReadoutStore.get().active).toBe(true);
    resetDough2SessionForTests();
    expect(dough2ReadoutStore.get().active).toBe(false);
  });
});
