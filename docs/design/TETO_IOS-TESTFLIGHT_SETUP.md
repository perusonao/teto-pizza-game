# iOS TestFlight — 署名・アップロードの仕組みと Owner の初回作業

Owner 決定（2026-12-19）: TestFlight（iPhone 実機テスト）を前倒し。課金なし・プッシュ通知なし・日本のみ・日本語のみ。
ワークフロー: `.github/workflows/ios-testflight.yml`（Actions → **iOS TestFlight (manual)** → Run workflow、`main` のみ）。

| 項目 | 値 |
|---|---|
| Bundle ID | `com.perusonao.tecchanpizza`（`capacitor.config.ts` / `ios/App/App.xcodeproj` Debug・Release） |
| アプリ名（ホーム画面） | てっちゃんのピザ屋さん（`Info.plist` `CFBundleDisplayName`。ホーム画面では長いため「てっちゃんのピ…」のように省略表示されうる） |
| バージョン | `MARKETING_VERSION` 1.0（実行時の入力で上書き可） |
| ビルド番号 | `CURRENT_PROJECT_VERSION` = `<run_number>.<run_attempt>`（実行ごとに一意・単調増加） |
| 輸出コンプライアンス | `ITSAppUsesNonExemptEncryption = false`（下記 §4） |
| Android | 同じ Bundle ID `com.perusonao.tecchanpizza` に統一済み（2026-12-20）。APK の作り方・入れ方: `docs/design/TETO_ANDROID-APK_SETUP.md` |

## 1. 署名方式の比較と選定

| 方式 | 証明書が実行ごとに増えるか | Owner の準備 | 公開リポジトリでの扱い | 判定 |
|---|---|---|---|---|
| A. 自動署名 + API キー（`-allowProvisioningUpdates`、ローカル鍵） | **増える**: 毎回まっさらなランナーには秘密鍵が無いので Xcode が新しい証明書を作る。Apple Distribution 証明書の上限に当たる | 少ない | 問題なし | 不採用 |
| B. 自動署名 + クラウド管理証明書（Admin キー） | 増えない（Apple 側に鍵がある）。ただし archive 段の開発署名は端末未登録だと失敗しやすく、フォーラムでは API キーとの組み合わせで「証明書が見つからない」「権限エラー」の報告が続いている。ここで再現・検証する手段が無い | 少ない | 問題なし | 不採用（再現性の根拠が弱い） |
| C. fastlane match | 増えない（1 組を暗号化保存して再利用） | **非公開の保存先**（別の private リポジトリ or S3/GCS）+ `MATCH_PASSWORD` + 保存先の認証情報 + Ruby/fastlane 導入 | このリポジトリには置けない | 不採用（1 アプリ・1 人運用には過剰） |
| **D. 証明書 (.p12) とプロファイルを Secrets に保存して再利用（採用）** | **増えない**: Owner が 1 回作った 1 組を毎回読み込むだけ。ランナーは新規作成しない（ワークフローに `-allowProvisioningUpdates` 無し、テストで固定） | 証明書 1 枚・プロファイル 1 個を作り Secrets に 3 つ登録（下記 §2） | Secrets は暗号化保存。ジョブは手動実行・`main` のみ | **採用** |

採用理由: 上限に当たらないことが仕組みで保証され（作成処理そのものが CI に無い）、外部サービスも追加の保存先も要らない。証明書・プロファイルとも有効期限は 1 年なので、年 1 回 §2 をやり直すだけ。

## 2. Owner の初回作業（値はチャットや PR に書かない）

GitHub: Settings → Secrets and variables → Actions → **New repository secret**。

| Secret | 中身 | 作り方 |
|---|---|---|
| `ASC_API_KEY_ID` / `ASC_API_ISSUER_ID` / `ASC_API_KEY_P8` | App Store Connect API キー（登録予定のもの。`.p8` は中身そのまま） | 済（予定どおり） |
| `IOS_DIST_CERT_P12_BASE64` | Apple Distribution 証明書と秘密鍵の .p12 を base64 にした 1 行 | 下記 2-1 |
| `IOS_DIST_CERT_PASSWORD` | 上記 .p12 のパスワード | 下記 2-1 で自分で決める |
| `IOS_APPSTORE_PROFILE_BASE64` | App Store 用プロビジョニングプロファイル（.mobileprovision）を base64 にした 1 行 | 下記 2-2 |

Team ID はプロファイルから自動で読むので Secret 不要。

### 2-1. Apple Distribution 証明書（.p12）

Mac が無くても OpenSSL で作れる（macOS / Linux / Windows の WSL）。リポジトリの**外**で作業する。

```bash
bash scripts/ios/make-distribution-p12.sh csr ~/ios-signing
```

1. developer.apple.com → Certificates, Identifiers & Profiles → Certificates → ＋ → **Apple Distribution** → `~/ios-signing/dist.csr` をアップロード → `.cer` をダウンロード。

```bash
bash scripts/ios/make-distribution-p12.sh p12 ~/ios-signing ~/Downloads/distribution.cer
```

2. パスワードを聞かれるので決めて入力（= `IOS_DIST_CERT_PASSWORD`）。`~/ios-signing/dist.p12.base64` の中身を `IOS_DIST_CERT_P12_BASE64` に貼る。
3. 登録後、`~/ios-signing` はパスワードマネージャー等の安全な場所へ移すか削除（秘密鍵が入っている）。

Mac がある場合: キーチェーンアクセス → 証明書アシスタントで CSR を作り、発行された証明書を「書き出す」で .p12 にし、`base64 -i dist.p12 | tr -d '\n'` の結果を登録してもよい。

### 2-2. App Store 用プロファイル

1. Identifiers に `com.perusonao.tecchanpizza` があることを確認（App Store Connect 登録時に作成済みの想定。Capabilities は追加不要）。
2. Profiles → ＋ → Distribution の **App Store Connect** → App ID `com.perusonao.tecchanpizza` → 証明書は 2-1 のもの → 名前は任意（例 `Tecchan Pizza App Store`）→ ダウンロード。
3. `base64 -i Tecchan_Pizza_App_Store.mobileprovision | tr -d '\n'`（Linux は `base64 -w0 <file>`）の結果を `IOS_APPSTORE_PROFILE_BASE64` に登録。

ワークフローは、プロファイルが Bundle ID 一致・端末リスト無し・`get-task-allow=false`（= 配布用）であることを確かめ、違えば止まる。

### 2-3. 実行

1. この PR が `main` にマージされた後、Actions → **iOS TestFlight (manual)** → Run workflow（Branch: main）。
   - 最初は `upload` のチェックを外して実行すると、署名・書き出しまでを確かめられる（App Store Connect には送らない）。
   - 問題なければ `upload` をオンで再実行。
2. 成功後 5〜30 分ほどで App Store Connect → TestFlight にビルドが出る。初回はビルドに「輸出コンプライアンス情報」を聞かれない（Info.plist で宣言済み）。
3. TestFlight → 内部テスト → グループを作り、自分（App Store Connect のユーザー）を追加 → iPhone の TestFlight アプリからインストール。

## 3. 安全策（公開リポジトリ）

- トリガーは `workflow_dispatch` のみ。PR・push・schedule では動かない（書き込み権限のある人だけが実行できる）。`main` 以外の ref では実行されない。
- `permissions: {}`、ジョブは `contents: read` のみ。チェックアウトは `persist-credentials: false`。
- Secrets は必要なステップの `env` だけで受け取り、スクリプト本文に `${{ }}` を埋め込まない。値はログに出さない。
- 署名済み .ipa / .xcarchive・鍵は artifact にしない。一時キーチェーン・プロファイル・API キーは `always()` で削除。
- これらは `scripts/ios/ios-testflight.test.mjs`（PR 時は **iOS pipeline tests** ワークフロー）で固定している。

## 4. 輸出コンプライアンス（`ITSAppUsesNonExemptEncryption = false`）の根拠

- アプリ（`src/`）に独自の暗号処理は無い（`crypto.subtle` 等の利用なし）。通信は WKWebView の標準 HTTPS（OS が提供する TLS）のみ。
- Firebase（Auth 匿名ログイン・Firestore・Functions のランキング）も Firebase JS SDK が WebView の `fetch` / WebSocket（HTTPS / WSS）で通信するだけで、SDK 自体が暗号アルゴリズムを実装・同梱しているわけではない。認証トークンの署名はサーバー側。
- OS 標準の HTTPS のみを使うアプリは、Apple の案内上「免除される暗号化」に当たり、`false` の宣言でよい。独自暗号・独自 TLS ライブラリ・E2E 暗号化等を将来入れる場合は見直す。
- なお TestFlight ビルドは Firebase 設定（`VITE_FIREBASE_*`）を渡さずにビルドするため、ランキングはオフ（オフラインでプレイ可）。アプリのオリジン（`capacitor://localhost`）から Firebase へつなぐかは別途 Owner 判断。

## 5. アイコン・スプラッシュ

> **2026-12-19 更新**: Owner 指示により正式素材へ差し替え済み。`node scripts/generate-native-assets.cjs` で iOS / Android の全アイコン・スプラッシュを `scripts/assets/tecchan-app-icon-source.png` から再生成できる（切り抜き・縮小・中央配置のみ。背景はクリーム `#FCEBD3`）。以下は差し替え前の経緯と手順メモ。

`ios/App/App/Assets.xcassets` の `AppIcon-512@2x.png`（1024×1024）と `Splash.imageset`（2732×2732 ×3）は **Capacitor テンプレートの既定画像そのもの**（`@capacitor/cli` の `ios-spm-template` とバイト一致）。TestFlight 内部テストは審査が無いので仮のままでも配布はできるが、ホーム画面には Capacitor のロゴが出る。

差し替え方（正式素材は Web 版と同じ `scripts/assets/tecchan-app-icon-source.png` を想定。使うかは Owner 判断）:

- **アイコン**: 1024×1024・不透明（アルファ無し）・角丸なしの PNG を `AppIcon-512@2x.png` と同名で置き換える（`Contents.json` は 1 枚指定のまま）。例: `node -e "require('sharp')('scripts/assets/tecchan-app-icon-source.png').extract({left:100,top:100,width:1400,height:1400}).resize(1024).removeAlpha().png().toFile('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')"`（`scripts/generate-icons.cjs` と同じ内側 100px クロップ）。
- **スプラッシュ**: 2732×2732 の PNG 3 枚（`splash-2732x2732.png` / `-1` / `-2`）を同名で置き換える。中央 1200px 程度に絵を収め、背景は単色にする（端末ごとに中央から切り抜かれる）。
- または `@capacitor/assets` を使い、`assets/icon.png`（1024）・`assets/splash.png`（2732）を置いて `npx @capacitor/assets generate --ios`。
- 差し替えは UI 変更なので、HV ポリシー（`docs/decisions/TETO_HUMAN-VERIFICATION-POLICY.md`）の対象かを確認してから別 PR で行う。

## 6. 既知の制約・未確認

- この仕組みは **macOS ランナーで一度も実行していない**（作成セッションの環境は Linux で Xcode が無い）。構文検証・静的テスト・`npm run build:app`・`npx cap sync ios` まで確認済み。初回の手動実行で問題が出たら、失敗したステップ名とログを PR / Issue に記録する。
- ランナーは `macos-26`（既定 Xcode 26.x）。Apple の最低 SDK 要件が変わったらラベルか Xcode を見直す。
- アップロードは `xcrun altool --upload-app`（API キー認証）。将来 altool が使えなくなった場合は ExportOptions の `destination` を `upload` にし `-authenticationKeyPath` 等で送る方式へ切り替える。
- `CFBundleDevelopmentRegion` は `ja` へ更新済み（日本語のみ配信）。プライバシーマニフェスト（`ios/App/App/PrivacyInfo.xcprivacy`、`UserDefaults` 理由 `CA92.1`・トラッキングなし）も登録済み。ストア提出全体の手順は `docs/design/TETO_STORE-SUBMISSION_PREP.md` を参照。
