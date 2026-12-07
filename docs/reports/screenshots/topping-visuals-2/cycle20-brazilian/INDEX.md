# Issue #824 Cycle 20 — ブラジリアン・カラブレーザ (`brazilian-calabresa`) 検証・修正スクリーンショット

- 対象ベース: `main` `2ae42a3`（サイクル19 マージ後）
- 担当モデル: Gemini
- 撮影環境: Linux Chromium / WebKit（Playwright）、`390×844`（主 viewport）および `360×800`
- レシピ構成（`src/data/recipes.ts` / `BRAZILIAN_CALABRESA_REFERENCE`）:
  - 生地: 円形（Dough Shaping 2.0 全面伸ばし）
  - ソース: トマトソース ×1（全面塗布）
  - チーズ: なし（本場サンパウロ・パウリスタ流のチーズなし構成）
  - 具材: ソーセージ ×3 `(50, 24)`, `(73, 36)`, `(76, 63)` / たまねぎ ×2 `(58, 79)`, `(38, 79)` / ブラックオリーブ ×2 `(22, 63)`, `(25, 36)` / オレガノ ×1 `(50, 52)`
  - 焼成: ジャスト中央（`bakeTarget: 48–88` → `68`）→ カットなし → RESULT

## 監査台帳（Fresh Audit）の初期評価

`docs/reports/TETO_TOPPING-VISUALS-2_Fresh-Audit.md`（§4, §5.1, §5.3）におけるブラジリアン・カラブレーザ構成 5 食材の初期評価と最新 `main` での先行対応状況：

| 食材 | 台帳評価 | 最新 `main`（`2ae42a3`）での先行対応 |
| --- | --- | --- |
| `tomato-sauce`（トマトソース ×1） | 問題なし | `SauceHeatmapCanvas` 適用済み |
| **`sausage`（ソーセージ ×3）** | 問題なし（台帳時点） | Cycle 10（PR #1041）で `SausagePlaced` 24.0% を導入。ただし **選択アイコン `<SausageSlices />` をそのまま流用していたため、アイコン用の浮いた床影楕円（`cy=57`）が赤いトマトソース上に3本くっきり浮き出ており、極太カートゥーン枠線（`strokeWidth=2.4`）・四角い脂片・`bakeHeat` 非連動・回転分散なし・実物比やや小ぶり** の状態だった |
| `onion`（たまねぎ ×2） | 実問題（P1・丸玉絵文字） | Cycle 9（PR #1027）で `OnionSlices` 34.0%＋`fresh→softened→toasted` 焼成連動＋180°回転分散＋見本同期済み |
| `black-olive`（ブラックオリーブ ×2） | 要観察（P2・`⚫` 絵文字） | Cycle 16（PR #1052）で `BlackOliveRings` 17.0%（1 片約 8.5%・種穴抜き＋厚み＋艶）＋見本同期済み |
| `oregano`（オレガノ ×1） | 要観察（P2・三角山） | Cycle 8（PR #1025）で `OreganoScatter` 34.0%（28 片乾燥フレーク散布）＋見本同期済み |

## 実物参考写真（Wikimedia Commons）

| ファイル | 被写体 | 出典・ライセンス |
| --- | --- | --- |
| `real-brazilian-calabresa-casteloes.jpg` | サンパウロ老舗 Cantina Pizzaria Castelões のチーズなし「Pizza de Calabresa」（赤トマトソース＋厚切り燻製カラブレーザ＋乾燥オレガノ）。チーズなし赤ソース上での焼き色・コントラストの主参照 | [Wikimedia Commons — File:Pizza de calabresa (5465192982).jpg](https://commons.wikimedia.org/wiki/File:Pizza_de_calabresa_%285465192982%29.jpg) / Author: Monica Kaneko / [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)（960×638） |
| `real-brazilian-calabresa-whole.jpg` | リオデジャネイロのブラジル流ピザ全景（半分カラブレーザ：丸〜斜め切り燻製カラブレーザ輪切り＋たっぷりの乾燥オレガノ散布）。輪切りの大きさ比・肉断面質感・オレガノ散らしの参照 | [Wikimedia Commons — File:Pizza calabresa com catupiry e napolitana, borda recheada (Rio de Janeiro).jpg](https://commons.wikimedia.org/wiki/File:Pizza_calabresa_com_catupiry_e_napolitana%2C_borda_recheada_%28Rio_de_Janeiro%29.jpg) / Author: Avelludo / [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)（960×856） |
| `real-sausage-onion-olive-overhead.jpg` | 赤トマトソース上のソーセージ輪切り・薄切りたまねぎ・種穴付きブラックオリーブ輪切りの真俯瞰。3 具材の相対サイズ比と赤ソース上の視認性比較 | [Wikimedia Commons — File:Onions, olives, pepperoni, provolone, romano, and parmesan (4537842649).jpg](https://commons.wikimedia.org/wiki/File:Onions%2C_olives%2C_pepperoni%2C_provolone%2C_romano%2C_and_parmesan_%284537842649%29.jpg) / Author: jeffreyw / [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)（960×638） |

## 3 観点比較・材料ごとの判定（実物参考写真 vs 現行ビルド Before）

| 材料 | 1. 食材の大きさ・色・形 | 2. 全体のバランス | 3. 本物への近さ | 判定 |
| --- | --- | --- | --- | --- |
| **`sausage`（ソーセージ ×3）** | 選択アイコン `<SausageSlices />` を 24% に拡大流用したため、**(a) 具材下方の空中に黒い横長楕円の床影（`cy=57`）が3箇所くっきり浮遊**、**(b) 極太枠線（`2.4`）と四角い脂片でスタンプ風**、**(c) 1 片の実効径が 8.2%〜10.8% で実物カラブレーザ（12〜14%）よりやや小ぶり**、**(d) `bakeHeat` 非連動で焼成前後差なし・回転分散なし** | チーズなし赤ソース上では浮遊する 3 本の横長影と同一角度スタンプが極めて目立ち、大ぶりのたまねぎ（34%）に対して主役ソーセージの質感・存在感が負けていた | 実物のカラブレーザは厚みのある斜め〜輪切り燻製ソーセージで、焼成により皮縁が香ばしく焦げ、脂が艶を帯びる。現行はアイコンの貼り付け感が強く乖離 | **実問題あり → `SausagePlaced` を専用 SVG へ刷新** |
| **`onion`（たまねぎ ×2）** | Cycle 9 刷新済み `OnionSlices`（34.0%・`fresh`→`toasted`）。白〜飴色半透明の 3 片弧＋茶色い焼き縁 | チーズなし赤トマトソース上で高コントラストに際立ち、6 片の広がりも自然 | 実物の薄切りロースト玉ねぎに近い | **問題なし（非変更）** |
| **`black-olive`（ブラックオリーブ ×2）** | Cycle 16 刷新済み `BlackOliveRings`（17.0%・1 片約 8.5%）。濃紫黒リング＋種穴から赤ソースが透ける＋厚み縁＋艶 | ソーセージ・たまねぎに対して実物準拠の小ぶりサイズ（~8.5%）で明瞭に判別可能 | 実物輪切りブラックオリーブと高い一致 | **問題なし（非変更）** |
| **`oregano`（オレガノ ×1）** | Cycle 8 刷新済み `OreganoScatter`（34.0%・28 片の乾燥オリーブ〜セージ色フレーク） | 中央 `(50, 52)` にふわっと散り、赤ソースの視認性を損なわず香草感を演出 | 実物ブラジリアン・カラブレーザの乾燥オレガノ仕上げと合致 | **問題なし（非変更）** |
| **`tomato-sauce`（トマトソース ×1）** | 鮮やかな赤から焼成後の深みのある赤へ自然に変化 | チーズなし構成の下地として全具材とのコントラストが良好 | 本場サンパウロ（Castelões）のチーズなしトマトベースと合致 | **問題なし（非変更）** |

## 修正内容（`placedVisuals` 経由）

- `src/components/placedVisuals/sausagePlacedData.ts` / `SausagePlaced.tsx`：
  - 選択アイコン `<SausageSlices />` の流用を廃止し、配置専用の Style Lock V2 SVG（`64×64` viewBox、`id`/`defs`/gradient なし、`aria-hidden="true"`、`data-ingredient-visual="sausage-slices"` 維持）を実装。
  - **浮遊していた床影楕円（`cy=57`）を完全除去**し、各スライスの底縁に密着する控えめな接地影へ変更。
  - 厚みのある斜め切り燻製ソーセージ 2 片（背面・前面）に、燻製ケーシングの厚み側面・粗挽き赤茶ブラウンの肉断面（トマトソース `#c73b2e` およびペパロニ `#c63324`/`#b92b1d` と明確に差別化）・有機的な粗脂マーブリング・黒胡椒＆スパイス粒を描画。
  - `SAUSAGE_GLYPH_DIAMETER_RATIO` を **0.24 → 0.27**（27.0%、1 片あたり生地径比 **~13.0–13.9%**、`bacon` 27% / `pepperoni` 27.5% / `ham` 28% と調和）へ引き上げ、`SAUSAGE_ROTATION_RANGE_DEGREES = 180` で自然な回転分散を付与。
  - 4 段階の `bakeHeat` 連動（`raw` → `warming` → `roasted` → `charred`：ケーシングの香ばしい焼き色・焦げ縁弧・脂の照りハイライト・わずかな焼き縮み）を追加。
- `src/components/placedVisuals/registry.ts` / `PizzaStage.tsx` / `PizzaVisualPieces.tsx`：
  - `sausage` に `bakeHeat` と 180° 回転分散（`--sausage-rotation` / `stablePieceRotation`）を接続し、配置直後・焼成後・RESULT・ミニ見本・拡大見本を一貫化。
- 非変更範囲：問題なし判定の `onion` / `black-olive` / `oregano` / `tomato-sauce`、選択アイコン（トレイの `sausage-slices`・`oregano-flakes`・`🧅`・`⚫`、`IngredientGlyph.tsx`、`ingredients.ts`）、`Sear.css`、スコア計算・セーブ形式（`teto-pizza-save-v1`）・レシピ定義。

## 収録ファイル

| ファイル | 内容 |
| --- | --- |
| `comparison-board-real-vs-game.png` | 実物写真 3 枚とゲーム Before（焼成後・床影浮遊＆静的 24%）／After（配置直後 `raw` 27%・焼成後 `roasted` 27%）の 2×3 比較ボード |
| `real-brazilian-calabresa-casteloes.jpg` | 実物参考写真 1（サンパウロ Castelões チーズなしカラブレーザ・CC BY-SA 2.0） |
| `real-brazilian-calabresa-whole.jpg` | 実物参考写真 2（リオ ブラジル流カラブレーザ全景・CC BY-SA 4.0） |
| `real-sausage-onion-olive-overhead.jpg` | 実物参考写真 3（赤ソース上ソーセージ・玉ねぎ・ブラックオリーブ真俯瞰・CC BY 2.0） |
| `before-390x844-reference.png` | Before 390×844 拡大見本ポップオーバー（床影楕円浮遊・24%・同一方向） |
| `before-390x844-placed.png` | Before 390×844 具材配置後（赤いトマトソース上に 3 本の床影楕円が浮遊） |
| `before-390x844-baked.png` | Before 390×844 焼成後（358px 生地上、ジャスト中央 68、ソーセージ変化なし） |
| `before-390x844-result.png` | Before 390×844 RESULT 画面（249.6px 生地上） |
| `before-360x800-placed.png` | Before 360×800 具材配置後 |
| `before-360x800-result.png` | Before 360×800 RESULT 画面 |
| `after-390x844-reference.png` | After 390×844 拡大見本ポップオーバー（専用燻製ソーセージ 27%・回転分散・床影なし） |
| `after-390x844-placed.png` | After 390×844 具材配置後（`raw` 27%、トレイ選択アイコンは非変更） |
| `after-390x844-baked.png` | After 390×844 焼成後（`sausage: roasted` 27% / `onion: toasted` 34% / `black-olive` 17% / `oregano` 34%） |
| `after-390x844-result.png` | After 390×844 RESULT 画面（249.6px 生地上） |
| `after-360x800-placed.png` | After 360×800 具材配置後 |
| `after-360x800-result.png` | After 360×800 RESULT 画面 |

## 実測サイズ比（390×844）

| 食材・対象 | Before | After | 備考 |
| --- | ---: | ---: | --- |
| ソーセージ 1 配置（配置 `290px` / 焼成 `358px` / RESULT `249.6px` 生地比） | 24.0%（69.6px / 85.9px / 60.0px、1 片 ~8.2–10.8%） | **27.0%**（78.3px / 96.7px / 67.5px、1 片 **~13.0–13.9%**） | `raw` → `warming` → `roasted` → `charred` 連動・180° 回転分散・浮遊床影除去 |
| ソーセージ 1 配置（拡大見本 `140px` / ミニ見本 `48px` 枠指定） | 24.0%（CSS 幅 30.7px / 9.6px） | **27.0%**（CSS 幅 34.6px / 10.8px） | 配置・焼成・RESULT と完全同期 |
| たまねぎ 1 配置（非変更） | 34.0%（全画面統一、`fresh`→`toasted`） | 34.0%（非変更） | Cycle 9 実装を維持 |
| ブラックオリーブ 1 配置（非変更） | 17.0%（全画面統一、1 片 ~8.5%） | 17.0%（非変更） | Cycle 16 実装を維持 |
| オレガノ 1 配置（非変更） | 34.0%（全画面統一、28 片散布） | 34.0%（非変更） | Cycle 8 実装を維持 |

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
| --- | --- | ---: | ---: | --- |
| `teto-824-cycle20-brazilian-hv-390x844.webm` (VP9 / yuv420p, 25fps ※環境同梱 ffmpeg が VP9/WebM 専用ビルドのため WebM 形式で保存) | 390×844 | 37.16s | 2,978,813 bytes | PASS |

Download: セッション内直接提出（リポジトリ非コミット、`TETO_HUMAN-VERIFICATION-POLICY.md` §6 準拠）

Video Verification: PASS

この動画で確認できる内容：
- ピザ図鑑 → 練習メニューからブラジリアン・カラブレーザを起動し、拡大見本ポップオーバーおよび右上ミニ見本で、浮遊床影のない厚み付き燻製ソーセージ（27.0%・回転分散）がたまねぎ（34.0%）・ブラックオリーブ（17.0%）・オレガノ（34.0%）と好バランスで表示されること
- トレイの選択アイコン（`sausage-slices`・`oregano-flakes`・`🧅`・`⚫`）が変わらないこと、チーズなし工程（生地→トマトソース→具材）で配置直後にソーセージ（`raw`）・たまねぎ（`fresh`）・ブラックオリーブ・オレガノが赤いトマトソース上で自然に見えること
- 焼成（ジャスト中央 68 付近）でソーセージが `raw` → `warming` → `roasted`（焼き目・焦げ縁・脂の照り）へ、たまねぎが `fresh` → `toasted` へリアルタイム変化し、RESULT まで破綻なく表示されること
