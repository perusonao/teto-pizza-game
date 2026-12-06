# Issue #824 Cycle 15 — ジェノベーゼ (`genovese`) 検証・修正スクリーンショット

- 対象ベース: `main` `6c63887`（第 2 段階 3 本目）
- 撮影環境: Linux Chromium（Playwright）、`390×844`（主 viewport）および `360×800`
- レシピ構成（`src/data/recipes.ts` / `GENOVESE_REFERENCE`）:
  - 生地: 円形（Dough Shaping 2.0 全面伸ばし）
  - ソース: ジェノベーゼソース全面塗布（`pesto` ×1）
  - チーズ: モッツァレラ ×2 `(33, 42)`, `(59, 65)`
  - 具材: チェリートマト ×3 `(48, 32)`, `(40, 70)`, `(70, 47)`
  - 焼成: ジャスト中央（`bakeTarget: 40–80` → `60`）→ 3 本 6 等分カット → RESULT

## 実物参考写真（Wikimedia Commons）

| ファイル | 被写体 | 出典・ライセンス |
| --- | --- | --- |
| `real-cherry-tomato-topdown.jpg` | 真上寄りの丸型ピザに載った半割りチェリートマトとモッツァレラ。切り口上向き（2 室のゼリー種室・種・中心隔壁）と赤いドーム面斜め向きの双方が見える、サイズ比・断面構造の主参照 | [Wikimedia Commons — File:Pizza Caprese with Mozzarella & Cherry Tomatoes.jpg](https://commons.wikimedia.org/wiki/File:Pizza_Caprese_with_Mozzarella_%26_Cherry_Tomatoes.jpg) / Author: Gary Dee / [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)（960×640） |
| `real-cherry-tomato-roasted-closeup.jpg` | オーブン焼成後の半割りチェリートマト近接写真。皮がわずかにしわ寄って艶が増し、果肉が深いルビー色に濃縮され、切り口縁にうっすら焼き目が付く焼成変化の主参照 | [Wikimedia Commons — File:Pizza with tomatoes.jpg](https://commons.wikimedia.org/wiki/File:Pizza_with_tomatoes.jpg) / Author: jeffreyw / [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)（960×603） |
| `real-cherry-tomato-neapolitan.jpg` | 窯焼きナポリピッツァ上の半割りチェリートマト＋モッツァレラ＋バジル葉。緑（バジル／ペスト）・白（モッツァレラ）・鮮やかな赤（半割りチェリートマト）の配色コントラスト補足参照 | [Wikimedia Commons — File:Pizza with olives, cherry tomatoes and basil.jpg](https://commons.wikimedia.org/wiki/File:Pizza_with_olives,_cherry_tomatoes_and_basil.jpg) / Author: Luca.favorido / [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)（960×720） |

## 3 観点比較・材料ごとの判定（実物参考写真 vs 現行ビルド Before）

| 材料 | 1. 食材の大きさ・色・形 | 2. 全体のバランス | 3. 本物への近さ | 判定 |
| --- | --- | --- | --- | --- |
| **`cherry-tomato`（チェリートマト ×3）** | Before は緑のヘタ（がく・茎）が立った丸ごと未カットのトマト絵文字 `🍅`（配置 30×28px・10.3%、焼成 30×28px・8.4%、RESULT 22×21px・8.8%）。実物のヘタなし半割りチェリートマト（赤い外皮＋2 室の種室断面＋淡黄の種、1 片あたり生地径比約 8〜10%）と形・カット・質感すべて乖離 | 3 配置が小さな丸ごと絵文字 3 粒として孤立し、溶けモッツァレラ 2 プール（約 24〜28%）と広い緑ペスト生地に対して赤の量感・華やかさが不足。拡大見本にも `🍅` が露出 | ヘタ付き丸ごとトマトが焼成後も一切変化せず、実物の「半割りチェリートマトがオーブンで甘くローストされて皮にしわと艶・焼き縁が出たピザ」と大きく乖離（監査台帳 §5.3 No.4 の指摘と一致） | **実問題あり → `placedVisuals` で修正** |
| **`mozzarella`（モッツァレラ ×2）** | 配置時の白玉から焼成後は `CheesePoolCanvas` で有機的に溶けた白プール＋焼き目スポットを描画（配置 24.1% / 焼成 19.6〜28%） | 2 配置が焼成後に自然に溶け広がり、ペスト・チェリートマトと好バランス（※拡大見本の静的楕円は Fresh Audit §2.3 `PR-R1` の別スコープ） | 溶け感・焼き目とも実物に近い | **問題なし（非変更）** |
| **`pesto`（ジェノベーゼソース ×1）** | バジルグリーンの全面塗布と焼成時の自然なトーン変化 | 白モッツァレラ・赤チェリートマトを引き立てるベースとして破綻なし | 実物ジェノベーゼのペストソースベースとして妥当 | **問題なし（非変更）** |

## 修正内容（`placedVisuals` レジストリ経由）

- `src/components/placedVisuals/CherryTomatoHalves.tsx` / `cherryTomatoHalvesData.ts` を追加し、`placedVisuals/registry.ts` へ `"cherry-tomato"` を登録。
- 1 配置あたり **ヘタなしの半割りチェリートマト 2 片ペア**で構成（`64×64` viewBox、`id`/`defs`/gradient なし、`aria-hidden="true"`）：
  - **主片（`cutFace`）**：切り口上向きの半割り。鮮やかな赤い果皮縁・ジューシーな果肉壁・淡いコーラルピンクの中心隔壁・2 室の半透明ゼリー種室（`fresh-tomato` の 6 室大玉輪切りと明確に差別化）・淡黄色の種 6 粒・みずみずしい光沢ハイライト。
  - **副片（`tiltedHalf`）**：斜め向きの半割り。ふっくらした艶やかな赤い皮ドーム面と、下側に覗く斜め切り口（2 室の種室ポケット＋種 3 粒）を組み合わせ、1 配置で「丸みのあるチェリートマトらしさ」と「半割り断面」を両立。
- `bakeHeat` 連動の 4 段階（`raw` → `warming` → `roasted` → `charred`）で、焼成時にわずかに縮み（`heatShrink: 1.0 → 0.945`）、果肉が深いルビー色へ濃縮され、皮のしわ線（`skin-wrinkle`）・艶の増加（`glossOpacity: 0.62 → 0.86`）・じゅわっと滲む果汁ハロー（`juice-halo`）・切り口縁の香ばしい焼き色（`roast-edge`）が現れる表現を実装。
- `PizzaStage.tsx`（`DOUGH_SCALED_GLYPHS`・`bakeHeat` 受け渡し・`--cherry-tomato-rotation` ±180° の自由回転分散）および `PizzaVisualPieces.tsx`（見本比率・回転幅同期）で、配置・焼成・RESULT・見本サムネイル・拡大見本のすべてを生地径比 **24.0%** に統一（半割り 1 片 約 **8.6〜9.7%** = 30cm ピザに約 2.6〜2.9cm の実物チェリートマト相当、3 配置で計 6 片）。
- 選択アイコン（トレイ `🍅`、`ingredients.ts`、`IngredientGlyph`、`PizzaThumbnail`）・`fresh-tomato`・スコア計算・セーブ形式・レシピ定義は非変更。

## 収録ファイル

| ファイル | 内容 |
| --- | --- |
| `comparison-board-real-vs-game.png` | 実物写真 2 枚と Before（ヘタ付き丸ごと `🍅`）／After（`CherryTomatoHalves` 半割り 2 片ペア＋焼成しわ＆艶・近接拡大）の並列比較ボード |
| `real-cherry-tomato-topdown.jpg` | 実物参考写真 1（半割りチェリートマト＆モッツァレラのピザ・CC BY-SA 4.0） |
| `real-cherry-tomato-roasted-closeup.jpg` | 実物参考写真 2（オーブン焼成後の半割りチェリートマト近接・CC BY 2.0） |
| `real-cherry-tomato-neapolitan.jpg` | 実物参考写真 3（窯焼きナポリピッツァ上の半割りチェリートマト＆バジル・CC BY-SA 4.0） |
| `before-390x844-reference.png` | Before 390×844 拡大見本ポップオーバー（`🍅` 絵文字） |
| `before-390x844-placed.png` | Before 390×844 具材配置後（`🍅` ×3） |
| `before-390x844-baked.png` | Before 390×844 焼成後・カット前（358px 生地上） |
| `before-390x844-result.png` | Before 390×844 RESULT 画面（6 等分カット後、249.6px 生地上） |
| `before-360x800-placed.png` | Before 360×800 具材配置後 |
| `before-360x800-result.png` | Before 360×800 RESULT 画面 |
| `after-390x844-reference.png` | After 390×844 拡大見本ポップオーバー（`cherry-tomato-halves` 24.0% 同期） |
| `after-390x844-placed.png` | After 390×844 具材配置後（生半割りチェリートマト ×3、トレイは `🍅` 維持） |
| `after-390x844-baked.png` | After 390×844 焼成後・カット前（`roasted` 状態：濃縮ルビー色＋皮のしわ＋艶＋焼き縁） |
| `after-390x844-result.png` | After 390×844 RESULT 画面（6 等分カット後、249.6px 生地上・カット欠けなし） |
| `after-360x800-placed.png` | After 360×800 具材配置後 |
| `after-360x800-result.png` | After 360×800 RESULT 画面 |

## 実測サイズ比（390×844）

| 食材・対象 | Before | After | 比較の目安 |
| --- | ---: | ---: | --- |
| チェリートマト 1 配置の枠（生地比） | 30.0px / 10.3%（焼成 8.4%、RESULT 22.0px・8.8%・丸ごと `🍅`） | **69.6px / 24.0%**（焼成 85.9px / 24.0%、RESULT 60.0px / 24.0%） | 半割り 2 片ペア構成・1 片 約 **8.6〜9.7%**（30cm ピザに約 2.6〜2.9cm のチェリートマト相当、計 6 片） |
