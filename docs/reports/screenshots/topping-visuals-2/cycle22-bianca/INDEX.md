# Issue #824 Cycle 22 — ピッツァ・ビアンカ (`pizza-bianca`) 検証・修正スクリーンショット

- 対象ベース: `main` `dc27bde`（サイクル21 マージ後）
- 撮影環境: Linux Chromium / WebKit（Playwright、DPR 2）、`390×844`（主 viewport）および `360×800`
- レシピ構成（`src/data/recipes.ts` / `PIZZA_BIANCA_REFERENCE`）:
  - 生地: 円形（Dough Shaping 2.0 全面伸ばし）
  - ソース: オリーブオイル ×1（`PAINT_TEMPORARY`・全面塗布）
  - チーズ: なし（`CHEESE` ステップ省略）
  - 具材: ローズマリー ×3 `(50, 28)`, `(30, 62)`, `(70, 62)`
  - 焼成: ジャスト中央（`bakeTarget: 40–80` → `60`）→ 3 本 6 等分カット → RESULT

## 監査台帳（Fresh Audit）の初期評価と最新 `main` での実態

`docs/reports/TETO_TOPPING-VISUALS-2_Fresh-Audit.md`（§4, §5.1, §5.3）におけるピッツァ・ビアンカ構成 2 食材の初期評価と最新 `main`（`dc27bde`）撮影時の実態：

| 食材 | 台帳評価 | 最新 `main`（`dc27bde`）での実態 |
| --- | --- | --- |
| `olive-oil`（オリーブオイル ×1） | 要観察（`[P2 / PR-S1]`：`PizzaThumbnail` 視認性） | `SauceHeatmapCanvas`＋`.pizza-sauce-oil-sheen` により配置時の淡い黄緑艶から焼成後の黄金色の焼き上がりまで視認性良好（`PizzaThumbnail` の光沢追加は `placedVisuals` 範囲外の PR-S1 別枠のため本サイクル非変更） |
| **`rosemary`（ローズマリー ×3）** | 問題なし（台帳時点・アイコン単体評価） | **`placedVisuals` 未登録かつ `DOUGH_SCALED_GLYPHS` 未接続のため、実物写真と並べた 3 観点検証で 3 件の実問題を確認**：① 選択アイコン `<RosemarySprigs />` をそのまま流用しており、**直立 V 字型の 2 本枝＋底面の浮遊床影楕円（`cy=59`）が `0°` 固定で 3 箇所に完全同一スタンプ表示**されていた。② `toppingSizeClass: "xs"` の固定小サイズのままのため、配置 **8.1%**（23.5px / 290px）・焼成 **6.6%**（23.5px / 358px・生地拡大に対して相対縮小）・RESULT **7.1%**（17.6px / 249.6px）・拡大見本 **9.2%**（11.8px / 128px）・ミニ見本 **15.3%**（6.1px / 40px）と画面間で不一致かつ極小で、唯一の具材であるピッツァ・ビアンカ全体がほぼ無地の黄色い生地に見えていた（6 等分カット後も 3 ピースが無具材）。③ `bakeHeat` 非連動（`bakeState: null`, `filter: none`）のため焼成前後で色・質感の変化が一切なかった |

## 実物参考写真（Wikimedia Commons）

| ファイル | 被写体 | 出典・ライセンス |
| --- | --- | --- |
| `real-pizza-bianca-round.jpg` | オリーブオイルとローズマリーの円形焼き上がり（`Focaccia al rosmarino`）。円形生地上の黄金オイル艶と細長いローズマリー針葉の自然な散らし比率の主参照 | [Wikimedia Commons — File:Rosemary Focaccia.jpg](https://commons.wikimedia.org/wiki/File:Rosemary_Focaccia.jpg) / Author: Parkerman & Christie / [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)（960×720） |
| `real-pizza-bianca-olive-rosemary-closeup.jpg` | オリーブオイル溜まりと焼き上がったローズマリー針葉・小枝群の真俯瞰マクロ。針葉の細長いシルエット・表裏の緑／銀灰色の色調・オイル艶・先端の繊細な焼き色の主参照 | [Wikimedia Commons — File:Focaccia Crust.jpg](https://commons.wikimedia.org/wiki/File:Focaccia_Crust.jpg) / Author: Fred Benenson / [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)（960×1280） |
| `real-pizza-bianca-baked-rosemary.jpg` | 黄金色に焼き上がったオリーブオイル生地上のローストローズマリー針葉。焼き色コントラストとロースト後の香草感の補足参照 | [Wikimedia Commons — File:Focaccia con rosmarino del giardino.jpg](https://commons.wikimedia.org/wiki/File:Focaccia_con_rosmarino_del_giardino.jpg) / Author: Jennifer (kuriousoranj) / [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)（960×640） |

## 3 観点比較・材料ごとの判定（実物参考写真 vs 現行ビルド Before）

| 材料 | 1. 食材の見た目が実物に近いか | 2. 大きさ・量のバランス | 3. 焼き上がりの変化 | 判定 |
| --- | --- | --- | --- | --- |
| **`rosemary`（ローズマリー ×3）** | 選択アイコン `<RosemarySprigs />`（直立 V 字 2 本枝＋底面の暗い床影楕円 `cy=59`）を `0°` 固定のまま 3 箇所へ貼っており、実物の「生地に寝て散る細長い松葉状の針葉と小枝片」から大きく乖離（完全同一スタンプ×3） | 配置 8.1%・焼成（358px）**6.6%**・RESULT 7.1%・拡大見本 9.2%・ミニ見本 15.3% と極小かつ不統一。唯一のトッピングにもかかわらずピザ全体が寂しく、6 等分カット後は 3 ピースが無具材に見える | `bakeHeat` 非連動のため生配置時とジャスト焼成後（`59.7`）で見た目が完全同一。実物のオイル艶を帯びた深いオリーブ松緑＋繊細な先端の焼き色変化が欠落 | **実問題あり → `RosemaryScatter` を `placedVisuals` へ新規実装** |
| **`olive-oil`（オリーブオイル ×1）** | `SauceHeatmapCanvas`＋`.pizza-sauce-oil-sheen` の淡黄緑〜黄金オイル光沢が実物のオイル塗布生地に近い | 全面塗布と外周クラスト縁のバランス良好 | 生生地の淡黄緑からジャスト焼成後の香ばしい黄金色へ自然に移行 | **本サイクル非変更（`PizzaThumbnail` は PR-S1 別枠）** |

## 修正内容（`placedVisuals` 経由）

- `src/components/placedVisuals/rosemaryScatterData.ts` / `RosemaryScatter.tsx`:
  - 配置専用の Style Lock V2 SVG（`64×64` viewBox、`width="1em" height="1em"`、`id`/`defs`/gradient なし、`aria-hidden="true"`、`data-ingredient-visual="rosemary-scatter"`、`data-rosemary-bake-state`）を新規実装。
  - 直立 V 字アイコンおよび浮遊床影楕円（`cy=59`）を廃し、**生地に自然に沿う短めのローズマリー小枝先端 2 本（細い木質茎＋対生・斜出する松葉状針葉）＋周囲に非対称に散らした 11 本のばらけ針葉（落ちたペア・長さ／曲がり変化・銀灰緑の中央葉脈ハイライト・密着コンタクト影）** として描画。
  - **`ROSEMARY_GLYPH_DIAMETER_RATIO = 0.34`**（34.0%・`OreganoScatter` と同階級、針葉 1 本あたり生地径比 ~4.8〜6.9% = 30cm ピザ上の実物 15〜21mm 針葉相当）を設定。
  - **`ROSEMARY_ROTATION_RANGE_DEGREES = 180` および `rosemaryPlacementRotation(x, y)`**（splitmix 系アバランチにより `(50, 28)` → `-86.90°`、`(30, 62)` → `+14.47°`、`(70, 62)` → `-136.85°` と全組 50° 以上分散）を接続。
  - **`bakeHeat` 4 段階連動（`raw` → `warming` → `roasted` → `charred`）** を実装。`bakeRoastResistant` 契約（緑色香草の識別性維持：`G > R` かつ `G > B`）を守りつつ、焼成により鮮やかな生松緑からオイル艶を帯びた深いオリーブ松緑＋繊細な先端の焼き色（`toast-tip`）へ変化。
- `src/components/placedVisuals/registry.ts` / `PizzaStage.tsx` / `PizzaVisualPieces.tsx`:
  - `rosemary` を `PLACED_VISUALS`・`DOUGH_SCALED_GLYPHS`・`--rosemary-rotation`・`bakeHeat` 受け渡し・`PizzaVisualPieces`（拡大見本・ミニ見本）へ配線し、全画面を 34.0%・同一回転角で一貫化。
- 非変更範囲：選択アイコン（トレイ・在庫・図鑑サムネイルの `rosemary-sprigs` SVG、`herbGlyphs.tsx`、`IngredientGlyph.tsx`、`ingredients.ts`）、`App.css`、`olive-oil` ソース層、スコア計算・セーブ形式（`teto-pizza-save-v1`）・レシピ定義。

## 収録ファイル

| ファイル | 内容 |
| --- | --- |
| `comparison-board-real-vs-game.png` | 実物写真 3 枚とゲーム Before（焼成後 6.6%・`0°` 直立 V 字スタンプ＆床影）／After（配置直後 `raw` 34%・焼成後 `roasted` 34%）の 2×3 比較ボード |
| `real-pizza-bianca-round.jpg` | 実物参考写真 1（円形オリーブオイル＆ローズマリー・CC BY 2.0） |
| `real-pizza-bianca-olive-rosemary-closeup.jpg` | 実物参考写真 2（オリーブオイル溜まり＆焼きローズマリー真俯瞰マクロ・CC BY-SA 4.0） |
| `real-pizza-bianca-baked-rosemary.jpg` | 実物参考写真 3（黄金焼き上がり＆ローストローズマリー・CC BY-SA 2.0） |
| `before-390x844-select.png` | Before 390×844 練習メニュー選択カード |
| `before-390x844-reference.png` | Before 390×844 拡大見本ポップオーバー（9.2% 極小 V 字アイコン） |
| `before-390x844-sauce.png` | Before 390×844 オリーブオイル塗布後 |
| `before-390x844-placed.png` | Before 390×844 具材配置後（8.1%・`0°` 同一 V 字スタンプ×3・浮遊床影） |
| `before-390x844-baked.png` | Before 390×844 焼成後・カット前（358px 生地上 **6.6%**・焼成変化なし） |
| `before-390x844-result.png` | Before 390×844 RESULT 画面（6 等分カット後、249.6px 生地上 7.1%） |
| `before-360x800-placed.png` | Before 360×800 具材配置後 |
| `before-360x800-result.png` | Before 360×800 RESULT 画面 |
| `after-390x844-reference.png` | After 390×844 拡大見本ポップオーバー（34.0%・平置き小枝＋針葉散布・3 方向分散） |
| `after-390x844-placed.png` | After 390×844 具材配置後（`raw` 34.0%・トレイ `rosemary-sprigs` 非変更） |
| `after-390x844-baked.png` | After 390×844 焼成後・カット前（358px 生地上 `roasted` 34.0%・オイル艶＆繊細先端焦げ） |
| `after-390x844-result.png` | After 390×844 RESULT 画面（6 等分カット後、249.6px 生地上 34.0%） |
| `after-360x800-placed.png` | After 360×800 具材配置後 |
| `after-360x800-result.png` | After 360×800 RESULT 画面 |

## 実測サイズ比・回転角（390×844）

| 食材・対象 | Before | After | 備考 |
| --- | ---: | ---: | --- |
| ローズマリー 1 配置 CSS 幅（配置 `290px`） | 8.1%（23.5px、`0°` V 字） | **34.0%**（98.6px、小枝 2＋針葉 11） | 針葉 1 本あたり ~4.8〜6.9%、浮遊床影なし |
| ローズマリー 1 配置 CSS 幅（焼成 `358px`） | **6.6%**（23.5px、変化なし） | **34.0%**（121.7px、`roasted`） | オイル艶＋深オリーブ松緑＋繊細な先端焦げ |
| ローズマリー 1 配置 CSS 幅（RESULT `249.6px`） | 7.1%（17.6px） | **34.1%**（85.0px、`roasted`） | 6 等分カット上も自然・はみ出し 0 |
| ローズマリー 1 配置 CSS 幅（拡大見本 `128px` / ミニ見本 `40px`） | 9.2%（11.8px） / 15.3%（6.1px） | **34.0%**（43.5px） / **34.0%**（13.6px） | 配置・焼成・RESULT と完全同期 |
| ローズマリー回転角 `(50, 28)` / `(30, 62)` / `(70, 62)` | `0°` / `0°` / `0°`（PizzaStage） | **`-86.90°` / `+14.47°` / `-136.85°`** | 最小角差 `50.0°`（PizzaStage・見本で完全一致） |

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
| --- | --- | ---: | ---: | --- |
| `teto-824-cycle22-bianca-hv-390x844.webm` (VP9 / yuv420p, 25fps ※環境同梱 ffmpeg が VP9/WebM 専用ビルドのため WebM 形式で保存) | 390×844 | 49.88s | 3,570,947 bytes | PASS |

Download: セッション内直接提出（リポジトリ非コミット、`TETO_HUMAN-VERIFICATION-POLICY.md` §6 準拠）

Video Verification: PASS

この動画で確認できる内容：
- ピザ図鑑 → 練習メニューからピッツァ・ビアンカを起動し、拡大見本ポップオーバーおよび右上ミニ見本で、平置きローズマリー小枝＋針葉散布（34.0%）が 3 箇所それぞれ異なる自然な角度（`-86.9°` / `+14.5°` / `-136.9°`）で表示されること
- 円形生地伸ばし → オリーブオイル塗布 → ローズマリー 3 配置の一連の工程で、トレイの選択アイコン（`rosemary-sprigs`）が変わらず、配置直後に浮遊床影のない生松緑のローズマリー小枝・針葉が自然に乗ること
- 焼成（ジャスト中央 60 付近）でオリーブオイル生地の黄金変化と連動しながらローズマリーが `raw` → `warming` → `roasted`（オイル艶・深いオリーブ松緑・繊細な先端焦げ）へリアルタイム変化し、6 等分カット → RESULT まで破綻なく表示されること
