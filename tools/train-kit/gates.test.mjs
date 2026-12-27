/** Train Kit: the gate commands must not report success when the check did not happen (run by src/trainKit/kitCli.test.ts). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { fileList, findClaimConflicts } from "./claims.mjs";

test("claims: blanks around the commas of --files do not hide an overlap", () => {
  const files = fileList("src/a.ts, src/data/recipes.ts ,");
  assert.deepEqual(files, ["src/a.ts", "src/data/recipes.ts"]);
  const r = findClaimConflicts({ files, comments: [], prs: [{ number: 1, files: ["src/data/recipes.ts"] }] });
  assert.equal(r.conflicts.length, 1);
});

test("claims: a file list that names no file is an error, not 'no conflict'", () => {
  assert.throws(() => fileList(" , "), /no file/);
});
