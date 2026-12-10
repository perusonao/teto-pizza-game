# Issue #824 Cycle 24 — ペストカプレーゼピザ (`pesto-caprese`) 検証・修正スクリーンショット

- 対象ベース: `main` `3901e7e`（推奨担当: Antigravity / Gemini）
- 撮影環境: Linux Chromium（Playwright）、`390×844`（主 viewport）および `360×800`
- レシピ構成（`src/data/recipes.ts` / `PESTO_CAPRESE_REFERENCE`）:
  - 生地: 円形（Dough Shaping 2.0 全面伸ばし）
  - ソース: ジェノベーゼソース全面塗布（`pesto` ×1）
  - チーズ: モッツァレラ ×2 `(50, 24)`, `(73, 36)`
  - 具材: トマト（フレッシュトマト）×3 `(76, 63)`, `(58, 79)`, `(38, 79)`・バジル ×2 `(22, 63)`, `(25, 36)`
  - 焼成: ジャスト中央（`bakeTarget: 40–80` → `60`）→ 3 本 6 等分カット → RESULT

## 実物参考写真

| ファイル | 被写体 | 出典・ライセンス |
| --- | --- | --- |
| `docs/reports/topping-visuals-2/real-refs/pesto-caprese-pizza.jpg` | 真上視点の丸型カプレーゼ風ペストピザ。緑のペストベースに大判の厚切りフレッシュトマト（半月切り・輪切り）、白モッツァレラ、バジルを配した全体比・色・バランス・トマト断面表現の主参照 | [To Taste — Caprese Pizza Recipe with Tomato, Pesto](https://totaste.com/recipe/caprese-pizza/)（画像: `https://totaste.com/wp-content/uploads/2021/03/caprese-pizza.jpeg`） / License: internal verification reference only（1080×720 JPEG） |

## 3 観点比較・材料ごとの判定（実物参考写真 vs 現行ビルド Before）

| 材料 | 1. 食材の大きさ・色・形 | 2. 全体のバランス | 3. 本物への近さ | 判定 |
| --- | --- | --- | --- | --- |
| **`fresh-tomato`（フレッシュトマト ×3）** | Before は `placedVisuals` 未登録で選択アイコン `TomatoSlice`（`32×32` 固定 px）を流用。配置 **11.10%**（32.2px）・焼成 **8.99%**（32.2px）・RESULT **9.67%**（24.1px、360×800 で 10.97%）・見本 **12.6〜13.8%** と極小かつ画面ごとに不統一。鮮やかな黄橙色（`#f6c24a`）の 5 室くさび＋淡ピンク星形コアが柑橘／おもちゃの輪切りに見え、3 配置すべて `0°` 同一スタンプ＆ `bakeHeat` 非連動で焼成後はくすんだサーモン色の小点に褪せていた | モッツァレラ（焼成 28.35%）やバジル（26.0〜29.5%）に対してトマトだけが 1/3 未満の 9.0〜9.7% の小粒に留まり、ペスト全面上でカプレーゼの主役である赤の量感・華やかさが大きく不足 | 実物写真のフレッシュトマトは大判の厚切りスライス（半月〜輪切り）で、深い真紅の果皮・ジューシーな赤の果肉・濃ルビー色の半透明ゼリー種室と淡黄の種・濡れた果汁の光沢を持つ。現行の小粒オレンジ円盤とは大きく乖離 | **実問題あり → `placedVisuals` で刷新** |
| **`pesto`（ジェノベーゼソース ×1）** | `SauceHeatmapCanvas` のバジルグリーン全面塗布と焼成時の自然なトーン変化 | 白モッツァレラ・赤トマト・緑バジルを支えるベースとして破綻なし | 実物ペストベースの質感・色味として妥当（Cycle 15 `genovese` 判定と整合） | **問題なし（非変更）** |
| **`mozzarella`（モッツァレラ ×2）** | `PizzaStage` は `CheesePoolCanvas` の生白玉（24.14%）→ 焼成有機メルト＋焼き斑（28.35%）で実物に近い（※見本楕円のみ PR-R1 別 Gate） | 2 配置の溶け広がりと焼き斑・6 カット対応とも良好 | 実物カプレーゼの白モッツァレラ表現として妥当 | **問題なし（非変更）** |
| **`basil`（バジル ×2）** | 既承認 `BasilLeafPair`（配置 28.5〜29.5% / RESULT 26.04%、`bakeRoastResistant: true`）で葉脈付きバジル 2 枚ペアがペスト上でも鮮明に識別可能 | トマトを 29.0% に引き上げることで白・赤・緑の三色バランスが好調和 | 実物カプレーゼのバジルアクセントとして妥当 | **問題なし（非変更）** |

## 修正内容（`placedVisuals` 経由）

- **`src/components/placedVisuals/freshTomatoSlicesData.ts` / `FreshTomatoSlices.tsx`**（新規）:
  - 配置専用の Style Lock V2 SVG（`64×64` viewBox、`width="1em" height="1em"`、`id`/`defs`/gradient なし、`aria-hidden="true"`、`className="ingredient-glyph ingredient-glyph--fresh-tomato-slices"`、`data-fresh-tomato-placed="true"`、`data-fresh-tomato-bake-state`）。
  - 既存の生成 E2E（`b18.spec.ts`・`b19.spec.ts`・`expansion1-pesto-gamberi.spec.ts`）との互換を保つため `data-ingredient-visual="tomato-slice"` を維持（Cycle 20 `SausagePlaced` と同一方針）。
  - **2 片重ねの大判スライス構成**: 大玉〜中玉トマトの厚切り **不整形 4 室輪切り（`roundPrimary`）** と、下側に自然に覗く **3 室半月切り（`halfMoonCompanion`）** を 1 配置に組み合わせ（3 配置で計 6 片）、黄橙色の柑橘風チャンバーを廃して **深い真紅の果皮縁・ジューシーな赤果肉・濃ルビー色の半透明ゼリー種室（計 7 室）・柔らかなローズ色の中心胎座と隔壁・淡黄の種（計 17 粒）・濡れた果汁のスペキュラ光沢・密着コンタクト影** を描画。チェリートマト半割り（`CherryTomatoHalves`・24% 枠・1 片 ~9%・2 室）と大きさ・断面構造の両面で明確に差別化。
  - **生地径比 29.0%（`FRESH_TOMATO_GLYPH_DIAMETER_RATIO = 0.29`）**: 視覚的な 2 片クラスタ幅 ~23%、1 片径 ~16〜17%（30cm ピザで約 5cm の厚切りトマト相当）。モッツァレラ（28.4%）・バジル（26.0〜29.5%）と釣り合う主役サイズへ拡大。
  - **±180° 決定論的回転分散（`freshTomatoPlacementRotation`）**: `pesto-caprese` の 3 配置 `(76, 63)` → **`+125.22°`**、`(58, 79)` → **`-99.19°`**、`(38, 79)` → **`+29.33°`**（最小角差 **`95.9°`**）へ広く分散し、配置・焼成・RESULT・見本を完全同期。
  - **`bakeHeat` 4 段階連動（`raw` → `warming` → `roasted` → `charred`）**: 焼成時にわずかに収縮（`heatShrink: 1.0 → 0.945`）、果肉と種室が濃密なルビー赤へ深まり、果汁ハロー（`juice-halo`）・艶の増加（`glossOpacity: 0.68 → 0.90`）・皮のしわ（`skin-wrinkle`）・繊細な焼き縁（`roast-edge`）が現れる。
- **`src/components/placedVisuals/registry.ts` / `PizzaStage.tsx` / `PizzaVisualPieces.tsx`**:
  - `"fresh-tomato"` を `placedVisuals` レジストリ・`DOUGH_SCALED_GLYPHS`・`bakeHeat` 受け渡し・回転分散へ配線。
- 非変更範囲：選択アイコン（トレイ・ドラッグ・在庫・ショップ・図鑑カード `PizzaThumbnail` の `32×32` `TomatoSlice`、`ingredients.ts`、`IngredientGlyph.tsx`、`App.css`）、`pesto`・`mozzarella`・`basil`、スコア計算・セーブ形式（`teto-pizza-save-v1`）・レシピ定義。

## 収録ファイル

| ファイル | 内容 |
| --- | --- |
| `comparison-board-real-vs-game.png` | 実物写真（全景＆トマト近接）とゲーム Before／After（配置・焼成・RESULT 6 等分カット）の 2×4 並列比較ボード |
| `before-390x844-select.png` | Before 390×844 練習メニュー選択カード（`PizzaThumbnail` は `surface="selection"` 非変更確認用） |
| `before-390x844-reference.png` | Before 390×844 拡大見本ポップオーバー（小粒 12.6〜13.8% の黄橙色トマトアイコン） |
| `before-390x844-sauce.png` | Before 390×844 ジェノベーゼソース塗布後 |
| `before-390x844-placed.png` | Before 390×844 具材配置後（トマト 11.10%・0° 同一スタンプ） |
| `before-390x844-baked.png` | Before 390×844 焼成後・カット前（358px 生地上、トマト 8.99%・焼成変化なし） |
| `before-390x844-result.png` | Before 390×844 RESULT 画面（6 等分カット後、トマト 9.67%・褪色した小点） |
| `before-360x800-placed.png` | Before 360×800 具材配置後 |
| `before-360x800-result.png` | Before 360×800 RESULT 画面 |
| `after-390x844-reference.png` | After 390×844 拡大見本ポップオーバー（29.0% 大判輪切り＋半月切り 2 片＆180° 回転分散同期） |
| `after-390x844-placed.png` | After 390×844 具材配置後（`raw` 状態 29.0%・トレイの `32×32` 選択アイコン非変更） |
| `after-390x844-baked.png` | After 390×844 焼成後・カット前（`roasted` 状態 29.0%・濃ルビー艶＋皮のしわ＋焼き縁） |
| `after-390x844-result.png` | After 390×844 RESULT 画面（6 等分カット後も 29.0% 維持・カット欠けなし・overflow 0px） |
| `after-360x800-placed.png` | After 360×800 具材配置後（29.04%） |
| `after-360x800-result.png` | After 360×800 RESULT 画面（29.00%・overflow 0px） |

## 実測サイズ比・回転角（390×844 / 360×800）

| 食材・対象 | Before | After | 備考 |
| --- | ---: | ---: | --- |
| フレッシュトマト 枠幅比（390×844 配置 290px / 焼成 358px / RESULT 249.6px） | 11.10% / 8.99% / 9.67%（32.2px / 32.2px / 24.1px） | **29.00% / 29.00% / 29.05%**（84.1px / 103.8px / 72.5px） | 輪切り＋半月切り 2 片（1 片 ~16–17%）、全画面で比率完全統一 |
| フレッシュトマト 枠幅比（360×800 配置 273.6px / 焼成 328px / RESULT 220px） | 11.76% / 9.81% / 10.97% | **29.04% / 29.00% / 29.00%**（79.5px / 95.1px / 63.8px） | 360×800 でも 0px overflow・比率統一 |
| フレッシュトマト回転角 `(76, 63)` / `(58, 79)` / `(38, 79)` | `0°` / `0°` / `0°`（同一スタンプ） | **`+125.22°` / `-99.19°` / `+29.33°`**（最小角差 `95.9°`） | PizzaStage・拡大見本・ミニ見本で完全同期 |
| モッツァレラ・バジル・ペスト（非変更） | 24.1%→28.4% / 26.0〜29.5% / 全面塗布 | 非変更 | 既存品質・テスト契約を維持 |

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
| --- | --- | ---: | ---: | --- |
| `teto-824-cycle24-pesto-caprese-hv-390x844.mp4` (`h264` / `yuv420p`, `25fps`, `+faststart`) | 390×844 | 49.36s | 783,869 bytes | PASS |

Download: セッション内直接提出（リポジトリ非コミット、`TETO_HUMAN-VERIFICATION-POLICY.md` §6 準拠）

Video Verification: PASS
