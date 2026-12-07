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

## 2. 受け入れ条件の検証結果

| 受け入れ条件 | 検証結果 | 根拠 |
|---|---|---|
| モーダルを廃止し、ランキング統合の専用 1 画面にする | **PASS** | `MissionIntroOverlay.tsx` 削除、`data-testid="lunch-rush-screen"` 描画、`.mission-overlay` / `.dex-overlay` / 「ランキングを見る」ボタン無しをユニット・E2E・スクリーンショットで確認 |
| 見出し・ルール説明・自分のベスト（ミッション BEST／今週のベスト）・スタート・週間ランキング（順位・名前・スコア・日時・「あなた」印）が揃う | **PASS** | `LunchRushScreen.test.tsx`（6 件）、`e2e/issue-1070-lunch-rush-screen.spec.ts`、After スクリーンショットで確認 |
| 作れるレシピがない場合は現行判定で開始不可を示す | **PASS** | `canStartLunchRush(state)` / `hasAnyDiscovery` をそのまま使用。HOME の無効化維持＋統合画面でも `スタート` 無効化と理由表示を `LunchRushScreen.test.tsx` で検証 |
| 390×844 で見出し・自分のベスト・スタートボタンがスクロールなしに見え、一覧が長い場合は一覧部分だけスクロールする | **PASS** | `e2e/issue-1070-lunch-rush-screen.spec.ts`（390×844 & 360×800）でページスクロール無し・全要素 viewport 内収まり・12 件注入時に `.lunch-rush-screen__ranking-body` のみスクロールし上部 3 要素の y 座標不変を検証、`after-02` / `after-03` で目視確認 |
| 戻る操作でホームに戻れる | **PASS** | ヘッダー `🏠 ホーム` ボタンおよびブラウザ「戻る」（`page.goBack()` / `popstate`）の双方を E2E・動画で確認 |
| 進行中の注文がある状態で開いても後ろに注文画面が透けない | **PASS** | 注文ボード→注文開始（`GAME`）→ホーム→ランチラッシュ遷移時に `.game-screen` / `.order-board-screen` が DOM に存在しないことを E2E・動画で確認 |
| 結果画面からのランキング導線は現状維持 | **PASS** | `e2e/issue-1070-lunch-rush-screen.spec.ts`、`e2e/viewport-1screen.spec.ts`、`e2e/lunch-rush-result-ranking-phase4.spec.ts`、`WeeklyRankingOverlay.test.tsx` 全件 PASS |

## 3. 自動テスト結果

- `npm run lint`: **PASS**（0 errors、既存 warnings 25 件のまま増加なし）
- `npm run build` (`tsc -b && vite build`): **PASS**
- Vitest（関連 11 ファイル）:
  - `src/screens/LunchRushScreen.test.tsx` (6)
  - `src/components/WeeklyRankingOverlay.test.tsx` (22)
  - `src/state/appNavigation.test.ts` (5)
  - `src/App.issue1038.test.tsx` (5)
  - `src/App.homeTabBar.p5.test.tsx` (10)
  - `src/App.globalOverlayShellSizing.test.tsx` (6)
  - `src/App.lk8Backstop.test.tsx` (3)
  - `src/App.test.tsx` (49)
  - `src/mission/lunchRush.test.ts` (50)
  - `src/screens/HomeScreen.ctaLayout.test.tsx` (2)
  - `src/screens/HomeScreen.discovery.test.tsx` (4)
- Playwright E2E（ローカル Chromium）:
  - `e2e/issue-1070-lunch-rush-screen.spec.ts`, `e2e/issue-1038-home-tabs-modal-ux.spec.ts`, `e2e/ui-color-foundation.spec.ts`（`iphone-390x844` & `iphone-360x800`）: **32/32 PASS**
  - `e2e/progression2-p3-3-onboarding.spec.ts`, `e2e/lunch-rush-material-shortage.spec.ts`, `e2e/lunch-rush-result-ranking-phase4.spec.ts`, `e2e/viewport-1screen.spec.ts`（`iphone-390x844`）: **27/27 PASS**

## 4. Before / After スクリーンショット

保存先: `docs/reports/screenshots/issue-1070-lunch-rush-screen/`

| 対象 | Before（390×844） | After | 主な変化 |
|---|---|---|---|
| ランチラッシュ入口（初期表示） | `before-01-lunch-intro-modal-390x844.png` | `after-01-lunch-rush-screen-390x844.png` | 背後に注文画面が透ける開始確認モーダルを廃止し、専用 1 画面へ遷移 |
| 週間ランキング表示 | `before-02-lunch-double-modal-ranking-390x844.png` | `after-02-lunch-rush-screen-ranking-rows-390x844.png` | 二重モーダルを廃止し、自分のベスト・スタートボタンの下に週間ランキングを直接統合 |
| ランキング一覧スクロール後 | — | `after-03-lunch-rush-screen-ranking-scrolled-390x844.png` | 一覧が長い場合も一覧領域のみスクロールし、見出し・自分のベスト・スタートボタンが常時表示 |
| 360×800（狭幅画面） | — | `after-04-lunch-rush-screen-360x800.png` | 横はみ出し・文字途切れなく 1 画面内に収まり、ルール文も読点位置で自然に改行 |

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `issue-1070-lunch-rush-screen-390x844.mp4` | 390×844 | 28.0s | 748 KB | PASS |

- Codec: H.264 High (`avc1`, `yuv420p`, 25fps, `390×844`, `faststart`)
- Download: セッション内直接提出（リポジトリには未 commit。gitignore 済み `artifacts/review/issue-1070-lunch-rush-screen-390x844.mp4` およびセッション成果物ディレクトリに配置）

Video Verification: PASS

この動画で確認できること:
- 注文ボード→注文開始（`GAME`）→ホームに戻った直後（注文状態が存在する状態）で「ランチラッシュ」をタップしても、注文画面が背後に透けず専用 1 画面へ遷移すること
- 見出し「⏱ ランチラッシュ」、ルール説明、ミッション BEST／今週のベスト、スタートボタン、週間ランキング（順位・名前・スコア・日時・「あなた」印）が 390×844 の 1 画面に収まっていること
- ランキング一覧が長い場合に一覧領域だけが滑らかにスクロールし、見出し・自分のベスト・スタートボタンが固定されたままであること
- ヘッダーの `🏠 ホーム` ボタンおよびブラウザ「戻る」操作でホームに戻れること
- `スタート` からランチラッシュ開始 → 結果画面へ到達し、結果画面の `🏆 ランキングを見る` シート導線が従来どおり動作すること

## 5. 未完了タスク・次の手順
- GitHub Actions CI（build / lint / unit / layout-chromium / WebKit 390×844・360×800）および Codex 自動レビューの確認
- Owner による iPhone 実機での Human Verification およびマージ判断
