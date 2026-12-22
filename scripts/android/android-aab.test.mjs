// Hermetic checks for the Google Play internal testing Android AAB pipeline: static safety of
// .github/workflows/android-aab.yml, upload-key separation from debug.keystore, app identity, and setup doc.
// Run: node --test scripts/android/android-aab.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const strip = (s) => s.replace(/^\s*#.*$/gm, "");
const APP_ID = "com.perusonao.tecchanpizza";
const WORKFLOW = ".github/workflows/android-aab.yml";
const APK_WORKFLOW = ".github/workflows/android-apk.yml";
const DOC = "docs/design/TETO_ANDROID-AAB_SETUP.md";

test("android-aab.yml: safe triggers, fork PR guard, read-only token, no secret interpolation", () => {
  const y = strip(read(WORKFLOW));
  const triggers = y.match(/^on:\n([\s\S]*?)^\S/m)[1];
  assert.match(triggers, /^  workflow_dispatch:/m);
  for (const bad of ["pull_request_target", "workflow_run", "workflow_call", "issue_comment", "schedule", "push:", "repository_dispatch"]) {
    assert.ok(!triggers.includes(bad), `trigger ${bad}`);
  }
  assert.match(y, /^permissions:\n  contents: read\n/m);
  assert.ok(!/:\s*write\b/.test(y), "no write permission");
  assert.match(y, /persist-credentials: false/);
  assert.match(y, /github\.event\.pull_request\.head\.repo\.full_name == github\.repository/, "blocks fork PRs");
  assert.ok(!/ref:\s*\$\{\{/.test(y), "checkout never takes a ref from an expression");
  assert.ok(!/set -x/.test(y), "never enables shell xtrace");

  // Every secret reference must be on an env mapping line, never inside a run block.
  for (const line of y.split("\n").filter((l) => l.includes("secrets."))) {
    assert.match(line, /^\s+[A-Z0-9_]+: \$\{\{ secrets\.[A-Z0-9_]+ \}\}$/, `secret outside env mapping: ${line.trim()}`);
  }
  const runBlocks = [...y.matchAll(/run: \|\n((?:(?:\s{10}.*)?\n)+)/g)].map((m) => m[1]).join("\n");
  assert.ok(runBlocks.length > 500, "run blocks were found");
  assert.ok(!/\$\{\{/.test(runBlocks), "no expression interpolation inside run scripts");

  // Cleanup runs even when a step fails.
  assert.match(y, /name: Remove decoded upload keystore\n\s+if: always\(\)/);
});

test("android-aab.yml: builds signed bundleRelease, verifies upload cert, and uploads AAB artifact", () => {
  const y = read(WORKFLOW);
  assert.match(y, new RegExp(`APP_ID: ${APP_ID.replaceAll(".", "\\.")}`));
  assert.match(y, /bundleRelease/);
  assert.match(y, /jarsigner -verify/);
  assert.match(y, /keytool -printcert -jarfile/);
  assert.match(y, /cache: gradle/);
  assert.match(y, /for try in 1 2 3 4/);
  assert.match(y, /name: tecchanpizza-play-internal-aab/);
  for (const s of [
    "ANDROID_UPLOAD_KEYSTORE_BASE64",
    "ANDROID_UPLOAD_KEYSTORE_PASSWORD",
    "ANDROID_UPLOAD_KEY_ALIAS",
    "ANDROID_UPLOAD_KEY_PASSWORD",
  ]) {
    assert.ok(y.includes(`secrets.${s}`), `uses secret ${s}`);
  }

  // Upload certificate fingerprint must differ from debug.keystore fingerprint.
  const uploadFp = y.match(/EXPECTED_UPLOAD_CERT_SHA256: ([0-9A-F]{64})\b/)?.[1];
  const debugFp = read(APK_WORKFLOW).match(/EXPECTED_CERT_SHA256: ([0-9A-F]{64})\b/)?.[1];
  assert.ok(uploadFp, "upload workflow pins a 64-hex fingerprint");
  assert.ok(debugFp, "debug workflow pins a 64-hex fingerprint");
  assert.notEqual(uploadFp, debugFp, "upload key must never match debug.keystore");
});

test("setup doc: documents Secrets names, artifact download, Play internal testing, and public fingerprint", () => {
  const doc = read(DOC);
  const y = read(WORKFLOW);
  const fp = y.match(/EXPECTED_UPLOAD_CERT_SHA256: ([0-9A-F]{64})\b/)?.[1];
  assert.ok(fp);
  const colon = fp.match(/../g).join(":");
  assert.ok(doc.includes(colon), "doc shows the public upload cert fingerprint");
  assert.ok(doc.includes(APP_ID));
  assert.ok(doc.includes("tecchanpizza-play-internal-aab"));
  for (const s of [
    "ANDROID_UPLOAD_KEYSTORE_BASE64",
    "ANDROID_UPLOAD_KEYSTORE_PASSWORD",
    "ANDROID_UPLOAD_KEY_ALIAS",
    "ANDROID_UPLOAD_KEY_PASSWORD",
  ]) {
    assert.ok(doc.includes(s), `doc mentions secret name ${s}`);
  }
});
