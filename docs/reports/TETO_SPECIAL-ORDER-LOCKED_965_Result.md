# Issue #965 特別注文（未解放）画面：空白の解消と進捗表示・条件文の改善 — Result Report

- 日付: 2026-12-02
- Issue: #965
- ベース `main`: `2adde81`
- ブランチ: `feat/special-order-locked-ui-965`
- 参考モック: `docs/ui-review-2026-12-02/special-order-mock.jpg`（方向性の参考。数値・文言は既存仕様が正）
- 対象範囲: 特別注文（ミッション選択）画面の**未解放表示**のみ（`src/state/dinnerView.ts`、`src/screens/DinnerMissionScreen.tsx`、`src/App.tsx`、`src/App.css`）。解放条件・報酬・制限時間・★ゲート・セーブ形式のロジックおよび解放済みカード／詳細画面の既存表示は未変更。

---

## 1. 変更内容

| 課題（Issue #965） | 変更前（`2adde81`） | 変更後（本 PR） |
|---|---|---|
| 未解放カード 2 枚の下に画面の 6 割以上の空白がある | カード 2 枚の下端が 312px（390×844 の **63.0% が空白**、罫線背景のみ） | 未解放ミッションがあるとき、下半分の空白に **「メニュー開発の進み具合」カード**（段階の開発済み品数／総数、進捗バー、`✨ あとN品で特別注文 Xが解放` ピル）、**次の解放予告カード**（汎用ピザアイコン・対象種類数・残りバッジ）、**下部応援メッセージ** を配置して目標表示へ転換 |
| 「ピザ 4 種類」と「あとN品メニュー開発すると解放」が混ざって読みにくい | 未解放カード内に `ピザ 4 種類` と `あとN品メニュー開発すると解放` がラベルなしで縦並び | 未解放カードに `未解放` バッジを付け、**`[作るピザ] ピザ 4 種類`** と **`[解放条件] あとN品メニュー開発すると解放`**（legacy は `あとN種類のピザを発見すると解放`）を点線区切り＋専用ラベル付きの 2 行に分離 |
| 解放済み状態の維持 | 解放済みカードはボタン（対象ピザ一覧＋`くわしく見る →`）で詳細画面へ遷移 | 解放済みカードおよび `DinnerMissionDetail` は未変更。全ミッション解放時は進捗パネルを非表示にし、従来の解放後表示をそのまま維持 |
| 非ネタバレ（プライバシー）契約 | 未解放カードは件数のみ保持し未発見レシピ情報を DOM に出さない | 新設の `dinnerLockedProgressView` もロック済みカードの件数と段階進捗のみを参照（未発見レシピ名・説明・ID を一切 DOM に出さない）。汎用ピザ SVG アイコンも食材情報を持たない |

### 変更ファイル

- `src/state/dinnerView.ts` — 純粋ビューモデル `DinnerLockedProgressView` / `dinnerLockedProgressView` を追加（既存型 `DinnerMissionCardView`・既存関数のシグネチャと挙動は未変更）
- `src/screens/DinnerMissionScreen.tsx` — 未解放カードの 2 行分離レイアウト（`作るピザ`／`解放条件`）と、`DinnerLockedProgressPanel`（進捗カード・プログレスバー・次の解放ピル・次の解放予告カード・下部メッセージ）を追加。`shop?: ShopProgressState` を任意 prop で受け取り段階カウントを図鑑・ホームと一致させた
- `src/App.tsx` — `<DinnerMissionScreen>` に `shop={state.shop}` を渡す 1 行のみ追加
- `src/App.css` — 未解放カードのラベル分離スタイルと下半分目標表示エリア（`.dinner-goal-area` / `.dinner-progress-card` / `.dinner-progress-bar` / `.dinner-preview-card` / `.dinner-progress-footer`）を追加。`max-height: 810px` のコンパクト調整により `390×844`・`360×800` の両方で 1 画面フィット
- テスト追加・更新:
  - `src/state/dinnerView.test.ts` — `dinnerLockedProgressView` の単体テスト追加（全解放時 `null`、最短解放ミッション選択、プライバシー検証）
  - `src/screens/DinnerMissionScreen.test.tsx` — legacy モードでのラベル分離・進捗パネル表示・全解放時非表示・DOM 全件リーク検査を追加
  - `src/screens/DinnerMissionScreen.shop.test.tsx` — shop モード専用テストを新設（`1/12`・`5/12`・1 解放＋1 未解放・全解放・段階未解放 `判明` レシピ除外・DOM プライバシー検証）
  - `e2e/dinner-locked-965.spec.ts` — `390×844` / `360×800` 両ビューポートで 1 画面収まり・空白解消・ラベル分離・非ネタバレ・1 解放＋1 未解放・全解放時の回帰を検証

---

## 2. 仕様・モックとの論点（Owner 確認事項）

仕様や既存ロジックとモックの間にある論点は勝手に変更せず、既存仕様（ロジック・数値不変）を正として実装したうえで以下に整理しました。方針の変更があればお知らせください。

| # | 論点 | 今回の実装（既存仕様準拠） | モック／代替案 | 補足 |
|---|---|---|---|---|
| 1 | **段階進捗バー（例：`5/12品`）と解放条件（対象 4 種の個別開発）のズレ** | 現行ロジック `ALL_TARGETS_DISCOVERED`（特定 4 種のメニュー入りで解放）を変更せず、バーは段階の開発済み数（`5/12品`）、ピルと予告欄は対象 4 種の残り品数（`あとN品`）を並記。予告文に「対象のピザをメニュー開発すると解放！」と明記して誤解を防止 | 解放条件を「段階内で任意の N 品開発」へ変更する、または進捗バーを対象 4 種（例：`3/4品`）基準にする | 現行ロジックのままでは、対象外ピザを開発すると `5/12`→`6/12` に増えても「あとN品」が減らないケース・`4/12` で解放されるケースが起きうる |
| 2 | **モック下部の「特別注文3（予定）／近日公開」カード** | `DINNER_MISSIONS` に特別注文 3 は存在しないため架空の予定カードは出さず、同じレイアウト枠に **実在する次の未解放特別注文の予告カード**（例：`次の解放：特別注文 1`／`あと1品`）を配置 | モックどおり「特別注文3（予定）・近日公開」のプレースホルダーを表示 | 将来の追加予定を明示したい場合は Owner 判断で文言差し替え可能 |
| 3 | **評判上昇後（一人前以降）も特別注文 1・2 が未解放の場合の分母** | 未達成の最初の段階（shop モードでは特別注文 1・2 の対象がすべて属する第 1 段階「見習い」12 品）を表示 | 現在の到達段階（一人前など・12 品）または全メニュー（60 品）を分母にする | 特別注文 1・2 の対象は全品「見習い」に属するため、見習いを分母にするのが解放目標と最も整合する |
| 4 | **進捗パネルから「メニュー開発」へ直接飛ぶ CTA ボタン** | 「変更は表示の範囲に留める」要件に従い、新規の画面遷移ボタンは追加せず表示のみ | 進捗カード内に「メニュー開発へ」ボタンを追加 | 既存導線はヘッダーの「🏠 ホーム」経由。直接遷移を追加したい場合は別判断で対応可能 |
| 5 | **shop モード新規セーブ直後（マルゲリータ未調理）の分子** | ホーム・図鑑と同じ `menuCountableDex` を使用（未調理時は `0/12品`、マルゲリータ調理後は `1/12品`） | 初期メニュー（マルゲリータ）を分子に含めて最初から `1/12品` とする | 特別注文の残数自体は初期メニュー込みで `あと3品` になるため、未調理直後のみ `0/12` と `あと3品` が並ぶ |

---

## 3. 1 画面収まり測定（Chromium 実測）

`.dinner-screen` の `scrollHeight / clientHeight`、`scrollWidth / clientWidth`、コンテンツ下端位置を測定（単位：px）。

| ビューポート | 状態 | Before `bodyBottom` | After `scrollH / clientH` | After `scrollW / clientW` | After `bodyBottom` | 判定 |
|---|---|---:|---:|---:|---:|---|
| 390×844 | 全未解放・序盤（1/12） | 312（空白 63.0%） | 844 / 844 | 390 / 390 | 844 | 1 画面収まり・空白解消 |
| 390×844 | 全未解放・中盤（5/12） | 312（空白 63.0%） | 844 / 844 | 390 / 390 | 844 | 1 画面収まり・空白解消 |
| 360×800 | 全未解放・序盤（1/12） | 312（空白 61.0%） | 800 / 800 | 360 / 360 | 800 | 1 画面収まり・空白解消 |
| 360×800 | 全未解放・中盤（5/12） | 312（空白 61.0%） | 800 / 800 | 360 / 360 | 800 | 1 画面収まり・空白解消 |
| 390×844 | 1 解放＋1 未解放（4/12） | 352.4 | 844 / 844 | 390 / 390 | 844 | 1 画面収まり |
| 360×800 | 1 解放＋1 未解放（4/12） | — | 800 / 800 | 360 / 360 | 800 | 1 画面収まり |
| 390×844 | 全解放（6/12） | 392.8 | 844 / 844 | 390 / 390 | 392.8 | 既存表示と完全一致 |

---

## 4. Before / After スクリーンショット

保存先: `docs/reports/screenshots/special-order-locked-965/`

| 画面 | Before | After |
|---|---|---|
| 390×844 全未解放（序盤 1/12） | [PNG](screenshots/special-order-locked-965/before-locked-fresh-390x844.png) | [PNG](screenshots/special-order-locked-965/after-locked-fresh-390x844.png) |
| 390×844 全未解放（5/12・モック同条件） | [PNG](screenshots/special-order-locked-965/before-locked-progress-390x844.png) | [PNG](screenshots/special-order-locked-965/after-locked-progress-390x844.png) |
| 360×800 全未解放（序盤 1/12） | [PNG](screenshots/special-order-locked-965/before-locked-fresh-360x800.png) | [PNG](screenshots/special-order-locked-965/after-locked-fresh-360x800.png) |
| 360×800 全未解放（5/12） | [PNG](screenshots/special-order-locked-965/before-locked-progress-360x800.png) | [PNG](screenshots/special-order-locked-965/after-locked-progress-360x800.png) |
| 390×844 1 解放＋1 未解放 | [PNG](screenshots/special-order-locked-965/before-one-unlocked-390x844.png) | [PNG](screenshots/special-order-locked-965/after-one-unlocked-390x844.png) |
| 360×800 1 解放＋1 未解放 | — | [PNG](screenshots/special-order-locked-965/after-one-unlocked-360x800.png) |
| 390×844 全解放（回帰確認） | [PNG](screenshots/special-order-locked-965/before-all-unlocked-390x844.png) | [PNG](screenshots/special-order-locked-965/after-all-unlocked-390x844.png) |

---

## 5. Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `TETO_ISSUE-965_SPECIAL-ORDER-LOCKED_HV_390x844.mp4`（H.264） | 390×844 | 41.2秒 | 757,499 B | PASS |

Download: セッション内で直接提出（`artifacts/review/` 配下・リポジトリには未コミット）。

Video Verification: PASS（`ffprobe` で `h264`・`390×844`・`41.16s`・`757,499 B` を確認。4 時点（2s / 13s / 23s / 37s）のフレームを抽出し、序盤 1/12・中盤 5/12・1 解放＋1 未解放・全解放の各状態および 1 画面収まりが欠けなく映っていることを目視確認済み）

この動画で確認すること:
- 序盤セーブ（1/12 品）でホームから「特別注文」へ入り、未解放カード 2 枚の「作るピザ（ピザ 4 種類）」と「解放条件（あと3品メニュー開発すると解放）」が分離表示され、下半分の進捗カード・プログレスバー・次の解放予告カード・応援文が 1 画面に収まっていること。
- 中盤セーブ（5/12 品）で `5 / 12品`・進捗バー・`✨ あと1品で特別注文 1が解放`・次の解放予告が表示され、未解放カードをタップしても反応しないこと。
- 1 解放＋1 未解放（4/12 品）で解放済み「特別注文 1」が既存どおりタップでき詳細画面（`06:00`・`★3 以上`・スタート有効）へ遷移・復帰でき、進捗パネルが「特別注文 2」へ切り替わっていること。
- 全解放（6/12 品）で未解放向け進捗パネルが消え、既存の解放後一覧・詳細表示が壊れていないこと。

---

## 6. テスト結果

| 検証 | 結果 |
|---|---|
| Vitest 新規・関連（`DinnerMissionScreen.test.tsx` / `DinnerMissionScreen.shop.test.tsx` / `dinnerView.test.ts` / `App.dinner.test.tsx` / `resultFeedback.gate.test.ts` / `gameReducer.shopPhase3e.test.ts`） | PASS（6 files / 96 tests） |
| Vitest 回帰（`src/mission/dinner/` 全 5 ファイル・`App.homeTabBar.p5`・`App.homeHero.p4`・`shopModelUi.phase2a/3a/3b`） | PASS（13 files / 320 tests。初回 13 並列実行時のみ `dinnerResultDetection.test.ts` #31 が CPU 競合で 5s 超過、単独再実行で 59/59 PASS を確認） |
| Playwright E2E 新規（`e2e/dinner-locked-965.spec.ts`、390×844 & 360×800） | PASS（6/6：全未解放 5/12・1 解放＋1 未解放・全解放、1 画面収まり・横はみ出し 0・非ネタバレ） |
| Playwright E2E 回帰（`e2e/shop-dinner-3e.spec.ts`、`e2e/dinner-mission.spec.ts` ロック／詳細系、390×844 & 360×800） | PASS（`dinner-mission` 6/6、`shop-dinner-3e` 390×844 8/8・360×800 6/8＝ロック／詳細／4品クリア＆再挑戦／時間切れ／legacy／ヒントを確認、残り 2 件の 360×800 判明精算テストは CI WebKit シャードで確認） |
| `npm run lint` (`oxlint`) | PASS（0 errors、既存警告 24 件のみ・新規警告 0） |
| `npm run build` (`tsc -b && vite build`) | PASS |
| CI（GitHub Actions） | PR 作成後に確認 |
