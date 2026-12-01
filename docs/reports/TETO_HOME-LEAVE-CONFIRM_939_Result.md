# Issue #939 Result Report — ソース工程などで「ホーム」ボタンを押しても反応しない（離脱確認モーダル化）

- Issue: [#939](https://github.com/perusonao/teto-pizza-game/issues/939)
- Base: `main` `f78935c`
- 方針（Owner 承認）: 既存の離脱確認仕様（未焼き／焼き済み R8 の文言分岐を含む）を維持したまま、`App.tsx` のホーム遷移ゲートにあるブラウザ標準 `window.confirm()` を、`DinnerAbandonDialog` と同系のアプリ内確認モーダルに置き換える。`window.confirm()` を通る全工程・モードへ統一適用する。

## 原因

調査と実ブラウザ（Chromium 390×844）検証の結果、**ソース工程のポインタ処理・capture・ボタン配置（`z-index`）に競合はなく、タップ自体は全工程で `.app-header__home-button` に正常に到達していました**（`document.elementFromPoint` ヒット、`disabled=false`、`inert=false`）。

生地工程とソース工程以降の挙動差、および「1回・2回押しても何も起きず、確認ダイアログも出ず画面遷移しない」現象の直接原因は、[`src/App.tsx`](../../src/App.tsx) の `isRoundInProgress()` とブラウザ標準 **`window.confirm()`** の組み合わせでした。

| 場面 | `isRoundInProgress()` | 修正前の挙動 | Muse 検証（自動ブラウザ）での見え方 |
|---|---|---|---|
| 生地工程（`DOUGH`・未成形／成形後） | `false`（`makingStep === "DOUGH"` かつソース・具材 0） | 確認なしで即ホームへ遷移 | 即ホームへ戻る |
| ソース工程（`SAUCE`・未塗布／塗布後） | `true` | `window.confirm(未焼き文言)` | `dialog` ハンドラ未登録の Playwright 等では無音で自動キャンセル（`false`）され、DOM にもスクリーンショットにも出ず遷移しない |
| チーズ・具材・焼き工程 | `true` | `window.confirm(未焼き文言)` | 同上 |
| カット・仕上げ工程（`POST_BAKE`） | `true` | `window.confirm(R8 焼き済み文言)` | 同上 |
| ランチラッシュ（`mission.mode === "PLAYING"`） | `true` | `window.confirm(未焼き文言)` | 同上 |
| 特別注文（Dinner、`PLAYING`） | 専用経路 | アプリ内モーダル `DinnerAbandonDialog`（DM-3 で `window.confirm` を置換済み） | モーダルが表示され操作可能 |

`window.confirm()` は自動ブラウザ（Playwright 既定の無音キャンセル）だけでなく、サンドボックス iframe や一部 WebView / Capacitor 環境でも表示されず `false` を返すため、画面から離脱できなくなる構造的リスクがありました。

## 変更内容

| ファイル | 変更 |
|---|---|
| `src/components/LeaveHomeConfirmDialog.tsx`（新規） | `DinnerAbandonDialog` と同じ `.mission-overlay` / `.mission-overlay__panel` / `.action-row--column` の見た目・構成でアプリ内 `alertdialog` を実装。未焼き（`ピザ作りを中断してホームに戻りますか？` / `作りかけのピザは失われます。`）と焼き済み R8（`ホームに戻りますか？` / `焼き上がったピザは、いまの状態でそのまま完成としてピザ図鑑に登録されます（残りの工程は行われません）。`）の文言分岐をそのまま維持。初期フォーカスは安全な「続ける」、`Escape` でキャンセル、`Tab` / `Shift+Tab` のフォーカストラップ、背景の `inert` 化、背景タップ無効（誤操作防止）、閉じた際のフォーカス復帰を実装。 |
| `src/App.tsx` | `handleGoHome()` の `window.confirm()` を `leaveHomeConfirm` 状態＋`LeaveHomeConfirmDialog` へ置換。`isRoundInProgress()` の判定条件・`DOUGH` 無確認・R8 焼成済み精算（`runLeaveRound` / 保存拒否時の画面維持）・Issue #453 の CUT 滞在時間除外（`EXCLUDE_STEP_SPAN`）・Dinner の `DinnerAbandonDialog` はすべて維持。モーダル表示中は `isCookingTimingPauseSignal` と `GameScreen` の `isGlobalOverlayOpen` にも連携し、調理時間と操作を一時停止。画面遷移・ラウンド終了・他オーバーレイ展開時は自動で閉じるためダイアログ重畳（#880）は起きない。 |
| `src/components/BakeOverlay.tsx` / `src/screens/GameScreen.tsx` | `window.confirm()` 時代はメインスレッド停止で焼き針が止まっていたため、`BakeOverlay` にオプショナルな `paused?: boolean` を追加し、`GameScreen` から `cookingInputPaused || Boolean(state.dinner?.abandonRequested)` を渡してモーダル表示中に焼き針が一時停止し、復帰時にジャンプしないようにした。 |
| `src/App.css` | `.dinner-abandon` の既存ボタン幅・タップ領域（`min-height: 44px`）ルールに `.leave-home-confirm` セレクタを追加（新しいデザイン要素は追加しない）。 |
| 既存テストの追随（削除・スキップ・緩和なし） | `src/App.test.tsx`、`src/App.lk8Backstop.test.tsx`、`e2e/cut-home-leave-confirm.spec.ts`、`e2e/r8-pending-round.spec.ts`、`e2e/free-finish-e3b.spec.ts`、`e2e/held-journal-discard.spec.ts`、`e2e/lunch-rush-r8-restore.spec.ts` を `window.confirm` / `page.on("dialog")` 待ちからアプリ内 `alertdialog` 操作へ追随し、`window.confirm` が呼ばれないことを明示検証。 |

## 回帰テスト

既存テストの削除・スキップ・緩和はしていません。

| テスト | 内容 |
|---|---|
| `src/components/LeaveHomeConfirmDialog.test.tsx`（Vitest、4件） | 未焼き／焼き済み R8 文言、安全な初期フォーカス（「続ける」）、ボタン押下、`Escape` キャンセル、`Tab`/`Shift+Tab` フォーカストラップ、背景 `inert`、背景タップ無効、アンマウント時のフォーカス復帰を検証。 |
| `src/components/BakeOverlay.test.tsx`（Vitest、+1件・計17件） | `paused={true}` 中に針が進まず、`paused={false}` 復帰時にジャンプせず再開することを検証。 |
| `src/App.leaveHomeConfirm939.test.tsx`（Vitest、5件） | 実 `App` で `DOUGH`（未成形・成形後）は無確認で遷移、`SAUCE`（未塗布・塗布後）・`CHEESE`・`TOPPING`・`BAKE`（針の一時停止と復帰を含む）・`POST_BAKE/CUT`（R8 焼き済み文言＋精算通知）・Lunch Rush `PLAYING` でアプリ内モーダルが開き、`続ける`/`Escape` で維持、`ホームに戻る` で遷移し、`window.confirm` が一度も呼ばれないことを検証。 |
| `e2e/home-leave-confirm-939.spec.ts`（Playwright） | shop モードのマルゲリータ初回注文（Issue #939 の再現手順）を `DOUGH` → `SAUCE`（未塗布・塗布後）→ `CHEESE` → `TOPPING` → `BAKE`（針の一時停止確認）→ `CUT`（R8 焼き済み文言＋精算通知）まで実ブラウザで通し、ネイティブ `dialog` が一切発火しないことを検証。 |

## テスト結果（ローカル）

| 項目 | 結果 |
|---|---|
| `npx tsc -b` / `npm run build` | PASS |
| `npm run lint` (`oxlint`) | PASS（エラー 0、新規 warning 0。既存 warning 21 件のみ） |
| `node scripts/ci/test-vitest-shards.mjs` | PASS（741 specs の shard 整合確認） |
| `npx vitest run src/App*.test.tsx src/components/LeaveHomeConfirmDialog.test.tsx src/components/BakeOverlay.test.tsx` | 25 files / 220 tests PASS |
| Playwright 関連 E2E（`home-leave-confirm-939` / `cut-home-leave-confirm` / `r8-pending-round` / `free-finish-e3b` / `held-journal-discard` / `lunch-rush-r8-restore`、`iphone-390x844` & `iphone-360x800`） | 12 / 12 PASS |
| Playwright Dinner 回帰（`e2e/dinner-mission.spec.ts` R26、`iphone-390x844`） | PASS |
| 全 Vitest シャード & WebKit 6 シャード & `layout-chromium` | PR の GitHub Actions CI で全件検証 |

## 確認してほしい観点

1. **モーダルの見た目と文言（390×844 / 360×800 実機）**: `DinnerAbandonDialog` と同じカード・ボタン階層（「続ける」が主ボタン、「ホームに戻る」が副ボタン）で、未焼き時・焼き済み R8 時ともに読みやすく誤タップしにくいか。
2. **焼き工程での一時停止感**: 焼き中に「ホーム」を押すと針がピタッと止まり、「続ける」でそのまま続きから再開できる挙動に違和感がないか。
3. **所見（今回は範囲外・Owner 判断メモ）**: 生地工程（`DOUGH`）は現状 `isRoundInProgress()` が `state.makingStep !== "DOUGH"` を見ているため、生地を伸ばした後でも確認なしで即ホームへ戻ります。今回の範囲では既存仕様を維持して変更していませんが、「生地を成形し始めた後も確認を出したい」か「生地工程は今のまま無確認でよい」かは今後の仕様判断ポイントとして共有します。

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `home-leave-confirm-939-hv-390x844.mp4` | 390×844 | 79.2 s | 1.13 MB | PASS |

Download: セッション内で直接提出（repository には commit しません）。codec は H.264（`ffprobe` + 全フレームデコードで確認: `h264` / `390×844` / `25 fps` / `79.20 s` / `1,184,146 bytes` / `DECODE_OK`）。Playwright の WebM を `ffmpeg` で MP4/H.264（`yuv420p` / `+faststart`）へ変換しました。

Video Verification: PASS

この動画で確認できること:

- shop モードの初回注文（マルゲリータ）の生地工程で「ホーム」→ 確認なしで即ホームへ戻る（既存どおり）
- 再度注文し、生地を広げてソース工程へ → 未塗布状態で「ホーム」→ アプリ内確認モーダル（未焼き文言）が表示され、「続ける」でソース工程へ戻る
- トマトソースを塗った後に再度「ホーム」→ モーダルから「ホームに戻る」でホーム画面へ遷移する
- もう一度注文してチーズ・具材を経て焼き工程へ → 「ホーム」でモーダル表示中に焼き針が一時停止し、「続ける」で再開して焼き上げられる
- カット工程で「ホーム」→ R8 焼き済み確認モーダル（「ピザ図鑑に登録されます…」）が表示され、「ホームに戻る」でホーム画面へ遷移し精算通知が表示される

## Screenshots

`docs/reports/screenshots/home-leave-confirm-939/`（390×844、`deviceScaleFactor: 2`）。`before-*` は修正前の `main`（`f78935c`）、`after-*` は修正後です。

| # | 場面 | ファイル | 内容 |
|---|---|---|---|
| before-1 | ソース工程で「ホーム」押下後（修正前） | `before-1-sauce-after-home-tap.png` | `window.confirm` が自動キャンセルされ、モーダルも出ずソース画面のまま |
| after-1 | ソース工程で「ホーム」押下後（修正後） | `after-1-sauce-confirm-modal.png` | 未焼き用のアプリ内確認モーダルが表示される |
| after-2 | 「続ける」押下後 | `after-2-sauce-after-continue.png` | モーダルが閉じ、ソース工程で調理を継続できる |
| after-3 | 「ホームに戻る」押下後 | `after-3-sauce-after-confirm-home.png` | 注文を破棄してホーム画面へ遷移する |
| after-4 | 焼き工程で「ホーム」押下後 | `after-4-bake-confirm-modal.png` | モーダル表示中、焼きゲージの針が一時停止する |
| after-5 | カット工程で「ホーム」押下後 | `after-5-cut-baked-confirm-modal.png` | R8 焼き済み用の確認モーダル（「ピザ図鑑に登録されます…」）が表示される |

## 影響範囲・既知の点

- 他の open PR との重なり: Draft PR #949（P5 ホームのタブバー）が `src/App.tsx`・`src/screens/GameScreen.tsx`・`src/App.css` を変更していますが、編集箇所（`handleGoHome` / `BakeOverlay` / `.leave-home-confirm`）はホームタブバー周りとは別領域です。Draft PR #953（#951）とはファイル重複なし。
- 特別注文（Dinner）の離脱確認は既存の `DinnerAbandonDialog` のまま変更していません。
- セーブスキーマ・スコア計算・図鑑登録ロジックは変更していません。

## Definition of Done

- [x] Automated tests PASS（ローカル実行 + CI 確認後に確定）
- [x] Human Verification screenshots
- [x] Human Verification video
- [x] Video validation PASS
- [x] Download link available（セッション内で直接提出）
- [x] Result Report updated
