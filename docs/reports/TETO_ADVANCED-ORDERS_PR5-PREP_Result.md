# 上級注文 1.0 PR-5 準備（試算・プリセット・stats 表示・てっちゃんの一言）— Result Report

- 設計書: `docs/design/TETO_ADVANCED-ORDERS_1.0_DESIGN_2026-12-11.md`（§6.4・§6.5・§9.5・§11.1 PR-5）
- 状態: Draft PR・**`ADVANCED_ORDERS_ENABLED = false` のまま**。フラグ ON の判断は Owner の実機プレイの後（本 PR では行わない）。merge・Draft 解除は Owner 判断待ち。
- 範囲: PR-5 のうち「準備」部分のみ（試算スクリプト・Preview/DEV プリセット・デバッグ表示の `stats`・PR #1163 の Q1・Q2 で PR-5 に回したてっちゃんの一言の配線）。数値の調整・有効化は含まない。

## 変更の要点

| 項目 | 中身 | 主なファイル |
|---|---|---|
| 試算スクリプト | 本物のモジュール（`drawAdvancedForNewOrders`・`evaluateAdvancedCredit`・`settleAdvancedServe`・定数・メニュー・評判表）を読む Monte Carlo。一人前（評判 40）から 100 注文あたりの上級の件数・達成・上級ボーナス（評判・Pitz）・「普通に戻した」数を、標準／苦手／上手で出す。`--runs --seed --orders --downgrade --pick-advanced` | `tools/sim/advanced-orders-sim.mjs` |
| プリセット | Preview／DEV 限定 `?advancedOrdersPreview=on&advancedOrder=memory\|bake`。注文ボードができたとき、ページ読み込みごとに 1 回だけ、ボードの 1 枚をその種類の上級にする（解放の段階・確率・上限は見ない。調理中の注文は除く）。reducer の新しい action `PRESET_ADVANCED_ORDER`（`advancedOrders` が無ければ何もしない）。本番ビルドからはクエリ名ごと除去（ゲートテスト） | `src/preview/advancedOrdersPreview.ts`・`src/state/advancedOrders.ts`（`presetAdvancedOrder`）・`gameReducer.ts`・`App.tsx` |
| stats のデバッグ表示 | Preview／DEV の `?debug=1` のとき、種類ごとの 出た／挑戦／普通に／提供／達成／失敗 と、普通に戻した割合・失敗率・達成率（§6.5-4）。注文ボードと結果画面の下に出す。フラグ OFF（`advancedOrders` 無し）では何も出ない | `src/components/AdvancedOrdersDebugPanel.tsx`・`src/state/advancedOrdersStats.ts` |
| てっちゃんの一言（§9.5） | ①記憶注文の開始: 覚える画面の注意書きの下に 1 行（「見本はいったんしまっておくね。…」）②記憶注文の答え合わせ: 結果画面の一言行（★の下）を達成／未達の文面に置き換え（行は増やさない）③焼き上級の失敗: 失敗カードの失敗理由の下に 1 行 | `MemorizePreviewParts.tsx`・`ResultPanel.tsx`・`GameScreen.tsx`・`App.css` |

- フラグ OFF では、ボード・調理画面・結果画面・失敗カードとも従来どおり（プリセット・デバッグ表示・てっちゃんの一言はいずれも上級の状態があるときだけ）。
- 未配線のまま残したもの: 解放時のてっちゃんの案内（§9.5 の「お店にも慣れてきたね…」）。一人前への昇格の精算に出す配線は有効化（フラグ ON）の判断と一緒に決める。

## 試算の結果（`node tools/sim/advanced-orders-sim.mjs --runs 300`、seed 20261213）

| プレイヤー像（上級の★は 1 段厳しい想定） | 上級の提供（100 注文あたり） | 記憶 / 焼き | 達成（★3+） | 上級の評判 | 上級の Pitz | 普通に戻した |
|---|---:|---:|---:|---:|---:|---:|
| 標準 | 24.5 | 12.2 / 12.3 | 19.6 | +27.9 | +1203.5 | 0 |
| 苦手 | 24.3 | 12.1 / 12.2 | 9.6 | +10.9 | +464.3 | 0 |
| 上手 | 24.6 | 12.3 / 12.4 | 22.2 | +36.9 | +1669.5 | 0 |

設計書 §6.4 の見込み（標準・100 注文あたり: 上級 約 20〜25 件・達成 約 16〜20 件・評判 約 +25・Pitz 約 +1,000〜1,300）と同じ範囲（達成・評判がやや上、Pitz は × 段階係数のぶん）。
`--downgrade 0.5`（上級の半分を「普通に作る」）では、標準で上級の提供 12.1・達成 9.7・評判 +13.7・Pitz +590.6・普通に戻した 12.4。
前提と限界はスクリプトの冒頭に書いた（条件ボーナス・常連・リクエスト・特別注文は入れていない。★の分布は仮定）。数値の判断材料であって、結論ではない。

## テストと実行結果（2026-12-12、Linux コンテナ）

| 種別 | コマンド | 結果 |
|---|---|---|
| 型 | `npx tsc -b` | エラーなし |
| lint | `npx oxlint` | 新規の警告なし |
| 全体 | `npx vitest run` | 840 files passed / 3 skipped、14418 tests passed（19 skipped・2 todo は既存）。初回の全体実行で 2 件失敗: `App.allOwnedTray`（5 秒のタイムアウト。E2E・試算を同時に走らせた負荷）と `AdvancedOrdersDebugPanel`（実行中に作り替えた直後の古い状態）。2 件とも単独で再実行して passed（コード・期待値の変更なし） |
| E2E 追加 | `e2e/advanced-orders-pr5.spec.ts`（chromium 390×844・360×800） | **14 passed** |
| E2E 回帰 | `advanced-orders-pr3`・`-pr4`・`order-board`・`viewport-1screen`・`bake-free-just-520`・`cut-skip-failed-bake`（同 2 プロジェクト。PR-5 追加分を含めて計 108 件） | **108 passed** |

追加したテスト:
- `src/state/advancedOrders.preset.test.ts` — `presetAdvancedOrder`（先頭の対象に印・`offered` を数える・同じ種類は再実行で何もしない・種類の切り替えで 1 枚に保つ・調理中の注文は除く・対象が無ければ null）、`PRESET_ADVANCED_ORDER`（フラグ OFF・ボード無しで何もしない・2 回目は同じ参照を返す・調理中の注文に付けない）、`advancedStatsRows`（割合の導出）
- `src/preview/advancedOrdersPreview.test.ts`（追加分）・`advancedOrdersPreview.gate.test.ts`（実際の vite build ×2: 本番にクエリ名 `advancedOrder`・stats 表示の文字列が無く、Preview にはある）
- `src/components/AdvancedOrdersDebugPanel.test.tsx` — `?debug=1` のときだけ出る・数と割合・`advancedOrders` 無しで何も出ない
- `src/state/advancedOrdersSim.smoke.test.ts` — 試算スクリプトを小さな回数で実行・同じ seed で同じ出力・全部「普通に戻す」と上級のボーナスなし
- `ResultPanel.advancedOrders.test.tsx`（追加分）・`ReferencePreview.memorize.test.tsx`（追加分）・`GameScreen.memoryRound.test.tsx`（1 行追加）— 一言の配線（記憶注文の達成／未達、焼き上級・通常は従来の一言、失敗カードの一言）
- `e2e/advanced-orders-pr5.spec.ts` — プリセット（記憶・焼き・無効な値・opt-in なし）とボードの 1 画面、`?debug=1` の表示、覚える画面の一言と開始ボタンが画面内、焼き上級の失敗カードの一言（stats の挑戦 1・失敗 1 も確認）、「普通に作る」後の失敗カードに一言なし

未実施: WebKit プロジェクト（このコンテナでは取得不可。CI の `e2e-webkit` が正本）、実機（iPhone Safari）での操作感。

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `advanced-orders-pr5-prep-390x844.mp4`（H.264） | 390×844 | 58.7 秒 | 821,803 B | PASS |

Download: セッション内直接提出（リポジトリには commit しない。`artifacts/review/` は gitignore）。

Video Verification: PASS（ffprobe: h264・390×844・58.7 秒・822 KB。撮影したスクリーンショットで、ビューポート全体の記録と対象操作を確認。最初から最後までの通し再生は人の目では未確認）

動画で確認できること: ①`?advancedOrder=memory` で記憶注文のカード → 覚える画面（一言）→ 生地〜トッピング → 焼き → 結果（答え合わせの一言・上級の行）②`?advancedOrder=bake` で焼き上級のカード → 生焼けで取り出す → 失敗カード（一言）。
注: 動画の撮影は、このコンテナの Playwright の録画機能が使えなかったため、スクリーンショット連写を ffmpeg で MP4 にした（実時間の再現）。

### Before / After スクリーンショット（390×844、`docs/reports/screenshots/advanced-orders-pr5-prep/`）

| Before（フラグ OFF） | After（`?advancedOrdersPreview=on&advancedOrder=…`） |
|---|---|
| `before-board-390x844.png` | `after-board-memory-preset-390x844.png`・`after-board-bake-preset-390x844.png` |
| — | `after-memorize-teto-390x844.png`（覚える画面の一言） |
| — | `after-result-memory-teto-390x844.png`（答え合わせの一言） |
| — | `after-bake-failed-teto-390x844.png`（失敗カードの一言。`?debug=1` の stats 表が下に出ている） |

## Owner 確認事項（PR コメント）

1. 解放時のてっちゃんの案内（一人前への昇格の精算で 1 回）の配線を、フラグ ON の判断と一緒にするか。
2. 焼き上級の「未達（★2 以下で提供）」にも一言を出すか（今は記憶注文だけ答え合わせの一言を出し、焼き上級は結果の焼き加減の言葉が答え合わせ、失敗（ゲート）にだけ一言）。
3. stats のデバッグ表示を結果画面とボードの両方に出しているが、実機プレイで読みやすい置き場か。
4. 文面は仮（PR 本文の一覧）。
