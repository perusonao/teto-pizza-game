#!/usr/bin/env node
// iOS TestFlight CI (.github/workflows/ios-testflight.yml): switch ONLY the App target's Release configuration of
// ios/App/App.xcodeproj to manual signing with the stored Apple Distribution certificate + App Store profile, and set
// the build number. Runs on the throwaway macOS runner checkout; the committed project keeps CODE_SIGN_STYLE=Automatic
// so local Xcode work is unchanged.
//
// Why edit the project instead of passing build settings to `xcodebuild archive` on the command line: command-line
// settings apply to EVERY target, including the Swift Package targets (Capacitor, CapacitorPreferences), and a
// PROVISIONING_PROFILE_SPECIFIER on those makes the archive fail ("does not support provisioning profiles").
//
// Fail closed: the App target's Release XCBuildConfiguration (the one block that has both `name = Release;` and
// PRODUCT_BUNDLE_IDENTIFIER) must be found exactly once and must carry the expected bundle id, otherwise it exits 1.
//
// Usage: node scripts/ios/ci-set-manual-signing.mjs --project ios/App/App.xcodeproj/project.pbxproj \
//          --bundle-id com.perusonao.tecchanpizza --team ABCDE12345 --profile "Profile Name" --build 12.1 [--marketing 1.0]
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const TEAM = /^[A-Z0-9]{10}$/;
const BUILD = /^\d+(\.\d+){0,2}$/;
const MARKETING = /^\d+(\.\d+){0,2}$/;
const BUNDLE = /^[A-Za-z0-9.-]+$/;
// A profile name is shown in the developer portal; keep it to characters that cannot break the quoted pbxproj value.
const PROFILE = /^[^"\\\n\r]{1,200}$/;

export function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i];
    if (!key?.startsWith("--") || i + 1 >= argv.length) throw new Error(`bad argument near ${JSON.stringify(key)}`);
    out[key.slice(2)] = argv[i + 1];
  }
  return out;
}

export function validate(opts) {
  const { project, team, profile, build, marketing } = opts;
  const bundleId = opts["bundle-id"];
  if (!project) throw new Error("--project is required");
  if (!bundleId || !BUNDLE.test(bundleId)) throw new Error("--bundle-id is missing or invalid");
  if (!team || !TEAM.test(team)) throw new Error("--team must be a 10-character Apple Team ID");
  if (!profile || !PROFILE.test(profile)) throw new Error("--profile is missing or contains a quote / backslash / newline");
  if (!build || !BUILD.test(build)) throw new Error("--build must be 1-3 dot-separated integers");
  if (marketing !== undefined && marketing !== "" && !MARKETING.test(marketing)) throw new Error("--marketing must be 1-3 dot-separated integers");
}

const BLOCK = /(\t\t[0-9A-F]{24} \/\* Release \*\/ = \{\n\t\t\tisa = XCBuildConfiguration;\n\t\t\tbuildSettings = \{\n)([\s\S]*?)(\n\t\t\t\};\n\t\t\tname = Release;\n\t\t\};)/g;

/** Returns the edited pbxproj text. Pure; throws instead of guessing. */
export function applyManualSigning(text, opts) {
  validate(opts);
  const bundleId = opts["bundle-id"];
  const matches = [...text.matchAll(BLOCK)].filter((m) => /\bPRODUCT_BUNDLE_IDENTIFIER = /.test(m[2]));
  if (matches.length !== 1) throw new Error(`expected exactly 1 App target Release configuration, found ${matches.length}`);
  const [whole, head, body, tail] = matches[0];
  const idLine = body.match(/^\t\t\t\tPRODUCT_BUNDLE_IDENTIFIER = (.+);$/m);
  if (!idLine || idLine[1] !== bundleId) throw new Error(`Release PRODUCT_BUNDLE_IDENTIFIER is ${idLine?.[1]}, expected ${bundleId}`);

  const settings = {
    CODE_SIGN_STYLE: "Manual",
    DEVELOPMENT_TEAM: opts.team,
    CODE_SIGN_IDENTITY: '"Apple Distribution"',
    '"CODE_SIGN_IDENTITY[sdk=iphoneos*]"': '"Apple Distribution"',
    PROVISIONING_PROFILE_SPECIFIER: `"${opts.profile}"`,
    CURRENT_PROJECT_VERSION: opts.build,
  };
  if (opts.marketing) settings.MARKETING_VERSION = opts.marketing;

  const lines = body.split("\n");
  for (const [key, value] of Object.entries(settings)) {
    const plainKey = key.replace(/"/g, "");
    // Top-level settings only (exactly four tabs); continuation lines of a list are indented deeper.
    const at = lines.findIndex((l) => /^\t{4}[^\t]/.test(l) && l.trim().replace(/"/g, "").startsWith(`${plainKey} = `));
    const line = `\t\t\t\t${key} = ${value};`;
    if (at >= 0) lines[at] = line;
    else lines.push(line);
  }
  // No re-sorting: a value can span several lines (LD_RUNPATH_SEARCH_PATHS = ( ... );). New keys go at the end.
  return text.replace(whole, `${head}${lines.join("\n")}${tail}`);
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const before = fs.readFileSync(opts.project, "utf8");
  const after = applyManualSigning(before, opts);
  fs.writeFileSync(opts.project, after);
  console.log(`App target Release: manual signing (team ${opts.team}), build ${opts.build}${opts.marketing ? `, version ${opts.marketing}` : ""}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  try {
    main();
  } catch (e) {
    console.error(`ci-set-manual-signing: ${e.message}`);
    process.exit(1);
  }
}
