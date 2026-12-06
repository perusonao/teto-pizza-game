# Issue #824 Cycle 14 — トンノ・エ・チポッラ (`tonno-e-cipolla`) 検証・修正スクリーンショット

- 対象ベース: `main` `43eafb3`（第 2 段階 2 本目、Cycle 13 ナポリに続くサイクル）
- 撮影環境: Linux Chromium（Playwright）、`390×844`（主 viewport）および `360×800`
- レシピ構成（`src/data/recipes.ts` / `TONNO_E_CIPOLLA_REFERENCE`）:
  - 生地: 円形（Dough Shaping 2.0 全面伸ばし）
  - ソース: トマトソース全面塗布（`tomato-sauce` ×1）
  - チーズ: モッツァレラ ×2 `(33, 40)`, `(63, 38)`
  - 具材:
    - たまねぎ ×2 `(38, 66)`, `(62, 66)`（サイクル 9 で `OnionSlices` に刷新済み）
    - ツナ ×3 `(50, 26)`, `(30, 52)`, `(70, 52)`
  - 焼成: ジャスト中央（`bakeTarget: 45–85` → `65`）→ 3 本 6 等分カット → RESULT

## 実物参考写真（Wikimedia Commons）

| ファイル | 被写体 | 出典・ライセンス |
| --- | --- | --- |
| `real-tonno-cipolla-topdown.jpg` | 真上撮影の丸型 Pizza Tonno e Cipolla（Restaurant Roma, Berlin-Heiligensee）。トマトソースと溶けモッツァレラの上に、温かな淡茶〜ピンクベージュのほぐれツナ塊と半透明に焼かれた白玉ねぎスライスが載る純粋な構成 | [Wikimedia Commons — File:20190408 180744 Pizza Tonno, Restaurant Roma in Berlin-Heiligensee anagoria.jpg](https://commons.wikimedia.org/wiki/File:20190408_180744_Pizza_Tonno,_Restaurant_Roma_in_Berlin-Heiligensee_anagoria.jpg) / Author: Anagoria / [CC BY 3.0 Unported](https://creativecommons.org/licenses/by/3.0/)（960×960） |
| `real-tonno-cipolla-neapolitan.jpg` | ナポリ風 Pizza Tonno e Cipolla（カット済み）。濃いトマトソースと溶けモッツァレラ上でのほぐれツナ塊・薄切り玉ねぎの明度コントラストとカット後のバランス参照 | [Wikimedia Commons — File:Essen -Pizza Tonno - Don Giovanni Weilimdorf - 2019 by-RaBoe 007.jpg](https://commons.wikimedia.org/wiki/File:Essen_-Pizza_Tonno_-_Don_Giovanni_Weilimdorf_-_2019_by-RaBoe_007.jpg) / Author: Ra Boe / Wikipedia / [CC BY-SA 3.0 Germany](https://creativecommons.org/licenses/by-sa/3.0/de/deed.en)（960×540） |
| `real-tuna-chunks-detail.jpg` | 高精細な真上撮影のツナピザ。魚の身が繊維方向に沿ってほぐれた不定形チャンク・層状の剥がれ面・オーブンで軽く焦げ色づいた繊維端のディテール参照 | [Wikimedia Commons — File:Pizza Tuna on a wooden rustic table (49254960108).jpg](https://commons.wikimedia.org/wiki/File:Pizza_Tuna_on_a_wooden_rustic_table_(49254960108).jpg) / Author: Nenad Stojkovic / [CC BY 2.0 Generic](https://creativecommons.org/licenses/by/2.0/)（960×641） |

## 3 観点比較・材料ごとの判定（実物参考写真 vs 現行ビルド Before）

| 材料 | 1. 食材の大きさ・色・形 | 2. 全体のバランス | 3. 本物への近さ | 判定 |
| --- | --- | --- | --- | --- |
| **`tuna`（ツナ ×3）** | Before は黄色と黒縞の熱帯魚エンゼルフィッシュ絵文字 `🐠` がそのまま表示される（配置 35×33px・12.1%、焼成 35×33px・9.8%、RESULT 26×24px・10.4%）。実物のほぐれたオイル漬けツナの塊・フレーク（温かな淡ピンクベージュ〜薄茶の繊維束、非凸のほぐれシルエット）と大きさ・色・形すべて乖離 | 下半分を占める `OnionSlices`（34.0%）や溶けモッツァレラに対して、主役のツナ 3 配置が小さな黄色い熱帯魚 3 匹として孤立し、具材としての量感・一体感が著しく不足。見本サムネイル・拡大見本にも `🐠` が露出 | 調理済みのほぐしツナではなく生きた観賞用熱帯魚のイラストに見え、焼成前後の変化（繊維端のこんがりとした焼き色・オイル艶）もない（監査台帳 §5.3 No.11 の P1 実問題と一致） | **実問題あり → `placedVisuals` で修正** |
| **`onion`（たまねぎ ×2）** | サイクル 9 で刷新済みの `OnionSlices`（1 配置 3 本の細長い弧状スライス、生地径比 34.0%：配置 98.6px / 焼成 121.7px / RESULT 85.0px）。配置時は乳白色（`fresh`）、焼成後は半透明の淡い黄金色＋焼き色縁（`toasted`）へ変化 | `(38, 66)` と `(62, 66)` の 2 配置が角度を変えて広がり、モッツァレラ ×2・ツナ ×3 と合わせてトンノ・エ・チポッラの構成を明瞭に表現 | `real-tonno-cipolla-topdown.jpg` の半透明に焼かれた白玉ねぎスライスに近く妥当 | **問題なし（非変更）** |
| **`mozzarella`（モッツァレラ ×2）** | 配置時の白玉から焼成後は `CheesePoolCanvas` で有機的に溶けた白プール＋焼き目スポットを描画 | 2 配置が焼成後に自然に溶け広がり、ツナ・たまねぎと好バランス | 溶け感・焼き目とも実物トンノ・エ・チポッラのモッツァレラに近い | **問題なし（非変更）** |
| **`tomato-sauce`（トマトソース ×1）** | 全面塗布と焼成時の自然な暗化（ロースト感） | 具材の赤ベースとして破綻なし | 実物トンノ・エ・チポッラのトマトソースとして妥当 | **問題なし（非変更）** |

## 修正内容（`placedVisuals` レジストリ経由）

- `src/components/placedVisuals/TunaFlakes.tsx` / `tunaFlakesData.ts` を追加し、`placedVisuals/registry.ts` へ `"tuna"` を登録。
- 1 配置あたり **非凸のギザギザしたほぐしツナ塊 2 房＋ほぐれ繊維片 2 房＋周囲に散った細かいほぐれ片 4 粒** で「手やスプーンでほぐして載せたオイル漬けツナの一摘み」を構成。層状の剥がれ面（`flake-layer`）・繊維の裂け目影（`crevice-shadow`）・不揃いな繊維筋（`fiber-grooves`）・ハイライト（`fiber-highlights`）により、豆や丸粒ではなく魚のほぐれ身として明瞭に識別できる形状にした。
- `bakeHeat` 連動の 4 段階（`raw` → `warming` → `roasted` → `charred`）で、配置時のしっとり淡ピンクベージュから、焼成時はわずかに締まりつつ（`heatShrink: 1.0 → 0.965`）温かなローストタンへ深まり、オイル艶（`oil-sheen` / `oil-halo`）とほぐれ先端の香ばしい焼き色（`roast-tips`）が現れる表現を実装。
- `PizzaStage.tsx`（`DOUGH_SCALED_GLYPHS`・`bakeHeat` 受け渡し・`--tuna-rotation` ±80° 独立回転）および `PizzaVisualPieces.tsx`（見本比率・回転幅同期）で、配置・焼成・RESULT・見本サムネイル・拡大見本のすべてを生地径比 **27.0%** に統一（クラスター実寸 約 **20〜21%**、主チャンク 1 塊 約 **7〜11%**）。
- 選択アイコン（トレイ `🐠`・`🧅`、`ingredients.ts`、`IngredientGlyph`、`PizzaThumbnail`）・たまねぎ（`OnionSlices`）・スコア計算・セーブ形式・レシピ定義は非変更。

## 収録ファイル

| ファイル | 内容 |
| --- | --- |
| `comparison-board-real-vs-game.png` | 実物写真 2 枚と Before（熱帯魚 `🐠`）／After（`TunaFlakes` ほぐしツナ塊＋焼成ロースト＆クローズアップ）の並列比較ボード |
| `real-tonno-cipolla-topdown.jpg` | 実物参考写真 1（真上撮影 Pizza Tonno e Cipolla・CC BY 3.0） |
| `real-tonno-cipolla-neapolitan.jpg` | 実物参考写真 2（ナポリ風カット済み・CC BY-SA 3.0 de） |
| `real-tuna-chunks-detail.jpg` | 実物参考写真 3（ツナ塊クローズアップ・CC BY 2.0） |
| `before-390x844-reference.png` | Before 390×844 拡大見本ポップオーバー（`🐠` 絵文字＋`onion-slices`） |
| `before-390x844-placed.png` | Before 390×844 具材配置後（`onion-slices` ×2＋`🐠` ×3） |
| `before-390x844-baked.png` | Before 390×844 焼成後・カット前（358px 生地上） |
| `before-390x844-result.png` | Before 390×844 RESULT 画面（6 等分カット後、249.6px 生地上） |
| `before-360x800-placed.png` | Before 360×800 具材配置後 |
| `before-360x800-result.png` | Before 360×800 RESULT 画面 |
| `after-390x844-reference.png` | After 390×844 拡大見本ポップオーバー（`tuna-flakes` 27.0%＋`onion-slices` 34.0% 同期） |
| `after-390x844-placed.png` | After 390×844 具材配置後（ほぐしツナ塊 `raw` ×3＋`onion-slices` `fresh` ×2、トレイは `🐠`・`🧅` 維持） |
| `after-390x844-baked.png` | After 390×844 焼成後・カット前（`roasted` 状態：ローストタン＋オイル艶＋繊維端の焼き色） |
| `after-390x844-result.png` | After 390×844 RESULT 画面（6 等分カット後、249.6px 生地上・カット欠けなし） |
| `after-360x800-placed.png` | After 360×800 具材配置後 |
| `after-360x800-result.png` | After 360×800 RESULT 画面 |

## 実測サイズ比（390×844）

| 食材・対象 | Before | After | 比較の目安 |
| --- | ---: | ---: | --- |
| ツナ 1 配置の枠（生地比） | 35.0px / 12.1%（焼成 9.8%、RESULT 26.0px・10.4%・熱帯魚 `🐠`） | **78.3px / 27.0%**（焼成 96.7px / 27.0%、RESULT 67.5px / 27.0%） | 4 房クラスター＋こぼれ 4 片構成・実寸約 **20〜21%**（主塊 1 房 約 **7〜11%** ≒ 30cm ピザに 2.1〜3.3cm のほぐし塊相当） |
| たまねぎ 1 配置の枠（生地比） | 98.6px / 34.0%（焼成 121.7px / 34.0%、RESULT 85.0px / 34.1%・`onion-slices`） | 変更なし（同左） | サイクル 9 細切り 3 片（問題なし・非変更） |
