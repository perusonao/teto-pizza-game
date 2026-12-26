#!/usr/bin/env node
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { DEFAULT_SPEC_WEIGHT_MS, DURATION_WEIGHTS_MS } from "../../tools/durationShardSequencer.ts";

export const SNAPSHOT_THRESHOLD_MS = 5_000;
export const DRIFT_RATIO = 0.25;
export const DRIFT_ABSOLUTE_MS = 5_000;

const RESULT_LINE = /[✓❯]\s+(\S+)\s+(\S+\.(?:test|spec)\.[cm]?[jt]sx?)\s+\([^)]*\)\s+(\d+(?:\.\d+)?)(ms|s)\s*$/;

/** Parse Vitest's per-file reporter lines from one GitHub Actions job log. */
export function parseVitestDurationLog(text, source = "stdin") {
  const records = [];
  const clean = text
    .split(String.fromCharCode(27))
    .map((part, index) => (index === 0 ? part : part.replace(/^\[[0-9;]*m/, "")))
    .join("");
  for (const [index, line] of clean.split(/\r?\n/).entries()) {
    const match = line.match(RESULT_LINE);
    if (!match) continue;
    const [, project, path, duration, unit] = match;
    records.push({
      source,
      line: index + 1,
      project,
      path: path.replaceAll("\\", "/"),
      durationMs: Math.round(Number(duration) * (unit === "s" ? 1_000 : 1)),
      failed: line.includes("❯"),
    });
  }
  return records;
}

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
};

export function summariseDurations(records) {
  const byPath = new Map();
  for (const record of records) byPath.set(record.path, [...(byPath.get(record.path) ?? []), record]);

  const paths = new Set([...Object.keys(DURATION_WEIGHTS_MS), ...byPath.keys()]);
  return [...paths]
    .map((path) => {
      const samples = byPath.get(path) ?? [];
      const measuredMs = samples.length ? median(samples.map((sample) => sample.durationMs)) : null;
      const committedMs = Object.prototype.hasOwnProperty.call(DURATION_WEIGHTS_MS, path) ? DURATION_WEIGHTS_MS[path] : null;
      const deltaMs = measuredMs === null || committedMs === null ? null : measuredMs - committedMs;
      const driftLimitMs = committedMs === null ? null : Math.max(DRIFT_ABSOLUTE_MS, Math.round(committedMs * DRIFT_RATIO));
      const action =
        measuredMs === null
          ? "missing measurement"
          : committedMs === null
            ? measuredMs >= SNAPSHOT_THRESHOLD_MS
              ? "add"
              : "below threshold"
            : Math.abs(deltaMs) >= driftLimitMs
              ? "refresh"
              : "current";
      return { path, samples: samples.length, measuredMs, committedMs, deltaMs, action };
    })
    .sort((a, b) => (b.measuredMs ?? b.committedMs ?? 0) - (a.measuredMs ?? a.committedMs ?? 0) || a.path.localeCompare(b.path));
}

const seconds = (milliseconds) => (milliseconds === null ? "—" : `${(milliseconds / 1_000).toFixed(3)} s`);
const signedSeconds = (milliseconds) =>
  milliseconds === null ? "—" : `${milliseconds >= 0 ? "+" : "−"}${(Math.abs(milliseconds) / 1_000).toFixed(3)} s`;

export function formatMarkdown(summary, recordCount, sourceCount) {
  const candidates = summary.filter((row) => row.committedMs !== null || (row.measuredMs ?? 0) >= SNAPSHOT_THRESHOLD_MS);
  return [
    `Parsed ${recordCount} suite result(s) from ${sourceCount} log file(s). Snapshot threshold: ${seconds(SNAPSHOT_THRESHOLD_MS)}; unknown-suite fallback: ${seconds(DEFAULT_SPEC_WEIGHT_MS)}.`,
    "",
    "| suite | samples | measured median | committed | delta | action |",
    "| --- | ---: | ---: | ---: | ---: | --- |",
    ...candidates.map(
      (row) => `| \`${row.path}\` | ${row.samples} | ${seconds(row.measuredMs)} | ${seconds(row.committedMs)} | ${signedSeconds(row.deltaMs)} | ${row.action} |`,
    ),
  ].join("\n");
}

const numericLiteral = (value) => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, "_");

export function formatTypeScript(summary) {
  return summary
    .filter((row) => row.measuredMs !== null && (row.committedMs !== null || row.measuredMs >= SNAPSHOT_THRESHOLD_MS))
    .map((row) => `  ${JSON.stringify(row.path)}: ${numericLiteral(row.measuredMs)},`)
    .join("\n");
}

function selfTest() {
  const sample = [
    "job\tstep\t2026-11-29T00:00:00Z  ✓  default  src/a.test.ts (2 tests) 6100ms",
    "2026-11-29T00:00:01Z  ❯  node  src/b.test.ts (1 test | 1 failed) 5.5s",
    "\x1b[31m2026-11-29T00:00:02Z  ✓  default  src/a.test.ts (2 tests) 7s\x1b[0m",
    "2026-11-29T00:00:03Z       ✓ an individual test 23ms",
  ].join("\n");
  const records = parseVitestDurationLog(sample, "fixture");
  assert.equal(records.length, 3);
  assert.deepEqual(
    records.map(({ project, path, durationMs, failed }) => ({ project, path, durationMs, failed })),
    [
      { project: "default", path: "src/a.test.ts", durationMs: 6_100, failed: false },
      { project: "node", path: "src/b.test.ts", durationMs: 5_500, failed: true },
      { project: "default", path: "src/a.test.ts", durationMs: 7_000, failed: false },
    ],
  );
  const summary = summariseDurations(records);
  assert.equal(summary.find((row) => row.path === "src/a.test.ts")?.measuredMs, 6_550);
  assert.equal(summary.find((row) => row.path === "src/b.test.ts")?.action, "add");
  assert.match(formatMarkdown(summary, records.length, 1), /src\/b\.test\.ts/);
  assert.match(formatTypeScript(summary), /"src\/a\.test\.ts": 6_550/);
  const protoRow = summariseDurations([{ path: "toString", durationMs: 1_000 }]).find((row) => row.path === "toString");
  assert.equal(protoRow?.committedMs, null);
  assert.equal(protoRow?.deltaMs, null);
  assert.equal(protoRow?.action, "below threshold");
  console.log("PASS vitest-duration-report self-test");
}

function main(argv) {
  if (argv.includes("--self-test")) return selfTest();
  const flags = new Set(argv.filter((arg) => arg.startsWith("--")));
  const files = argv.filter((arg) => !arg.startsWith("--"));
  if (files.length === 0) {
    console.error("usage: node scripts/ci/vitest-duration-report.mjs [--check] [--json|--typescript] <job-log> [job-log ...]");
    process.exitCode = 2;
    return;
  }

  const records = files.flatMap((file) => parseVitestDurationLog(readFileSync(file, "utf8"), file));
  if (records.length === 0) {
    console.error("FAIL no Vitest per-file result lines found in the supplied logs");
    process.exitCode = 2;
    return;
  }
  const summary = summariseDurations(records);
  if (flags.has("--json")) console.log(JSON.stringify({ records: records.length, files: files.length, summary }, null, 2));
  else if (flags.has("--typescript")) console.log(formatTypeScript(summary));
  else console.log(formatMarkdown(summary, records.length, files.length));

  if (flags.has("--check")) {
    const stale = summary.filter((row) => row.action === "add" || row.action === "refresh" || row.action === "missing measurement");
    if (stale.length) {
      console.error(`FAIL duration snapshot needs attention: ${stale.map((row) => `${row.action}: ${row.path}`).join(", ")}`);
      process.exitCode = 1;
    } else {
      console.error("PASS duration snapshot matches the supplied measurement logs");
    }
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) main(process.argv.slice(2));
