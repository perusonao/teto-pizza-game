/** S1 is unwired (design §7, O-17): nothing outside src/logic/scoringV3/ may import it until S2. */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(__dirname, "..", "..");
const OWN = join(SRC, "logic", "scoringV3");

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(path);
  }
  return out;
}

describe("Scoring 3.0 S1 stays unwired", () => {
  it("no file outside src/logic/scoringV3/ imports it", () => {
    const offenders = walk(SRC)
      .filter((f) => !f.startsWith(OWN + sep))
      .filter((f) => /from\s+["'][^"']*scoringV3[^"']*["']|import\(\s*["'][^"']*scoringV3/.test(readFileSync(f, "utf8")))
      .map((f) => relative(SRC, f));
    expect(offenders).toEqual([]);
  });
});
