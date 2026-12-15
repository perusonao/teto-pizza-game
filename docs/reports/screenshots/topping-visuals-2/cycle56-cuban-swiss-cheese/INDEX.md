# Topping Visuals 2.0 Cycle 56: キューバンピザ（`cuban-pizza`）のスイスチーズ — Before / After

Issue #824（食材UI サイクル 56）。`MENU_CATALOG` は Cycle 54 で一巡済みのため、Fresh Audit 台帳に残る Shop モデルの *実問題* から選定する運用（Cycle 55 から継続）。Cycle 55（`goat-cheese`、PR #1232）の「次サイクル候補」である **`swiss-cheese`** を採用した。`swiss-cheese` を使うレシピは `cuban-pizza`（スイスチーズ×2・豚肉×3・ハム×2・ピクルス×1、マスタード塗り、焼き 48〜88、カットなし）のみ。open 中の topping-visuals PR（#1227 `apple`、#1230 `shiso`、#1232 `goat-cheese`）と対象食材は重ならない。

| 具材 | 判定 | 理由 |
| --- | --- | --- |
| `swiss-cheese` ×2 | 実問題 → 修正 | 専用描画が無く、汎用 `.pizza-cheese` の単色丸（白縁）が生地上のクリーム色の小さな点にしか見えず、スイスチーズ（エメンタール）と分からなかった。焼成変化もなし。穴（アイ）のある薄切り 2 枚（`SwissCheeseSlices`・26%・±180°・焼成 4 段階）へ刷新 |
| `pork` / `ham` / `pickles` | 変更なし | Cycle 40 / 12 で対応済み（検証のみ） |
| マスタード | 変更なし | ソース描画（ソース一括調整の範囲） |

## 撮り方

Playwright Chromium（`iphone-390x844` / `iphone-360x800`、ローカル実行）。手順は `e2e/topping-visuals-cuban-swiss-cheese.spec.ts`: 図鑑 → 練習 → キューバンピザ見本ダイアログ開閉 → 生地 → マスタード塗り → スイスチーズ 2 個 `(50, 24)` / `(38, 79)` → トレイ選択確認 → 豚肉 3・ハム 2・ピクルス 1 を見本位置に配置 → 58〜78（ジャスト）で焼成 → RESULT。Before は変更前の `main`（`2d381a2`）で同一手順（`HV_BEFORE=1` で placed 専用の断言のみ除外）により撮影。

| 画面 | 390×844 | 360×800 |
| --- | --- | --- |
| reference | `before/reference-iphone-390x844.png` / `after/reference-iphone-390x844.png` | `before/reference-iphone-360x800.png` / `after/reference-iphone-360x800.png` |
| select | `before/select-iphone-390x844.png` / `after/select-iphone-390x844.png` | `before/select-iphone-360x800.png` / `after/select-iphone-360x800.png` |
| placed | `before/placed-iphone-390x844.png` / `after/placed-iphone-390x844.png` | `before/placed-iphone-360x800.png` / `after/placed-iphone-360x800.png` |
| result | `before/result-iphone-390x844.png` / `after/result-iphone-390x844.png` | `before/result-iphone-360x800.png` / `after/result-iphone-360x800.png` |

`comparison-board-before-after.png`: 上段 Before、下段 After（390×844 の見本・配置・RESULT）。

## 画面上の変化

- **スイスチーズ（`SwissCheeseSlices`）**: 角の丸い麦わら色の薄切りを 2 枚（奥の 1 枚を斜めにずらして重ねる）。表面にエメンタール特有の丸い穴（アイ）8 個（穴の内側に影・下縁にハイライト）、薄い厚み面、密着コンタクトシャドウ（浮遊底面影楕円なし）、溶けた池なし・輪郭リングなし。生地径比 **26%**（30 cm ピザで約 7.8 cm）、±180° 決定論的回転分散（`--swiss-cheese-rotation`）。4 段階 `bakeHeat`（`raw` 麦わら色 → `warming` バター黄 → `roasted` 金茶のブリスター → `charred` 琥珀色＋濃いブリスター）。スライスの形は全段階で保つ。リファレンス（見本）もピザと同じ比率で描画。
- **変わらないもの**: トレイのチップ（汎用チーズ表現のまま、`ingredients.ts` / `IngredientGlyph.tsx` / `App.css` 非変更、チップに placed 描画が混入しないことを E2E で確認）、ショップ、図鑑、豚肉・ハム・ピクルス、ソース、レシピ、採点、保存形式（`teto-pizza-save-v1`）。同一操作で Before・After とも **89 点（★★★★☆、内訳 15 / 14.8 / 20 / 19.3 / 20）** で完全一致、両幅とも横はみ出しなし。
