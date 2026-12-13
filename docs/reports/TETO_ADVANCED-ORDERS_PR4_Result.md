# 上級注文 1.0 PR-4（焼き上級の画面）— Result Report

- 設計書: `docs/design/TETO_ADVANCED-ORDERS_1.0_DESIGN_2026-12-11.md`（§5.2・§9・§11.1 PR-4）
- 状態: Draft PR・**`ADVANCED_ORDERS_ENABLED = false` のまま**（本番の挙動は変わらない）。merge・Draft 解除は Owner 判断待ち。
- 範囲外: 調整・有効化（PR-5）。

## 変更の要点

| 項目 | 中身 | 主なファイル |
|---|---|---|
| ゾーンのフェード | 焼きの時計（`elapsed`）で約 0.6 秒から薄くなり約 1.2 秒で消える。針は別要素のため残る。時計が止まる間（一時停止・非表示・画像待ち）はフェードも進まない | `BakeOverlay.tsx`・`src/logic/bakeGuideFade.ts` |
| 「目安なし」の印 | 焼きのキャプション行に印。キャプションは「ピザの色をよく見て焼き上げよう！」。初回の「今だよ！」補助は出さない | `BakeOverlay.tsx`・`App.css` |
| 調理画面の配線 | 焼き上級ラウンド（フリー・ディナーを除く）のみ有効。注文カードのてっちゃんの一言を差し替え | `GameScreen.tsx`・`advancedOrdersView.ts` |
| 結果の行 | PR-3 で実装済みの行（「上級（目安なし）」・見本と比べるなし）を HV と E2E で確認 | `ResultPanel.tsx` |

- `computeGuideOpacity` は開始・終了秒を引数化し、CUT のガイド（3.6→7.2 秒）の挙動は不変（テストで固定）。
- ゾーンのフェードはゾーン枠だけに掛け、針・ピザの色・火力表示には触れない（A-10、§5.2.2）。
- フラグ OFF（`state.activeAdvanced` 無し）では焼き画面は従来と同一。
- 焼きの失敗時のてっちゃんの一言（§9.5）は文面のみ用意し、画面には未配線（Q1 で Owner に確認）。

## テストと実行結果（2026-12-12、Linux コンテナ）

| 種別 | コマンド | 結果 |
|---|---|---|
| 型 | `npx tsc -b` | エラーなし |
| lint | `npx oxlint` | 新規の警告なし（既存の警告のみ） |
| 全体 | `npx vitest run` | **837 files passed / 3 skipped、14372 tests passed**（19 skipped・2 todo は既存） |
| 単体 追加分 | `BakeOverlay.advanced`（6）・`bakeGuideFade`（追加分）・`GameScreen.bakeAdvanced`（2） | passed |
| E2E 追加 | `e2e/advanced-orders-pr4.spec.ts`（chromium 390×844・360×800） | **8 passed** |
| E2E 回帰 | `advanced-orders-pr3`・`order-board`・`viewport-1screen`（同 2 プロジェクト） | **78 passed**（追加の PR-4 分を含む） |
| E2E 回帰（焼き） | `bake-free-just-520`・`bake-one-way`・`cut-skip-failed-bake`・`issue-1101-bake-asset-preload` | **32 passed** |

追加したテスト:
- 単体: ゾーンの不透明度（0.6 秒まで 1、0.9 秒で約 0.5、1.2 秒以降 0、単調非増加）／時計停止（`paused`）中はフェードが進まず再開で同じ点から続く／針は動き続ける／通常の焼きにはフェードも印もない／焼き上級では「今だよ！」が出ない／CUT 曲線は不変
- E2E: フラグ OFF で印があっても焼き画面は不変／実時間でフェード（開始時と 0.3 秒後は 1、さらに 2 秒後は 0.05 未満、針は見える）／焼き上級の通し（結果の行 `data-advanced-kind="BAKE"`・「上級（目安なし）」・比べるボタンなし・横スクロールなし）／「普通に作る」後はゾーンが残る

未実施: WebKit プロジェクト（このコンテナでは取得不可。CI の `e2e-webkit` が正本）、実機（iPhone Safari）での操作感。

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `advanced-orders-pr4-bake-advanced-390x844.mp4`（H.264） | 390×844 | 35.3 秒 | 517,094 B | PASS |

Download: セッション内直接提出（リポジトリには commit しない。`artifacts/review/` は gitignore）。

Video Verification: PASS（ffprobe: h264・390×844・35.3 秒・517 KB。抜き出したスクリーンショットでビューポート全体の記録と対象操作を確認。最初から最後までの通し再生は人の目では未確認）

動画で確認できること: ボードの上級カード → 作る → 生地・ソース・チーズ・バジル → 焼き（ゾーンが薄くなり消え、針と「目安なし」の印は残る）→ 取り出す → カット → 結果の上級行。

注: 動画の撮影は、このコンテナの Playwright の録画機能が使えなかったため、スクリーンショット連写を ffmpeg で MP4 にした（実時間の再現）。

### Before / After スクリーンショット（390×844、`docs/reports/screenshots/advanced-orders-pr4/`）

| Before（フラグ OFF） | After（`?advancedOrdersPreview=on`） |
|---|---|
| `before-board-390x844.png` | `after-board-390x844.png` |
| — | `after-bake-start-zones-visible-390x844.png`（焼き開始：ゾーンあり） |
| — | `after-bake-zones-faded-390x844.png`（約 1.5 秒後：ゾーン消滅・針と印は残る） |
| — | `after-result-390x844.png`（結果の上級行） |

## 実装時の判断（PR コメントで Owner に確認）

1. 焼き失敗時のてっちゃんの一言は未配線（失敗カードのレイアウトが別で複雑なため）。PR-4 で出すか PR-5 に回すか。
2. 記憶注文のてっちゃんの一言も未配線のまま。出すか。
3. 文面は仮。一覧は PR 本文。
4. フェード時刻（0.6／1.2 秒）は #1026 と合わせる前提の仮値。有効化（PR-5）前に #1101・#1113 の依存を確認する。
