import type { CapacitorConfig } from '@capacitor/cli'

// iOS TestFlight (Owner decision 2026-12-19): `appId` / `appName` are the values registered in App Store Connect
// (Bundle ID `com.perusonao.tecchanpizza`, app name 「てっちゃんのピザ屋さん」). The iOS project
// (ios/App/App.xcodeproj PRODUCT_BUNDLE_IDENTIFIER, ios/App/App/Info.plist CFBundleDisplayName) carries the same values.
// Android is NOT migrated yet: android/app/build.gradle (namespace / applicationId), the Java package of MainActivity and
// res/values/strings.xml still hold the M1 PoC placeholders (`com.example.tetopizza.poc` / `Tecchan Pizza PoC`). Moving
// Android to a shared ID is a separate task; `npx cap sync android` does not rewrite those files.
const config: CapacitorConfig = {
  appId: 'com.perusonao.tecchanpizza',
  appName: 'てっちゃんのピザ屋さん',
  webDir: 'dist-app',
}

export default config
