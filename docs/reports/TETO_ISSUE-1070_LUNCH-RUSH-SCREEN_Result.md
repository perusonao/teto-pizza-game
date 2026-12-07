# Issue #1070: ランチラッシュの開始確認とランキングを 1 画面に統合（モーダル廃止） — Result

- 対象 Issue: [#1070](https://github.com/perusonao/teto-pizza-game/issues/1070)「ランチラッシュの開始確認とランキングを1画面に統合する（モーダル廃止）」（Owner 決定 2026-12-07）
- ブランチ: `feat/1070-lunch-rush-screen`
- 状態: **Draft PR・未 merge**（マージ判断は Owner。Production・共有 Preview は未変更）
- セーブ互換性: `teto-pizza-save-v1`・保存データ構造・ランチラッシュのルール／スコア計算／ランキング登録の仕組み・レシピ／食材 ID は無変更
- 範囲外（現状維持）: ランチラッシュ結果画面（`MissionResultOverlay`）からの「🏆 ランキングを見る」→ `WeeklyRankingOverlay` シート導線は変更なし

## 1. 実装内容

### (1) 開始確認モーダル廃止と専用 1 画面（`LunchRushScreen`）の新設
- `src/components/MissionIntroOverlay.tsx` を廃止し、専用画面 `src/screens/LunchRushScreen.tsx` を新設。
- `src/state/appNavigation.ts`:
  - `AppScreen` / `VALID_SCREENS` に `"LUNCH_RUSH"` を追加し、旧モーダル専用の `NavSnapshot.lunchIntro` フラグを削除。
- `src/screens/LunchRushScreen.tsx` の構成（非モーダル、全画面遷移）：
  - ヘッダー: `🏠 ホーム` 戻るボタン（44px 以上のタップ領域）＋ 見出し `⏱ ランチラッシュ`（ランチラッシュ黄アクセント `--teto-action-lunch`）
  - 固定上部エリア（390×844 / 360×800 でスクロールなしに表示）:
    - ルール説明「制限時間3分以内に、できるだけ多くのピザを提供しよう！」（`?missionDuration=` の dev 上書きにも対応）
    - 自分のベスト 2 カラム表示: **ミッション BEST**（`loadMissionBest("lunch-rush")`、未記録時は「未記録」）と **今週のベスト**（`getWeeklyLeaderboard()` 結果から TOP 10 内または `currentUserOutsideTop` の自分のスコア・順位を抽出、読み込み中／未記録／未取得も安全に表示）
    - スタートボタン（`スタート`、`--teto-action-lunch`）
    - 開始不可時の案内（`canStart === false` 時は `スタート` を無効化し、現行の開始可否判定 `hasAnyDiscovery` / `canStartLunchRush(state)` に応じて「作れるレシピがありません…」または「まずメニューを1品開発しよう」を表示）
  - 下部スクロールエリア（一覧が長い場合はこの領域のみ内部スクロール）:
    - `🏆 週間ランキング` ヘッダー（週範囲 `今週 M/DD〜DD` 付き）＋ 順位・名前・スコア・日時・「あなた」バッジ付きの週間ランキング一覧（読み込み中／準備中／エラー＋再読み込み／記録なし／TOP 10 外の自分の順位行を含む）

### (2) 週間ランキング表示ロジックの共通化
- `src/components/weeklyRanking.ts`（`useWeeklyLeaderboard` フック、`extractCurrentUserWeeklyBest`、`formatWeekRangeLabel`、`rankLabel`、`formatRankingScore`）と `src/components/WeeklyRankingBody.tsx`（共通リスト・状態表示コンポーネント）を抽出。
- `LunchRushScreen` と `WeeklyRankingOverlay`（結果画面用・レガシー HOME 用）が同一の `getWeeklyLeaderboard()` 読み出し経路と行マークアップを共有。統合画面内では 1 回の取得で「今週のベスト」と「週間ランキング」の両方を描画する。

### (3) 画面遷移・背景透過の解消と戻る操作の安定化
- `src/App.tsx`:
  - HOME のランチラッシュボタンから `pushNav({ screen: "LUNCH_RUSH", overlay: null })` へ通常の画面遷移を行うように変更（`GameScreen` を背後にマウントしないため、進行中／待機中の注文があっても後ろに注文画面が透けない）。
  - `startMission()` で `screen` を `"GAME"` へ切り替え、History API を `replaceState` で同期したうえでランチラッシュを開始。
  - `popOrReplaceNav` の非同期 `window.history.back()` が高速連続操作時の新規 `pushNav` と競合しないよう `pendingProgrammaticBackRef` で保護。
- `src/screens/GameScreen.tsx`: `MissionIntroOverlay` のインポートおよび `mission.mode === "INTRO"` 描画を削除。

### (4) ランチラッシュ開始時の注文前会話画面スキップ（Owner 実機確認フィードバック対応）
- `src/App.tsx` (`startMission`):
  - `missionDispatch({ type: "START", now, ... })`・`dispatch({ type: "MISSION_RESET_ORDER" })` に続けて `dispatch({ type: "BEGIN_PREPARE", now })` を同一バッチで実行するように変更。
  - これにより、`スタート`（および結果画面の `もう一度`）押下後、作れる注文であれば注文前会話画面（客のセリフ＋てっちゃんの返事＋大きなピザ盤＋「ピザを作る！」ボタン）を表示せず、直接調理画面（`PREPARE` / `生地` タブ、注文内容は `.order-card` で提示）へ遷移する。
  - 2 注文目以降（`handleMissionServeNext` / `handleMissionSkipOrder`）は既に `BEGIN_PREPARE` 直行だったため、ランチラッシュ中の作れる全注文が一貫して調理画面へ直行する形に統一された。
  - タイマー（`mission.clock`）は `startMission` の同一ティックで調理画面遷移と同時に開始する現行仕様を維持（`LunchRushScreen` 上では進行しない）。
  - 1 注文目が材料不足の場合（Issue #212）は `BEGIN_PREPARE` の既存在庫ガード（`gameReducer.ts`）により `ORDER` に留まり、`MissionShortagePanel`（「この注文をスキップ」）が従来どおり機能する。
  - 通常注文（注文ボード / FREE モード）の会話画面には一切手を入れていない。

### (5) スタート画面へのユイ＆てっちゃんの掛け合い追加（Owner 決定 2026-12-07）
- `src/data/lunchRushDialogue.ts`:
  - Owner 確定文言の 3 組を一字一句そのまま定義（`LUNCH_RUSH_DIALOGUE_PAIRS`）し、等確率ランダム選択関数 `pickLunchRushDialoguePair()` を追加：
    1. ユイ「わあ、もう行列ができてるよ！」／てっちゃん「ありがとう。みんなの分、ていねいに焼くね」
    2. ユイ「てっちゃん、今日もがんばって！」／てっちゃん「ありがとう！ おいしいピザをたくさん焼くね」
    3. ユイ「今日のピザも楽しみにしてたんだ」／てっちゃん「うれしいな。焼きたてを届けるね」
- `src/screens/LunchRushScreen.tsx` / `src/App.css`:
  - `LunchRushScreen` マウント時（`useState(() => pickLunchRushDialoguePair())`）に毎回ランダムで 1 組を選び、画面上部の固定ヒーロー領域（ルール説明の上）へコンパクトな `DialogueBox` 2 行（ユイ左・てっちゃん右）として表示。ランキングの非同期読み込みに伴う再描画では切り替わらず、画面を開き直すたびに再抽選される。
  - 390×844 / 360×800 の双方で見出し・掛け合い・ルール・自分のベスト・スタートボタンがスクロールなしに収まり、週間ランキング一覧が長い場合は一覧部分のみスクロールする既存条件を維持。

### (6) プレビュー環境「ランキング機能は準備中です。」の切り分け調査
- **結論: プレビュー環境側の意図的な Firebase 設定非注入によるものであり、PR #1071 の実装不具合ではない。本番環境では従来どおり週間ランキングが表示される。**
- 根拠（リポジトリおよびプレビュー用リポジトリのワークフローを直接確認）：
  1. **Preview 環境（`perusonao/teto-pizza-game-preview`）**:
     - `.github/workflows/deploy-from-source.yml` / `.github/workflows/pr-page.yml` では `VITE_FIREBASE_*` 環境変数を注入しておらず、`pr-page.yml` には `Assert no Firebase config can reach the build`（`VITE_FIREBASE_*` が 1 つでも設定されていたらビルドを落とすガード）が明示的に入っている。
     - このためプレビュービルドでは `getFirebaseConfig()`（`src/firebase/config.ts`）が `null` を返し、`getWeeklyLeaderboard()`（`src/firebase/getWeeklyLeaderboard.ts`）が `{ status: "unavailable" }` を返す結果、UI に「ランキング機能は準備中です。」が表示される。
  2. **本番環境（`perusonao/teto-pizza-game/.github/workflows/deploy.yml`）**:
     - 本番デプロイワークフローは `VITE_FIREBASE_API_KEY` / `VITE_FIREBASE_AUTH_DOMAIN` / `VITE_FIREBASE_PROJECT_ID` / `VITE_FIREBASE_APP_ID` の 4 シークレットすべてをビルド時に注入している。
  3. **実装側の読み出し経路**:
     - `LunchRushScreen` は共通フック `useWeeklyLeaderboard()`（`src/components/weeklyRanking.ts`）経由で、従来の `WeeklyRankingOverlay` と完全に同一の `getWeeklyLeaderboard()`（無変更）を呼び出している。
     - 補足：コールドスタート直後に `App.tsx` の匿名認証（`ensureAnonymousUser()`）完了より先にランチラッシュ画面を開いた場合でも、公開 TOP 10 一覧は即座に表示され、匿名認証完了前の瞬間のみ「あなた」印や「今週のベスト」が未判定となる挙動は従来の `WeeklyRankingOverlay` と同一。

## 2. 受け入れ条件の検証結果

| 受け入れ条件 | 検証結果 | 根拠 |
|---|---|---|
| モーダルを廃止し、ランキング統合の専用 1 画面にする | **PASS** | `MissionIntroOverlay.tsx` 削除、`data-testid="lunch-rush-screen"` 描画、`.mission-overlay` / `.dex-overlay` / 「ランキングを見る」ボタン無しをユニット・E2E・スクリーンショットで確認 |
| 見出し・掛け合い・ルール説明・自分のベスト（ミッション BEST／今週のベスト）・スタート・週間ランキング（順位・名前・スコア・日時・「あなた」印）が揃う | **PASS** | `LunchRushScreen.test.tsx`（7 件）、`e2e/issue-1070-lunch-rush-screen.spec.ts`、After スクリーンショットで確認 |
| スタート画面にユイ＆てっちゃんの掛け合い（確定 3 組から毎回ランダム 1 組）を一字一句そのまま表示する | **PASS** | `src/data/lunchRushDialogue.ts` の 3 組定義・毎回ランダム抽選・再描画時安定性を `LunchRushScreen.test.tsx`・E2E・スクリーンショット・動画で確認 |
| 作れるレシピがない場合は現行判定で開始不可を示す | **PASS** | `canStartLunchRush(state)` / `hasAnyDiscovery` をそのまま使用。HOME の無効化維持＋統合画面でも `スタート` 無効化と理由表示を `LunchRushScreen.test.tsx` で検証 |
| 390×844 で見出し・掛け合い・自分のベスト・スタートボタンがスクロールなしに見え、一覧が長い場合は一覧部分だけスクロールする | **PASS** | `e2e/issue-1070-lunch-rush-screen.spec.ts`（390×844 & 360×800）でページスクロール無し・全要素 viewport 内収まり・12 件注入時に `.lunch-rush-screen__ranking-body` のみスクロールし上部 4 要素の y 座標不変を検証、`after-02` / `after-03` / `after-04` で目視確認 |
| 戻る操作でホームに戻れる | **PASS** | ヘッダー `🏠 ホーム` ボタンおよびブラウザ「戻る」（`page.goBack()` / `popstate`）の双方を E2E・動画で確認 |
| 進行中の注文がある状態で開いても後ろに注文画面が透けない | **PASS** | 注文ボード→注文開始（`GAME`）→ホーム→ランチラッシュ遷移時に `.game-screen` / `.order-board-screen` が DOM に存在しないことを E2E・動画で確認 |
| ランチラッシュ開始後は注文前会話画面を表示せず調理画面へ直行し、タイマー扱い・通常注文会話画面を壊さない | **PASS** | `App.test.tsx`・`e2e/issue-1070-lunch-rush-screen.spec.ts`・`e2e/lunch-rush-material-shortage.spec.ts`・`e2e/order-board.spec.ts`・`e2e/layout-contract.spec.ts`（`LC-3` / `LC-3b` / `LC-S`）・`after-05` スクリーンショット・動画で確認 |
| 結果画面からのランキング導線は現状維持 | **PASS** | `e2e/issue-1070-lunch-rush-screen.spec.ts`、`e2e/viewport-1screen.spec.ts`、`e2e/lunch-rush-result-ranking-phase4.spec.ts`、`WeeklyRankingOverlay.test.tsx` 全件 PASS |

## 3. 自動テスト結果

- `npm run lint`: **PASS**（0 errors、既存 warnings 25 件のまま増加なし）
- `npm run build` (`tsc -b && vite build`): **PASS**
- Vitest（直近の再検証）：
  - `src/screens/LunchRushScreen.test.tsx` (7)
  - `src/App.test.tsx` (49)
  - その他関連 6 ファイル（`App.leaveHomeConfirm939.test.tsx` (5), `App.lk8Backstop.test.tsx` (3), `App.homeTabBar.p5.test.tsx` (10), `App.issue1038.test.tsx` (5), `WeeklyRankingOverlay.test.tsx` (22), `lunchRush.test.ts` (50)）
- Playwright E2E（ローカル Chromium）：
  - `e2e/issue-1070-lunch-rush-screen.spec.ts`（`iphone-390x844` & `iphone-360x800`）: **4/4 PASS**（掛け合い追加後の再検証）
  - `e2e/lunch-rush-material-shortage.spec.ts`（`iphone-390x844` & `iphone-360x800`）、`e2e/lunch-rush-r8-restore.spec.ts`、`e2e/lunch-rush-result-ranking-phase4.spec.ts`、`e2e/viewport-1screen.spec.ts`、`e2e/dynamic-cooking-steps.spec.ts`、`e2e/pizza-cutting-phase4b.spec.ts`、`e2e/order-board.spec.ts`、`e2e/layout-contract.spec.ts`（`LC-3` / `LC-3b` / `LC-S Lunch Rush`）: 全件 PASS

## 4. Before / After スクリーンショット

保存先: `docs/reports/screenshots/issue-1070-lunch-rush-screen/`

| 対象 | Before（390×844） | After | 主な変化 |
|---|---|---|---|
| ランチラッシュ入口（初期表示） | `before-01-lunch-intro-modal-390x844.png` | `after-01-lunch-rush-screen-390x844.png` | 開始確認モーダルを廃止し、ユイ＆てっちゃんの掛け合い付き専用 1 画面へ遷移 |
| 週間ランキング表示 | `before-02-lunch-double-modal-ranking-390x844.png` | `after-02-lunch-rush-screen-ranking-rows-390x844.png` | 二重モーダルを廃止し、掛け合い・自分のベスト・スタートボタンの下に週間ランキングを統合（9 行まで即視認可能） |
| ランキング一覧スクロール後 | — | `after-03-lunch-rush-screen-ranking-scrolled-390x844.png` | 一覧が長い場合も一覧領域のみスクロールし、見出し・掛け合い・自分のベスト・スタートボタンが常時表示 |
| 360×800（狭幅画面） | — | `after-04-lunch-rush-screen-360x800.png` | 横はみ出し・文字途切れなく 1 画面内に収まり、掛け合いも各 1 行で綺麗に収まる |
| スタート直後の調理画面直行 | — | `after-05-lunch-rush-direct-prepare-390x844.png` | 注文前会話画面を挟まず調理画面（`生地` タブ＋`.order-card`＋タイマー HUD）へ直接遷移 |

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `issue-1070-lunch-rush-screen-390x844.mp4` | 390×844 | 25.3s | 768 KB | PASS |

- Codec: H.264 High (`avc1`, `yuv420p`, 25fps, `390×844`, `faststart`)
- Download: セッション内直接提出（リポジトリには未 commit。gitignore 済み `artifacts/review/issue-1070-lunch-rush-screen-390x844.mp4` およびセッション成果物ディレクトリに配置）

Video Verification: PASS

この動画で確認できること:
- 通常注文（注文ボード→注文開始）の会話画面が従来どおり表示されること
- ホームに戻った直後（注文状態が存在する状態）で「ランチラッシュ」をタップしても、注文画面が背後に透けず専用 1 画面へ遷移すること
- 見出し「⏱ ランチラッシュ」、ユイ＆てっちゃんの掛け合い（開くたびに 3 組からランダム表示）、ルール説明、ミッション BEST／今週のベスト、スタートボタン、週間ランキング（順位・名前・スコア・日時・「あなた」印）が 390×844 の 1 画面に収まっていること
- ランキング一覧が長い場合に一覧領域だけが滑らかにスクロールし、見出し・掛け合い・自分のベスト・スタートボタンが固定されたままであること
- ヘッダーの `🏠 ホーム` ボタンおよびブラウザ「戻る」操作でホームに戻れること
- `スタート` 押下後、注文前会話画面を挟まず直接調理画面（`生地` タブ・`.order-card`・タイマー HUD 進行）に入り、時間切れで結果画面へ到達、結果画面の `🏆 ランキングを見る` シート導線が従来どおり動作すること

## 5. 未完了タスク・次の手順
- GitHub Actions CI（build / lint / unit / layout-chromium / WebKit 390×844・360×800）の確認
- Owner による iPhone 実機での Human Verification およびマージ判断
