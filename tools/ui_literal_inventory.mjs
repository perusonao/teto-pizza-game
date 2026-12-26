#!/usr/bin/env node
/**
 * UI literal inventory (read-only). Counts, per top-level directory of `src/`, the non-test source lines that still carry
 * Japanese text (Issue #1176 string separation) and the emoji characters in `.tsx` files (Issue #1134 / #1221 icon replacement).
 * Changes nothing; it only reports. Used as the progress metric in docs/design/TETO_PRE-RELEASE_IMPLEMENTATION-PLANS_2026-12-16.md.
 *
 * Usage: node tools/ui_literal_inventory.mjs [--json] [srcDir]
 * Limits: a "line" is a physical line that is not a comment line (`//`, `/*`, `*`); strings split over lines count once per line;
 * emoji = Unicode pictographs (U+1F300-1FAFF, U+2600-27BF, U+23F0-23F3, U+2B50). Ingredient / pizza glyphs are NOT separated out.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const args = process.argv.slice(2);
const asJson = args.includes("--json");
const root = args.find((a) => !a.startsWith("--")) ?? "src";
const JP = /[぀-ヿ一-鿿]/;
const EMOJI = /[\u{1F300}-\u{1FAFF}☀-➿⏰-⏳⭐]/gu;
const isTest = (name) => /\.(test|spec)\.[tj]sx?$/.test(name);

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (/\.[tj]sx?$/.test(name) && !isTest(name)) yield p;
  }
}

const rows = new Map();
for (const file of walk(root)) {
  const parts = relative(root, file).split(sep);
  const area = parts.length > 1 ? parts[0] : "(root)";
  const text = readFileSync(file, "utf8");
  const row = rows.get(area) ?? { area, jpLines: 0, jpFiles: 0, emoji: 0, emojiFiles: 0 };
  const jp = text.split("\n").filter((l) => JP.test(l) && !/^\s*(\/\/|\/\*|\*)/.test(l)).length;
  if (jp) { row.jpLines += jp; row.jpFiles += 1; }
  if (file.endsWith(".tsx")) {
    const e = (text.match(EMOJI) ?? []).length;
    if (e) { row.emoji += e; row.emojiFiles += 1; }
  }
  rows.set(area, row);
}

const list = [...rows.values()].filter((r) => r.jpLines || r.emoji).sort((a, b) => b.jpLines - a.jpLines);
const total = list.reduce((t, r) => ({ jpLines: t.jpLines + r.jpLines, jpFiles: t.jpFiles + r.jpFiles, emoji: t.emoji + r.emoji, emojiFiles: t.emojiFiles + r.emojiFiles }), { jpLines: 0, jpFiles: 0, emoji: 0, emojiFiles: 0 });

if (asJson) {
  console.log(JSON.stringify({ root, areas: list, total }, null, 2));
} else {
  console.log(`| area | JP lines | files | emoji (.tsx) | files |\n|---|---:|---:|---:|---:|`);
  for (const r of list) console.log(`| ${r.area} | ${r.jpLines} | ${r.jpFiles} | ${r.emoji} | ${r.emojiFiles} |`);
  console.log(`| **total** | ${total.jpLines} | ${total.jpFiles} | ${total.emoji} | ${total.emojiFiles} |`);
}
