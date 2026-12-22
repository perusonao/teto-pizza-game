import type { CapacitorConfig } from '@capacitor/cli'

// iOS TestFlight (Owner decision 2026-12-19): `appId` / `appName` are the values registered in App Store Connect
// (Bundle ID `com.perusonao.tecchanpizza`, app name 「てっちゃんのピザ屋さん」). The iOS project
// (ios/App/App.xcodeproj PRODUCT_BUNDLE_IDENTIFIER, ios/App/App/Info.plist CFBundleDisplayName) carries the same values.
// Android (2026-12-20): the same Bundle ID / name are used by android/app/build.gradle (namespace / applicationId), the Java
// package of MainActivity and res/values/strings.xml. `npx cap sync android` does not rewrite those files.

const config: CapacitorConfig = {
  appId: 'com.perusonao.tecchanpizza',
  appName: 'てっちゃんのピザ屋さん',
  webDir: 'dist-app',
}

export default config
