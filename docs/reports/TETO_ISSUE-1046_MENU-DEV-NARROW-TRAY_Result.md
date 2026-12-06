# Issue #1046: メニュー開発画面の狭幅（360px）食材トレイ横はみ出し修正 — Result

- 対象 Issue: [#1046](https://github.com/perusonao/teto-pizza-game/issues/1046)「メニュー開発画面で狭幅（360px）時に食材トレイが横にはみ出す恐れ（App.css の padding 上書き）」
- ブランチ: `fix/1046-menu-dev-narrow-tray-padding`
- 状態: **Draft PR・未 merge**（マージ判断は Owner。Production・共有 Preview は未変更）
- セーブ互換性・採点・レシピ/食材 ID: 無変更（`src/App.css` 1 ルールの縦 padding 分離と `e2e/cooking-screen-sideways.spec.ts` の回帰テスト追加のみ）

## 1. 再現確認の結果（WebKit 360×800・修正前）

在庫あり（全食材所持・在庫 30）＋長いソース名（`フロマージュブランソース`・`ジェノベーゼソース`・`カレーケチャップ`）がある状態で、ホームの「メニュー開発」から対象あり（`.game-screen--menu-development` + `dev-target-card`）のソース工程を Playwright WebKit 360×800 で計測した。

- **再現あり（トレイ横はみ出しを実測確認）**:
  - 原因どおり、`src/App.css` L11835-11838 の `.game-screen--menu-development .prepare-dock .ingredient-chip { padding: 2px 6px; }`（詳細度 0,3,0）が L5756-5765 の `@media (max-width: 389px)` 狭幅ルール（`padding-left/right: 3px`、詳細度 0,2,0）を上書きし、360px 幅でも左右 padding が `6px` になっていた（`font-size: 10px` のみ維持）。
  - ソース 1 ページ目で `.ingredient-tray`（幅 `336px`、`left=12..right=348`）に対し **`scrollWidth = 345px`（+9px はみ出し）** を実測。右端列（`ジェノベーゼソース` / `カレーケチャップ`）が `right = 357.4px` まで押し出され、トレイ右端 `348px` を **+9.4px 超過**（画面右端まで残り `2.6px`、左余白 `12px` との非対称崩れ）。Chromium 360×800 でも同様に `tray scrollWidth 340 / clientWidth 336`（+4px はみ出し）を実測。
  - なお、本環境の Linux WebKit フォント幅では `357.4px <= 360px` に収まったため `.game-screen` 自体の横スクロール（`scrollWidth > 360`）には至らず、右端列チップのタップ選択自体は可能だったが、外側の 12px 右余白をほぼ食いつぶしており、実機 iOS Safari 等のやや広い和文字幅では +3px で `.game-screen` 横スクロールへ直結する状態だった。
  - 既存 `e2e/cooking-screen-sideways.spec.ts` が失敗しなかった理由: `.game-screen`（360px）のみを検査し `.ingredient-tray`（336px）の横はみ出しを見ていなかったため、12px の右余白内へのはみ出し（+9.4px）を見逃していた。

## 2. 修正内容

### `src/App.css`（L11835-11841）
- `.game-screen--menu-development .prepare-dock .ingredient-chip` の `padding: 2px 6px;` を **`padding-top: 2px; padding-bottom: 2px;`** に分離。
- 縦方向の圧縮（`--chip-h: 48px`、`padding-top/bottom: 2px`、`gap: 1px`、絵文字 `18px`）はそのまま維持しつつ、横方向 padding は 390px 以上では既存の `6px`、389px 以下では `@media (max-width: 389px)` の `3px`（Issue #764）をそのまま継承する。

### `e2e/cooking-screen-sideways.spec.ts`
- `measure` / `expectNoSideways` に `.ingredient-tray` の `scrollWidth / clientWidth` 計測を追加し、狭幅（`viewportWidth <= 389`）で `trayScrollWidth - trayClientWidth <= 1` を検証。
- `Issue #1046` 専用ケースを追加: 在庫あり＋未発見レシピありのセーブでホームの「メニュー開発」から遷移し、`.game-screen--menu-development` と `dev-target-card` の表示、チップの計算済みスタイル（`height: 48px`、`padding-top/bottom: 2px`、389px 以下は左右 `3px`・390px 以上は左右 `6px`）、ソース全ページの横はみ出しなし、および右端列（`ジェノベーゼソース` / `カレーケチャップ`）がトレイ右端内に収まりタップ選択できることを検証。

## 3. 変更前後の実測比較（Playwright WebKit）

### 360×800（メニュー開発・ソース 1 ページ目）

| 項目 | Before（修正前） | After（修正後） | 変化 |
|---|---:|---:|---|
| チップ `padding` | `2px 6px 2px 6px` | `2px 3px 2px 3px` | 左右のみ狭幅ルール（3px）復帰 |
| チップ `height` / `gap` | `48px` / `1px` | `48px` / `1px` | 縦圧縮を維持（Δ0） |
| `.prepare-dock` 高さ / 生地幅 | `184px` / `273.6px` | `184px` / `273.6px` | ボードサイズ維持（Δ0） |
| `.ingredient-tray` `scrollWidth / clientWidth` | **`345 / 336`（+9px 超過）** | **`336 / 336`（0px）** | **横はみ出し解消** |
| 右端列（ジェノベーゼソース等）`right` | **`357.4px`（トレイ右端 +9.4px）** | **`348.0px`（トレイ右端 +0.0px）** | **左右余白 12px 対称に整列** |
| `.game-screen` `scrollWidth / clientWidth` | `360 / 360` | `360 / 360` | 横スクロール 0 |
| 右端列タップ選択（ジェノベーゼ / カレーケチャップ） | 可 | 可 | 正常動作 |

### 390×844（Authority viewport・回帰確認）

| 項目 | Before | After | 変化 |
|---|---:|---:|---|
| チップ `padding` / `height` / `font-size` | `2px 6px 2px 6px` / `48px` / `11px` | `2px 6px 2px 6px` / `48px` / `11px` | **完全一致（影響なし）** |
| `.prepare-dock` 高さ / 生地幅 | `184px` / `290px` | `184px` / `290px` | **完全一致（影響なし）** |

## 4. 自動テスト結果

- `npm run lint`: **PASS**（0 errors、既存 warnings 25 件のまま増加なし）
- `npm run build` (`tsc -b && vite build`): **PASS**
- Vitest（関連 5 ファイル・70 件）:
  - `src/logic/prepareDock.test.ts` (29), `src/screens/GameScreen.finish.test.tsx` (24), `src/App.globalOverlayShellSizing.test.tsx` (6), `src/components/PizzaStage.stageLayout.test.tsx` (6), `src/components/IngredientTray.scrollCue.test.tsx` (5): **70/70 PASS**
- Playwright WebKit E2E（ローカル実 WebKit 実行）:
  - `e2e/cooking-screen-sideways.spec.ts`（`webkit-360x800` 4/4 + `webkit-390x844` 4/4）: **8/8 PASS**
  - `e2e/issue-1030-cooking-board.spec.ts`（`webkit-360x800` 1/1 + `webkit-390x844` 1/1）: **2/2 PASS**（ボード幅・ドック高さの回帰なし）
- Playwright Chromium E2E:
  - `e2e/cooking-screen-sideways.spec.ts`（`iphone-360x800` 4/4 + `iphone-390x844` 4/4）: **8/8 PASS**

## 5. Before / After スクリーンショット

保存先: `docs/reports/screenshots/issue-1046/`

- `compare-360x800-before-after.png`: 360×800 の修正前（左：右端 `ジェノベーゼソース` がトレイ右端から +9.4px はみ出し）と修正後（右：右端 `348px` に整列）の並置比較
- `compare-390x844-before-after.png`: 390×844 の修正前後比較（完全一致）
- `before/360x800/menu-dev-sauce-p1.png`, `before/360x800/menu-dev-sauce-p1-pesto-selected.png`
- `after/360x800/menu-dev-sauce-p1.png`, `after/360x800/menu-dev-sauce-p1-pesto-selected.png`
- `before/390x844/menu-dev-sauce-p1.png`, `before/390x844/menu-dev-sauce-p1-pesto-selected.png`
- `after/390x844/menu-dev-sauce-p1.png`, `after/390x844/menu-dev-sauce-p1-pesto-selected.png`

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `issue1046-390x844-after-menu-dev.webm` | 390×844 | 25.08s | 1.40 MB | PASS |
| `issue1046-360x800-after-menu-dev.webm` | 360×800 | 23.96s | 1.30 MB | PASS |

- Codec: VP9 (`libvpx-vp9`, `yuv420p`, 25fps) — 本環境の Playwright 同梱 ffmpeg に H.264 エンコーダがないため WebM 形式で保存（HV Policy §5 準拠）
- Download: セッション内直接提出（リポジトリには未 commit。gitignore 済み `artifacts/review/` およびセッション成果物ディレクトリに配置）

Video Verification: PASS（ファイル存在・サイズ > 0・ffmpeg コンテナ検証および duration / resolution / codec 確認済み）

この動画で確認できること:
- 360×800（WebKit）: ホーム → メニュー開発 → 生地 → ソース工程で、長いソース名（`フロマージュブランソース`・`ジェノベーゼソース`・`カレーケチャップ`）がすべてトレイ内に収まり、右端列チップをタップ選択してソースを塗り、ページ送り・チーズ・具材へ進んでも横はみ出し・レイアウト崩れが起きないこと
- 390×844（WebKit）: 同手順で既存レイアウト・縦方向圧縮・ボードサイズが変わっていないこと

## 6. 未完了タスク・次の手順

- GitHub Actions CI（build / lint / unit / layout-chromium / WebKit 390×844・360×800）および Codex レビューの確認
- Owner による確認（必要に応じた iPhone 実機 HV）およびマージ判断
