# Issue #824 Cycle 12 — ハワイアンピザ (`hawaiian`) 検証・修正スクリーンショット

- 対象ベース: `main` `ccf7c18`
- 撮影環境: Linux Chromium（Playwright）、`390×844`（主 viewport）および `360×800`
- レシピ構成（`src/data/recipes.ts` / `HAWAIIAN_REFERENCE`）:
  - 生地: 円形（Dough Shaping 2.0 全面伸ばし）
  - ソース: トマトソース全面塗布（`tomato-sauce` ×1）
  - チーズ: モッツァレラ ×2 `(50, 24)`, `(73, 36)`
  - 具材:
    - ハム ×2 `(76, 63)`, `(58, 79)`
    - パイナップル ×3 `(38, 79)`, `(22, 63)`, `(25, 36)`
  - 焼成: ジャスト中央（`bakeTarget: 50–90` → `70`）→ 3 本 6 等分カット → RESULT

## 実物参考写真（Wikimedia Commons）

| ファイル | 被写体 | 出典・ライセンス |
| --- | --- | --- |
| `real-hawaiian-topdown.jpg` | 真上撮影の丸型ハワイアンピザ（Satellite Restaurant, Chatham, ON）。溶けたモッツァレラ・トマトソースの上に角切り／薄切りハム片（焼けて縁が香ばしく色づく）と黄色いパイナップルチャンクが散る構成 | [Wikimedia Commons — File:Hawaiian Pizza - Satellite Restaurant - Chatham, ON.jpg](https://commons.wikimedia.org/wiki/File:Hawaiian_Pizza_-_Satellite_Restaurant_-_Chatham,_ON.jpg) / Author: JFVoll / [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)（960×1082） |
| `real-hawaiian-sliced-ham.jpg` | ラウンドパン上のハワイアンピザ。薄切りロゼピンクのロースハム片（脂縁と香ばしい焼き色）と扇形カットのパイナップル果肉の比率・質感の参照 | [Wikimedia Commons — File:Hawaiian pizza image.jpg](https://commons.wikimedia.org/wiki/File:Hawaiian_pizza_image.jpg) / Author: Elsie Hui / [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)（960×640） |

## 3 観点比較・材料ごとの判定（実物参考写真 vs 現行ビルド Before）

| 材料 | 1. 食材の大きさ・色・形 | 2. 全体のバランス | 3. 本物への近さ | 判定 |
| --- | --- | --- | --- | --- |
| **`ham`（ハム）** | Before は両端から骨が出たマンガ風の骨付き肉塊絵文字 `🍖` がそのまま表示される（配置 35px・12.1%、焼成 35px・9.8%、RESULT 26px・10.4%）。実物の薄切り／角切りロゼピンク色ハム片と大きさ・色・形すべて乖離 | 2 配置が小さな骨付き肉アイコンとして孤立し、モッツァレラやパイナップル 3 配置に対してハワイアンらしいハムの面・広がりが欠落。拡大見本にも `🍖` が露出 | 料理として別物（監査台帳 §4 No.14 の P1 実問題と一致） | **実問題あり → `placedVisuals` で修正** |
| **`pineapple`（パイナップル）** | 既存の `pieceVisual: "pineapple-wedges"`（Pilot E）が鮮やかな黄色い扇形カット果肉 2 片（放射状繊維ハイライト付き）を描画。配置 40.6px（14.0%）、焼成 40.6px（11.3%）、RESULT 30.4px（12.2%）で個片は生地比約 6〜7% と実物チャンクに近い | 3 配置（計 6 片）がトマトソースの赤とモッツァレラの白に映え、ハワイアンピザの象徴として一目で識別可能（※焼成後 358px 生地で固定 px のためやや小ぶりになる点は軽微な観察事項） | カット済み果肉ウェッジとして本物に近く、監査台帳 No.21 の「問題なし」とも整合 | **問題なし（非変更）** |
| **`mozzarella`（モッツァレラ）** | 配置前は白い丸玉、焼成後は `CheesePoolCanvas` で溶け広がった白プール＋焼き目スポットを描画 | 2 配置が焼成後に自然な溶け広がりを見せ、ハム・パイナップルと好バランス（※拡大見本の静的楕円は Fresh Audit §2.3 `PR-R1` の別スコープ） | 溶け感・焼き目とも実物ハワイアンのモッツァレラに近い | **問題なし（非変更）** |
| **`tomato-sauce`（トマトソース）** | 全面塗布と焼成時の自然な暗化（ロースト感） | 具材の赤ベースとして破綻なし | 実物ハワイアンのトマトソースとして妥当 | **問題なし（非変更）** |

## 修正内容（`placedVisuals` レジストリ経由）

- `src/components/placedVisuals/HamSlices.tsx` / `hamSlicesData.ts` を追加し、`placedVisuals/registry.ts` へ `"ham"` を登録。
- 1 配置あたり **3 片の薄切りカットハムの三角クラスター**（脂縁付き扇形薄切り＋短冊角切り＋小角切り）で構成し、2 配置が直線状に並びにくく自然な散らばりにした。
- `bakeHeat` 連動の 4 段階（`raw` → `warming` → `roasted` → `charred`）で、焼成時に切り口・角へ香ばしい焼き色（`roast-edge`）と締まりが出る表現を実装。
- `PizzaStage.tsx`（`DOUGH_SCALED_GLYPHS`・`bakeHeat` 受け渡し）および `PizzaVisualPieces.tsx`（見本比率同期）で、配置・焼成・RESULT・見本サムネイル・拡大見本のすべてを生地径比 **28.0%** に統一（個片は生地径比 約 **9.5〜12.2%**）。
- 選択アイコン（トレイ `🍖`、`ingredients.ts`、`IngredientGlyph`、`PizzaThumbnail`）・スコア計算・セーブ形式・レシピ定義は非変更。

## 収録ファイル

| ファイル | 内容 |
| --- | --- |
| `comparison-board-real-vs-game.png` | 実物写真 2 枚と Before（骨付き肉 `🍖`）／After（`HamSlices` 薄切りカットハム 3 片クラスター＋焼成エッジ焼き色）の並列比較ボード |
| `real-hawaiian-topdown.jpg` | 実物参考写真 1（真上撮影・CC BY-SA 4.0） |
| `real-hawaiian-sliced-ham.jpg` | 実物参考写真 2（薄切りハム＆パイナップル・CC BY 2.0） |
| `before-390x844-reference.png` | Before 390×844 拡大見本ポップオーバー（`🍖` 絵文字＋`pineapple-wedges`） |
| `before-390x844-placed.png` | Before 390×844 具材配置後（`🍖` ×2＋`pineapple-wedges` ×3） |
| `before-390x844-baked.png` | Before 390×844 焼成後・カット前（358px 生地上） |
| `before-390x844-result.png` | Before 390×844 RESULT 画面（6 等分カット後、249.6px 生地上） |
| `before-360x800-placed.png` | Before 360×800 具材配置後 |
| `before-360x800-result.png` | Before 360×800 RESULT 画面 |
| `after-390x844-reference.png` | After 390×844 拡大見本ポップオーバー（`ham-slices` 28.0% 生地比同期） |
| `after-390x844-placed.png` | After 390×844 具材配置後（生ロゼピンクの薄切りハム ×2＋`pineapple-wedges` ×3、トレイは `🍖` 維持） |
| `after-390x844-baked.png` | After 390×844 焼成後・カット前（`roasted` 状態：切り口・角に香ばしい焼き色） |
| `after-390x844-result.png` | After 390×844 RESULT 画面（6 等分カット後、249.6px 生地上・カット欠けなし） |
| `after-360x800-placed.png` | After 360×800 具材配置後 |
| `after-360x800-result.png` | After 360×800 RESULT 画面 |

## 実測サイズ比（390×844）

| 食材・対象 | Before | After | 比較の目安 |
| --- | ---: | ---: | --- |
| ハム 1 配置の枠（生地比） | 35.0px / 12.1%（焼成 9.8%、RESULT 10.4%・骨付き肉 `🍖`） | **81.2px / 28.0%**（焼成 100.2px / 28.0%、RESULT 70.0px / 28.0%） | 3 片クラスター構成・個片 約 **9.5〜12.2%**（30cm ピザに 2.8〜3.7cm のカットハム相当） |
| パイナップル 1 配置の枠（生地比） | 40.6px / 14.0%（焼成 11.3%、RESULT 12.2%・`pineapple-wedges`） | 変更なし（同左） | 扇形カット果肉 2 片（個片 約 **6〜7%**） |
