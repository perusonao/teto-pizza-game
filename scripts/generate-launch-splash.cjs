// In-app launch splash artwork (web + native WebView). Owner instruction 2026-12-20.
//
// Uses ONLY the Owner-supplied master `scripts/assets/tecchan-app-icon-source.png` -- the same crop
// (INSET) and the same cream backdrop as scripts/generate-native-assets.cjs, i.e. the iOS LaunchScreen
// artwork (PR #1289). Nothing is redrawn. This is a PLACEHOLDER: a portrait 1170x2532 cream canvas with
// the artwork centred. The Owner-approved dedicated splash (Tecchan holding a pizza in front of the shop,
// title at the bottom, portrait) replaces it by overwriting src/assets/splash/launch-splash.webp -- the
// screen shows that one file full-bleed (object-fit: cover), so no code change is needed.
//
// Run: node scripts/generate-launch-splash.cjs
const sharp = require("sharp");
const path = require("path");

const SRC = path.join(__dirname, "assets/tecchan-app-icon-source.png");
const OUT = path.join(__dirname, "../src/assets/splash/launch-splash.webp");
const INSET = 100;
const W = 1170;
const H = 2532;
const ART = 430;
const CREAM = { r: 252, g: 235, b: 211 };

(async () => {
  const art = await sharp(SRC)
    .extract({ left: INSET, top: INSET, width: 1600 - INSET * 2, height: 1600 - INSET * 2 })
    .resize(ART, ART)
    .removeAlpha()
    .png()
    .toBuffer();
  const info = await sharp({ create: { width: W, height: H, channels: 3, background: CREAM } })
    .composite([{ input: art, gravity: "centre" }])
    .webp({ quality: 88 })
    .toFile(OUT);
  console.log("wrote", OUT, info.size, "bytes");
})();
