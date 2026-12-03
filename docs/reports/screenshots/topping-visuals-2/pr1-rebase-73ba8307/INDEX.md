# Topping Visuals 2.0 PR-1 — 最新 `main` (`73ba8307`) rebase 後 before/after 比較画像（Issue #824）

- **比較対象**:
  - **Before**: 最新 `main` `73ba83075a4139191a0f7b03f2d92b3e44ce702e`（PR #994 マージ後）
  - **After**: PR #874 rebase 後ブランチ（`claude/teto-pizza-visual-pr0-o56f92`）
- **撮影環境**: ローカル `TETO_TEST_HOOKS=1 npx vite`、Playwright Chromium（headless、実ポインター操作）、`390×844`、`deviceScaleFactor: 2`（実画像 780×1688）。WebKit・実機 iPhone Safari では未撮影。
- **撮影条件**:
  - **選択トレイ / 配置直後 / 完成後**: Free Cook（`?progression=legacy`、`mozzarella` 2 + `parmigiano` 2、トマトソース、焼成はジャスト 58–78 中央、配置直後は着地アニメ完了待機 900ms）
  - **見本表示**: Guided `quattro-formaggi`（クアトロ フォルマッジ、パルミジャーノ 2 個を含む）の見本ポップオーバー（`ReferencePreview` + `ReferenceThumbnail`）

## 比較ボード（実画像の派生物）

| ファイル | 内容 |
|---|---|
| `board_390x844_placed-and-baked_before-vs-after.png` | 配置直後・完成後 RESULT の 390×844 全画面 before/after 比較 |
| `closeup_390x844_placed-and-baked_before-vs-after.png` | 配置直後・完成後 RESULT のピザ全体拡大＋パルミジャーノ 1 ピース拡大 before/after 比較 |
| `board_390x844_invariance_before-vs-after.png` | 選択トレイ（下段ドック差分 **0 / 297,180 px**）・見本表示（全画面差分 **0 / 987,480 px**）の不変確認 |

## 個別 390×844 キャプチャ

| 状態 | Before (`main 73ba8307`) | After (PR #874 rebase) | DOM / 差分確認 |
|---|---|---|---|
| 選択トレイ | `before_parmigiano_390x844_1-selection-tray.png` | `after_parmigiano_390x844_1-selection-tray.png` | chip SVG 0・plate 1・`--glyph` 0、トレイ領域 **0 px 差分** |
| 配置直後 | `before_parmigiano_390x844_2-placed.png` | `after_parmigiano_390x844_2-placed.png` | Before: CSS 板 21×9 (SVG 0) → After: 削り片 SVG 28×28 (`parmigiano-shavings` ×2) |
| 完成後 RESULT | `before_parmigiano_390x844_3-result-baked.png` | `after_parmigiano_390x844_3-result-baked.png` | Before: 焼成後 CSS 板 (SVG 0) → After: 焼成後削り片 SVG (`parmigiano-shavings` ×2) |
| 見本表示 (`quattro-formaggi`) | `before_parmigiano_390x844_4-reference-popover.png` | `after_parmigiano_390x844_4-reference-popover.png` | plate 2・`--glyph` 0・SVG 0、全画面 **0 px 差分** |
