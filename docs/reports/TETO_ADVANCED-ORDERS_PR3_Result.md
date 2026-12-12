# 上級注文 1.0 PR-3（記憶注文の画面）— Result Report

- 設計書: `docs/design/TETO_ADVANCED-ORDERS_1.0_DESIGN_2026-12-11.md`（§5.1・§9・§11.1 PR-3）
- 状態: Draft PR・**`ADVANCED_ORDERS_ENABLED = false` のまま**（本番の挙動は変わらない）。merge・Draft 解除は Owner 判断待ち。
- 範囲外: 焼き上級の画面（PR-4）、調整・有効化（PR-5）。

## 変更の要点

| 項目 | 中身 | 主なファイル |
|---|---|---|
| 表示用の純関数・文面 | カード・結果の表示値と文面を 1 か所に集約（文面は仮、§9.5） | `src/state/advancedOrdersView.ts` |
| 注文ボード | リボン（上級・見本なし／目安なし）・条件行の置き換え・「普通に作る」（`DOWNGRADE_ADVANCED_ORDER`）。常連の「断る」の代わりに右上へ（1 枚に小ボタン 1 つ） | `OrderBoardScreen.tsx`・`App.tsx`・`App.css` |
| 記憶注文の調理 | 調理開始で見本が自動で開き「覚えたら始める」（時間制限なし、A-7）。閉じる・背景・Esc では閉じない。始めた後は見本を開けず、ミニ見本は「？」の札（タップで 1 行トースト）、レシピ名の横に「記憶」、トレイの `×N` を隠す（在庫 0 の灰色は残す） | `GameScreen.tsx`・`ReferencePreview.tsx`・`PlayerReferencePreview.tsx`・`MemorizePreviewParts.tsx`・`IngredientTray.tsx` |
| 結果画面 | 条件の位置に上級の行（達成／未達・警告色なし）、内訳に「上級ボーナス（★n、×係数）」、合計・所持 Pitz に加算、記憶注文は「見本と比べる」（A-18） | `ResultPanel.tsx`・`resultBreakdownSections.ts` |
| 確認用スイッチ | Preview／DEV ビルド限定 `?advancedOrdersPreview=on`（常連 `?regularsPreview=on` と同じ作り。本番ビルドからは除去。ゲートテストあり） | `src/preview/advancedOrdersPreview.ts`・`advancedOrdersFlag.ts` |

- フラグ OFF（`state.advancedOrders` 無し）では、ボード・調理画面・結果画面とも従来と同一（各テストで確認）。
- 隠す対象は設計書 §5.1.2 の表どおり。ヒント行・ソースの目安リング・焼きのゾーン・ボードの材料チップは残す。
- BAKE（焼き上級）の印はボードのカードにはリボン・行・「普通に作る」を出すが、調理画面は通常のまま（PR-4 の範囲）。

## テストと実行結果（2026-12-12、Linux コンテナ）

| 種別 | コマンド | 結果 |
|---|---|---|
| 型 | `npx tsc -b` | エラーなし |
| lint | `npx oxlint` | 新規の警告なし（既存の警告のみ） |
| 全体 | `npx vitest run` | **825 files passed / 3 skipped、14260 tests passed**（19 skipped・2 todo は既存） |
| 追加分の再実行 | 関連ディレクトリ（screens・ResultPanel・ReferencePreview・advancedOrders・preview・resultBreakdown） | 103 files / 1204 tests passed |
| E2E 追加 | `e2e/advanced-orders-pr3.spec.ts`（chromium 390×844・360×800 の 2 プロジェクト） | **14 passed** |
| E2E 回帰 | `order-board`・`regulars-pr3`・`regulars-pr3-result`・`viewport-1screen`（同 2 プロジェクト） | **68 passed** |
| 本番ビルド除去 | `advancedOrdersPreview.gate.test.ts`（実際の vite build ×2） | passed |

追加したテスト:
- `src/state/advancedOrdersView.test.ts`（7）— 表示値・最低ボーナスが `evaluateAdvancedCredit` と一致・未知の種類は出さない
- `src/screens/OrderBoardScreen.advancedOrders.test.tsx`（6）— フラグ OFF 不変・リボン・行の置き換え・普通に作る・断るとの排他
- `src/screens/GameScreen.memoryRound.test.tsx`（6）— 自動で開く・閉じられない・隠れる・「？」・在庫 0 の灰色・通常／BAKE は不変
- `src/components/ReferencePreview.memorize.test.tsx`（2）・`ResultPanel.advancedOrders.test.tsx`（7）
- `src/preview/advancedOrdersPreview.test.ts`・`.gate.test.ts`
- `e2e/advanced-orders-pr3.spec.ts` — ボード 3 枚が 390×844／360×800／375×667 で 1 画面（縦横スクロールなし・上級の行は条件行と同じ 1 行の高さ）、記憶注文の通し（覚える→隠れる→焼く→結果の行→見本と比べる）、普通に作る後は通常ラウンド

未実施: WebKit プロジェクト（このコンテナでは取得不可。CI の `e2e-webkit` が正本）、実機（iPhone Safari）での操作感。

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `advanced-orders-pr3-memory-order-390x844.mp4`（H.264） | 390×844 | 35.8 秒 | 586,353 B | PASS |

Download: セッション内直接提出（リポジトリには commit しない。`artifacts/review/` は gitignore）。

Video Verification: PASS（ffprobe: h264・390×844・35.8 秒・586 KB。抜き出した 2 フレーム（覚える画面・調理中のトースト）と追加のスクリーンショットで、ビューポート全体の記録と対象操作を確認。最初から最後までの通し再生は人の目では未確認）

動画で確認できること:
- 注文ボードの上級カード（リボン・上級の行・「普通に作る」）→ 「この注文を作る」
- 調理開始で見本が自動で開き、「覚えたら始める」でしか閉じられないこと
- 調理中: ミニ見本が「？」・「記憶」の印・「？」タップのトースト・見本が開けないこと
- 焼きまで通して結果画面へ: 上級の行（達成）→「見本と比べる」で見本を開く→閉じる
- 「普通に作る」でカードの印だけが外れ、同じレシピ・同じ枠のまま残ること

注: 動画の撮影は、このコンテナの Playwright の録画機能が使えなかったため、スクリーンショット連写を ffmpeg で MP4 にした（実時間の再現）。

### Before / After スクリーンショット（390×844、`docs/reports/screenshots/advanced-orders-pr3/`）

| Before（フラグ OFF） | After（`?advancedOrdersPreview=on`） |
|---|---|
| `before-board-390x844.png` | `after-board-390x844.png`、`after-board-downgraded-390x844.png` |
| — | `after-memorize-390x844.png`（覚える画面）、`after-cooking-hidden-390x844.png`（調理中） |
| — | `after-result-390x844.png`、`after-result-compare-390x844.png`（見本と比べる） |

## 実装時の判断（PR コメントで Owner に確認）

1. 確認用スイッチ `?advancedOrdersPreview=on` を PR-3 で先に入れた（設計書では PR-5 の `?advancedOrder=memory|bake`）。HV・E2E に必要なため。本番は OFF のまま。PR-5 で種類を選ぶ形に広げる前提。
2. BAKE の印のカードは、PR-3 の時点でボードにリボン・行・「普通に作る」だけ出る（焼き上級の調理画面は PR-4）。フラグ OFF の間は出ない。
3. 文面（客のセリフ・てっちゃんのセリフ・ボタン名）は仮。一覧は PR 本文。
4. 解放時のてっちゃんの案内（§9.5）の文面は `advancedOrdersView.ts` に置いたが、出す配線は PR-5（有効化）と一緒に決める。
5. てっちゃんのセリフ（記憶注文の開始・答え合わせ）は文面を用意したのみで、画面への表示はしていない（結果画面の高さを増やさないため）。要望があれば PR-3 で出す。
