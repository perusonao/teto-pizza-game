# Issue #824 Cycle 23 — クアトロ フォルマッジ (`quattro-formaggi`) 検証・修正スクリーンショット

- 対象ベース: `main` `ada6385`（サイクル21 マージ後・計画より前倒し投入）
- 撮影環境: Linux Chromium / WebKit（Playwright）、`390×844`（主 viewport）および `360×800`
- レシピ構成（`src/data/recipes.ts` / `QUATTRO_FORMAGGI_REFERENCE`）:
  - 生地: 丸型（標準生地伸ばし）
  - ソース: オリーブオイル ×1（白ベース・全面塗布）
  - チーズ（4 種・TOPPING ステップなし）:
    - モッツァレラ ×2 `(53, 33)`, `(47, 67)`（内リング対向）
    - ゴルゴンゾーラ ×2 `(33, 47)`, `(67, 53)`（内リング対向）
    - パルミジャーノ ×2 `(72, 35)`, `(28, 65)`（外リング対向）
    - フォンティーナ ×2 `(35, 28)`, `(65, 72)`（外リング対向）
  - 焼成: ジャスト中央（`bakeTarget: 55–95` → `75`）→ 6 等分カット（3 本）→ RESULT

## 監査台帳（Fresh Audit）の初期評価と現行状況

`docs/reports/TETO_TOPPING-VISUALS-2_Fresh-Audit.md`（§5.1, §5.2）におけるクアトロ フォルマッジ構成 5 食材の初期評価と最新 `main`（`ada6385`）での状況：

| 食材 | 台帳評価 | 最新 `main`（`ada6385`）での先行対応・実画面所見 |
| --- | --- | --- |
| `olive-oil`（オリーブオイル ×1） | 要観察（`[P2 / PR-S1]`：`PizzaThumbnail` 視認性） | `SauceHeatmapCanvas`＋`.pizza-sauce-oil-sheen` により白ピザらしい淡黄緑〜黄金オイル光沢と焼成変化が自然。本サイクル非変更（PR-S1 別枠） |
| `mozzarella`（モッツァレラ ×2） | 要観察（`[P1 / PR-R1]`：見本楕円のみ別 Gate） | `PizzaStage`（配置・焼成・RESULT）は `CheesePoolCanvas`（24.1% → 焼成 28.4%、有機メルト＋焼き斑）で基準品質。見本楕円のみ PR-R1 別 Gate のため非変更 |
| `parmigiano`（パルミジャーノ ×2） | 実問題（P1・`[PR-C1]`） | PR-1 / #825（`ParmigianoSprinkle` rev. 6：`sprinkleLayout` による 11〜12 片の薄削りフレーク散布）導入済み。配置・焼成・RESULT・見本とも良好のため非変更 |
| **`gorgonzola`（ゴルゴンゾーラ ×2）** | 要観察（`[P2 / PR-C2]`） | **`placedVisuals` 未登録**。19×17px の均整な丸円盤＋白枠＋丸ドット 4 個の CSS `.pizza-cheese--gorgonzola` のままで、配置 **6.55%**・焼成 **6.15%**・RESULT **8.82%**・見本 **7.22–7.40%** と極小の「4 つ穴ボタン」に見えていた。回転分散・`bakeHeat` 溶融変化も皆無 |
| **`fontina`（フォンティーナ ×2）** | **実問題（P1・`[PR-C2]`）** | **`placedVisuals` 未登録**。22×20px の濃いオレンジ光沢球体＋白縁リング（CSS `.pizza-cheese--fontina`）のままで、配置・焼成・RESULT・見本のすべてで「卵黄／みかん玉／ビー玉」に見えていた。配置 **8.72%**・焼成 **8.19%**・RESULT **11.75%**・見本 **9.36%** と極小かつ不統一で、焼成後も丸玉が溶けない |

## 実物参考写真（Wikimedia Commons）

| ファイル | 被写体 | 出典・ライセンス |
| --- | --- | --- |
| `real-quattro-formaggi-neapolitan.jpg` | イタリア式白ベース（オリーブオイル・トマトソースなし）のナポリ風クアトロ フォルマッジ全景。溶けた白モッツァレラ、青緑の脈を持つゴルゴンゾーラ、黄金色の溶けチーズ、香ばしい焼き斑の全体調和参照 | [Wikimedia Commons — File:Италия 4 сыр пиццасы.jpg](https://commons.wikimedia.org/wiki/File:%D0%98%D1%82%D0%B0%D0%BB%D0%B8%D1%8F_4_%D1%81%D1%8B%D1%80_%D0%BF%D0%B8%D1%86%D1%86%D0%B0%D1%81%D1%8B.jpg) / Author: Aiyanakk / [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)（960×846） |
| `real-quattro-formaggi-gorgonzola-closeup.jpg` | 焼き上がりクアトロ フォルマッジのクローズアップ。溶けたゴルゴンゾーラの柔らかな乳白プールに広がる青緑マーブル雲と細かな青カビ粒、周囲の黄金メルトチーズと焼き斑の質感参照 | [Wikimedia Commons — File:Pizza - quattro formaggi (34436873120).jpg](https://commons.wikimedia.org/wiki/File:Pizza_-_quattro_formaggi_%2834436873120%29.jpg) / Author: www.snack-nieuws.nl / [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)（960×540） |
| `real-quattro-formaggi-four-cheese-slices.jpg` | 6 等分カットされた白ベース 4 種チーズピザ全景。淡い黄金に溶け広がるフォンティーナ系チーズ・焼き目と、白いチーズ塊の対比・各カットピースへの量感バランス参照 | [Wikimedia Commons — File:Four cheese pizza.jpg](https://commons.wikimedia.org/wiki/File:Four_cheese_pizza.jpg) / Author: Shreya13jain / [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)（960×794） |

## 3 観点比較・材料ごとの判定（実物参考写真 vs 現行ビルド Before）

| 材料 | 1. 見た目（実物への近さ） | 2. 大きさ（バランス） | 3. 配置・焼成変化 | 判定 |
| --- | --- | --- | --- | --- |
| **`fontina`（フォンティーナ ×2）** | 濃いオレンジ球体＋白縁リング（`.pizza-cheese--fontina`）で「卵黄／みかん玉／ビー玉」にしか見えず、実物の淡い黄金バター色の半硬質スライス・溶けチーズと大きく乖離 | `l` クラスにもかかわらず配置 **8.72%**（25.3px）・焼成 **8.19%**（29.3px）・RESULT **11.75%**・見本 **9.36%** と極小かつ画面間で比率不統一。隣の溶けモッツァレラ（28.35%）の 1/3 未満 | 2 配置 `(35, 28)` / `(65, 72)` が同一丸玉スタンプ。焼成しても白縁付きのオレンジ球が 1.16× に拡大するだけで溶け広がり・焼き目が皆無 | **実問題あり → `placedVisuals`（`FontinaMelts`）で刷新** |
| **`gorgonzola`（ゴルゴンゾーラ ×2）** | 白縁付きの均整な丸円盤＋丸い青点 4 個（`.pizza-cheese--gorgonzola`）で「4 つ穴の白いボタン／サイコロ」に見え、実物の崩した塊と有機的な青緑マーブル脈・溶けプールから乖離 | 配置 **6.55%**（19.0px）・焼成 **6.15%**（22.0px）・RESULT **8.82%**・見本 **7.22–7.40%** と 4 種チーズの中で最も極小（モッツァレラの 1/4 以下） | 2 配置 `(33, 47)` / `(67, 53)` が `0°` 同一スタンプ。焼成しても硬いボタン形状がそのまま残る | **実問題あり → `placedVisuals`（`GorgonzolaChunks`）で刷新** |
| **`parmigiano`（パルミジャーノ ×2）** | `ParmigianoSprinkle`（rev. 6）の薄削りフレーク・リボン散布が実物の削りパルミジャーノに近い | 配置 35.5%・焼成 33.3%・見本 40.1% の散布フィールドで良好 | 個体シード別の散布＋`sprinkleShift`＋`cheeseStyle` 焼成変化とも破綻なし | **問題なし（非変更）** |
| **`mozzarella`（モッツァレラ ×2）** | `PizzaStage` は `CheesePoolCanvas` の有機メルト＋焼き斑で実物に近い（※見本楕円のみ PR-R1 別 Gate） | 配置 24.1% → 焼成 28.4% の主役サイズで良好 | 溶け広がり・焼き斑・6 カット対応とも良好 | **問題なし（非変更・見本楕円は PR-R1 別 Gate）** |
| **`olive-oil`（オリーブオイル ×1）** | `SauceHeatmapCanvas`＋`.pizza-sauce-oil-sheen` による白ピザ特有のオイル光沢が自然 | 全面塗布とクラスト縁のバランス良好 | 焼成による黄金色変化が自然 | **問題なし（非変更）** |

## 修正内容（`placedVisuals` 経由）

- **`src/components/placedVisuals/gorgonzolaChunksData.ts` / `GorgonzolaChunks.tsx`**（新規）:
  - 配置専用の Style Lock V2 SVG（`64×64` viewBox、`width="1em" height="1em"`、`id`/`defs`/gradient なし、`aria-hidden="true"`、`data-ingredient-visual="gorgonzola-chunks"`、`data-gorgonzola-bake-state`）。
  - **生〜温まり（`raw` / `warming`）**: 白枠ボタンを廃し、**手ちぎり風の不定形 3 塊（大・中・小クラム）＋柔らかな青緑マーブル雲・短い不規則な青カビ筋・微細な青緑フレック**を描画。
  - **焼成〜焦げ（`melted` / `charred`）**: 枠線なしの**非対称 3 ローブ有機メルトプール**（`CheesePoolCanvas` モッツァレラと同系統の溶融表現）へ融合し、乳白クリームの中に広がるスレートティール青カビ雲・細粒・バター脂艶・穏やかな黄金焼き斑を表現。
  - **`GORGONZOLA_GLYPH_DIAMETER_RATIO = 0.22`**（生 **22.0%** → 焼成 `--bake-melt-scale: 1.16` 連動で **~25.5%**）、**`gorgonzolaPlacementRotation(x, y)`** により `(33, 47)` → `+79.00°`、`(67, 53)` → `-95.19°`（角差 `174.2°`）へ決定論的分散。
- **`src/components/placedVisuals/fontinaMeltsData.ts` / `FontinaMelts.tsx`**（新規）:
  - 配置専用の Style Lock V2 SVG（`data-ingredient-visual="fontina-melts"`、`data-fontina-bake-state`）。
  - **生〜温まり（`raw` / `warming`）**: オレンジ玉＋白枠を廃し、**切り出した柔らかなバターゴールド色の不定形 2 枚重ねチーズ片（面取り厚み＋微細なピンアイ）**へ刷新。
  - **焼成〜焦げ（`melted` / `charred`）**: 枠線なしの**非対称・滑らかに溶け広がる黄金バター色のメルトプール**＋柔らかな黄金キャラメル焼き斑 3 箇所＋艶ハイライトへ変化（卵黄・ビー玉・パンケーキ感を完全に解消）。
  - **`FONTINA_GLYPH_DIAMETER_RATIO = 0.24`**（生 **24.0%** → 焼成 `--bake-melt-scale: 1.16` 連動で **~27.8%**、`l` クラスとしてモッツァレラ 28.4% と調和）、**`fontinaPlacementRotation(x, y)`** により `(35, 28)` → `-36.27°`、`(65, 72)` → `-110.13°`（角差 `73.9°`）へ分散。
- **`src/components/placedVisuals/registry.ts` / `PizzaStage.tsx` / `PizzaVisualPieces.tsx`**:
  - `gorgonzola`・`fontina` を `placedVisuals` レジストリへ登録し、`bakeHeat`・180° 回転分散・生地径比サイズ（`cheesePieceStyle` で `--cheese-glyph-size` を設定しつつ `--bake-melt-scale` を維持）を配置・焼成・カット・RESULT・拡大見本・ミニ見本へ統一配線。
- 非変更範囲：選択アイコン（トレイ・在庫・図鑑カード `PizzaThumbnail` の CSS チーズ表現、`ingredients.ts`、`IngredientGlyph.tsx`）、`parmigiano`・`mozzarella`・`olive-oil`、スコア計算・セーブ形式（`teto-pizza-save-v1`）・レシピ定義。

## 収録ファイル

| ファイル | 内容 |
| --- | --- |
| `comparison-board-real-vs-game.png` | 実物写真 3 枚とゲーム Before（焼成後・極小ボタン＆オレンジ玉）／After（配置直後 `raw` 3 塊＆2 切身・焼成後 `melted` 枠線なし有機メルトプール）の 2×3 比較ボード |
| `real-quattro-formaggi-neapolitan.jpg` | 実物参考写真 1（ナポリ風白ベース クアトロ フォルマッジ全景・CC BY-SA 4.0） |
| `real-quattro-formaggi-gorgonzola-closeup.jpg` | 実物参考写真 2（溶けたゴルゴンゾーラ青カビ脈クローズアップ・CC BY 2.0） |
| `real-quattro-formaggi-four-cheese-slices.jpg` | 実物参考写真 3（6 等分カット白ベース 4 種チーズピザ・CC BY-SA 4.0） |
| `before-390x844-select.png` | Before 390×844 練習メニュー選択カード（`PizzaThumbnail` は `surface="selection"` 非変更確認用） |
| `before-390x844-reference.png` | Before 390×844 拡大見本ポップオーバー（極小ゴルゴンゾーラ 7.2%・オレンジ玉フォンティーナ 9.4%） |
| `before-390x844-sauce.png` | Before 390×844 オリーブオイル塗布後 |
| `before-390x844-placed.png` | Before 390×844 チーズ 4 種配置後（ゴルゴンゾーラ 6.6%・フォンティーナ 8.7%） |
| `before-390x844-baked.png` | Before 390×844 焼成後・カット前（358px 生地上、ゴルゴンゾーラ 6.2% ボタン・フォンティーナ 8.2% オレンジ玉） |
| `before-390x844-result.png` | Before 390×844 RESULT 画面（6 等分カット後） |
| `before-360x800-placed.png` | Before 360×800 チーズ 4 種配置後 |
| `before-360x800-result.png` | Before 360×800 RESULT 画面 |
| `after-390x844-reference.png` | After 390×844 拡大見本ポップオーバー（3 塊ゴルゴンゾーラ 22.0%・2 切身フォンティーナ 24.0%＋回転分散） |
| `after-390x844-placed.png` | After 390×844 チーズ 4 種配置後（`raw` 状態、トレイの CSS 選択アイコン非変更） |
| `after-390x844-baked.png` | After 390×844 焼成後・カット前（`melted` 枠線なし有機メルトプール 25.5% / 27.8%・モッツァレラ 28.4% と調和） |
| `after-390x844-result.png` | After 390×844 RESULT 画面（6 等分カット後も破綻なし） |
| `after-360x800-placed.png` | After 360×800 チーズ 4 種配置後 |
| `after-360x800-result.png` | After 360×800 RESULT 画面（25.5% / 27.8% 比率統一） |

## 実測サイズ比・回転角（390×844 / 360×800）

| 食材・対象 | Before | After | 備考 |
| --- | ---: | ---: | --- |
| ゴルゴンゾーラ（配置 290px / 焼成 358px / RESULT 249.6px / 360 RESULT 220px） | 6.55% / 6.15% / 8.82% / 7.51%（19–22px ボタン） | **22.03%（raw）→ 25.56% / 25.51%（melted）** | 3 塊手ちぎり → 枠線なし有機青カビメルトプール（`--bake-melt-scale` で自然に溶け広がり） |
| ゴルゴンゾーラ回転角 `(33, 47)` / `(67, 53)` | `0°` / `0°`（同一スタンプ） | **`+79.00°` / `-95.19°`**（角差 `174.2°`） | PizzaStage・見本で完全同期 |
| フォンティーナ（配置 290px / 焼成 358px / RESULT 249.6px / 360 RESULT 220px） | 8.72% / 8.19% / 11.75% / 10.00%（25–29px オレンジ玉） | **24.03%（raw）→ 27.88% / 27.83%（melted）** | 2 枚切身 → 枠線なし黄金バター色メルトプール（`l` クラスとしてモッツァレラ 28.4% と調和） |
| フォンティーナ回転角 `(35, 28)` / `(65, 72)` | `0°` / `0°`（同一丸玉） | **`-36.27°` / `-110.13°`**（角差 `73.9°`） | PizzaStage・見本で完全同期 |
| モッツァレラ・パルミジャーノ・オリーブオイル（非変更） | 24.1%→28.4% / 35.5%→33.3% / 全面塗布 | 非変更 | 既存品質・テスト契約を維持 |

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
| --- | --- | ---: | ---: | --- |
| `teto-824-cycle23-quattro-formaggi-hv-390x844.webm` (VP9 / yuv420p, 25fps ※環境同梱 ffmpeg が VP9/WebM 専用ビルドのため WebM 形式で保存) | 390×844 | 59.36s | 4,160,494 bytes | PASS |

Download: セッション内直接提出（リポジトリ非コミット、`TETO_HUMAN-VERIFICATION-POLICY.md` §6 準拠）

Video Verification: PASS

この動画で確認できる内容：
- ピザ図鑑 → 練習メニューからクアトロ フォルマッジを起動し、拡大見本ポップオーバーで 3 塊の青カビゴルゴンゾーラと 2 枚切身のバターゴールド色フォンティーナが左右異なる自然な角度でモッツァレラ・パルミジャーノと調和して表示されること
- 生地伸ばし → オリーブオイル塗布 → 4 種チーズ配置の一連の工程で、トレイの選択アイコン（CSS チップ）が変わらず、配置直後に `raw` 状態のゴルゴンゾーラ 3 塊（22%）とフォンティーナ 2 切身（24%）が自然な向きで乗ること
- 焼成（ジャスト中央 75 付近）でモッツァレラの有機メルトと連動しながら、ゴルゴンゾーラとフォンティーナが `raw` → `warming` → `melted`（枠線なしの有機メルトプール＋青カビ雲・黄金焼き斑、25.5% / 27.8%）へリアルタイム変化し、6 等分カット → RESULT まで破綻なく表示されること
