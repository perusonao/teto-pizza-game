import { describe, expect, it } from "vitest";
import { ORDER_CUSTOMERS } from "./orderCustomers";
import {
  milestoneLineFor,
  reactionLineFor,
  reactionToneForStars,
  REGULAR_PROFILES,
  REQUEST_LINE_COUNT,
  requestLineFor,
  STORY_LINE_COUNT,
} from "./regularProfiles";
import { regularByKey } from "../state/regulars";

const KEYS = ORDER_CUSTOMERS.map((c) => c.key);
// 荒い口調（設計の方針: すべて優しく）の簡易ガード。
const HARSH = /ぞ！|ぞ。|ぞ$|てめえ|おまえ|だまれ|ふざけ|ダメだ/;

describe("regularProfiles (常連 1.0 PR-3 文面)", () => {
  it("covers every customer with the full set of lines", () => {
    expect(Object.keys(REGULAR_PROFILES).sort()).toEqual([...KEYS].sort());
    for (const key of KEYS) {
      const p = REGULAR_PROFILES[key];
      expect(p.key).toBe(key);
      expect(p.requestLinesJa).toHaveLength(REQUEST_LINE_COUNT);
      for (const tone of ["low", "mid", "high"] as const) expect(p.reactionLinesJa[tone].length).toBeGreaterThanOrEqual(2);
      expect(p.milestoneLinesJa).toHaveLength(4);
    }
  });

  it("request lines carry the pizza placeholder and no digits (the condition row shows the numbers)", () => {
    for (const key of KEYS) {
      for (const line of REGULAR_PROFILES[key].requestLinesJa) {
        expect(line).toContain("{pizza}");
        expect(line).not.toMatch(/[0-9０-９]/);
      }
    }
  });

  it("has no empty line and no harsh wording", () => {
    for (const key of KEYS) {
      const p = REGULAR_PROFILES[key];
      const all = [
        ...p.requestLinesJa,
        ...p.reactionLinesJa.low,
        ...p.reactionLinesJa.mid,
        ...p.reactionLinesJa.high,
        ...p.milestoneLinesJa,
        ...p.storyLinesJa,
        p.memoryEpilogueJa,
      ];
      for (const s of all) {
        expect(s.trim().length).toBeGreaterThan(0);
        expect(s).not.toMatch(HARSH);
      }
    }
  });

  it("maps stars to tones and cycles lines deterministically", () => {
    expect([1, 2, 3, 4, 5].map(reactionToneForStars)).toEqual(["low", "low", "mid", "high", "high"]);
    const k = KEYS[0];
    expect(reactionLineFor(k, 5, 3)).toBe(reactionLineFor(k, 5, 3));
    const n = REGULAR_PROFILES[k].reactionLinesJa.high.length;
    expect(reactionLineFor(k, 5, 1)).toBe(reactionLineFor(k, 4, 1 + n));
    expect(reactionLineFor(k, 3, Number.NaN)).toBe(REGULAR_PROFILES[k].reactionLinesJa.mid[0]);
  });

  it("fills the pizza name, wraps the line index, and clamps milestone levels", () => {
    const k = KEYS[0];
    expect(requestLineFor(k, 0, "マルゲリータ")).toContain("マルゲリータ");
    expect(requestLineFor(k, 0, "X")).not.toContain("{pizza}");
    expect(requestLineFor(k, REQUEST_LINE_COUNT, "X")).toBe(requestLineFor(k, 0, "X"));
    expect(requestLineFor(k, -1, "X")).toBe(requestLineFor(k, 1, "X"));
    expect(milestoneLineFor(k, 0)).toBe(REGULAR_PROFILES[k].milestoneLinesJa[0]);
    expect(milestoneLineFor(k, 9)).toBe(REGULAR_PROFILES[k].milestoneLinesJa[3]);
    expect(milestoneLineFor(k, 2)).toBe(REGULAR_PROFILES[k].milestoneLinesJa[1]);
  });

  it("おはなし: every regular has five scenes and an epilogue, with no placeholder", () => {
    for (const key of KEYS) {
      const p = REGULAR_PROFILES[key];
      expect(p.storyLinesJa).toHaveLength(STORY_LINE_COUNT);
      for (const s of [...p.storyLinesJa, p.memoryEpilogueJa]) expect(s).not.toContain("{");
    }
  });

  it("おはなし: the 思い出のピザ is one of that regular's own recipes (breaks if RECIPE_CUSTOMER is reassigned)", () => {
    for (const key of KEYS) {
      expect(regularByKey(key).recipeIds).toContain(REGULAR_PROFILES[key].memoryRecipeId);
    }
  });
});
