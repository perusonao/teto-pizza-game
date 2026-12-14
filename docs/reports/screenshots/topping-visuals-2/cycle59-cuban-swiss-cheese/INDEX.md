# Topping Visuals 2.0 Cycle 59: キューバンピザ（`cuban-pizza`）— Before / After

Issue #824。Cycle 55（PR #1232）が「次サイクル候補」とした **`swiss-cheese`**（Fresh Audit 台帳に残る Shop モデルの実問題 2 件のうち残り 1 件。汎用 `.pizza-cheese` の単色丸）を採用。使用レシピは **キューバンピザ**（マスタード PAINT・スイスチーズ×2・豚肉×3・ハム×2・ピクルス×1、焼き 48〜88、カットなし）。Cycle 56〜58 の PR は GitHub 上に見当たらず、open 中の topping-visuals PR（#1227 `apple`、#1230 `shiso`、#1232 `goat-cheese`）と食材は重ならない。

| 具材 | 判定 | 理由 |
| --- | --- | --- |
| `swiss-cheese` ×2 | 実問題 → 修正 | 専用描画が無く、汎用の単色丸（約 20px・白縁）が生地上の小さな淡黄の点にしか見えず、スイスチーズと分からなかった。穴（eyes）のある平たいスライス `SwissCheeseSlice` へ刷新 |
| `pork` | 変更なし | Cycle 40 で対応済み |
| `ham` / `pickles` / `mustard` | 変更なし | Cycle 12 / 既存アイコン / ソース描画 |

## 撮り方

Playwright Chromium（`iphone-390x844` / `iphone-360x800`、ローカル実行）。手順は `e2e/topping-visuals-cuban-swiss-cheese.spec.ts`: 図鑑 → 練習 → キューバンピザ見本ダイアログ開閉 → 生地 → マスタード → スイスチーズ 2 個 `(50, 24)` / `(38, 79)` → トレイ選択確認 → 豚肉・ハム・ピクルスを見本位置に配置 → 58〜78（ジャスト）で焼成 → RESULT。Before は変更前の `main`（`2ffb974`）で既存の Cycle 40 spec（`topping-visuals-cuban-pizza.spec.ts`）を同一手順で実行して撮影。

| 画面 | 390×844 | 360×800 |
| --- | --- | --- |
| reference | `before/reference-iphone-390x844.png` / `after/reference-iphone-390x844.png` | `before/reference-iphone-360x800.png` / `after/reference-iphone-360x800.png` |
| select | `before/select-iphone-390x844.png` / `after/select-iphone-390x844.png` | `before/select-iphone-360x800.png` / `after/select-iphone-360x800.png` |
| placed | `before/placed-iphone-390x844.png` / `after/placed-iphone-390x844.png` | `before/placed-iphone-360x800.png` / `after/placed-iphone-360x800.png` |
| result | `before/result-iphone-390x844.png` / `after/result-iphone-390x844.png` | `before/result-iphone-360x800.png` / `after/result-iphone-360x800.png` |

`comparison-board-before-after.png`: 上段 Before、下段 After（390×844 の見本・選択・配置・RESULT）。

## 画面上の変化

- **スイスチーズ（`SwissCheeseSlice`）**: 角の丸い少し歪んだ四角のスライス（30 cm ピザ換算で約 9 cm）。切り口の厚み・上辺のハイライト・大きさの違う 6 つの丸い穴（縁に明るい下端、穴の中は下地が透ける暗色）。輪郭リングなし・溶けた池なし。4 段階 `bakeHeat`（`raw` バター黄 → `warming` つやのある金色 → `roasted` 琥珀色＋黄金の焼きぶくれ → `charred` 焦げ茶）で、形は最後までスライスのまま。生地径比 **30%**、±180° 決定論的回転（`--swiss-cheese-rotation`）。見本ダイアログ・見本ミニ・配置・BAKE・RESULT で同じ描画。
- **変わらないもの**: トレイ・ショップ・図鑑の選択表現（`ingredients.ts` / `IngredientGlyph.tsx` / `App.css` 非変更、チップに placed 描画が混入しないことを E2E で確認）、レシピ、採点、保存形式。同一操作で Before・After とも **89 点（★★★★☆、内訳 15 / 14.8 / 20 / 19.3 / 20）** で一致、両幅とも横はみ出しなし。

## HV 動画

`teto-824-cycle59-cuban-swiss-cheese-hv-390x844.mp4`（390×844、23.3 秒、H.264、348,643 bytes）。**リポジトリには含めない**（セッション内で直接提出）。この環境では Playwright の動画録画が使えなかったため、約 7 fps の連続スクリーンショットを MP4 化しており、コマ送り気味。Video Verification: PASS（再生可能・全画面記録・見本 → 配置 → 焼成 → RESULT を確認可能）。
