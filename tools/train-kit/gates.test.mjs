/** Train Kit: the gate commands must not report success when the check did not happen (run by src/trainKit/kitCli.test.ts). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { fileList, findClaimConflicts } from "./claims.mjs";
import { tscWorklist, vitestWorklist } from "./sweep.mjs";

test("claims: blanks around the commas of --files do not hide an overlap", () => {
  const files = fileList("src/a.ts, src/data/recipes.ts ,");
  assert.deepEqual(files, ["src/a.ts", "src/data/recipes.ts"]);
  const r = findClaimConflicts({ files, comments: [], prs: [{ number: 1, files: ["src/data/recipes.ts"] }] });
  assert.equal(r.conflicts.length, 1);
});

test("claims: a file list that names no file is an error, not 'no conflict'", () => {
  assert.throws(() => fileList(" , "), /no file/);
});

test("sweep: type errors in files are follow-up rows", () => {
  const r = tscWorklist({ status: 2, stdout: "src/a.ts(1,2): error TS2741: missing.\nsrc/a.ts(3,4): error TS2741: missing.\n", stderr: "" });
  assert.deepEqual(r.files, ["src/a.ts"]);
  assert.equal(r.rows.length, 1);
  assert.deepEqual(tscWorklist({ status: 0, stdout: "", stderr: "" }).rows, []);
});

test("sweep: a tsc that fails without naming a file (or never ran) is not a pass", () => {
  assert.match(tscWorklist({ status: 1, stdout: "error TS5083: Cannot read file 'tsconfig.json'.\n", stderr: "" }).rows[0], /TS5083/);
  assert.match(tscWorklist({ status: null, stdout: null, stderr: null, error: new Error("spawn npx ENOENT") }).rows[0], /ENOENT/);
});

test("sweep: a Vitest run that exits non-zero with no failing file (unhandled error) is not a pass", () => {
  const passed = { testResults: [{ name: "/r/a.test.ts", status: "passed", assertionResults: [] }] };
  assert.equal(vitestWorklist({ status: 1 }, passed, "/r").length, 1);
  assert.deepEqual(vitestWorklist({ status: 0 }, passed, "/r"), []);
  const failed = { testResults: [{ name: "/r/a.test.ts", status: "failed", assertionResults: [{ status: "failed", title: "x" }] }] };
  assert.deepEqual(vitestWorklist({ status: 1 }, failed, "/r"), ["TEST   a.test.ts  (1 failing, first: x)"]);
});
