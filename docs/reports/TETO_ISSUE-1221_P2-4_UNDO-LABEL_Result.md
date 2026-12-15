# Issue #1221 P2-4（8件目）: 調理バーの「↩」ボタンに「1つ戻す」の文字を表示 — Result Report

- **対象 Issue**: #1221（[洗い出しコメント](https://github.com/perusonao/teto-pizza-game/issues/1221#issuecomment-7701720695)「直す順番の案」8件目: `↩ に文字`）
- **ブランチ**: `feat/issue-1221-p2-4-undo-label`
- **非重複範囲**: 1〜7件目（#1229, #1235, #1243, #1241, #1242, #1245, #1244）および進行中案件（#1223, #1220/#1222, #973）は未変更。調理工程の「ヒント」ボタン位置（#1244）や完了タブの表示には触れていない。

## 1. 変更概要（Before / After）

- **Before**: 調理中（PREPARE / FINISH）のボトムバーにある「1つ戻す」ボタン（`.prepare-undo-button`）は `44×44` の `↩` アイコンのみで、`aria-label`・`title` のみに頼っていたため、タッチ操作の画面上では「生地からやり直す」との違いが文字で読めなかった。
- **After**:
  - `src/screens/GameScreen.tsx` の PREPARE バーおよび FINISH バー双方の `.prepare-undo-button` に、テキスト絵文字化を避けた `↩︎`（`\u21A9\uFE0E`、`aria-hidden="true"`）と可視ラベル `1つ戻す`（`.prepare-undo-button__label`）を縦積みで表示する。
  - 可視ラベル自体がアクセシブルネーム（`"1つ戻す"`）になるため、既存の `getByRole("button", { name: "1つ戻す" })` と一致し、冗長な `aria-label` を除去した（`title="1つ戻す"` は維持）。
  - `src/App.css` で `.prepare-undo-button` を `height: 44px`・`flex: none` の縦積みピルボタンとし、`.prepare-bake-bar--compact` の左右余白・gap・CTA 余白を微調整することで、**390×844・375×667・360×800 のすべて**で `生地からやり直す`／`↩︎ 1つ戻す`／`次へ →`・`🔥 焼く！`／`ヒント` の 4 ボタンが 1 行に収まり、バー高さ（`70px`）と各ボタン X 座標が工程間で一切ぶれないようにした。
  - セーブデータ・スコア・評判・Pitz・食材在庫ロジックは未変更。

## 2. 変更ファイル

- `src/screens/GameScreen.tsx`（PREPARE バー / FINISH バーの `.prepare-undo-button` に可視ラベル追加）
- `src/App.css`（`.prepare-undo-button` の縦積みレイアウトおよび `.prepare-bake-bar--compact` の余白調整）
- `src/screens/GameScreen.undoButton.test.tsx`（PREPARE バーの可視ラベル検証を追加）
- `src/screens/GameScreen.finish.test.tsx`（FINISH バーの可視ラベル検証を追加）
- `e2e/undo-placement-449.spec.ts`（可視ラベル検証および 375×667 収まりテストを追加）
- `e2e/finish-bar-finc.spec.ts`（FINISH バーの可視ラベル検証を追加）
- `docs/reports/screenshots/issue-1221-p2-4-undo-label/`（WebKit 390×844 / 375×667 の Before / After スクリーンショットおよび `INDEX.md`）

## 3. WebKit 実測レイアウト結果

| Viewport | 状態 | バー高さ | `生地からやり直す` | `↩︎ 1つ戻す` | CTA (`次へ →` / `焼く！` / `完成`) | `ヒント` | 横/縦はみ出し |
|---|---|---:|---:|---:|---:|---:|---|
| 390×844 | DOUGH / CHEESE / TOPPING | 70px（Δ0） | 125.5×44 | 55.4×44 | 114.1×54（全工程一定） | 59.9×44 | なし |
| 375×667 | DOUGH / CHEESE / TOPPING | 70px（Δ0） | 121.5×44 | 53.4×44 | 120.1×54（全工程一定） | 55.9×44 | なし |
| 360×800 | DOUGH / CHEESE / TOPPING | 70px（Δ0） | 121.5×44 | 53.4×44 | 105.1×54（全工程一定） | 55.9×44 | なし |
| 375×667 | FINISH (`late=3&post=1`) | 70px（Δ0） | — | 53.4×44 | 245.6×54 | 55.9×44 | なし |

## 4. 自動テスト結果

- `npm run lint`（oxlint）: **PASS**
- `npm run build`（`tsc -b && vite build`）: **PASS**
- Vitest（`GameScreen.undoButton`, `GameScreen.finish`, `GameScreen.makingStepNav`, `GameScreen.hintButton938`, `GameScreen.hintSheet`, `App.humanFeelFix3`）: **6 ファイル / 139 テスト PASS**
- Playwright E2E:
  - `e2e/undo-placement-449.spec.ts` + `e2e/finish-bar-finc.spec.ts`（`iphone-390x844`, `iphone-360x800`, `webkit-390x844`, `webkit-360x800`、375×667 テスト込み）: **全 52 件 PASS**（`--workers=2` 並列時に WebKit の 1 ケースが 30 秒タイムアウトしたが `--workers=1` 単独再実行で 18.7s / 17.4s にて両サイズ PASS）
  - `e2e/making-ui-1screen.spec.ts`（`iphone-390x844`, `iphone-360x800`）: **PASS**（390×844 / 361×800 / 390×650 の 1 画面契約および全工程通しプレイを確認。並列時の 30 秒タイムアウト 4 件は `--workers=1 --timeout=90000` にて 17〜19s で全件 PASS）

## 5. Before / After スクリーンショット

`docs/reports/screenshots/issue-1221-p2-4-undo-label/INDEX.md` に WebKit で撮影した 390×844・375×667 の Before / After 比較（チーズ工程・具材工程・仕上げ工程の計 12 枚）を収録。

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `issue-1221-p2-4-undo-label-390x844.webm` | 390×844 | 00:39.32 | 2.62 MiB (2,749,933 bytes) | PASS |

- **Codec**: VP9 (`libvpx-vp9`, `yuv420p`, 25 fps, 390×844)。環境内の Playwright 同梱 `ffmpeg`（`/opt/ms-playwright/ffmpeg-1013/ffmpeg-linux`）に H.264 エンコーダが含まれないため、HV ポリシー §5 に従い WebM 形式で保存。
- **Download**: セッション内直接提出（リポジトリ未コミット、`artifacts/review/issue-1221-p2-4-undo-label-390x844.webm` および会話アーティファクトディレクトリに保存）。

Video Verification: PASS

### この動画で確認できる内容
- ホーム → 注文ボード → マルゲリータ調理画面への遷移（390×844）
- 生地・ソース工程での「`↩︎ 1つ戻す`」ボタンの文字表示（無効状態）と、工程切替時のバー高・ボタン位置の安定性
- チーズ工程でモッツァレラを 2 個配置 → 「`↩︎ 1つ戻す`」タップで直前の 1 個だけ取り消される動作
- 具材工程で `🔥 焼く！` CTA と並んだ状態でも 4 ボタンが 1 行で収まり、「`↩︎ 1つ戻す`」が機能すること
- 焼成 → カット → 結果画面（RESULT）への正常到達
- 仕上げ（FINISH）バーでも「`↩︎ 1つ戻す`」の文字表示と取り消し動作が機能すること

> **Owner HV / Merge Status**: 自動テスト・動画ファイル検証（Video Verification: PASS）まで完了。Owner による実機確認（HV）およびマージ承認待ち（Draft PR 維持）。
