// Hermetic store-submission readiness verifier for iOS App Store and Google Play.
// Run: node scripts/store/verify-store-readiness.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const EXPECTED_APP_ID = "com.perusonao.tecchanpizza";
const EXPECTED_APP_NAME = "てっちゃんのピザ屋さん";
const MIN_GOOGLE_PLAY_TARGET_SDK = 35;

/**
 * Parses PNG IHDR width, height, and colorType from a PNG buffer.
 * colorType: 0=grayscale, 2=RGB (opaque), 3=indexed, 4=grayscale+alpha, 6=RGBA.
 */
export function parsePngHeader(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 26) {
    return null;
  }
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < sig.length; i += 1) {
    if (buf[i] !== sig[i]) return null;
  }
  const ihdr = buf.subarray(12, 16).toString("ascii");
  if (ihdr !== "IHDR") return null;
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    bitDepth: buf[24],
    colorType: buf[25],
    hasAlpha: buf[25] === 4 || buf[25] === 6,
  };
}

export function verifyStoreReadiness(rootDir) {
  const checks = [];
  const read = (rel) => fs.readFileSync(path.join(rootDir, rel), "utf8");
  const exists = (rel) => fs.existsSync(path.join(rootDir, rel));
  const push = (id, ok, message) => checks.push({ id, ok, message });

  // 1. App identity parity across Capacitor, iOS, and Android
  try {
    const cap = read("capacitor.config.ts");
    const pbx = read("ios/App/App.xcodeproj/project.pbxproj");
    const gradle = read("android/app/build.gradle");
    const strings = read("android/app/src/main/res/values/strings.xml");
    const pbxIds = [...pbx.matchAll(/PRODUCT_BUNDLE_IDENTIFIER = (.+);/g)].map((m) => m[1]);
    const ok =
      cap.includes(`appId: '${EXPECTED_APP_ID}'`) &&
      cap.includes(`appName: '${EXPECTED_APP_NAME}'`) &&
      pbxIds.length === 2 &&
      pbxIds.every((id) => id === EXPECTED_APP_ID) &&
      gradle.includes(`namespace = "${EXPECTED_APP_ID}"`) &&
      gradle.includes(`applicationId "${EXPECTED_APP_ID}"`) &&
      strings.includes(`<string name="app_name">${EXPECTED_APP_NAME}</string>`) &&
      strings.includes(`<string name="package_name">${EXPECTED_APP_ID}</string>`);
    push("identity-parity", ok, ok ? `${EXPECTED_APP_ID} / ${EXPECTED_APP_NAME}` : "Bundle ID or display name mismatch");
  } catch (err) {
    push("identity-parity", false, String(err));
  }

  // 2. iOS Info.plist store settings
  try {
    const plist = read("ios/App/App/Info.plist");
    const hasDisplayName = new RegExp(`<key>CFBundleDisplayName</key>\\s*<string>${EXPECTED_APP_NAME}</string>`).test(plist);
    const hasJaRegion = /<key>CFBundleDevelopmentRegion<\/key>\s*<string>ja<\/string>/.test(plist);
    const hasExportCompliance = /<key>ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/.test(plist);
    const hasArm64 = /<key>UIRequiredDeviceCapabilities<\/key>\s*<array>\s*<string>arm64<\/string>\s*<\/array>/.test(plist);
    const hasUnusedSensitiveUsage = /<key>NS(Camera|Location|Microphone|PhotoLibrary|UserTracking)[^<]*UsageDescription<\/key>/.test(plist);
    const ok = hasDisplayName && hasJaRegion && hasExportCompliance && hasArm64 && !hasUnusedSensitiveUsage;
    push(
      "ios-info-plist",
      ok,
      ok
        ? "CFBundleDisplayName, CFBundleDevelopmentRegion=ja, ITSAppUsesNonExemptEncryption=false, arm64"
        : `displayName=${hasDisplayName} ja=${hasJaRegion} export=${hasExportCompliance} arm64=${hasArm64} unusedUsage=${hasUnusedSensitiveUsage}`,
    );
  } catch (err) {
    push("ios-info-plist", false, String(err));
  }

  // 3. iOS PrivacyInfo.xcprivacy & Xcode registration
  try {
    const privacyPath = "ios/App/App/PrivacyInfo.xcprivacy";
    const privacyExists = exists(privacyPath);
    const privacyXml = privacyExists ? read(privacyPath) : "";
    const pbx = read("ios/App/App.xcodeproj/project.pbxproj");
    const hasTrackingFalse = /<key>NSPrivacyTracking<\/key>\s*<false\/>/.test(privacyXml);
    const hasUserDefaults = privacyXml.includes("NSPrivacyAccessedAPICategoryUserDefaults") && privacyXml.includes("CA92.1");
    const registeredInPbx =
      pbx.includes("PrivacyInfo.xcprivacy in Resources") &&
      pbx.includes("path = PrivacyInfo.xcprivacy;");
    const ok = privacyExists && hasTrackingFalse && hasUserDefaults && registeredInPbx;
    push(
      "ios-privacy-manifest",
      ok,
      ok
        ? "PrivacyInfo.xcprivacy present, registered in Xcode Resources, UserDefaults CA92.1 declared"
        : `exists=${privacyExists} trackingFalse=${hasTrackingFalse} userDefaults=${hasUserDefaults} pbx=${registeredInPbx}`,
    );
  } catch (err) {
    push("ios-privacy-manifest", false, String(err));
  }

  // 4. iOS App Icon (1024x1024 opaque PNG)
  try {
    const iconBuf = fs.readFileSync(path.join(rootDir, "ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png"));
    const header = parsePngHeader(iconBuf);
    const ok = Boolean(header && header.width === 1024 && header.height === 1024 && !header.hasAlpha && header.colorType === 2);
    push(
      "ios-app-icon",
      ok,
      header
        ? `${header.width}x${header.height} PNG colorType=${header.colorType} hasAlpha=${header.hasAlpha}`
        : "Invalid PNG header",
    );
  } catch (err) {
    push("ios-app-icon", false, String(err));
  }

  // 5. Android SDK levels
  try {
    const vars = read("android/variables.gradle");
    const minSdk = Number(vars.match(/minSdkVersion\s*=\s*(\d+)/)?.[1] ?? 0);
    const compileSdk = Number(vars.match(/compileSdkVersion\s*=\s*(\d+)/)?.[1] ?? 0);
    const targetSdk = Number(vars.match(/targetSdkVersion\s*=\s*(\d+)/)?.[1] ?? 0);
    const ok = minSdk >= 24 && compileSdk >= MIN_GOOGLE_PLAY_TARGET_SDK && targetSdk >= MIN_GOOGLE_PLAY_TARGET_SDK;
    push("android-sdk-versions", ok, `minSdk=${minSdk} compileSdk=${compileSdk} targetSdk=${targetSdk}`);
  } catch (err) {
    push("android-sdk-versions", false, String(err));
  }

  // 6. AndroidManifest permissions & launcher exported flag
  try {
    const manifest = read("android/app/src/main/AndroidManifest.xml");
    const perms = [...manifest.matchAll(/<uses-permission\s+android:name="([^"]+)"/g)].map((m) => m[1]);
    const onlyInternet = perms.length === 1 && perms[0] === "android.permission.INTERNET";
    const launcherExported = /android:name="\.MainActivity"[\s\S]*?android:exported="true"/.test(manifest);
    const ok = onlyInternet && launcherExported;
    push("android-manifest-permissions", ok, `permissions=[${perms.join(", ")}] launcherExported=${launcherExported}`);
  } catch (err) {
    push("android-manifest-permissions", false, String(err));
  }

  // 7. Android launcher icons across all 5 densities
  try {
    const densities = ["mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"];
    const files = ["ic_launcher.png", "ic_launcher_round.png", "ic_launcher_foreground.png"];
    const missing = [];
    for (const d of densities) {
      for (const f of files) {
        const rel = `android/app/src/main/res/mipmap-${d}/${f}`;
        if (!exists(rel)) missing.push(rel);
      }
    }
    const ok = missing.length === 0;
    push("android-launcher-icons", ok, ok ? "All 15 launcher icon files present (mdpi..xxxhdpi)" : `Missing: ${missing.join(", ")}`);
  } catch (err) {
    push("android-launcher-icons", false, String(err));
  }

  // 8. Public privacy & support HTML pages
  try {
    const privacy = read("public/privacy.html");
    const support = read("public/support.html");
    const ok =
      privacy.includes('<html lang="ja">') &&
      privacy.includes(EXPECTED_APP_NAME) &&
      privacy.includes("./support.html") &&
      support.includes('<html lang="ja">') &&
      support.includes(EXPECTED_APP_NAME) &&
      support.includes("./privacy.html");
    push("public-legal-pages", ok, ok ? "public/privacy.html and public/support.html valid and cross-linked" : "Missing or invalid legal/support HTML");
  } catch (err) {
    push("public-legal-pages", false, String(err));
  }

  // 9. Store submission guide doc
  try {
    const doc = read("docs/design/TETO_STORE-SUBMISSION_PREP.md");
    const ok =
      doc.includes(EXPECTED_APP_ID) &&
      doc.includes("privacy.html") &&
      doc.includes("support.html") &&
      doc.includes("PrivacyInfo.xcprivacy");
    push("store-prep-doc", ok, ok ? "docs/design/TETO_STORE-SUBMISSION_PREP.md verified" : "Store prep doc missing required sections");
  } catch (err) {
    push("store-prep-doc", false, String(err));
  }

  return {
    ok: checks.every((c) => c.ok),
    checks,
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const rootDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
  const result = verifyStoreReadiness(rootDir);
  for (const check of result.checks) {
    console.log(`${check.ok ? "PASS" : "FAIL"} [${check.id}] ${check.message}`);
  }
  if (!result.ok) {
    process.exitCode = 1;
  }
}
