import { describe, expect, it } from "vitest";
import { RECIPES } from "./recipes";
import { buildTetoResultLine } from "./dialogue";
import { ORDER_CUSTOMERS } from "./orderCustomers";
import { reactionLineFor } from "./regularProfiles";

describe("Issue #1447 (2): ★5 result never shows a negative comment", () => {
  const NEGATIVE_RE = /もう少し焼|早く出しすぎ|焼きすぎ|早めに取り出|惜しかった|ざんねん|次はうまく/;

  it.each(["underdone", "overdone", "just"] as const)(
    "buildTetoResultLine returns positive praise at ★5 even when bakeLevel5=%s",
    (level) => {
      for (const r of RECIPES.slice(0, 12)) {
        for (const bakeResult of [55, 58, 70, 82, 86]) {
          const text = buildTetoResultLine(r, "perfect", bakeResult, level, 5).textJa;
          expect(text, `${r.id} (${level})`).not.toMatch(NEGATIVE_RE);
        }
      }
    },
  );

  it("buildTetoResultLine still gives gentle bake direction at ★4 or lower when bakeLevel5 is near-miss", () => {
    const r = RECIPES[0];
    expect(buildTetoResultLine(r, "perfect", 56, "underdone", 4).textJa).toMatch(/もう少し焼|早く出しすぎ/);
    expect(buildTetoResultLine(r, "perfect", 84, "overdone", 4).textJa).toMatch(/焼きすぎ|早めに取り出/);
  });

  it("every regular customer's ★5 reaction line is positive", () => {
    for (const c of ORDER_CUSTOMERS) {
      for (let served = 0; served < 4; served += 1) {
        const line = reactionLineFor(c.key, 5, served);
        expect(line, `${c.key}#${served}`).not.toMatch(NEGATIVE_RE);
      }
    }
  });
});
