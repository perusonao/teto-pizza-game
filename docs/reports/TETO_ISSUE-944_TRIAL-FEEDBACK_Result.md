# Issue #944 試作フィードバックの拡張 — Result Report

設計（正本）：`docs/design/TETO_ISSUE-944_TRIAL-FEEDBACK-EXPANSION_DESIGN_2026-12-10.md`（§8 Owner 決定 2026-12-10、§9 実装の記録）。
PR #1130（Draft、merge は Owner 判断）。起点 `main` `4e374d4`。

## 状態

| Phase | 内容 | commit | 状態 |
|---|---|---|---|
| 1a | 現状を固定する特性テスト | `6519e15` | 完了 |
| 1b | 4 種以上問題の文面（T-C、F-5） | 本節の commit | 完了 |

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
