// Hermetic checks for the sideload (debug) Android APK pipeline: the committed app identity, that the workflow can only
// build a DEBUG APK without secrets, and that the setup document states the debug-signing warning and the real key
// fingerprint. Run: node --test scripts/android/android-apk.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const strip = (s) => s.replace(/^\s*#.*$/gm, "");
const APP_ID = "com.perusonao.tecchanpizza";
const WORKFLOW = ".github/workflows/android-apk.yml";
const DOC = "docs/design/TETO_ANDROID-APK_SETUP.md";

test("Android identity is the shared Bundle ID everywhere (no PoC placeholder left)", () => {
  const gradle = read("android/app/build.gradle");
  assert.match(gradle, new RegExp(`namespace = "${APP_ID.replaceAll(".", "\\.")}"`));
  assert.match(gradle, new RegExp(`applicationId "${APP_ID.replaceAll(".", "\\.")}"`));
  const strings = read("android/app/src/main/res/values/strings.xml");
  assert.ok(strings.includes(`<string name="package_name">${APP_ID}</string>`));
  assert.ok(strings.includes(`<string name="custom_url_scheme">${APP_ID}</string>`));
  assert.ok(strings.includes("<string name=\"app_name\">てっちゃんのピザ屋さん</string>"));
  const javaPath = `android/app/src/main/java/${APP_ID.replaceAll(".", "/")}/MainActivity.java`;
  assert.match(read(javaPath), new RegExp(`^package ${APP_ID.replaceAll(".", "\\.")};`, "m"));
  assert.ok(!fs.existsSync(path.join(root, "android/app/src/main/java/com/example")), "old Java package directory is gone");
  assert.match(read("capacitor.config.ts"), new RegExp(`appId: '${APP_ID.replaceAll(".", "\\.")}'`));
  for (const f of ["android/app/build.gradle", "android/app/src/main/AndroidManifest.xml", "android/app/src/main/res/values/strings.xml"]) {
    assert.ok(!read(f).includes("com.example"), `${f} has no com.example`);
  }
});

test("android-apk.yml: debug build only, no secrets, read-only token, no privileged trigger", () => {
  const y = strip(read(WORKFLOW));
  const triggers = y.match(/^on:\n([\s\S]*?)^\S/m)[1];
  assert.match(triggers, /^  workflow_dispatch:/m);
  for (const bad of ["pull_request_target", "workflow_run", "workflow_call", "issue_comment", "schedule", "push:", "repository_dispatch"]) {
    assert.ok(!triggers.includes(bad), `trigger ${bad}`);
  }
  assert.match(y, /^permissions:\n  contents: read\n/m);
  assert.ok(!/:\s*write\b/.test(y), "no write permission");
  assert.ok(!/secrets\./.test(y), "no secret is read");
  assert.match(y, /persist-credentials: false/);
  assert.match(y, /assembleDebug/);
  assert.ok(!/assembleRelease|bundleRelease|bundleDebug|publish|upload-google-play|r0adkll/i.test(y), "no release / Play task");
  assert.ok(!/ref:\s*\$\{\{/.test(y), "checkout never takes a ref from an expression");
  assert.match(y, /cache: gradle/, "Gradle dependencies are cached");
  assert.match(y, /Received status code \(429/, "a 429 from the artifact repositories is retried");
  assert.match(y, /for try in 1 2 3 4/);
  // No expression is interpolated into a run script (values reach scripts through env).
  const runBlocks = [...y.matchAll(/run: \|\n((?:(?:\s{10}.*)?\n)+)/g)].map((m) => m[1]).join("\n");
  assert.ok(runBlocks.length > 500, "run blocks were found");
  assert.ok(!/\$\{\{/.test(runBlocks), "no expression interpolation inside run scripts");
});

test("build.gradle signs debug with the committed debug.keystore and keeps release signing strictly env-gated", () => {
  const gradle = read("android/app/build.gradle");
  assert.match(gradle, /signingConfigs \{\s*debug \{\s*storeFile file\("debug\.keystore"\)/);
  const releaseSigning = gradle.match(/if \(hasReleaseSigning\)\s*\{\s*release \{([\s\S]*?)\}\s*\}/);
  assert.ok(releaseSigning, "release signing config is gated by hasReleaseSigning");
  assert.ok(!/debug\.keystore|androiddebugkey|"android"/.test(releaseSigning[1]), "release signing never uses debug.keystore");
  assert.match(gradle, /buildTypes \{[\s\S]*release \{[\s\S]*if \(hasReleaseSigning\) \{\s*signingConfig signingConfigs\.release\s*\}/);
  assert.ok(fs.existsSync(path.join(root, "android/app/debug.keystore")));
});

test("setup doc: debug-signing warning, Play separation, and the fingerprint the workflow enforces", () => {
  const doc = read(DOC);
  const y = read(WORKFLOW);
  const fp = y.match(/EXPECTED_CERT_SHA256: ([0-9A-F]{64})\b/)?.[1];
  assert.ok(fp, "workflow pins a 64-hex fingerprint");
  const colon = fp.match(/../g).join(":");
  assert.ok(doc.includes(colon), "doc shows the same fingerprint");
  assert.ok(doc.includes(APP_ID));
  assert.ok(doc.includes("Google Play"));
  assert.match(doc, /Play 提出には使わない|Play には出さない|Play に提出しない/);
  assert.match(doc, /アンインストール/);
});
