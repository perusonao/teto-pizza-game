/**
 * Scoring 3.0 S2 (design §7, O-17): S1 was pinned unwired; S2 wires it through exactly these production entry points. A new
 * caller is a scoring-authority change and must be added here on purpose.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(__dirname, "..", "..");
const OWN = join(SRC, "logic", "scoringV3");

const WIRED = [
  // CONFIRM_BAKE / FINISH: the round's score (every round but Lunch Rush and the square pan, `usesScoringV3`).
  "state/finalizeRound.ts",
  // CONFIRM_MAKING_STEP (CUT): the O-10 deduction re-combined into the round's score.
  "state/gameReducer.ts",
  // Special orders (Dinner): the target's ★ and the result screen's breakdown.
  "mission/dinner/dinnerResultDetection.ts",
].map((p) => p.split("/").join(sep));

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(path);
  }
  return out;
}

describe("Scoring 3.0 S2 wiring", () => {
  it("only the wired entry points import it from production code", () => {
    const importers = walk(SRC)
      .filter((f) => !f.startsWith(OWN + sep))
      .filter((f) => /from\s+["'][^"']*scoringV3[^"']*["']|import\(\s*["'][^"']*scoringV3/.test(readFileSync(f, "utf8")))
      .map((f) => relative(SRC, f))
      .sort();
    expect(importers).toEqual([...WIRED].sort());
  });
});
