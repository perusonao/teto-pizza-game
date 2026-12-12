# 常連システム 1.0 PR-5 準備（有効化準備・プリセット・stats 表示・試算の拡張）— Result Report

- 設計書: `docs/design/TETO_REGULARS-SYSTEM_1.0_DESIGN_2026-12-06.md`（§6.3・§6.6・§9）。設計書の PR 分割（PR-1〜PR-4）はすべて実装・マージ済み。本 PR は「フラグ OFF のまま進められる残り」。
- 状態: Draft PR・**`REGULARS_ENABLED = false` のまま**。ON の判断は Owner（本 PR では行わない）。merge・Draft 解除は Owner 判断待ち。

## 未実装範囲の確認

| 設計書の項目 | 状態 |
|---|---|
| §9 PR-1〜PR-4（状態・reducer・ボード/結果の表示・常連帳・プリセット・試算） | 実装済み・マージ済み |
| §6.6-5 検証用プリセット | 「状態」のプリセットは PR-4 で実装済み。**リクエストを盤面に出す手段が無かった**（抽選は確率 20%）→ 本 PR で追加 |
| §6.6-6 実プレイの計測 | 常連帳の詳細シートが「そのまま記録」だが、10 人・全体の待ち・断るの一覧は無かった → 本 PR で `?debug=1` の表を追加 |
| §6.6-4 試算スクリプト | あるが、リクエストの頻度・報酬の表と what-if が無かった → 本 PR で追加 |
| §5.5 ホームのバッジ・§7.5 Dex の「好きな常連」 | 設計書が「将来の候補」とした表示。本 PR では実装しない |
| 有効化（ON）の判断 | Owner。**ON にしたときに何が壊れるかを実測**（下記）→ 本 PR の主な成果 |

## 変更の要点

| 項目 | 中身 | 主なファイル |
|---|---|---|
| リクエストのプリセット | Preview／DEV 限定 `?regularsPreview=on&regularsPreset=fumi-38&regularsRequest=now`。注文ボードができたとき 1 回だけ、ボードの 1 枚を「いま出せる常連」のリクエストにする（確率・全体の間隔は見ない。常連ごとの待ち・節目 1 以上・担当レシピがメニューにある、は守る。調理中の注文は除く）。reducer の新しい action `PRESET_REGULAR_REQUEST`（`regulars` が無ければ何もしない）。本番ビルドからはクエリ名ごと除去（ゲートテスト） | `src/preview/regularsPreview.ts`・`src/state/regularsBoard.ts`（`presetRegularRequest`）・`gameReducer.ts`・`App.tsx` |
| stats のデバッグ表示 | Preview／DEV の `?debug=1` で、10 人の満足度・提供・節目・依頼・待ち、全体の「ボード提供」「リクエストの間隔」「断る」「ボードのリクエスト」。注文ボードの下。フラグ OFF では何も出ない | `src/components/RegularsDebugPanel.tsx`・`src/state/regularsStats.ts` |
| 試算スクリプトの拡張 | `--request-chance P`・`--condition-rate P`（what-if）と、リクエストの表（100 注文あたりの提供・成功・成功率・評判・Pitz）。既存の 3 つの表は変えていない | `tools/sim/regulars-sim.mjs` |

## 有効化したときの実測（`REGULARS_ENABLED = true` を手元だけで一時的に立てて実行。コミットしていない）

### 全単体テスト: 3 件だけ失敗（14,409 passed）

| テスト | 理由 |
|---|---|
| `regularsTuning.gate.test.ts`「フラグ REGULARS_ENABLED は既定 OFF」 | フラグそのものの期待値 |
| `persistence.regularsReducer.test.ts`「フラグ OFF（既定）: 保存された regulars があっても、ゲームは持たない」 | 既定 OFF を前提にしたテスト |
| `regularsPreview.test.ts`「keeps the production flag OFF and follows the query only for the page load」 | 同上 |

→ 有効化の PR で、この 3 件の期待値を Owner 決定の記録つきで更新する（フラグ ON に伴う機械的な更新）。それ以外の単体テストは ON のまま通る。

### E2E（Chromium 390×844・360×800。order-board・viewport-1screen・regulars-pr3・regulars-pr4）: 66 passed／10 failed

失敗 10 件のうち 4 件は「フラグ OFF では何も出ない」ことを確かめるテスト（`regulars-pr3` と `regulars-pr4` の各 OFF の項目 ×2 viewport）で、ON で失敗するのは当然。**残り 6 件は実際の画面の 1 画面契約の違反で、有効化の前に Owner の判断が必要**:

| テスト | 実測 | 原因（確認できたもの） |
|---|---|---|
| `viewport-1screen`「FREE RESULT … CTA visible in the first viewport, no scroll required」（390・360） | `.game-screen` の scrollHeight が **852 > 844（390）／817 > 800（360）** = 8px／17px はみ出し | 結果画面に常連の行（フミさんのひとこと＋ハート＋「顔なじみまであと 11」）が入り、高さ 55px。CTA は固定で画面内に見えているが、1 画面契約（スクロールなし）を超える |
| `order-board`「a ★3／★4 condition order: the RESULT condition chip…」（360） | 横方向のはみ出し 17px のチェック | 同じ結果画面の常連の行（上と同じ原因と見られる） |
| `order-board`「all three cards and their actions fit in the first viewport with conditions and shortages」（390） | カードの可視率 0.992（ratio 1 を要求） | ボードの見出し・ハート・「断る」ボタンぶんの高さ |
| `order-board`「Issue #982: 3 card(s) — blank above the rank bar ≤ 120px, no scroll」（390） | 縦のはみ出し 2px | 同上 |

- 見た目は破綻していない（結果画面のスクリーンショットで、CTA・内訳とも画面内に収まっている）。ただし 1 画面契約のテストは「はみ出しゼロ」を求めている。
- **選択肢**（どれも本 PR では実装していない。実装は Owner の選択後）:
  - A. 結果の常連の行を 2 行に収める（ひとことを 1 行に切る。または「顔なじみまであと N」をハートと同じ行へ）。360 幅で 17px 足りないので、ひとことを 1 行にするのが現実的。
  - B. 結果画面の他の要素（例: 点数の内訳パネルの余白）を詰める。
  - C. 1 画面契約の許容を変える（テストの期待値を変える。方針として避けたい）。
  - ボードのカードのはみ出し（2px・可視率 0.992）は、CSS の微調整で収まる見込み。
- これらは `REGULARS_ENABLED` が OFF の間は出ない（PR-3 のレイアウト検証は `?regularsPreview=on` の専用テストで通っている）。**有効化の前に解消する必要がある。**

## 試算の結果（`node tools/sim/regulars-sim.mjs --runs 100 --seed 20261212`）

- 既存の 3 つの表は PR-4 と同じ傾向（標準: 匠まで 常連あり 約 67／なし 約 73 注文）。
- 追加のリクエストの表（標準・既定の確率 0.2・条件 0.4）: 100 注文あたり **リクエスト 9.7 件・成功 4.8 件（50%）・成功の評判 +9.7・成功の Pitz +411.2**。
- what-if: 確率 0.4 にすると 13 件・成功 6.6 件・評判 +13.2・Pitz +553。

## テストと実行結果（2026-12-12、Linux コンテナ）

| 種別 | コマンド | 結果 |
|---|---|---|
| 型 | `npx tsc -b` | エラーなし |
| lint | `npx oxlint` | 新規の警告なし |
| 全体 | `npx vitest run` | 841 files passed / 3 skipped、14412 tests passed（19 skipped・2 todo は既存。フラグ OFF） |
| E2E 追加 | `e2e/regulars-pr5.spec.ts`（chromium 390×844・360×800） | **8 passed** |

追加したテスト:
- `src/state/regularsPreset.test.ts`（8）— `presetRegularRequest`（確率・全体の間隔を見ずに 1 件出す／同時に 2 件にならない／常連ごとの待ち・節目・メニューの規則は守る／調理中の注文は除く）、`PRESET_REGULAR_REQUEST`（フラグ OFF・ボード無しで何もしない）、`regularsStatsView`（0 の状態・待ち／間隔／断るの導出・入力を変えない）
- `src/components/RegularsDebugPanel.test.tsx`（3）、`src/preview/regularsPreview.test.ts`（追加分）、`regularsPreview.gate.test.ts`（実際の vite build ×2: 本番にクエリ名 `regularsRequest`・stats 表の文字列が無く、Preview にはある）、`src/state/regularsSim.smoke.test.ts`（追加分: what-if とリクエストの表）
- `e2e/regulars-pr5.spec.ts` — プリセットでカードが 1 枚だけリクエストになりボードが 1 画面に収まる／プリセット無し・未知の値・opt-in 無しでは何も起きない／`?debug=1` の表（10 人・ボードのリクエスト）／フラグ OFF では出ない

未実施: WebKit（CI の `e2e-webkit` が正本）、実機。有効化の判断に必要な実機プレイは Owner。

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `regulars-pr5-prep-390x844.mp4`（H.264） | 390×844 | 11.5 秒 | 193,541 B | PASS |

Download: セッション内直接提出（リポジトリには commit しない）。

Video Verification: PASS（ffprobe: h264・390×844・11.5 秒。スクリーンショットで対象操作を確認。通し再生は人の目では未確認）
内容: `?regularsPreview=on&regularsPreset=fumi-38`（リクエストなしのボード）→ `&regularsRequest=now&debug=1`（ボードの 1 枚がフミさんのリクエストに／常連 stats 表）。
注: 撮影は Playwright の録画が使えないため、スクリーンショット連写を ffmpeg で MP4 にした。

### スクリーンショット（390×844、`docs/reports/screenshots/regulars-pr5-prep/`）
`before-board-390x844.png`（フラグ OFF）／`after-board-no-request-390x844.png`／`after-board-request-preset-390x844.png`／`after-board-stats-panel-390x844.png`

## Owner 確認事項（PR コメント）

1. 有効化の前に直す 1 画面契約の違反（結果画面 8〜17px・ボード 2px）の方針（A／B／C）。
2. 有効化の PR で更新する 3 件の「既定 OFF」テストの扱い（機械的更新でよいか）。
3. リクエストの頻度・報酬（試算: 100 注文あたり 9.7 件・評判 +9.7）が想定どおりか（実機プレイ後に判断）。

## 追補: Owner 判断（A 案）の反映

- Owner 判断: 1 画面契約違反は A 案（行を 2 行に収める）／頻度・報酬は実機プレイ後／既定 OFF 確認テスト 3 件の機械更新は可。
- 反映: 結果画面の常連の行を 2 行（1 行目 = ひとこと〔長いときは省略〕、2 行目 = ♥ と「あと N」／依頼の結果）にし、高さ 55px → 36px。行の余白を詰めた。
- 反映: 常連帳の入口がある注文ボードの見出しが 390 幅で 2 行に折り返していた（94px、ボード 2px はみ出しの原因）。ラベルを隠す幅を 380px → 400px にして 1 行（56px）に戻した。
- 検証（フラグを一時的に ON）: `order-board`・`viewport-1screen`・`regulars-pr3/4/5` を 390×844・360×800 で実行し、失敗は「フラグ OFF では出ない」ことを確かめる 6 件のみ（ON では当然）。1 画面契約の違反は 0。
- 検証（フラグ OFF = 本 PR の状態）: 上記に `regulars-pr3-result` を加えた E2E 88/88 通過、`tsc -b`・`oxlint` エラーなし、`src/components` と `src/state/regulars*` の vitest 170 ファイル 2712 件通過。
- 既定 OFF 確認テスト 3 件は、本 PR ではフラグを OFF のままにするため変更不要（通過）。有効化の PR で機械更新する。
- 画面: `after-result-regular-2lines-390x844.png`、`after-board-header-1line-390x844.png`（いずれもプレビュー `?regularsPreview=on`）。
