// Native (Capacitor iOS / Android) app icon + splash generator (Owner instruction 2026-12-19).
//
// Uses ONLY the Owner-supplied master `scripts/assets/tecchan-app-icon-source.png` (same as
// scripts/generate-icons.cjs) -- crop / resize / centre on a flat cream canvas; nothing is redrawn.
//
// - iOS icon      : AppIcon-512@2x.png, 1024x1024, opaque (no alpha), square (iOS rounds it).
// - iOS splash    : 3 x 2732x2732, artwork centred (~1000px) on flat cream. LaunchScreen uses
//                   scaleAspectFill, so a portrait iPhone only shows the central ~46% width; the
//                   artwork is kept well inside that band so it never gets cut.
// - Android icon  : legacy + round mipmaps and adaptive foreground (artwork inside the 66/108 safe
//                   zone over the cream ic_launcher_background colour).
// - Android splash: drawable*/splash.png, artwork centred on cream (kept inside the short side).
//
// Run: node scripts/generate-native-assets.cjs
const sharp = require("sharp");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const SRC = path.join(__dirname, "assets/tecchan-app-icon-source.png");
const CREAM = { r: 252, g: 235, b: 211 }; // master's flat backdrop = Android ic_launcher_background
const INSET = 100; // drops the master's white rounded corners (same as generate-icons.cjs)

const IOS = path.join(ROOT, "ios/App/App/Assets.xcassets");
const RES = path.join(ROOT, "android/app/src/main/res");

async function art(size) {
  return sharp(SRC)
    .extract({ left: INSET, top: INSET, width: 1600 - INSET * 2, height: 1600 - INSET * 2 })
    .resize(size, size)
    .removeAlpha()
    .png()
    .toBuffer();
}

// Opaque cream canvas w x h with the artwork (square `artSize`) centred.
async function centred(w, h, artSize) {
  return sharp({ create: { width: w, height: h, channels: 3, background: CREAM } })
    .composite([{ input: await art(artSize), gravity: "centre" }])
    .removeAlpha()
    .png()
    .toBuffer();
}

async function write(buf, rel) {
  await sharp(buf).toFile(rel);
  console.log("wrote", path.relative(ROOT, rel));
}

async function main() {
  // iOS icon
  await write(await art(1024), path.join(IOS, "AppIcon.appiconset/AppIcon-512@2x.png"));

  // iOS splash (3 identical files, names fixed by Splash.imageset/Contents.json)
  const splash = await centred(2732, 2732, 1000);
  for (const n of ["splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"]) {
    await write(splash, path.join(IOS, "Splash.imageset", n));
  }

  // Android launcher icons
  const dens = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
  for (const [d, px] of Object.entries(dens)) {
    const dir = path.join(RES, `mipmap-${d}`);
    const square = await art(px);
    await write(square, path.join(dir, "ic_launcher.png"));
    const mask = Buffer.from(`<svg width="${px}" height="${px}"><circle cx="${px / 2}" cy="${px / 2}" r="${px / 2}"/></svg>`);
    await write(
      await sharp(square).ensureAlpha().composite([{ input: mask, blend: "dest-in" }]).png().toBuffer(),
      path.join(dir, "ic_launcher_round.png"),
    );
    // adaptive foreground: 108dp canvas, artwork <= 66dp safe zone; cream fill matches the background colour.
    const fg = px * 2.25;
    await write(await centred(fg, fg, Math.round(fg * (60 / 108))), path.join(dir, "ic_launcher_foreground.png"));
  }

  // Android splash
  const port = { mdpi: [320, 480], hdpi: [480, 800], xhdpi: [720, 1280], xxhdpi: [960, 1600], xxxhdpi: [1280, 1920] };
  for (const [d, [w, h]] of Object.entries(port)) {
    await write(await centred(w, h, Math.round(w * 0.7)), path.join(RES, `drawable-port-${d}/splash.png`));
    await write(await centred(h, w, Math.round(w * 0.7)), path.join(RES, `drawable-land-${d}/splash.png`));
  }
  await write(await centred(480, 320, 224), path.join(RES, "drawable/splash.png"));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
