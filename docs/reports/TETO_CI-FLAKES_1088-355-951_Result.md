# CI flake / 描画抜け 3 件の調査結果 — #1088 / #355 / #951

テストのみの変更（`e2e/` 2 ファイル）。製品コードは変更していない。UI/UX/ゲームプレイの変更ではないため、HV 動画・スクリーンショットは対象外（`TETO_HUMAN-VERIFICATION-POLICY.md` の test-only 扱い）。

## 調べ方

WebKit はこの環境で入手できない（cdn.playwright.dev が遮断）ため、WebKit の失敗は再現できない。代わりに CI のログを使った。`e2e-webkit.yml` の失敗 run 400 件（2026-11-05 以降）の失敗ジョブのログを走査し、`N) [webkit-…] › e2e/<spec>` の行を集計した。

## #1088 square-pizza-bake-d2b1（WebKit）

| 観測 | 結果 |
|---|---|
| 失敗 run（12/5〜12/13、この spec） | 36 run（Issue 本文の「2 回」より多い）。同期間の WebKit run は取消を除き約 454 |
| 12/13 23:15 JST の `6596301` 以降 | 修正を含む main・ブランチでの pixel しきい値違反（`corner … is baked`）は 0 件 |
| 修正後の唯一の d2b1 失敗 | run 49122593349（`antigravity/cycle46-frutti-di-mare`、`6596301` を含む）。**別の失敗**：`no animation or transition still running in the dough`（`Expected: 0 / Received: 2`、5 秒待っても減らない） |

pixel のしきい値違反は `6596301`（焼け色の確定を待ってから撮る）で止まっている。残っているのは、安定待ちのゲート自体が 5 秒でタイムアウトする経路。

Chromium で BAKE 直後の dough 内のアニメーションを列挙した（360×800）。

- 終わるもの：dough の `filter` transition（400ms）と、`.pizza-smoke-wrap` の `opacity` transition 2 本（300ms）。T+500ms でどちらも消える。
- 終わらないもの：`smoke-rise` の無限ループ 2 本（ゲートは除外済み）。

WebKit で残った「2」は、`.pizza-smoke-wrap` が 2 個ある数と一致する。ただし WebKit では観測できないので**確定ではなく仮説**。

### 対処（しきい値は変えていない：`> 30`、パン外 `<= 6`）

- ゲートが数える対象から `.pizza-smoke-wrap` の transition を除いた。煙は装飾で、位置が毎フレーム変わるループの透明度の遷移にすぎない。画素の安定は、後段の「連続 2 枚のスクリーンショットが一致」で引き続き確かめる。
- ゲートが 5 秒で落ちる場合、残っているアニメーションを 1 行ずつ（種類・プロパティ・要素・状態・経過時間）失敗メッセージに出す。仮説が外れていても、次の失敗で止まっている実体が分かる。
- Chromium でゲートに終わらないアニメーションを注入し、メッセージが出ることを確認した。

## #355 inventory-modal-stable-bounds（WebKit 360×800）

- Issue の失敗は 11 月の run（`5e083a0` など）。400 件の走査で、その後 WebKit で落ちたのは 12/13 の 1 run（`claude/kind-cray-umnka5`、4 viewport すべて）のみ。これは旧ショップ画面前提の spec を直した PR の途中の壊れ方で、`73ce383` で解消済み。**間欠的な失敗は直近約 6 週間で 0 件**。
- 再現はできない。コードを読むと、`PageDown` を 1 回しか押さないため、押した瞬間に list がまだ溢れていない（レイアウト中で `scrollHeight == clientHeight`）とキーが無効になり、その後の 3 秒の poll では回復できない。Issue の症状（`Received: 0` が 3 秒続く）と整合するが、WebKit で確認していない。
- 対処：`PageDown` の前に「list が溢れている（`scrollHeight - clientHeight > 0`）」ことを状態の信号で待つ。timeout は延ばしていない。

## #951 Android のピース描画抜け

- Issue は様子見のため OPEN。最後のコメントは 12/2（PR #953 のマージ・実機で「直ったみたい」）。以降 2 週間、再発の報告はない。
- 現行 main での実測（Chromium 390×844、マルゲリータ、カット 3 本 → 結果画面）：

| 時点 | 画面上の canvas | 2D コンテキスト作成の延べ数 | ピース内の `<img>` |
|---|---|---|---|
| カット前 | 5 | 87 | 0 |
| カット 3 本の後 | **0** | 93 | 21 |
| 結果画面 | 0 | 93 | 24 |

  Issue #951 の第 1 ラウンドの実測（修正前）は、カット後 27 枚・延べ 165 だった。カット後の canvas 生成は 78 → 6 に減り、ピースは backing store を持たない画像になっているので、「backing store が失われて抜ける」経路は構造的になくなっている。
- 既存の回帰テストはすべて通った：`PizzaStage.pieces` / `cheeseCanvas` / `postBakePiece`（42 件）と `canvas-mozzarella-optin-486.spec.ts`（3 件）。
- Android 実機は手元にない。実機での本番確認は Owner の様子見に任せる。再発時の見分け方は Issue 最終コメントのとおり。**Issue はクローズしない**（Owner の判断）。

## ローカル確認

- Chromium 390×844 / 360×800、`--repeat-each=3`：d2b1 の 4 テストと inventory の 4 viewport がすべて通過。
- `tsc -b`・`oxlint`：問題なし。
- 未確認：WebKit での結果（再現不能）。「flake が止まった」とは、今回の CI だけでは言えない。
