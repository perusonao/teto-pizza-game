# Issue #824 Cycle 19 — オージーピザ (`aussie`) 検証・修正スクリーンショット

- 対象ベース: `main` `98fcbae`（サイクル18 マージ後）
- 担当モデル: Gemini
- 撮影環境: Linux Chromium（Playwright）、`390×844`（主 viewport）および `360×800`
- レシピ構成（`src/data/recipes.ts` / `AUSSIE_REFERENCE`）:
  - 生地: 円形（Dough Shaping 2.0 全面伸ばし）
  - ソース: なし（NO_SAUCE、`recipeSauceProfiles.aussie = null`）
  - チーズ: モッツァレラ ×2 `(50, 24)`, `(73, 36)`
  - 具材: ベーコン ×2 `(76, 63)`, `(58, 79)` / たまご ×1 `(38, 79)` / たまねぎ ×2 `(22, 63)`, `(25, 36)`
  - 焼成: ジャスト中央（`bakeTarget: 40–80` → `60`）→ カットなし → RESULT

## 監査台帳（Fresh Audit）の初期評価

`docs/reports/TETO_TOPPING-VISUALS-2_Fresh-Audit.md`（§3, §4, §5.2〜5.3）におけるオージーピザ構成 4 食材の初期評価と最新 `main` での先行対応状況：

| 食材 | 台帳評価 | 最新 `main`（`98fcbae`）での先行対応 |
| --- | --- | --- |
| `mozzarella`（モッツァレラ ×2） | 要観察（見本楕円のみ PR-R1 別 Gate、調理画面は問題なし） | `CheesePoolCanvas` 適用済み |
| `bacon`（ベーコン ×2） | 要観察（P1・`iconVisual` と乖離） | Cycle 17（PR #1057）で `BaconStrips` 27.0%＋`bakeHeat` 4 段階連動＋見本同期済み |
| `onion`（たまねぎ ×2） | 実問題（P1・丸玉絵文字） | Cycle 9 で `OnionSlices` 34.0%＋`fresh→softened→toasted` 焼成連動＋見本同期済み（Cycle 14 / 18 でも PASS） |
| **`egg`（たまご ×1）** | **実問題（P0・殻付き卵）** | PR-P0-Egg（#999 / #1007 / egg-bake）で `PizzaStage` 上は `EggSunnySideUp` 34.0%・4 段階焼成化済み。ただし **Cycle 18（#1055）の見本同期が `usesBoiledEggSlices(recipeId)`（ポルトゲーザ専用）のみに限定されており、`EggSunnySideUp` 自体も `--egg-glyph-width` 未対応のまま**だった |

## 実物参考写真（Wikimedia Commons）

| ファイル | 被写体 | 出典・ライセンス |
| --- | --- | --- |
| `real-aussie-pizza-classic.jpg` | オーストラリア流オージーピザ全景（ベーコン・溶けチーズ・スライス玉ねぎ・焼き卵）。全体構成と量感バランスの主参照 | [Wikimedia Commons — File:Aussie pizza.jpg](https://commons.wikimedia.org/wiki/File:Aussie_pizza.jpg) / Author: Finbar.concaig / [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)（960×1280） |
| `real-aussie-pizza-closeup.jpg` | オージーピザ近接（カリッと焼けたベーコン・溶けモッツァレラ・焼き目の付いたスライス玉ねぎ・焼き卵）。焼き色・質感の参照 | [Wikimedia Commons — File:Aussie pizza 2 (cropped).jpg](https://commons.wikimedia.org/wiki/File:Aussie_pizza_2_%28cropped%29.jpg) / Author: Finbar.concaig / [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)（960×684） |
| `real-egg-bacon-cheese-base.jpg` | ソースなし（チーズベース）のベーコン＆目玉焼きピザ真俯瞰。目玉焼き（白身＋鮮やかな黄身）とベーコンの比率・ソースなし生地上のコントラスト参照 | [Wikimedia Commons — File:DelishPlan - Breakfast Pizza (28906720516).jpg](https://commons.wikimedia.org/wiki/File:DelishPlan_-_Breakfast_Pizza_%2828906720516%29.jpg) / Author: Sharon Chen / [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)（960×1446） |

## 3 観点比較・材料ごとの判定（実物参考写真 vs 現行ビルド Before）

| 材料 | 1. 食材の大きさ・色・形 | 2. 全体のバランス | 3. 本物への近さ | 判定 |
| --- | --- | --- | --- | --- |
| **`egg`（たまご ×1）** | `PizzaStage`（配置・焼成・RESULT）は `EggSunnySideUp` 34.0%（生白身→不透明白身＋鮮黄黄身＋艶）で実物目玉焼きに近い。一方、**調理中の拡大見本・ミニ見本のみ 17.1px（12.2%）の極小表示**で配置時の約 1/3 しかなく、白身と黄身の判別性が著しく低下 | 拡大見本でたまねぎ（34.0%）やベーコン（27.0%）と並んだ際に、主役のたまごだけがモッツァレラの楕円より小さい粒に縮み、配置画面との印象が大きく乖離 | 実物のオージーピザはポルトゲーザ（ゆで卵輪切り）と異なり**割り入れ目玉焼き**が定番。`PizzaStage` の目玉焼き表現は本物に近く、見本側の極小化のみが実問題 | **実問題あり → `EggSunnySideUp` と見本同期を修正** |
| **`bacon`（ベーコン ×2）** | Cycle 17 刷新済み `BaconStrips`（全画面 27.0%・`raw`→`roasted`）。燻製赤身・黄金脂艶・焦げ縁が鮮明 | 2 配置（計 4 片）がソースなし生地上で適度な角度分散と存在感を持つ | 実物オージーピザのカリッと焼けたベーコン片に近い | **問題なし（非変更）** |
| **`onion`（たまねぎ ×2）** | Cycle 9 刷新済み `OnionSlices`（全画面 34.0%・`fresh`→`toasted`）。白〜飴色半透明の 3 片弧＋茶色い焼き縁 | ソースなしの黄金生地上でも輪郭と焼き縁により 6 片すべてが明瞭に読め、ベーコン・たまごと好バランス | 実物の薄切りロースト玉ねぎの方向と合致 | **問題なし（非変更）** |
| **`mozzarella`（モッツァレラ ×2）** | 配置時の白玉から焼成後は `CheesePoolCanvas` で有機メルト＋焼き目スポットを描画 | ソースなし生地上でたまご白身（青み白）と温クリーム色で区別可能（※見本楕円は PR-R1 別 Gate） | 溶けモッツァレラとして妥当 | **問題なし（非変更）** |

## 修正内容（`placedVisuals` 経由）

- `src/components/placedVisuals/EggSunnySideUp.tsx`：
  - `<svg>` に `style={{ width: "var(--egg-glyph-width, 1em)", height: "auto" }}` を追加（`BoiledEggSlices.tsx` / `BaconStrips.tsx` / `OnionSlices.tsx` と同一の CSS 変数スケーリング規約。`width="1em" height="1em"` 属性・64×64 viewBox・`id`/`defs`/gradient なし・`aria-hidden="true"` は維持）。
- `src/components/PizzaVisualPieces.tsx`：
  - `usesBoiledEggSlices(recipeId)`（ポルトゲーザ）だけでなく、目玉焼きを使う全レシピ（`aussie`・`bismarck`・`breakfast-pizza` 等）でも `EGG_GLYPH_DIAMETER_RATIO`（**34.0%**）と `--egg-glyph-width: 100%` を適用し、ミニ見本・拡大見本と配置後・焼成後・RESULT のサイズ比を一貫化。
- 非変更範囲：問題なし判定の `bacon` / `onion` / `mozzarella`、`EggSunnySideUp` の `PizzaStage` 上の形状・配色・焼成 4 段階、選択アイコン（トレイ `🥚`・`🧅`・`bacon-rashers`、`ingredients.ts`、`IngredientGlyph`、`PizzaThumbnail`）、スコア計算・セーブ形式（`teto-pizza-save-v1`）・レシピ定義。

## 収録ファイル

| ファイル | 内容 |
| --- | --- |
| `comparison-board-real-vs-game.png` | 実物写真 3 枚とゲーム Before（拡大見本・たまご 12.2%）／After（拡大見本・たまご 34.0% 同期・焼成後）の 2×3 比較ボード |
| `real-aussie-pizza-classic.jpg` | 実物参考写真 1（オージーピザ全景・CC BY-SA 4.0） |
| `real-aussie-pizza-closeup.jpg` | 実物参考写真 2（オージーピザ近接・CC BY-SA 4.0） |
| `real-egg-bacon-cheese-base.jpg` | 実物参考写真 3（ソースなしチーズベース目玉焼き＆ベーコン真俯瞰・CC BY 2.0） |
| `before-390x844-reference.png` | Before 390×844 拡大見本ポップオーバー（たまご 12.2% で極小） |
| `before-390x844-placed.png` | Before 390×844 具材配置後（右上のミニ見本でもたまごが極小） |
| `before-390x844-baked.png` | Before 390×844 焼成後（358px 生地上、ジャスト中央 60） |
| `before-390x844-result.png` | Before 390×844 RESULT 画面（249.6px 生地上） |
| `before-360x800-placed.png` | Before 360×800 具材配置後 |
| `before-360x800-result.png` | Before 360×800 RESULT 画面 |
| `after-390x844-reference.png` | After 390×844 拡大見本ポップオーバー（`egg-sunny-side-up` 34.0% 同期） |
| `after-390x844-placed.png` | After 390×844 具材配置後（右上のミニ見本も 34.0% 同期、トレイ選択アイコンは非変更） |
| `after-390x844-baked.png` | After 390×844 焼成後（`egg: cooked` 34.0% / `bacon: roasted` 27.0% / `onion: toasted` 34.0%） |
| `after-390x844-result.png` | After 390×844 RESULT 画面（249.6px 生地上） |
| `after-360x800-placed.png` | After 360×800 具材配置後 |
| `after-360x800-result.png` | After 360×800 RESULT 画面 |

## 実測サイズ比（390×844）

| 食材・対象 | Before | After | 備考 |
| --- | ---: | ---: | --- |
| たまご 1 配置（拡大見本 `140px` 生地比） | 17.1px / **12.2%** | **46.3px / 33.1%**（枠指定 `34.0%`） | ミニ見本（`ReferenceThumbnail`）も 34.0% 同期 |
| たまご 1 配置（配置直後・焼成後・RESULT） | 34.0%（98.6px / 121.7px / 85.0px） | 34.0%（98.6px / 121.7px / 85.0px・維持） | `raw`（白身幅 ~29%）→ `cooked`（白身幅 ~42%） |
| ベーコン 1 配置（非変更） | 27.0%（全画面統一、`raw`→`roasted`） | 27.0%（非変更） | Cycle 17 実装を維持 |
| たまねぎ 1 配置（非変更） | 34.0%（全画面統一、`fresh`→`toasted`） | 34.0%（非変更） | Cycle 9 実装を維持 |

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
| --- | --- | ---: | ---: | --- |
| `teto-824-cycle19-aussie-hv-390x844.webm` (VP9 / yuv420p, 25fps ※環境同梱 ffmpeg が VP9/WebM 専用ビルドのため WebM 形式で保存) | 390×844 | 36.48s | 2,702,996 bytes | PASS |

Download: セッション内直接提出（リポジトリ非コミット、`TETO_HUMAN-VERIFICATION-POLICY.md` §6 準拠）

Video Verification: PASS

この動画で確認できる内容：
- ピザ図鑑 → 練習メニューからオージーピザを起動し、拡大見本ポップオーバーおよび右上ミニ見本でたまご（34.0%）がベーコン（27.0%）・たまねぎ（34.0%）と釣り合う比率で表示されること
- トレイの選択アイコン（`🥚`・`🧅`・`bacon-rashers`）が変わらないこと、ソースなし工程（生地→チーズ→具材）で配置直後に目玉焼き（`raw`）・ベーコン（`raw`）・たまねぎ（`fresh`）がバランス良く載ること
- 焼成（ジャスト中央 60）で目玉焼き（`cooked`）・ベーコン（`roasted`）・たまねぎ（`toasted`）・モッツァレラ（有機メルト＋焼き目）へ変化し、RESULT まで破綻なく表示されること
