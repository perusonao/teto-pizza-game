# Topping Visuals 2.0 Cycle 55: カリフォルニアスタイルピザ（`california-style-pizza`）— Before / After

Issue #824。`MENU_CATALOG` を #60 まで一巡した（Cycle 54 で最後）ため、Fresh Audit 台帳に残る Shop モデルの *実問題* から選定した。残りは `goat-cheese`（ヤギのチーズ）と `swiss-cheese` の 2 件で、どちらも汎用 `.pizza-cheese` の単色丸（20×20 px・白縁）。`goat-cheese` は Cycle 41 で野菜が対応済みのカリフォルニアスタイルピザ（ヤギのチーズ×2・フレッシュトマト×2・ルッコラ×2・アボカド×2、NO_SAUCE、焼き 46〜86、カットなし）で使われる。open 中の topping-visuals PR（#1225 `walnut`、#1227 `apple`、#1230 `shiso`）と食材は重ならない。`swiss-cheese` は次サイクル候補。

| 具材 | 判定 | 理由 |
| --- | --- | --- |
| `goat-cheese`（ヤギのチーズ）×2 | 実問題 → 修正 | 専用描画が無く汎用の単色丸（生地上で小さな白い点にしか見えない）。手で崩した白いクランブルの山（`GoatCheeseCrumbles`・24%・±180°・焼成 4 段階）へ刷新 |
| `fresh-tomato` / `arugula` / `avocado` | 変更なし | Cycle 24 / 41 既対応 |

## 撮り方

Playwright Chromium（`iphone-390x844` / `iphone-360x800`、ローカル実行）。手順は `e2e/topping-visuals-california-goat-cheese.spec.ts`: 図鑑 → 練習 → 見本ダイアログ開閉 → 生地 → チーズ（ヤギのチーズ `(50, 24)` / `(38, 79)`）→ 具材（トマト・ルッコラ・アボカド）→ 56〜76 の範囲で焼成 → RESULT。Before は変更前の `main`（`629fb21`）で既存の `e2e/topping-visuals-california.spec.ts` により同じ手順で撮影。

| 画面 | 390×844 | 360×800 |
| --- | --- | --- |
| reference | `before/reference-iphone-390x844.png` / `after/…` | `before/reference-iphone-360x800.png` / `after/…` |
| select | `before/select-iphone-390x844.png` / `after/…` | `before/select-iphone-360x800.png` / `after/…` |
| placed | `before/placed-iphone-390x844.png` / `after/…` | `before/placed-iphone-360x800.png` / `after/…` |
| result | `before/result-iphone-390x844.png` / `after/…` | `before/result-iphone-360x800.png` / `after/…` |

`comparison-board-before-after.png`: 上段 Before、下段 After（390×844 の見本・配置・RESULT）。

## 画面上の変化

- **ヤギのチーズ（`GoatCheeseCrumbles`）**: 汎用の単色丸を廃止。30 cm ピザ換算で約 7 cm（生地径の 24%）の、手で崩した 6 つの塊と 7 つの細かいかけらの山。艶のないチョークホワイト、細かい気孔、右下にずらした厚みの影、輪郭リングなし・溶けた池なし。4 段階 `bakeHeat`（`raw` → `warming` → `roasted` → `charred`）で、`roasted` 以降は厚い塊に金色の焼き色スポットが 4 つ現れ、全段階で淡いチーズ色を保つ（山の形は崩れたまま、モッツァレラのように流れない）。±180° 決定論的回転分散（`--goat-cheese-rotation`）を適用。
- **変わらないもの**: トレイのチップ・ショップ・図鑑（`ingredients.ts` / `IngredientGlyph.tsx` / `App.css` 非変更、E2E でチップに placed 描画が混入しないことを確認）、他の食材、レシピ、採点、保存形式（`teto-pizza-save-v1`）。Before / After とも同一操作で 96 点（内訳 15 / 32.5 / 28.8 / 20）で一致、両幅とも横はみ出しなし。

## Human Verification Videos

| Video | Viewport | Duration | Verification |
| --- | --- | ---: | --- |
| `teto-824-cycle55-california-goat-cheese-hv-390x844.mp4` | 390×844 | 9.6s | PASS |

- Codec: H.264 (`yuv420p`, `faststart`)。一定間隔のフレーム撮影を `ffmpeg` で MP4 化した（コマ送り気味。滑らかなジェスチャー確認が必要なら実機 HV で補う）
- Download: セッション内直接提出（リポジトリ非コミット）
