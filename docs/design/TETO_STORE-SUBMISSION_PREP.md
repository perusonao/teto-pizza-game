# ストア提出準備チェックリスト・掲載情報ドラフト（iOS App Store / Google Play）

最終更新: 2027-01-02 / 対象アプリ: **てっちゃんのピザ屋さん**（Bundle ID / Application ID: `com.perusonao.tecchanpizza`）

本ドキュメントは、iOS App Store および Google Play への初回提出（内部テスト / クローズドテスト / 製品版審査）に向けて、**リポジトリ側で完了済みの準備**と**外部アカウント・Owner 判断が必要な残作業**を一元管理するガイドです。

関連ドキュメント:
- iOS TestFlight 署名・CI 配布手順: `docs/design/TETO_IOS-TESTFLIGHT_SETUP.md`
- Android AAB（Google Play 内部テスト）署名・CI ビルド手順: `docs/design/TETO_ANDROID-AAB_SETUP.md`
- Android デバッグ APK 手順: `docs/design/TETO_ANDROID-APK_SETUP.md`
- ブラウザ版独自ドメイン移行手順（Cloudflare Pages）: `docs/design/TETO_CLOUDFLARE-PAGES_MIGRATION_2026-12-24.md`

---

## 1. 準備状況サマリ

| カテゴリ | 項目 | 状態 | 根拠 / 備考 |
|---|---|---|---|
| アプリ識別子 | Bundle ID / Application ID 統一 (`com.perusonao.tecchanpizza`) | 済 | `capacitor.config.ts`, `ios/App/App.xcodeproj`, `android/app/build.gradle`, `strings.xml` |
| アプリ名 | 表示名統一 (`てっちゃんのピザ屋さん`) | 済 | `Info.plist` (`CFBundleDisplayName`), `strings.xml` (`app_name`) |
| iOS 設定 | 輸出コンプライアンス (`ITSAppUsesNonExemptEncryption = false`) | 済 | `ios/App/App/Info.plist` |
| iOS 設定 | プライバシーマニフェスト (`PrivacyInfo.xcprivacy`) | 済 | `ios/App/App/PrivacyInfo.xcprivacy` (`UserDefaults` `CA92.1`、トラッキングなし) |
| iOS 設定 | 既定言語 (`CFBundleDevelopmentRegion = ja`) | 済 | `ios/App/App/Info.plist` / `project.pbxproj` |
| iOS ビルド | TestFlight 手動ワークフロー (`.github/workflows/ios-testflight.yml`) | 済 | `scripts/ios/ios-testflight.test.mjs` で静的検証済み（macOS ランナー初回実行は Owner 作業） |
| Android 設定 | `minSdk 24` / `targetSdk 36` / `compileSdk 36` | 済 | `android/variables.gradle`（Google Play API 35+ 要件クリア） |
| Android 設定 | 最小権限 (`INTERNET` のみ・危険権限なし) | 済 | `android/app/src/main/AndroidManifest.xml` |
| Android ビルド | リリース署名 AAB ワークフロー (`.github/workflows/android-aab.yml`) | 済 | `scripts/android/android-aab.test.mjs` で検証済み |
| アイコン・スプラッシュ | iOS 1024×1024（透過なし）/ Android 5密度アイコン・スプラッシュ | 済 | `scripts/generate-native-assets.cjs`, `scripts/generate-launch-splash.cjs` |
| 法務・サポートページ | `public/privacy.html` / `public/support.html` | 済 | `main` マージ・デプロイ後に公開 URL として利用可能（連絡先表記は Owner 確認） |
| 自動検証 | ストア提出前チェック (`scripts/store/verify-store-readiness.mjs`) | 済 | `node --test scripts/store/store-readiness.test.mjs` |
| ストア用画像 | App Store スクリーンショット / Play フィーチャーグラフィック (1024×500) | **未（Owner 作業）** | 実機または実画面キャプチャと文言確認が必要 |
| コンソール登録 | App Store Connect / Google Play Console 入力・提出・審査対応 | **未（外部アカウント）** | Apple Developer / Google Play Console アカウント操作が必要 |

---

## 2. 公開 URL 候補（プライバシーポリシー / サポート）

本 PR が `main` へマージされ、GitHub Pages（または Cloudflare Pages）へデプロイされると以下の URL が公開されます。

| 用途 | GitHub Pages（現行本番） | Cloudflare Pages（移行先候補） |
|---|---|---|
| プライバシーポリシー URL | `https://perusonao.github.io/teto-pizza-game/privacy.html` | `https://pizza.sonaogames.com/privacy.html` |
| サポート URL | `https://perusonao.github.io/teto-pizza-game/support.html` | `https://pizza.sonaogames.com/support.html` |

> **Owner 確認ポイント**:
> - `public/support.html` の連絡先は現在 GitHub Issues（`https://github.com/perusonao/teto-pizza-game/issues`）を案内しています。ストア審査やユーザー対応用に専用の連絡先メールアドレスやお問い合わせフォームを併記したい場合は、`public/support.html` を更新してください。
> - `public/privacy.html` の開発者表記は `perusonao` としています。ストアの開発者名義（個人名・屋号など）と揃える必要がある場合は更新してください。

---

## 3. Apple App Store（iOS）提出チェックリスト & 入力ドラフト

### 3-1. 基本情報・配信設定（Owner 判断前提）

| App Store Connect 項目 | 推奨設定 / ドラフト値 | 備考 |
|---|---|---|
| アプリ名（最大 30 文字） | `てっちゃんのピザ屋さん` | 11 文字 |
| サブタイトル（最大 30 文字） | `生地から焼く本格ピザ作りゲーム` | 15 文字（案・Owner 調整可） |
| Bundle ID | `com.perusonao.tecchanpizza` | 固定済み |
| プライマリ言語 | 日本語 | `CFBundleDevelopmentRegion = ja` |
| カテゴリ | プライマリ: ゲーム（シミュレーション）／セカンダリ: ゲーム（ファミリー） | 案・Owner 調整可 |
| 価格・配信地域 | 無料・日本のみ（2026-12-19 Owner 決定） | 課金なし・広告なし |
| 年齢制限指定 | `4+` 相当 | 暴力・性的表現・ギャンブル・外部課金・UGC なし |
| 輸出コンプライアンス | 暗号化なし / 免除 (`ITSAppUsesNonExemptEncryption = false`) | `Info.plist` に宣言済み |

### 3-2. ストア掲載文言ドラフト（iOS / Android 共通ベース）

- **プロモーションテキスト（iOS・最大 170 文字）**:
  > 生地を伸ばして、ソースを塗って、具材をのせて、窯で焼く。てっちゃんと一緒に本格ピザを作ってお店を育てよう！完全オフラインでも遊べるピザ作りシミュレーション。
- **概要 / 詳しい説明（ドラフト）**:
  > てっちゃんと一緒に、生地から焼き上げまで手作りのピザ屋さんを営むシミュレーションゲームです。
  >
  > ■ こだわりのピザ作り工程
  > ・生地を伸ばして形を整える
  > ・ソースを塗り、チーズや具材をバランスよくトッピング
  > ・焼き加減を見極めて窯から取り出し、きれいにカット
  >
  > ■ お店を育てて新しいレシピを発見
  > ・お客さんの注文にこたえて評判とコイン（Pitz）を集めよう
  > ・市場で新しい食材を仕入れて、メニュー開発で未知のピザを発見！
  > ・常連さんの注文や特別注文、ランチラッシュなどやりこみ要素も充実
  > ・発見したピザは「ピザ図鑑」に記録されます
  >
  > ■ 安心して遊べる設計
  > ・完全オフラインでプレイ可能
  > ・アプリ内課金なし・第三者広告なし・アカウント登録不要
- **キーワード（iOS・カンマ区切り最大 100 文字・案）**:
  > `ピザ,料理,シミュレーション,お店屋さん,クッキング,イタリアン,レシピ,オフライン,てっちゃん`
- **リリースノート（初回 v1.0 案）**:
  > 「てっちゃんのピザ屋さん」をリリースしました！生地伸ばしからトッピング、焼き上げ、メニュー開発まで、てっちゃんと一緒にピザ作りをお楽しみください。

### 3-3. App Privacy（プライバシーの慣行）回答ドラフト

- **現行オフラインビルド（`VITE_FIREBASE_*` 未設定）**:
  - 「このアプリからデータを収集しますか？」→ **いいえ、このアプリからデータを収集しません**
  - トラッキング目的でのデータ使用 → **いいえ**
- **将来、アプリ版でも Firebase 週間ランキングを有効化する場合**:
  - Firebase 匿名認証 ID（ユーザー ID / 匿名）・表示名・ランキングスコアの収集を「アプリの機能」目的・ユーザーに紐づかないデータとして申告し、`PrivacyInfo.xcprivacy` と `public/privacy.html` も合わせて見直すこと。

### 3-4. App Review 審査用メモ（コピペ用ドラフト）

```text
This app ("てっちゃんのピザ屋さん") is a standalone offline pizza-making simulation game in Japanese.
- No account registration or login is required.
- No in-app purchases, subscriptions, or third-party advertisements are included.
- All game progress is stored locally on the device.
- How to test: Launch the app -> tap an order on the Order Board -> stretch dough, spread sauce, place toppings, bake in the oven, and serve the pizza.
```

### 3-5. Owner 残作業（App Store Connect）

- [ ] Apple Developer Program 登録・契約・口座/税務情報（無料アプリでも契約同意が必要）
- [ ] GitHub Secrets（`ASC_API_KEY_*`, `IOS_DIST_CERT_*`, `IOS_APPSTORE_PROFILE_BASE64`）設定確認
- [ ] `iOS TestFlight (manual)` ワークフローを `main` で初回実行し、実機 TestFlight 動作確認（特にセーブ永続化・強制終了後復帰）
- [ ] スクリーンショット作成・アップロード（iPhone 6.9インチ 1320×2868 または 6.5インチ 1284×2778 等、最低 3〜5 枚推奨）
- [ ] プライバシーポリシー URL / サポート URL の登録（デプロイ後に疎通確認）
- [ ] App Privacy・年齢制限・配信地域・審査用メモ入力 → 審査提出

---

## 4. Google Play（Android）提出チェックリスト & 入力ドラフト

### 4-1. 基本情報・ストア掲載ドラフト

| Google Play Console 項目 | 推奨設定 / ドラフト値 | 備考 |
|---|---|---|
| アプリ名（最大 30 文字） | `てっちゃんのピザ屋さん` | 11 文字 |
| 簡単な説明（最大 80 文字） | `生地伸ばしから焼き上げまで！てっちゃんとお店を育てるオフライン対応のピザ作りゲーム。` | 43 文字 |
| 詳しい説明 | §3-2 の概要ドラフトを使用 | 最大 4,000 文字 |
| カテゴリ | ゲーム → シミュレーション | 案・Owner 調整可 |
| 価格・配布国 | 無料・日本 | 課金なし・広告なし |
| 広告の宣言 | いいえ、アプリに広告は含まれていません | 第三者広告 SDK なし |
| アプリアクセス | すべての機能に制限なくアクセス可能 | ログイン不要 |

### 4-2. データセーフティ（Data Safety）回答ドラフト

- **現行オフラインビルド（`VITE_FIREBASE_*` 未設定）**:
  - ユーザーデータの収集または共有 → **いいえ**
  - 端末内保存（`SharedPreferences`）のみのため、外部送信なし
- **将来、アプリ版でも Firebase 週間ランキングを有効化する場合**:
  - Firebase 匿名認証 ID・スコア等の収集を「アプリの機能」として申告し、転送時の暗号化（HTTPS/TLS）あり・データ削除リクエスト対応ありと設定すること。

### 4-3. ストア掲載アセット要件（Owner 作成待ち）

- [ ] アプリアイコン: **512×512 PNG**（32bit・最大 1MB。`scripts/assets/tecchan-app-icon-source.png` から切り出し可）
- [ ] フィーチャーグラフィック: **1024×500 PNG または JPEG**（必須）
- [ ] スマートフォン用スクリーンショット: **2〜8 枚**（16:9 または 9:16、短辺 320px 以上・長辺 3840px 以下）

### 4-4. Owner 残作業（Google Play Console）

- [ ] Google Play デベロッパーアカウント登録・本人確認
- [ ] `Android AAB (Google Play internal)` ワークフロー実行・`tecchanpizza-play-internal-aab` 取得
- [ ] Play アプリ署名（Play App Signing）有効化・内部テストトラックへ AAB アップロード・実機動作確認
- [ ] プライバシーポリシー URL 登録・データセーフティ・コンテンツレーティング（IARC）・ターゲット層設定
- [ ] 個人アカウントの場合: クローズドテスト要件（テスター 12 人以上・14 日間継続オプトイン）をクリア後に製品版リリース申請

---

## 5. Issue #1458 の現況整理（重複作業の防止）

Issue #1458（`テストプレイ125残件: 市場枠・カット判定・特別注文の在庫警告`）については、以下のとおり**進行可能な 2 項目が PR #1457（commit `97fe8b6`）で既に `main` へマージ済み**です。

- **マージ済み（PR #1457）**:
  1. 特別注文の在庫警告（不足時の市場補充ハイライト導線、在庫ギリギリ `have === need` 事前警告、解放済みカード在庫バッジ）
  2. 市場枠（仕入れ枠）入れ替え画面の UX 改善（現在在庫表示、「在庫が少ない順」ソート）
- **未完了（Owner 判断待ちのため本 PR では未変更）**:
  1. 市場枠の枠数・仕様そのものの見直し（`src/logic/progression/shopScale.ts` の `supplySlots` 10 / 20 / 30 は Owner 決定値）
  2. カット判定（Issue #1458 に具体症状が未記載であり、採点・判定の決定値変更には `AGENTS.md` 上 Owner 判断または根拠 Issue が必要）
