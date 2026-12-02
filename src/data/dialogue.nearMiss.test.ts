import { describe, expect, it } from "vitest";
import { RECIPES } from "./recipes";
import { buildBlueResultLine, buildTetoResultLine } from "./dialogue";
import type { ScoreBreakdown } from "../logic/scoring";

/** Issues #481/#968: the five-level pill and the selected result comment must never contradict each other. */
describe("result dialogue for near-miss (Issue #481)", () => {
  it.each([
    ["underdone", /もう少し焼|早く出しすぎ/],
    ["overdone", /焼きすぎ|早めに取り出/],
  ] as const)("Teto selects a direction-specific correction for %s, never bake praise", (level, expected) => {
    for (const r of RECIPES) {
      for (let v = 0; v <= 100; v += 1) {
        const text = buildTetoResultLine(r, "perfect", v, level).textJa;
        expect(text).toMatch(expected);
        expect(text).not.toMatch(/完璧|いい焼き色|うまく焼け/);
      }
    }
  });

  it("without nearMiss the existing 完璧 variant is still reachable (JUST / FREE unchanged)", () => {
    const seen = new Set<string>();
    for (const r of RECIPES) for (let v = 0; v <= 4; v += 1) seen.add(buildTetoResultLine(r, "perfect", v).textJa);
    expect([...seen].some((t) => t.includes("完璧"))).toBe(true);
    expect(buildTetoResultLine(RECIPES[0], "perfect", 70)).toEqual(buildTetoResultLine(RECIPES[0], "perfect", 70, null));
  });

  it("keeps ids and raw / burnt lines identical", () => {
    const r = RECIPES[0];
    expect(buildTetoResultLine(r, "perfect", 70, "underdone").id).toBe(`result.teto.perfect.${r.id}`);
    expect(buildTetoResultLine(r, "raw", 10, "raw")).toEqual(buildTetoResultLine(r, "raw", 10));
    expect(buildTetoResultLine(r, "burnt", 95, "burnt")).toEqual(buildTetoResultLine(r, "burnt", 95));
  });

  it("Blue's mid-band 完璧 variant is suppressed on a near-miss", () => {
    const mid = { stars: 3 } as ScoreBreakdown;
    for (const r of RECIPES.slice(0, 20)) {
      for (let v = 55; v < 85; v += 1) {
        expect(buildBlueResultLine(r, mid, "perfect", v, true).textJa).not.toContain("完璧");
      }
    }
  });
});
