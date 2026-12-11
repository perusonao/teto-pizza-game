import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Cooking Sear (#724 -> #941): sear is now part of the Completion Gate and Discovery identity (`prep` axis),
 * while STILL strictly excluded from Scoring 2.0 (`logic/scoringV2/`), Pitz rewards (`logic/pitzReward.ts`),
 * and Save persistence (`state/persistence.ts`).
 */
const SRC = path.resolve(__dirname, "../..");
const ALLOWED = new Set([
  "App.tsx",
  "state/gameReducer.ts",
  "state/pizzaState.ts",
  "state/finalizeRound.ts",
  "state/discoveryRegistration.ts",
  "state/pendingRound.ts",
  "state/pendingRoundSettle.ts",
  "state/resultNearMiss.ts",
  "state/searNotice.ts",
  "logic/completionGate.ts",
  "logic/discovery/signature.ts",
  "logic/discovery/freeCook.ts",
  // Issue #944 Phase 2/3: the L1 judgment builds the same identity signature as the matcher (the prep axis); display-only, never scored or saved.
  "logic/discovery/howLayerNearMiss.ts",
  "components/PizzaStage.tsx",
  "components/SearLayer.tsx",
  "screens/GameScreen.tsx",
]);

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

describe("searedLook is read only at its Issue #941 boundaries (never Scoring 2.0 or Save persistence)", () => {
  const files = walk(SRC)
    .map((f) => path.relative(SRC, f).replace(/\\/g, "/"))
    .filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.includes("/testSupport/") && !f.startsWith("logic/sear/"));

  it("no other source file mentions searedLook or SEAR_INGREDIENT", () => {
    const offenders = files.filter((f) => !ALLOWED.has(f) && /searedLook|SEAR_INGREDIENT/.test(readFileSync(path.join(SRC, f), "utf8")));
    expect(offenders).toEqual([]);
  });
  it.each(["state/persistence.ts", "logic/scoringV2.ts", "logic/pitzReward.ts"])("%s (if present) never reads searedLook or SEAR_INGREDIENT", (f) => {
    if (!files.includes(f)) return;
    expect(readFileSync(path.join(SRC, f), "utf8")).not.toMatch(/searedLook|SEAR_INGREDIENT/);
  });
  it("no Scoring 2.0 module ever reads searedLook or SEAR_INGREDIENT (sear is gate-only, never a score axis)", () => {
    const scoringFiles = files.filter((f) => f.startsWith("logic/scoringV2/"));
    expect(scoringFiles.length).toBeGreaterThan(0);
    for (const f of scoringFiles) {
      expect(readFileSync(path.join(SRC, f), "utf8"), f).not.toMatch(/searedLook|SEAR_INGREDIENT|searTarget/);
    }
  });
  it("the sear modules do not touch the 炒める prep's state", () => {
    const own = walk(path.join(SRC, "logic/sear")).filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.endsWith("searFixtures.ts"));
    for (const f of own) expect(readFileSync(f, "utf8"), f).not.toMatch(/preparedIngredientIds|preparedLook|PREP_INGREDIENT|prepExperienceGate/);
  });
});
