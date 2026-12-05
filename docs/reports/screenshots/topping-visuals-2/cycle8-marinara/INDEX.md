# Issue #824 Cycle 8 — マリナーラピザ (`marinara`) 検証・修正スクリーンショット

- 対象ベース: `main` `54abc7f`
- 撮影環境: Linux Chromium（Playwright、DPR 2）、`390×844`（主 viewport）および `360×800`
- 調理手順: `MARINARA_REFERENCE` 座標に準拠
  - 生地: 円形（Dough Shaping 2.0 全面伸ばし）
  - ソース: トマトソース全面塗布
  - チーズ: なし（マリナーラ定義どおり）
  - 具材:
    - にんにく ×3 `(33, 41)`, `(69, 43)`, `(50, 68)`
    - オレガノ ×2 `(38, 63)`, `(64, 60)`
  - 焼成: ジャスト中央（`bakeTarget: 35–75` → `55`）→ 3 本 6 等分カット → RESULT

## 収録ファイル

| ファイル | 内容 |
| --- | --- |
| `comparison-board-real-vs-game.png` | 実物写真 2 枚（Wikimedia CC0 / CC BY-SA 2.0）と Before（丸ごと `🧄` 球根＋緑の三角山 `OreganoPile`）／After（`GarlicSlices` 焼成きつね色スライス＋`OreganoScatter` 乾燥フレーク散布）の並列比較ボード |
| `before-390x844-reference.png` | Before 390×844 拡大見本ポップオーバー（`🧄` 絵文字＋三角山オレガノ） |
| `before-390x844-placed.png` | Before 390×844 具材配置後（`🧄` ×3＋`oregano-flakes` 三角山 ×2） |
| `before-390x844-baked.png` | Before 390×844 焼成後・カット前（358px 生地上） |
| `before-390x844-result.png` | Before 390×844 RESULT 画面（6 等分カット後、196px 生地上） |
| `before-360x800-placed.png` | Before 360×800 具材配置後 |
| `before-360x800-result.png` | Before 360×800 RESULT 画面 |
| `after-390x844-reference.png` | After 390×844 拡大見本ポップオーバー（`garlic-slices` 23%・`oregano-scatter` 34% 生地比同期） |
| `after-390x844-placed.png` | After 390×844 具材配置後（生アイボリーのにんにくスライス ×3＋乾燥オレガノ散布 ×2、トレイは `🧄`・`OreganoPile` 維持） |
| `after-390x844-baked.png` | After 390×844 焼成後・カット前（`toasted` 状態：縁が香ばしいきつね色に色づいたスライス＋乾燥オレガノ散布） |
| `after-390x844-result.png` | After 390×844 RESULT 画面（6 等分カット後、196px 生地上・カット欠けなし） |
| `after-360x800-placed.png` | After 360×800 具材配置後 |
| `after-360x800-result.png` | After 360×800 RESULT 画面 |

## 実測サイズ比（390×844）

| 食材・対象 | Before | After | 比較の目安 |
| --- | ---: | ---: | --- |
| にんにく 1 配置の枠（生地比） | 30px / 10.3%（焼成 8.4% / RESULT 11.2%・丸ごと球根 `🧄`） | **66.7px / 23.0%**（焼成 82.3px / 23.0%、RESULT 45.1px / 23.0%） | 3 片構成・個片長 約 **6.1〜8.6%**（30cm ピザに 18〜26mm スライス相当） |
| オレガノ 1 配置の枠（生地比） | 23.5px / 8.1%（焼成 6.6% / RESULT 17.6px・9.0% の三角山） | **98.6px / 34.0%**（焼成 121.7px / 34.0%、RESULT 66.6px / 34.0%） | 28 片の細かい乾燥フレーク散布（個片 約 **0.8〜2.4%**、余白からトマトソースが透ける） |

## 結論

- **Before で実問題あり**：
  - `garlic`: 皮付きの丸ごとニンニク 1 玉の絵文字 `🧄` のまま焼かれ、大きさ・形・調理感がいずれも実物と乖離（監査台帳 P1 実問題）。
  - `oregano`: 監査台帳では「要観察」だったが、実画面（特に焼成後 6.6%・RESULT 17.6px）で緑色の三角おにぎり／苔の山が 2 個載っているように見え、実物マリナーラの乾燥ハーブ散布と明確に乖離。
  - `tomato-sauce`: 全面塗布・焼成暗化とも実物マリナーラとして妥当（問題なし）。
- **`placedVisuals`（`GarlicSlices` + `OreganoScatter` + `DOUGH_SCALED_GLYPHS` + 見本比率同期 + にんにく `bakeHeat` 連動きつね色ロースト）で修正**。
- 選択アイコン（トレイ `🧄` および `OreganoPile` SVG）・`IngredientGlyph`・`ingredients.ts`・`PizzaThumbnail`・スコア計算・セーブ形式・レシピ定義には一切変更なし。
