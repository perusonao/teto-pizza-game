// Hermetic tests for the iOS TestFlight pipeline: static safety of .github/workflows/ios-testflight.yml (the repository
// is public, so the job that holds signing / App Store Connect secrets must never be reachable from a PR or push), the
// committed app identity, and scripts/ios/ci-set-manual-signing.mjs against the real project file.
// Run: node --test scripts/ios/ios-testflight.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { applyManualSigning } from "./ci-set-manual-signing.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "../..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const strip = (s) => s.replace(/^\s*#.*$/gm, "");
const BUNDLE_ID = "com.perusonao.tecchanpizza";
const PBXPROJ = "ios/App/App.xcodeproj/project.pbxproj";

test("ios-testflight.yml: manual trigger only, default-branch guard, minimal permissions", () => {
  const y = strip(read(".github/workflows/ios-testflight.yml"));
  const triggers = y.match(/^on:\n([\s\S]*?)^\S/m)[1];
  assert.match(triggers, /^  workflow_dispatch:/m);
  for (const bad of ["pull_request", "pull_request_target", "workflow_run", "workflow_call", "issue_comment", "schedule", "push:", "repository_dispatch"]) {
    assert.ok(!triggers.includes(bad), `trigger ${bad}`);
  }
  assert.match(y, /^permissions: \{\}/m);
  assert.ok(!/:\s*write\b/.test(y), "no write permission anywhere");
  assert.match(y, /if: github\.ref == format\('refs\/heads\/\{0\}', github\.event\.repository\.default_branch\)/);
  assert.match(y, /persist-credentials: false/);
  assert.ok(!/ref:\s*\$\{\{/.test(y), "checkout never takes a ref from an expression");
  assert.ok(!/github\.event\.pull_request|head\.sha|head\.ref/.test(y), "no PR-controlled values");
});

test("ios-testflight.yml: secrets only via step env, never interpolated into scripts, never uploaded", () => {
  const y = strip(read(".github/workflows/ios-testflight.yml"));
  // Every `${{ ... }}` sits on an `env:`-style `KEY: ${{ ... }}` line or a step `if:` -- never inside a run script.
  const runBlocks = [...y.matchAll(/run: \|\n((?:(?:\s{10}.*)?\n)+)/g)].map((m) => m[1]).join("\n");
  assert.ok(runBlocks.length > 1000, "run blocks were found");
  assert.ok(!/\$\{\{/.test(runBlocks), "no expression interpolation inside run scripts");
  for (const line of y.split("\n").filter((l) => l.includes("secrets."))) {
    assert.match(line, /^\s+[A-Z0-9_]+: \$\{\{ secrets\.[A-Z0-9_]+ \}\}$/, `secret used outside an env mapping: ${line.trim()}`);
  }
  assert.ok(!/secrets\.GITHUB_TOKEN|github\.token/.test(y), "no GitHub token is used");
  for (const bad of ["upload-artifact", "actions/cache@", "set -x", "pull_request_target"]) assert.ok(!y.includes(bad), `workflow mentions ${bad}`);
  // Cleanup runs even when a step fails.
  assert.match(y, /name: Remove keychain, profile and API key\n\s+if: always\(\)/);
});

test("ios-testflight.yml: unique build number per run and the expected signing inputs", () => {
  const y = read(".github/workflows/ios-testflight.yml");
  assert.match(y, /RUN_NUMBER: \$\{\{ github\.run_number \}\}/);
  assert.match(y, /RUN_ATTEMPT: \$\{\{ github\.run_attempt \}\}/);
  assert.match(y, /build="\$RUN_NUMBER\.\$RUN_ATTEMPT"/);
  assert.match(y, /BUNDLE_ID: com\.perusonao\.tecchanpizza/);
  for (const s of ["IOS_DIST_CERT_P12_BASE64", "IOS_DIST_CERT_PASSWORD", "IOS_APPSTORE_PROFILE_BASE64", "ASC_API_KEY_ID", "ASC_API_ISSUER_ID", "ASC_API_KEY_P8"]) {
    assert.ok(y.includes(`secrets.${s}`), s);
  }
  assert.match(y, /<key>manageAppVersionAndBuildNumber<\/key><false\/>/);
  assert.ok(!/-allowProvisioningUpdates/.test(y), "no automatic certificate / profile creation on the runner");
});

test("committed app identity: Bundle ID, display name, export-compliance flag", () => {
  const cap = read("capacitor.config.ts");
  assert.match(cap, /appId: 'com\.perusonao\.tecchanpizza'/);
  assert.match(cap, /appName: 'てっちゃんのピザ屋さん'/);
  const pbx = read(PBXPROJ);
  const ids = [...pbx.matchAll(/PRODUCT_BUNDLE_IDENTIFIER = (.+);/g)].map((m) => m[1]);
  assert.deepEqual(ids, [BUNDLE_ID, BUNDLE_ID], "Debug and Release");
  assert.ok(!pbx.includes("com.example"), "no placeholder id left in the iOS project");
  const plist = read("ios/App/App/Info.plist");
  assert.match(plist, /<key>CFBundleDisplayName<\/key>\s*<string>てっちゃんのピザ屋さん<\/string>/);
  assert.match(plist, /<key>ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/);
  assert.match(plist, /<key>UIRequiredDeviceCapabilities<\/key>\s*<array>\s*<string>arm64<\/string>\s*<\/array>/);
  // Local Xcode work keeps automatic signing; only the CI runner copy is switched to manual.
  assert.equal([...pbx.matchAll(/CODE_SIGN_STYLE = Automatic;/g)].length, 2);
});

const OPTS = { "bundle-id": BUNDLE_ID, team: "ABCDE12345", profile: "Tecchan Pizza App Store", build: "12.1", project: "x" };

test("ci-set-manual-signing: edits only the App target Release configuration", () => {
  const before = read(PBXPROJ);
  const after = applyManualSigning(before, { ...OPTS, marketing: "1.0.1" });
  const release = after.match(/\/\* Release \*\/ = \{\n\t\t\tisa = XCBuildConfiguration;\n\t\t\tbuildSettings = \{\n([\s\S]*?)\n\t\t\t\};\n\t\t\tname = Release;/g).find((b) => b.includes("PRODUCT_BUNDLE_IDENTIFIER"));
  for (const line of [
    "CODE_SIGN_STYLE = Manual;",
    "DEVELOPMENT_TEAM = ABCDE12345;",
    'CODE_SIGN_IDENTITY = "Apple Distribution";',
    '"CODE_SIGN_IDENTITY[sdk=iphoneos*]" = "Apple Distribution";',
    'PROVISIONING_PROFILE_SPECIFIER = "Tecchan Pizza App Store";',
    "CURRENT_PROJECT_VERSION = 12.1;",
    "MARKETING_VERSION = 1.0.1;",
  ]) assert.ok(release.includes(`\t\t\t\t${line}`), line);
  assert.ok(!release.includes("Automatic"), "Release is no longer automatic");
  // Each key appears once in the block; the multi-line LD_RUNPATH_SEARCH_PATHS list is intact.
  assert.equal([...release.matchAll(/\tCURRENT_PROJECT_VERSION = /g)].length, 1);
  assert.match(release, /LD_RUNPATH_SEARCH_PATHS = \(\n\t\t\t\t\t"\$\(inherited\)",\n\t\t\t\t\t"@executable_path\/Frameworks",\n\t\t\t\t\);/);
  // Every other line of the file is unchanged: the diff is confined to the one block.
  const outside = (s) => s.replace(release, "");
  const releaseBefore = before.match(/\/\* Release \*\/ = \{\n\t\t\tisa = XCBuildConfiguration;\n\t\t\tbuildSettings = \{\n([\s\S]*?)\n\t\t\t\};\n\t\t\tname = Release;/g).find((b) => b.includes("PRODUCT_BUNDLE_IDENTIFIER"));
  assert.equal(outside(after), before.replace(releaseBefore, ""));
  // Without --marketing the project value is kept.
  assert.match(applyManualSigning(before, OPTS), /MARKETING_VERSION = 1\.0;/);
});

test("ci-set-manual-signing: fails closed on bad input or an unexpected project", () => {
  const pbx = read(PBXPROJ);
  assert.throws(() => applyManualSigning(pbx, { ...OPTS, team: "abc" }), /Team ID/);
  assert.throws(() => applyManualSigning(pbx, { ...OPTS, build: "12-1" }), /build/);
  assert.throws(() => applyManualSigning(pbx, { ...OPTS, build: "1.2.3.4" }), /build/);
  assert.throws(() => applyManualSigning(pbx, { ...OPTS, profile: 'a"b' }), /profile/);
  assert.throws(() => applyManualSigning(pbx, { ...OPTS, marketing: "v1" }), /marketing/);
  assert.throws(() => applyManualSigning(pbx, { ...OPTS, "bundle-id": "com.other.app" }), /expected com\.other\.app/);
  assert.throws(() => applyManualSigning(pbx.replaceAll("name = Release;", "name = Rel;"), OPTS), /found 0/);
});
