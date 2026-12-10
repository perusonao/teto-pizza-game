# Issue #944 試作フィードバックの拡張 — Result Report

設計（正本）：`docs/design/TETO_ISSUE-944_TRIAL-FEEDBACK-EXPANSION_DESIGN_2026-12-10.md`（§8 Owner 決定 2026-12-10、§9 実装の記録）。
PR #1130（Draft、merge は Owner 判断）。起点 `main` `4e374d4`。

## 状態

| Phase | 内容 | commit | 状態 |
|---|---|---|---|
| 1a | 現状を固定する特性テスト | `6519e15` | 完了 |
| 1b | 4 種以上問題の文面（T-C、F-5） | `45750bd` | 完了 |
| 2 | L1 の判定（純関数・未配線）と Contract 2.2 の改訂 | `7805888` | 完了（画面の変更なし） |
| 3 | 配線：結果画面の L1＋ヒント導線、試作ノート、E2E | `1844612` `3f97696` `73e83bd` `b7df318` `7f5ac50` | 完了 |
| 4 | L2（2 回目以降の作り方の一覧） | `4df26e3` `4bf1ed7` `023bafd` | 完了 |
| 5 | F-8：仕上げのトレイで判明済みの「後乗せ」材料に印 | 本節の commit | 完了 |

## Phase 1b — 未判定トッピング 4 種以上の文面（F-5 = T-C）

### 変更

| 前 | 後 |
|---|---|
| `トッピングは一度に3種類まで調べられるよ` | `まだ調べていないトッピングは、一度に3種類までなら ○× がわかるよ。` |

- 変えたのは `RESEARCH_TOPPING_CAP_COPY`（`src/components/ResultPanel.tsx`）の文字列だけ。出る条件（未判定トッピング 4 種以上）、判定・保存・試作ノートは変えない。
  OD-RB-5 の意味（4 種以上は個別に開示しない、事前に選ぶ UI は作らない）はそのまま。
- 文言を固定していたテストを新しい文面に合わせた：`ResultPanel.researchRows.test.tsx`、`GameScreen.researchRows.test.tsx`、
  `e2e/discovery-research-rows.spec.ts`、`e2e/contract-2-1-final.spec.ts`（期待値の文字列だけ。判定の条件は緩めていない）。
- **PR の分け方（F-5「PR を分ける」）**：このセッションは PR #1130 のブランチにしか push できないため、Phase 1b は単独の commit にした。
  別 PR に分けるときは、この commit だけを `main` から切ったブランチへ cherry-pick すればよい（ほかの Phase の変更に依存しない）。

### テスト

- Vitest：`src/components/ResultPanel*`・`GameScreen.researchRows`・`gameReducer.researchRows`・`researchResultRows`・`trialFeedback944` 20 files / 357 tests PASS。
- Playwright（Chromium、`iphone-390x844`・`iphone-360x800`）：`discovery-research-rows.spec.ts`・`contract-2-1-final.spec.ts` 22 tests PASS。
  ローカル実行。リポジトリが固定する Playwright 版の Chromium がこの環境に無いため、設定を変えずに、インストール済みの Chromium を指す一時設定（リポジトリ外扱い・git 除外）で実行した。

### Human Verification Screenshots

`docs/reports/screenshots/issue-944-phase1b-overcap-copy/`

| ファイル | 内容 |
|---|---|
| `before-390x844-overcap.png` / `before-360x800-overcap.png` | 変更前：未判定トッピング 4 種の試作の結果 |
| `after-390x844-overcap.png` / `after-360x800-overcap.png` | 変更後：同じ試作。360 幅でも 2 行に収まり、パネルの外にはみ出さない |

### Human Verification Videos

| Video | Viewport | Duration | Size | Codec | Verification |
|---|---|---:|---:|---|---|
| `issue-944-phase1b-overcap-copy-390x844.mp4` | 390×844 | 31.1 s | 648 KB | H.264（MP4） | PASS |

Download：セッション内でユーザーへ直接提出（リポジトリには commit しない。`artifacts/` は gitignore 済み）。

Video Verification: PASS（ffprobe で codec h264・390×844・31.1 s を確認。抜き出したフレームで、結果画面の新しい文面と、再試作の ○× 3 件が映っていることを確認）

この動画で確認すること：
- 研究対象「？？？ピザ（チキン）」で、まだ調べていないトッピングを 4 種（ナス・パイナップル・コーン・トマト）のせて焼くと、結果の「トッピング」の行に新しい文面が出る（約 17 秒）。
- 「もう一度試す」から、3 種（ナス・パイナップル・トマト）にして焼くと、トッピングの ○× が 3 件出る（最後）。文面のとおり、3 種までにすれば判定されることの回帰確認。

録画方法：Playwright の動画機能がこの環境の ffmpeg で動かないため、ブラウザの画面配信（CDP screencast）のフレームを時刻つきで保存し、システムの ffmpeg で MP4（H.264）にした。
操作は自動だが、各画面で 1〜3.5 秒止めている。

## Phase 3 — L1 の配線（Contract 2.2 §16、F-1〜F-4・F-6・F-7・F-10）

### 変更

- 結果画面：研究対象がある試作で、使った材料の種類が研究対象と一致し、作り方（生地・天板・焼いた後・炙り）のどれかが違うとき、
  「近道」の行に `🤏 材料はそろっているみたい。違いは"作り方"のほうにありそう。` と既存の「💡 ヒントを見る」を出す。
  文面は 1 つで、軸・材料名・個数・レシピ名を言わない。L1 が出る回は生地の形・炙りの注記を出さず、実行アドバイスだけ残す（設計 §3.5）。
  360 幅でも 2 行に収まるよう、L1 の行だけ文字を 12px にし、ボタンを折り返さない。
- 試作ノート：L1 を出した回の記録の末尾に `／材料はそろっている`。判定 0 件の再試作も「ラベル＋印」が記録される（以前は記録なし）。ノートはセッション内だけ。
- ○×・○ の保存・研究ポイントは変えない（Phase 1a の固定がそのまま通る）。
- 意図した差分：`e2e/cooking-sear-941.spec.ts` の「炙らないサルシッチャ」は、その save が `salsiccia` を研究するので、炙りの注記の代わりに L1 が出る。
  L1 が出ないときは炙りの注記がそのまま出ることを単体テストで固定した。**判断材料**：炙りの注記も残したい場合は `ResultPanel.tsx` の `!howLayer &&` を外す 1 行の変更。

### テスト

- 単体：全体（4 分割）で、配線前提の 2 つのソース検査（`searIngredient.architecture`・`trialRecord.gate`）以外はすべて通過。2 つは配線に合わせて更新（許可リストに L1 の判定を追加／近道の行の文字列）。
  `trialFeedback944.phase1a.test.tsx` 38 件・`howLayerNearMiss.test.ts` 24 件・`researchResultFeedback.test.ts` 25 件。tsc・oxlint 通過。
- E2E（`iphone-390x844`・`iphone-360x800`）：新規 `trial-feedback-944`（4 品を実際に操作、4 品で同じ DOM、再試作）と、関係する既存 10 本
  （`cooking-sear-941`・`expansion-grandma`・`discovery-near-miss-result`・`discovery-recipe-discovery-s0`・`discovery3-oracle-neutralization`・
  `original-result-duplicate-notice`・`bake-free-just-520`・`discovery-research-rows`・`discovery-research-target`・`contract-2-1-final`）がすべて通過。

### Human Verification Screenshots

`docs/reports/screenshots/issue-944-phase3-l1/`（変更前は Phase 2 の commit `7805888` で同じ操作をして撮影）

| ファイル | 内容 |
|---|---|
| `before-<recipe>-390x844.png` / `before-<recipe>-360x800.png` | 変更前：4 品（`grandma-pizza`・`salsiccia`・`yuzu-shrimp-pizza`・`ikura-salmon-pizza`）を材料だけそろえた試作の結果。○ だけで手がかりなし（`salsiccia` は炙りの注記） |
| `after-<recipe>-390x844.png` / `after-<recipe>-360x800.png` | 変更後：同じ試作。L1 の行と「💡 ヒントを見る」。4 品とも同じ文面 |
| `after-grandma-pizza-retry-390x844.png` / `-360x800.png` | 変更後：同じ組み合わせの再試作。判定 0 件でも L1 が出て、「試作#1」の注記が並ぶ |

### Human Verification Videos

| Video | Viewport | Duration | Size | Codec | Verification |
|---|---|---:|---:|---|---|
| `TETO_ISSUE-944_phase3_L1_390x844.mp4` | 390×844 | 31.7 s | 610 KB | H.264（MP4） | PASS |

Download：セッション内でユーザーへ直接提出（リポジトリには commit しない）。

Video Verification: PASS（ffprobe で codec h264・390×844・31.7 s を確認。抜き出したフレームで、L1 の結果画面・再試作・試作ノートの記録が映っていることを確認）

この動画で確認すること：
- 研究対象「？？？ピザ（ソーセージ）」で、材料（トマトソース・モッツァレラ・ソーセージ）をそろえて炙らずに焼くと、結果の近道の行に L1 と「💡 ヒントを見る」が出る（約 17 秒）。炙りの注記は出ない。
- 「もう一度試す」で同じ組み合わせを焼くと、判定は 0 件でも L1 が出て、「試作#1」の注記が並ぶ。
- 「試作ノート」を開くと、試作#1 の行に `？？？ピザ（ソーセージ）／材料はそろっている` が記録されている（最後）。

## Phase 4 — L2（F-6：2 回目以降に作り方の一覧）

### 変更

- 同じ研究対象・同じ組み合わせ（試作ノートの同一判定：材料の種類・天板・生地の種類）で L1 を前に見ていたら、L1 の下に 1 行
  `作り方には、生地の形・焼いたあとにのせる・炙る などがあるよ。` を足す（L2）。数えるのはセッション内の試作ノートだけで、保存はしない。
- 一覧は全レシピ共通の 1 文。プレイヤーがまだ使えない作り方は外す（天板の切り替えが開いていない／その回に仕上げ工程がない／炙れる材料を持っていない）。研究対象は読まない。
- 導線は L1 と同じ「💡 ヒントを見る」。試作ノートの印は L1 と同じ。

### テスト

- 単体：全体（4 分割）で 13,811 件通過・失敗 0（Phase 4 の commit で実行）。段階の固定（1 回目 L1・2 回目以降 L2・L1 を出さなかった記録は数えない・新しいセッションは L1）、
  一覧の単体テスト、記録の照合（`isHowLayerLineFor`）の単体テスト。tsc・oxlint 通過（oxlint の警告 1 件は `GameScreen.tsx` の既存箇所）。
- E2E（`iphone-390x844`・`iphone-360x800`）：Phase 3 と同じ 11 本で 74 件すべて通過。`trial-feedback-944` の再試作で L2 を確認、1 回目には L2 が出ないことも確認。

### Human Verification Screenshots

`docs/reports/screenshots/issue-944-phase4-l2/`

| ファイル | 内容 |
|---|---|
| `before-grandma-pizza-retry-390x844.png` / `-360x800.png` | 変更前（Phase 3）：同じ組み合わせの再試作。L1 だけ |
| `after-grandma-pizza-retry-390x844.png` / `-360x800.png` | 変更後：同じ再試作で L1 の下に作り方の一覧（L2）。360 幅でも 2 行に収まり、パネルの外にはみ出さない |

### Human Verification Videos

| Video | Viewport | Duration | Size | Codec | Verification |
|---|---|---:|---:|---|---|
| `TETO_ISSUE-944_phase4_L2_390x844.mp4` | 390×844 | 47.0 s | 668 KB | H.264（MP4） | PASS |

Download：セッション内でユーザーへ直接提出（リポジトリには commit しない）。

Video Verification: PASS（ffprobe で codec h264・390×844・47.0 s を確認。抜き出したフレームで、1 回目の L1 だけの結果と、2 回目の L2 の結果が映っていることを確認）

この動画で確認すること：
- 図鑑から「？？？ピザ B（にんにく）」を研究し、材料（トマトソース・オリーブオイル・モッツァレラ・にんにく）をまる型で焼くと、L1 だけが出る（約 23 秒）。
- 「もう一度試す」で同じ組み合わせを焼くと、L1 の下に作り方の一覧が出る（最後）。

録画の補足：焼きの補助関数が時計を止めるため、焼いた後の静止画面では画面配信のフレームが来ない。0.4 秒ごとのスクリーンショットをフレームに加えて埋めた（ローカルの録画用 spec だけの変更）。

## Phase 5 — 仕上げのトレイの「後乗せ」の印（F-8、優先度低）

### 変更

- 研究中の試作の仕上げ（FINISH）のトレイで、**ヒントで判明済みの「焼いた後」の材料**のチップの左上に小さな「後乗せ」の印を付ける。
  判明済みの条件は目標カードの「（後乗せ）」と同じ（その材料の枠が判明し、調理法のヒントも買ってある）。新しく分かることはない。
- 印は表示だけで、チップの選択・在庫・置ける数は変えない。チップの大きさも変えない（角の小さな印）。
- T-B（先頭 3 種の判定）は F-5 で T-C を選んだので行わない。F-9（調理法ヒントが炙りを教えない穴）は別 Issue（Owner 側で作成）。

### テスト

- 単体：`trialFeedback944.phase5.test.tsx`（実際にヒントを順に買い、調理法を買う前は印なし・判明していない枠は出ない・最後はレシピの後乗せの材料 2 種だけ、トレイの印の描画、印の文言が目標カードと同じ）。
- E2E（390・360）：`trial-feedback-944` の Phase 5（ヒントを全部買った save で、仕上げのトレイの いくら・大葉 に印、バジルに印なし、横はみ出しなし）。

### Human Verification Screenshots

`docs/reports/screenshots/issue-944-phase5-finish-mark/`（変更前は `023bafd` で同じ操作をして撮影）

| ファイル | 内容 |
|---|---|
| `before-ikura-finish-390x844.png` / `-360x800.png` | 変更前：いくらのページ（9/9）。印なし |
| `after-ikura-finish-390x844.png` / `-360x800.png` | 変更後：同じページで いくら に「後乗せ」の印 |

### Human Verification Videos

| Video | Viewport | Duration | Size | Codec | Verification |
|---|---|---:|---:|---|---|
| `TETO_ISSUE-944_phase5_finish_mark_390x844.mp4` | 390×844 | 24.5 s | 399 KB | H.264（MP4） | PASS |

Download：セッション内でユーザーへ直接提出（リポジトリには commit しない）。

Video Verification: PASS（ffprobe で codec h264・390×844・24.5 s を確認。抜き出したフレームで、大葉（7/9 ページ）と いくら（9/9 ページ）の印を確認）

この動画で確認すること：
- ヒントを全部買った「？？？ピザ（いくら）」を研究し、クリームチーズ・サーモンをのせて焼くと仕上げになる。
- トレイをめくると、大葉 と いくら のチップに「後乗せ」の印がある（ほかのチップにはない）。

**判断材料（Owner 確認をお願いしたい点）**：仕上げのトレイは全部の具材（このシーンで 9 ページ）を並べるので、印のついたチップは後ろのページにあることが多い。
印のついたチップをトレイの先頭に並べる案は、並び順の変更（別の判断）なので今回は行っていない。
