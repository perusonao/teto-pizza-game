// Launch splash artwork (in-app web/WebView splash + iOS LaunchScreen). Owner instruction 2026-12-21.
//
// SINGLE SOURCE: `scripts/assets/launch-splash-source.jpg` -- the Owner-approved dedicated splash
// (Tecchan holding a pizza in front of the shop, title "てっちゃんのピザ屋さん" at the bottom, portrait).
// To change the splash: overwrite that one file and run
//
//   node scripts/generate-launch-splash.cjs
//
// It writes:
//   - src/assets/splash/launch-splash.webp                       (in-app splash, src/components/LaunchSplash.tsx)
//   - ios/App/App/Assets.xcassets/Splash.imageset/*.png (x3)      (LaunchScreen.storyboard image "Splash")
// Nothing is redrawn; the image is only re-encoded (and the iOS copies flattened to opaque PNG).
const sharp = require("sharp");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const SRC = path.join(__dirname, "assets/launch-splash-source.jpg");
const WEB_OUT = path.join(ROOT, "src/assets/splash/launch-splash.webp");
const IOS_DIR = path.join(ROOT, "ios/App/App/Assets.xcassets/Splash.imageset");
// File names are fixed by Splash.imageset/Contents.json (1x / 2x / 3x slots all hold the same picture;
// the storyboard scales it to the screen, so the slot only sets its point size).
const IOS_FILES = ["splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"];

(async () => {
  const meta = await sharp(SRC).metadata();
  console.log("source", meta.width, "x", meta.height);
  const web = await sharp(SRC).webp({ quality: 86 }).toFile(WEB_OUT);
  console.log("wrote", path.relative(ROOT, WEB_OUT), web.size, "bytes");
  const png = await sharp(SRC).removeAlpha().png({ compressionLevel: 9, palette: true, quality: 92, effort: 10 }).toBuffer();
  for (const n of IOS_FILES) {
    await sharp(png).toFile(path.join(IOS_DIR, n));
    console.log("wrote", path.join(path.relative(ROOT, IOS_DIR), n), png.length, "bytes");
  }
})();
