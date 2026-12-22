# Android AAB（Google Play 内部テスト配布用・リリース署名）— CI ビルドと取得手順

Google Play 内部テストトラックにアップロードするための**署名付き Android App Bundle（`.aab`）**を GitHub Actions でビルドする手順と設計メモです。

ワークフロー: `.github/workflows/android-aab.yml`（Actions → **Android AAB (Google Play internal)**）

> **デバッグ APK との分離**:
> 直接インストール用のデバッグ APK（`.github/workflows/android-apk.yml` / `android/app/debug.keystore`）とは完全に分離しています。
> 本ワークフローは Google Play 用のアップロード鍵（GitHub Secrets 管理）で署名されたリリース `.aab` のみを生成します。

| 項目 | 値 |
|---|---|
| applicationId / namespace | `com.perusonao.tecchanpizza` |
| アプリ名 | てっちゃんのピザ屋さん |
| ビルドタスク | `./gradlew --no-daemon bundleRelease` |
| versionName | `1.0.<run_number>`（手動実行時に `version_name` 入力で上書き可能） |
| versionCode | `実行番号 × 10 + 試行回数（最大 9）`（Google Play の単調増加要件を満たす） |
| アップロード鍵証明書 SHA-256（公開指紋） | `FA:31:C2:12:C2:0E:E3:28:BD:A8:67:86:22:40:62:D4:46:0F:E5:16:64:F6:6F:DA:45:8A:88:A5:25:93:D5:A9` |
| minSdk / targetSdk | 24（Android 7.0）/ 36 |
| Firebase | 渡さない（iOS TestFlight / Android debug APK と同じ「Firebase 未設定」状態） |
| Artifact 名 | `tecchanpizza-play-internal-aab`（保持期間 14 日） |

## 1. GitHub Secrets（名前のみ）

リポジトリの **Settings → Secrets and variables → Actions** に以下の 4 つを登録しています（値はリポジトリ・ドキュメント・ログ・PR 本文のいずれにも記載しません）。

| Secret 名 | 用途 |
|---|---|
| `ANDROID_UPLOAD_KEYSTORE_BASE64` | Google Play アップロード用キーストア（PKCS12, RSA 2048-bit）の Base64 文字列 |
| `ANDROID_UPLOAD_KEYSTORE_PASSWORD` | キーストアのパスワード |
| `ANDROID_UPLOAD_KEY_ALIAS` | 署名鍵のエイリアス |
| `ANDROID_UPLOAD_KEY_PASSWORD` | 署名鍵のパスワード |

- キーストアファイル（`*.jks` / `*.keystore`）は `.gitignore` で除外されており、リポジトリにコミットされません（例外は公開デバッグ鍵 `android/app/debug.keystore` のみ）。
- CI 実行時は `$RUNNER_TEMP/android-upload-signing/`（`umask 077`）に一時展開され、`if: always()` ステップで必ず削除されます。
- Gradle（`android/app/build.gradle`）は上記 4 つの環境変数がすべて揃ったときのみ `signingConfigs.release` を有効化します。

## 2. CI で AAB をビルドする

### 手動実行（`main` マージ後）

1. GitHub リポジトリの **Actions** タブを開く。
2. 左メニューから **Android AAB (Google Play internal)** を選ぶ。
3. **Run workflow** をクリック（必要なら `version_name` を指定。空欄なら `1.0.<run_number>`）。

### PR での自動検証

`android/**`・`scripts/android/**`・`.github/workflows/android-aab.yml`・`capacitor.config.ts`・本ドキュメントを変更した同一リポジトリ内の PR でも自動実行され、ビルド・署名・証明書指紋・マニフェスト（`com.perusonao.tecchanpizza` / `versionCode` / `versionName`）を検証します。フォーク PR ではジョブを実行しません。

## 3. AAB Artifact の取得方法

### ブラウザ（GitHub UI）から取得

1. GitHub → **Actions** → **Android AAB (Google Play internal)** → 対象の緑色の実行を開く。
2. ページ下部の **Artifacts** セクションにある `tecchanpizza-play-internal-aab` をクリックして ZIP をダウンロードする（GitHub へのログインが必要）。
3. ZIP を展開すると以下の 2 ファイルが入っている:
   - `tecchanpizza-play-<versionName>-vc<versionCode>.aab`（Google Play 提出用本体）
   - `BUILD-INFO.txt`（コミット SHA・AAB の SHA-256・公開証明書 SHA-256 などのメタ情報）

### GitHub CLI（`gh`）から取得

```bash
gh run download <RUN_ID> -R perusonao/teto-pizza-game -n tecchanpizza-play-internal-aab -D ./aab-artifact
```

※ Artifact の保持期間は 14 日間です。期限切れの場合は再度ワークフローを実行してください。

## 4. Google Play Console（内部テスト）へのアップロード手順

1. Google Play Console でアプリ（`com.perusonao.tecchanpizza`）を開く。
2. **テスト → 内部テスト → 新しいリリースを作成** を開く。
3. Play アプリ署名（Play App Signing）を有効にし、取得した `tecchanpizza-play-*.aab` をアップロードする。
4. リリース名・リリースノートを入力して **次へ → 内部テストとして公開**。

> **注意**: デバッグ署名 APK（`android-apk.yml`）が入っている端末に Play 内部テスト版を入れる場合は、署名が異なるため先にデバッグ版を**アンインストール**する必要があります。
