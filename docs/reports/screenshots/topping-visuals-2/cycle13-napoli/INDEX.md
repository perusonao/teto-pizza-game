# Issue #824 Cycle 13 — ナポリ (`napoletana`) 検証・修正スクリーンショット

- 対象ベース: `main` `506813a`（第 1 段階 12 レシピ完了後、第 2 段階の最初のサイクル）
- 撮影環境: Linux Chromium（Playwright）、`390×844`（主 viewport）および `360×800`
- レシピ構成（`src/data/recipes.ts` / `NAPOLETANA_REFERENCE`）:
  - 生地: 円形（Dough Shaping 2.0 全面伸ばし）
  - ソース: トマトソース全面塗布（`tomato-sauce` ×1）
  - チーズ: モッツァレラ ×2 `(36, 38)`, `(66, 40)`
  - 具材:
    - アンチョビ ×3 `(50, 30)`, `(32, 62)`, `(68, 64)`
    - オレガノ ×1 `(50, 50)`（サイクル 8 で `OreganoScatter` に刷新済み）
  - 焼成: ジャスト中央（`bakeTarget: 38–78` → `58`）→ 3 本 6 等分カット → RESULT

## 実物参考写真（Wikimedia Commons）

| ファイル | 被写体 | 出典・ライセンス |
| --- | --- | --- |
| `real-napoli-topdown.jpg` | 真上撮影のナポリピッツァ（`Pizza napoletana con alici e olive di gaeta`）。トマトソースと乾燥オレガノ散布の上に、赤褐色の塩漬けの身＋銀灰色の皮帯と筋目を持つアンチョビフィレ（`alici`）が放射状に載る構成 | [Wikimedia Commons — File:Pizza Napoletana.jpg](https://commons.wikimedia.org/wiki/File:Pizza_Napoletana.jpg) / Author: Dattiluca / [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)（785×785） |
| `real-napoli-mozzarella-anchovy.jpg` | トマトソース＋溶けモッツァレラ＋アンチョビフィレのみ（オリーブ・ケッパーなし）の構成。白チーズ上での銀灰色アンチョビフィレのシルエットと放射状バランスの参照 | [Wikimedia Commons — File:Pizza with mozzarella and anchovies.jpg](https://commons.wikimedia.org/wiki/File:Pizza_with_mozzarella_and_anchovies.jpg) / Author: Nicholas Gemini / [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)（960×1280） |
| `real-napoli-classic.jpg` | クラシックな丸型 Pizza Napoli。溶けモッツァレラとトマトソース上の茶褐色アンチョビフィレの身筋・サイズ感の補足参照 | [Wikimedia Commons — File:Pizza Napoli.jpg](https://commons.wikimedia.org/wiki/File:Pizza_Napoli.jpg) / Author: pizza.de / [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)（720×577） |

## 3 観点比較・材料ごとの判定（実物参考写真 vs 現行ビルド Before）

| 材料 | 1. 食材の大きさ・色・形 | 2. 全体のバランス | 3. 本物への近さ | 判定 |
| --- | --- | --- | --- | --- |
| **`anchovy`（アンチョビ ×3）** | Before は頭・目・ヒレ付きの丸ごと青い生き魚絵文字 `🐟` がそのまま表示される（配置 30×28px・10.3%、焼成 30×28px・8.4%、RESULT 22×21px・8.8%）。実物の細長い塩漬けフィレ（赤褐の身＋銀灰色の皮帯、生地径比約 18〜26%）と大きさ・色・形すべて乖離 | 3 配置が小さな青い魚アイコンとして孤立し、溶けモッツァレラ（24.1〜28.4%）や中央オレガノ散布（34.0%）に対してナポリピザの主役たるアンチョビの量感・存在感が著しく不足。拡大見本にも `🐟` が露出 | 料理の具材（塩漬けフィレ）ではなく生き魚イラストに見え、焼成前後の変化もない（監査台帳 §5.3 No.10 の P1 実問題と一致） | **実問題あり → `placedVisuals` で修正** |
| **`oregano`（オレガノ ×1）** | サイクル 8 で刷新済みの `OreganoScatter`（28 片の乾燥ハーブ散布 SVG、生地径比 34.0%：配置 98.6px / 焼成 121.7px / RESULT 85.0px）が乾燥葉片として明瞭に視認できる | 中央 `(50, 50)` に 1 配置でモッツァレラ ×2 とアンチョビ ×3 の間を自然に繋ぎ、他食材を邪魔しない量感 | `real-napoli-topdown.jpg` の乾燥オレガノの細かな散布感に近く妥当 | **問題なし（非変更）** |
| **`mozzarella`（モッツァレラ ×2）** | 配置時の白玉から焼成後は `CheesePoolCanvas` で有機的に溶けた白プール＋焼き目スポットを描画（配置 24.1% / 焼成 28.4% / RESULT 28.0%） | 2 配置が焼成後に自然に溶け広がり、アンチョビ・オレガノと好バランス（※拡大見本の静的楕円は Fresh Audit §2.3 `PR-R1` の別スコープ） | 溶け感・焼き目とも実物ナポリのモッツァレラに近い | **問題なし（非変更）** |
| **`tomato-sauce`（トマトソース ×1）** | 全面塗布と焼成時の自然な暗化（ロースト感） | 具材の赤ベースとして破綻なし | 実物ナポリのトマトソースとして妥当 | **問題なし（非変更）** |

## 修正内容（`placedVisuals` レジストリ経由）

- `src/components/placedVisuals/AnchovyFillets.tsx` / `anchovyFilletsData.ts` を追加し、`placedVisuals/registry.ts` へ `"anchovy"` を登録。
- 1 配置あたり **2 本の細長く緩やかにうねる塩漬けアンチョビフィレ（頭・目・ヒレなし）**を逆向きペアで構成し、赤褐色の塩漬けの身（chevron 筋目入り）＋銀青灰色の皮帯（自然な断続シルバー光沢）でトマトソース上・モッツァレラ上の双方で一目で識別できるようにした。
- `bakeHeat` 連動の 4 段階（`raw` → `warming` → `roasted` → `charred`）で、焼成時にわずかに締まり（`heatShrink: 1.0 → 0.96`）、油艶ハイライト・オイルの滲みハロー・尾端の香ばしい焼き色（`roast-edge`）が強まる表現を実装。
- `PizzaStage.tsx`（`DOUGH_SCALED_GLYPHS`・`bakeHeat` 受け渡し・`--anchovy-rotation` ±85° 放射分散）および `PizzaVisualPieces.tsx`（見本比率・回転幅同期）で、配置・焼成・RESULT・見本サムネイル・拡大見本のすべてを生地径比 **28.0%** に統一（フィレ 1 本の長さ 約 **17.5〜21.0%**・幅 約 **4.2〜4.8%**）。
- 選択アイコン（トレイ `🐟`、`ingredients.ts`、`IngredientGlyph`、`PizzaThumbnail`）・オレガノ（`OreganoScatter`）・スコア計算・セーブ形式・レシピ定義は非変更。

## 収録ファイル

| ファイル | 内容 |
| --- | --- |
| `comparison-board-real-vs-game.png` | 実物写真 2 枚と Before（生き魚 `🐟`）／After（`AnchovyFillets` 塩漬けフィレ 2 本ペア＋焼成油艶＆締まり）の並列比較ボード |
| `real-napoli-topdown.jpg` | 実物参考写真 1（真上撮影・CC BY-SA 4.0） |
| `real-napoli-mozzarella-anchovy.jpg` | 実物参考写真 2（モッツァレラ＆アンチョビ・CC BY-SA 4.0） |
| `real-napoli-classic.jpg` | 実物参考写真 3（クラシック Pizza Napoli・CC BY-SA 4.0） |
| `before-390x844-reference.png` | Before 390×844 拡大見本ポップオーバー（`🐟` 絵文字＋`oregano-scatter`） |
| `before-390x844-placed.png` | Before 390×844 具材配置後（`🐟` ×3＋`oregano-scatter` ×1） |
| `before-390x844-baked.png` | Before 390×844 焼成後・カット前（358px 生地上） |
| `before-390x844-result.png` | Before 390×844 RESULT 画面（6 等分カット後、249.6px 生地上） |
| `before-360x800-placed.png` | Before 360×800 具材配置後 |
| `before-360x800-result.png` | Before 360×800 RESULT 画面 |
| `after-390x844-reference.png` | After 390×844 拡大見本ポップオーバー（`anchovy-fillets` 28.0%＋`oregano-scatter` 34.0% 同期） |
| `after-390x844-placed.png` | After 390×844 具材配置後（生塩漬けアンチョビフィレ ×3＋`oregano-scatter` ×1、トレイは `🐟` 維持） |
| `after-390x844-baked.png` | After 390×844 焼成後・カット前（`roasted` 状態：締まり＋油艶＋尾端の香ばしい焼き色） |
| `after-390x844-result.png` | After 390×844 RESULT 画面（6 等分カット後、249.6px 生地上・カット欠けなし） |
| `after-360x800-placed.png` | After 360×800 具材配置後 |
| `after-360x800-result.png` | After 360×800 RESULT 画面 |

## 実測サイズ比（390×844）

| 食材・対象 | Before | After | 比較の目安 |
| --- | ---: | ---: | --- |
| アンチョビ 1 配置の枠（生地比） | 30.0px / 10.3%（焼成 8.4%、RESULT 22px・8.8%・生き魚 `🐟`） | **81.2px / 28.0%**（焼成 100.2px / 28.0%、RESULT 70.0px / 28.0%） | 2 本ペア構成・フィレ 1 本 約 **17.5〜21.0% × 4.2〜4.8%**（30cm ピザに長さ 5.3〜6.3cm・幅 1.3cm のフィレ相当、計 6 本） |
| オレガノ 1 配置の枠（生地比） | 98.6px / 34.0%（焼成 121.7px / 34.0%、RESULT 85.0px / 34.1%・`oregano-scatter`） | 変更なし（同左） | サイクル 8 乾燥ハーブ散布 28 片（問題なし・非変更） |
