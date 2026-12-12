import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Issue #1174 guard: the PR #1141 emoji -> UiIcon rollout left `$<UiIcon ... />` inside a template literal, which React
 * prints as plain text. A JSX tag must never sit inside a string / template literal in app source.
 */
function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourceFiles(full));
    else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) out.push(full);
  }
  return out;
}

/** True when a complete "..." / '...' literal, or an open template literal, on this line contains `<UiIcon`. */
function leaksUiIcon(line: string): boolean {
  for (const m of line.matchAll(/"([^"\n]*)"|'([^'\n]*)'/g)) if ((m[1] ?? m[2]).includes("<UiIcon")) return true;
  return /`[^`\n]*<UiIcon/.test(line);
}

describe("UiIcon JSX is never written inside a string literal (Issue #1174)", () => {
  it("finds no `<UiIcon` inside a quoted / template string in src", () => {
    const leaks: string[] = [];
    for (const file of sourceFiles(resolve(process.cwd(), "src"))) {
      readFileSync(file, "utf8").split("\n").forEach((line, i) => {
        const code = line.trim();
        if (code.startsWith("//") || code.startsWith("*") || code.startsWith("/*")) return;
        if (leaksUiIcon(code)) leaks.push(`${file}:${i + 1}: ${code}`);
      });
    }
    expect(leaks).toEqual([]);
  });
});
