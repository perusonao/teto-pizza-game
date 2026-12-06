# Issue #824 Cycle 17 — ミートラヴァーズ (`meat-lovers`) 検証・修正スクリーンショット

- 対象ベース: `main` `26f974d`（サイクル16 マージ後）
- 撮影環境: Linux Chromium（Playwright）、`390×844`（主 viewport）および `360×800`
- レシピ構成（`src/data/recipes.ts` / `MEAT_LOVERS_REFERENCE`）:
  - 生地: 円形（Dough Shaping 2.0 全面伸ばし）
  - ソース: トマトソース全面塗布（`tomato-sauce` ×1）
  - チーズ: モッツァレラ ×2 `(50, 24)`, `(73, 36)`
  - 具材: ベーコン ×2 `(76, 63)`, `(58, 79)` / ハム ×1 `(38, 79)` / ペパロニ ×1 `(22, 63)` / ソーセージ ×2 `(25, 36)`, `(50, 52)`
  - 焼成: ジャスト中央（`bakeTarget: 50–90` → `70`）→ 3 本 6 等分カット → RESULT

## 監査台帳（Fresh Audit）の初期評価

`docs/reports/TETO_TOPPING-VISUALS-2_Fresh-Audit.md`（§5.1〜5.3）におけるミートラヴァーズ構成 6 食材の初期評価と最新 `main` での先行対応状況：

| 食材 | 台帳評価 | 最新 `main`（`26f974d`）での先行対応 |
| --- | --- | --- |
| `tomato-sauce`（トマトソース ×1） | 問題なし | — |
| `mozzarella`（モッツァレラ ×2） | 要観察（見本楕円のみ PR-R1 別 Gate、調理画面は問題なし） | `CheesePoolCanvas` 適用済み |
| `pepperoni`（ペパロニ ×1） | 実問題（P1） | Cycle 7 で `PepperoniSlices` 実装済み（生地比 27.5%・`bakeHeat` 連動） |
| `sausage`（ソーセージ ×2） | 問題なし | Cycle 10 で `SausagePlaced` 実装済み（生地比 24.0%） |
| `ham`（ハム ×1） | 実問題（P1） | Cycle 11/12 で `HamSlices` 実装済み（生地比 28.0%・`bakeHeat` 連動） |
| **`bacon`（ベーコン ×2）** | 要観察（P1・`iconVisual` と乖離） | Cycle 4（PR #1009）で `BaconStrips` 追加済みだが、**`DOUGH_SCALED_GLYPHS` 未登録・`PizzaVisualPieces` 未同期・`bakeHeat` 未連動のまま** |

## 実物参考写真（Wikimedia Commons）

| ファイル | 被写体 | 出典・ライセンス |
| --- | --- | --- |
| `real-meat-lovers-classic.jpg` | ハム・ソーセージ・ベーコン・ペパロニ・溶けモッツァレラが載った丸型ミートラヴァーズピザ全景。4 種肉具材の量感・コントラスト比の主参照 | [Wikimedia Commons — File:Sammy's Pizza Falher Alberta Meat Lovers Pizza (10354092396).jpg](https://commons.wikimedia.org/wiki/File:Sammy%27s_Pizza_Falher_Alberta_Meat_Lovers_Pizza_(10354092396).jpg) / Author: Elsie Hui / [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)（960×640） |
| `real-bacon-pepperoni-baked.jpg` | 窯焼きピザ上でカップ状に焼けたペパロニの隣に並ぶカールしたローストベーコン片。ペパロニとベーコンの実物サイズ比・反り・焼き色の直接比較参照 | [Wikimedia Commons — File:Bacon and pepperoni pizza (8442667614).jpg](https://commons.wikimedia.org/wiki/File:Bacon_and_pepperoni_pizza_%288442667614%29.jpg) / Author: Devika / [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)（960×720） |
| `real-bacon-strips-closeup.jpg` | 焼成後のベーコンストリップ近接写真。深い赤身（マホガニー系）と透き通る黄金〜クリーム色の脂身帯・カリッと焼けた縁の質感参照 | [Wikimedia Commons — File:The bacon pizza (8882501187).jpg](https://commons.wikimedia.org/wiki/File:The_bacon_pizza_%288882501187%29.jpg) / Author: Carlos Gracia / [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)（960×638） |

## 3 観点比較・材料ごとの判定（実物参考写真 vs 現行ビルド Before）

| 材料 | 1. 食材の大きさ・色・形 | 2. 全体のバランス | 3. 本物への近さ | 判定 |
| --- | --- | --- | --- | --- |
| **`bacon`（ベーコン ×2）** | Before は Cycle 4 実装の `BaconStrips` だが生地比スケーリング未対応で、配置 32.2px（11.1%）・焼成 32.2px（**9.0%**）・RESULT 24.1px（9.7%）・拡大見本 16.1px（12.6%）と極小。さらに `bakeHeat` 未連動のため焼成後も生の赤ピンクのまま固定 | ハム（28.0%）・ペパロニ（27.5%）・ソーセージ（24.0%）と並ぶミートラヴァーズ上でベーコンだけ **1/3 以下の極小サイズ** になり、2 配置とも同一方向を向いてスタンプ感が出て全体の肉バランスが破綻 | 実物のカリッと反ったローストベーコン（ペパロニと並び立つボリューム・深い燻製赤身・黄金色の脂艶・焦げ縁）と大きさ・焼成変化の双方で明確に乖離 | **実問題あり → `placedVisuals` で修正** |
| **`ham`（ハム ×1）** | Cycle 11/12 刷新済み `HamSlices`（28.0%・`raw`→`roasted`）。3 片の薄切りロゼハム＋淡い脂縁＋焼き縁が鮮明 | 1 配置 3 片がまとまり過ぎず、ベーコン・ペパロニ・ソーセージと色形で明確に区別可能 | 薄切り加熱ハムとして実物と方向性が合致 | **問題なし（非変更）** |
| **`pepperoni`（ペパロニ ×1）** | Cycle 7 刷新済み `PepperoniSlices`（27.5%・`raw`→`cupped`）。パプリカ赤・脂粒・反り縁・油艶が良好 | 1 配置 2 枚が十分な存在感を持ち、他肉具材と好バランス | カップ＆チャー焼成ペパロニとして実物に近い | **問題なし（非変更）** |
| **`sausage`（ソーセージ ×2）** | Cycle 10 刷新済み `SausagePlaced`（24.0%）。粗挽き脂粒入り茶褐色スライス 2 枚組 | 2 配置（計 4 枚）がピザ中央〜左上を引き締め、ペパロニ・ハム・ベーコンと明瞭に区別可能 | 窯焼きソーセージスライスとして妥当 | **問題なし（非変更）** |
| **`mozzarella`（モッツァレラ ×2）** | 配置時の白玉から焼成後は `CheesePoolCanvas` で有機メルト＋焼き目スポットを描画 | 肉 4 種の合間を埋める白ベースとして良好（※見本楕円は PR-R1 別 Gate） | 溶け感・焼き目とも実物に近い | **問題なし（非変更）** |
| **`tomato-sauce`（トマトソース ×1）** | 鮮やかな赤の全面塗布と焼成時の自然なトーン変化 | 肉 4 種・モッツァレラを引き立てるベースとして破綻なし | 実物トマトソースベースとして妥当 | **問題なし（非変更）** |

## 修正内容（`placedVisuals` レジストリ経由）

- `src/components/placedVisuals/baconStripsData.ts` / `BaconStrips.tsx` を強化し、`placedVisuals/registry.ts` から `bacon` へ `bakeHeat` を受け渡すよう配線。
- **実物比サイズ統一（27.0%）と回転分散（±180°）**：
  - `BACON_GLYPH_DIAMETER_RATIO = 0.27`・`BACON_ROTATION_RANGE_DEGREES = 180` を定義し、`PizzaStage.tsx`（`DOUGH_SCALED_GLYPHS`・`--bacon-rotation`・`bakeHeat` 受け渡し）および `PizzaVisualPieces.tsx`（見本サムネイル・拡大見本サイズ＆回転同期）へ接続。
  - 配置直後・焼成後・RESULT・拡大見本・ミニ見本のすべてで生地径比 **27.0%** に統一（1 片あたり長さ約 **17〜18.5%** = 30cm ピザに約 5.1〜5.5cm の短冊ベーコン相当、2 配置で計 4 片）。ハム（28.0%）・ペパロニ（27.5%）・ソーセージ（24.0%）と釣り合うミートラヴァーズの迫力を実現。
- **`bakeHeat` 4 段階連動（`raw` → `warming` → `roasted` → `charred`）と質感強化**：
  - 拡大描画（78〜97px）に耐えるよう輪郭線幅を `2.3` → `1.45` へ精緻化し、接地影（`contact-shadow`）と赤身の筋繊維（`muscle-grain`）を追加。
  - 焼成時（`roasted`・ジャスト焼成）は赤身が燻製マホガニー系（`#9d2d2e` / `#882426`）へ深まり、脂身が透き通る黄金クリーム色（`#f0d0a0`）＋脂の照り（`rendered-gloss`）へ変化し、波打つ外縁と切断面へカリッとした焦げ縁（`roast-edge`）とわずかな焼き縮み（`heatShrink: 0.955`）が入る表現を実装。
- すでに見直し済みの `pepperoni`・`sausage`・`ham`、選択アイコン（トレイ `bacon-rashers` SVG、`ingredients.ts`、`IngredientGlyph`、`PizzaThumbnail`）、スコア計算・セーブ形式・レシピ定義は非変更。

## 収録ファイル

| ファイル | 内容 |
| --- | --- |
| `comparison-board-real-vs-game.png` | 実物写真 3 枚とゲーム Before（焼成後・ベーコン 9.0% 固定）／After（配置直後 `raw` 27.0%・焼成後 `roasted` 27.0%）の 2×3 比較ボード |
| `real-meat-lovers-classic.jpg` | 実物参考写真 1（ミートラヴァーズピザ全景・CC BY 2.0） |
| `real-bacon-pepperoni-baked.jpg` | 実物参考写真 2（焼成ベーコン＆ペパロニ比較・CC BY-SA 2.0） |
| `real-bacon-strips-closeup.jpg` | 実物参考写真 3（焼成ベーコンストリップ近接・CC BY 2.0） |
| `before-390x844-reference.png` | Before 390×844 拡大見本ポップオーバー（ベーコン 12.6% で極小） |
| `before-390x844-placed.png` | Before 390×844 具材配置後（ベーコン 11.1%） |
| `before-390x844-baked.png` | Before 390×844 焼成後・カット前（358px 生地上、ベーコン 9.0%・焼成変化なし） |
| `before-390x844-result.png` | Before 390×844 RESULT 画面（6 等分カット後、249.6px 生地上、ベーコン 9.7%） |
| `before-360x800-placed.png` | Before 360×800 具材配置後 |
| `before-360x800-result.png` | Before 360×800 RESULT 画面 |
| `after-390x844-reference.png` | After 390×844 拡大見本ポップオーバー（`bacon-strips` 27.0% 同期） |
| `after-390x844-placed.png` | After 390×844 具材配置後（生ベーコン `raw` 27.0%、トレイは `bacon-rashers` 維持） |
| `after-390x844-baked.png` | After 390×844 焼成後・カット前（`roasted` 27.0%：燻製赤身＋黄金脂艶＋焦げ縁） |
| `after-390x844-result.png` | After 390×844 RESULT 画面（6 等分カット後、249.6px 生地上、カット欠けなし） |
| `after-360x800-placed.png` | After 360×800 具材配置後 |
| `after-360x800-result.png` | After 360×800 RESULT 画面 |

## 実測サイズ比（390×844）

| 食材・対象 | Before | After | 比較の目安 |
| --- | ---: | ---: | --- |
| ベーコン 1 配置の枠（生地比） | 32.2px / 11.1%（焼成 9.0%、RESULT 24.1px・9.7%、見本 12.6%） | **78.3px / 27.0%**（焼成 96.7px / 27.0%、RESULT 67.5px / 27.0%、見本 27.0%） | 短冊 2 片組・1 片 約 **17〜18.5%**（30cm ピザに約 5.1〜5.5cm の短冊ベーコン相当、2 配置で計 4 片） |
| ハム 1 配置の枠（非変更） | 81.2px / 28.0%（全画面 28.0%） | 81.2px / 28.0%（非変更） | 3 片組（1 片 約 9.5〜12.2%） |
| ペパロニ 1 配置の枠（非変更） | 79.8px / 27.5%（全画面 27.5%） | 79.8px / 27.5%（非変更） | 2 枚組（1 枚 約 13.5〜15.0%） |
| ソーセージ 1 配置の枠（非変更） | 69.6px / 24.0%（全画面 24.0%） | 69.6px / 24.0%（非変更） | 2 枚組（1 枚 約 11%） |

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
| --- | --- | ---: | ---: | --- |
| `teto-824-cycle17-meat-lovers-hv-390x844.webm` (VP9 / yuv420p, 25fps ※環境同梱 ffmpeg が VP9/WebM 専用ビルドのため WebM 形式で保存) | 390×844 | 33.96s | 3,013,934 bytes | PASS |

Download: セッション内直接提出（リポジトリ非コミット、`TETO_HUMAN-VERIFICATION-POLICY.md` §6 準拠）

Video Verification: PASS

この動画で確認できる内容：
- ピザ図鑑 → 練習メニューからミートラヴァーズを起動し、拡大見本ポップオーバーでベーコン（27.0%）がハム（28.0%）・ペパロニ（27.5%）・ソーセージ（24.0%）と釣り合う比率で表示されること
- トレイのベーコン選択アイコン（`bacon-rashers`）が変わらないこと、配置直後に 27.0% の生ベーコン（`raw`）が自然な角度分散で載ること
- 焼成（ジャスト中央 70）でベーコンが燻製マホガニー赤身＋黄金脂艶＋カリッと焦げ縁（`roasted`）へ変化し、6 等分カット後も欠けなく RESULT まで表示されること
