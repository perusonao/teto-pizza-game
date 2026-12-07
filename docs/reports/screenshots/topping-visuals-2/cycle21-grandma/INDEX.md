# Issue #824 Cycle 21 — グランマピザ (`grandma-pizza`) 検証・修正スクリーンショット

- 対象ベース: `main` `cef35ad`（サイクル20 マージ後）
- 撮影環境: Linux Chromium / WebKit（Playwright）、`390×844`（主 viewport）および `360×800`
- レシピ構成（`src/data/recipes.ts` / `GRANDMA_PIZZA_REFERENCE`）:
  - 生地: 角型（`panShape: "square"`・天板焼き・Dough Shaping 2.0 四すみ伸ばし）
  - ソース: 2 種必須 — トマトソース ×1（主ソース・全面塗布）＋ オリーブオイル ×1（副ソース・存在判定）
  - チーズ: モッツァレラ ×3 `(30, 30)`, `(50, 30)`, `(70, 30)`（上段横一列）
  - 具材: にんにく ×2 `(38, 70)`, `(62, 70)`（下段左右並列）
  - 焼成: ジャスト中央（`bakeTarget: 46–86` → `66`）→ カットなし（角型天板）→ RESULT

## 監査台帳（Fresh Audit）の初期評価

`docs/reports/TETO_TOPPING-VISUALS-2_Fresh-Audit.md`（§4, §5.1, §5.2, §5.3）におけるグランマピザ構成 4 食材の初期評価と最新 `main` での先行対応状況：

| 食材 | 台帳評価 | 最新 `main`（`cef35ad`）での先行対応 |
| --- | --- | --- |
| `tomato-sauce`（トマトソース ×1） | 問題なし | `SauceHeatmapCanvas`（角型マスク `pan="square"`）適用済み |
| `olive-oil`（オリーブオイル ×1） | 要観察（`[P2 / PR-S1]`：`PizzaThumbnail` 視認性） | `SauceHeatmapCanvas`＋`SAUCE_OIL_OVERLAP_ALPHA_FACTOR = 0.3`（#519/#521 S1 決定済み）適用済み。なお 2 ソース重ね塗り時の色変化（トマト赤の上からオリーブオイルを全面重ねるとやや橙〜黄緑寄りに見える点）はソース合成系（PR-S1 / Multi-Sauce 領域）のため本サイクル（`placedVisuals`）では非変更とし所見として記録 |
| `mozzarella`（モッツァレラ ×3） | 要観察（`[P1 / PR-R1]`：見本楕円のみ別 Gate） | `PizzaStage` 上は `CheesePoolCanvas`（有機メルト＋焼き斑＋角型端クリップ）で良好。見本表示の硬い楕円のみ PR-R1 別 Gate |
| **`garlic`（にんにく ×2）** | 実問題（P1・丸ごと `🧄` 球根絵文字） | Cycle 8（PR #1025 `marinara`）で `GarlicSlices`（23.0%・3 片・`bakeHeat` 連動）を導入済み。ただし **① `PizzaStage` に回転分散が未配線（常に `0°` 固定）かつ `PizzaVisualPieces` も既定 `±14°` のため、グランマピザの左右対称 2 配置 `(38, 70)` / `(62, 70)` が `+4.03°` / `+4.17°`（差 `0.14°`）で完全に同一向きのスタンプ複製に見えていた**。さらに **② 3 片が丸みのある豆型＋中央の閉じた楕円（芽芯が豆の目のように見える）＋焼成 `toasted` 時の極太暗茶縁（`strokeWidth 1.05`＋`toastArc 1.45`）により、焼き上がりが「薄切りスライスにんにく」ではなく「太枠の白豆／種」に見えていた** |

## 実物参考写真（Wikimedia Commons）

| ファイル | 被写体 | 出典・ライセンス |
| --- | --- | --- |
| `real-grandma-pizza-louies.jpg` | ロングアイランド／NY 伝統の角型グランマピザ（Louie's Pizzeria）。薄い角型クリスピー生地・潰しトマトソース・焼き目付きモッツァレラ・薄切り／刻みにんにく・オリーブオイル艶の主参照 | [Wikimedia Commons — File:Grandma-pizza-01.jpg](https://commons.wikimedia.org/wiki/File:Grandma-pizza-01.jpg) / Author: Jeffrey Tastes (Jeff) / [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)（960×720） |
| `real-grandma-pizza-presidio.jpg` | 角型グランマピザのコーナーカット（Presidio Pizza Company）。角の香ばしい薄い生地縁・赤トマトソース・溶けたモッツァレラシート・オイル艶の参照 | [Wikimedia Commons — File:Presidio Pizza Company Grandma Pizza (23668946518).jpg](https://commons.wikimedia.org/wiki/File:Presidio_Pizza_Company_Grandma_Pizza_%2823668946518%29.jpg) / Author: Willis Lam / [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)（960×720） |
| `real-grandma-pizza-square.jpg` | 角型グランマピザの真俯瞰全景。スクエア天板のシルエット・焼き色・チーズとトマトの対比・散らされたガーリック＆ハーブのバランス参照 | [Wikimedia Commons — File:Grandma pizza.jpg](https://commons.wikimedia.org/wiki/File:Grandma_pizza.jpg) / Author: Oleg Yunakov / [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)（960×980） |

## 3 観点比較・材料ごとの判定（実物参考写真 vs 現行ビルド Before）

| 材料 | 1. 実物への近さ | 2. 分かりやすさ | 3. 焼き上がりの見た目 | 判定 |
| --- | --- | --- | --- | --- |
| **`garlic`（にんにく ×2）** | 現行は丸みのある豆型 3 片が正三角状に並び、実物の薄く繊細なスライス／刻みにんにくから乖離。さらに左右並列 `(38, 70)`・`(62, 70)` が完全同一向き（`0°` 固定）でスタンプ感が強い | 配置直後（`raw`）は白い塊として見えるが、中央の閉じた楕円と丸い輪郭により「白い豆／ピーナッツ／種」と誤認しやすい | `toasted`（ジャスト焼成）で全周に太い暗茶アウトライン（`1.05`）＋太い `toastArc`（`1.45`）が掛かり、薄切りローストガーリックの透明感・香ばしい先端焦げではなく「太枠の焼き豆」に見え、左右完全一致の向きで不自然さが際立つ | **実問題あり → `GarlicSlices` を薄切り 4 片＋180°回転分散＋繊細ローストへ刷新** |
| **`mozzarella`（モッツァレラ ×3）** | `CheesePoolCanvas` による有機的な溶け広がりと角型天板エッジクリップが実物グランマのモッツァレラプールに近い（※見本楕円のみ PR-R1 別 Gate） | 上段 3 塊として一目でモッツァレラと判別可能 | ジャスト焼成で柔らかなクリーム白＋黄金焼き斑が入り自然 | **問題なし（非変更・見本楕円は PR-R1 別 Gate）** |
| **`tomato-sauce`（トマトソース ×1）** | 角型マスク内で均一に広がる赤ベース | 単体塗布・見本ポップオーバーとも明瞭 | 焼成フィルタで程よく深みが増す | **問題なし（非変更）** |
| **`olive-oil`（オリーブオイル ×1）** | #519/#521 S1 決定（`SAUCE_OIL_OVERLAP_ALPHA_FACTOR = 0.3`）に沿った 2 ソース表現。全面を重ね塗りするとトマト赤がやや橙黄寄りになる所見あり（ソース合成層 PR-S1 側の観察メモとして記録） | 2 ソース目として塗布したことが画面上で視認可能 | 焼き上がりも破綻なし（ただしソース合成改善は `placedVisuals` 範囲外のため非変更） | **本サイクル非変更（PR-S1 観察記録のみ）** |

> **補足観察（本サイクル `placedVisuals` 範囲外の記録）**:
> - 調理画面右上のミニ見本（`ReferenceThumbnail`）は円形（`border-radius: 50%`）のままだが、拡大見本（`ReferencePreview`）は角型（`reference-mini-pizza--square`）で表示される。`SquareThumbnailBase` の初回接続は `squareNeutral.test.tsx` により独立レビュー対象としてピン留めされているため、本サイクルでは変更せず所見として記録する。

## 修正内容（`placedVisuals` 経由）

- `src/components/placedVisuals/garlicSlicesData.ts` / `GarlicSlices.tsx`:
  - 豆型 3 片＋閉じた楕円コアを廃止し、実物の薄切り・刻みにんにくに忠実な **細身・薄手の 4 バリアント（`lengthwise` 縦薄切り三日月 / `oblique` 根元くぼみ付き斜め薄切り / `sliver` 極薄スライス片 / `chip` 小刻み片）** へ刷新。
  - 中央 1 片をオフセット配置しつつ周囲 3 片を非対称に散らすことで、リング状・正三角状の記号感を排除。
  - 芽芯（`germ-core`）を閉じた楕円から **繊細なオープン線（`fill="none"`）** へ変更し、豆／種への誤認を解消。
  - アウトライン幅を繊細化（`raw: 0.72` / `toasted: 0.78`）し、`toasted` の焦げ弧（`toastArcWidth: 1.05`）を **薄く尖った先端・外縁の香ばしいキャラメリゼに限定** することで、焼き上がりの透明感とローストガーリックらしさを両立。
  - **`GARLIC_ROTATION_RANGE_DEGREES = 180` および `garlicPlacementRotation(x, y)`**（splitmix 系アバランチにより `(38, 70)` → `+147.80°`、`(62, 70)` → `-159.67°` と左右対称座標でも確実に分散）を追加し、`GarlicSlices.tsx` に `transform: rotate(var(--garlic-rotation, 0deg))` を接続。
  - `GARLIC_GLYPH_DIAMETER_RATIO = 0.23`（23.0%・`marinara` E2E 契約維持）・`64×64` viewBox・`id`/`defs`/gradient なし・`data-ingredient-visual="garlic-slices"`・`data-garlic-bake-state` は維持。
- `src/components/PizzaStage.tsx` / `src/components/PizzaVisualPieces.tsx` / `src/components/placedVisuals/registry.ts`:
  - `PizzaStage.tsx` に `--garlic-rotation` を配線し、`PizzaVisualPieces.tsx` でも同じ `garlicPlacementRotation(position.x, position.y)` を適用して、配置直後・焼成後・RESULT・ミニ見本・角型拡大見本のすべてで同一の自然な回転分散を実現。
- 非変更範囲：問題なし／別 Gate 判定の `mozzarella`・`tomato-sauce`・`olive-oil`、選択アイコン（トレイの `🧄` 絵文字、`IngredientGlyph.tsx`、`ingredients.ts`）、`PizzaThumbnail`、`SquareThumbnailBase`、スコア計算・セーブ形式（`teto-pizza-save-v1`）・レシピ定義。

## 収録ファイル

| ファイル | 内容 |
| --- | --- |
| `comparison-board-real-vs-game.png` | 実物写真 3 枚とゲーム Before（焼成後・`0°` 同一スタンプ＆太枠豆型）／After（配置直後 `raw` 4 片薄切り＋180°回転・焼成後 `toasted` 黄金ロースト）の 2×3 比較ボード |
| `real-grandma-pizza-louies.jpg` | 実物参考写真 1（Louie's Pizzeria 角型グランマピザ・CC BY-SA 2.0） |
| `real-grandma-pizza-presidio.jpg` | 実物参考写真 2（Presidio 角型コーナーカット・CC BY-SA 2.0） |
| `real-grandma-pizza-square.jpg` | 実物参考写真 3（角型グランマピザ真俯瞰全景・CC BY-SA 4.0） |
| `before-390x844-select.png` | Before 390×844 練習メニュー選択カード |
| `before-390x844-reference.png` | Before 390×844 角型拡大見本ポップオーバー（左右にんにくが `+4.03°` / `+4.17°` でほぼ同一向き） |
| `before-390x844-sauce-both.png` | Before 390×844 ソース 2 種（トマトソース＋オリーブオイル）塗布後 |
| `before-390x844-placed.png` | Before 390×844 具材配置後（左右にんにくが `0°` 完全同一スタンプ） |
| `before-390x844-baked.png` | Before 390×844 焼成後（358px 角型生地上・ジャスト中央 66、太枠豆型＋同一向き） |
| `before-390x844-result.png` | Before 390×844 RESULT 画面（249.6px 角型生地上） |
| `before-360x800-placed.png` | Before 360×800 具材配置後 |
| `before-360x800-result.png` | Before 360×800 RESULT 画面 |
| `after-390x844-reference.png` | After 390×844 角型拡大見本ポップオーバー（薄切り 4 片＋`+147.8°` / `-159.7°` 回転分散） |
| `after-390x844-placed.png` | After 390×844 具材配置後（`raw` 23.0%・4 片薄切り・回転分散、トレイ `🧄` 非変更） |
| `after-390x844-baked.png` | After 390×844 焼成後（`garlic: toasted` 黄金アイボリー＋香ばしい先端焦げ＋モッツァレラ溶け） |
| `after-390x844-result.png` | After 390×844 RESULT 画面（249.6px 角型生地上） |
| `after-360x800-placed.png` | After 360×800 具材配置後 |
| `after-360x800-result.png` | After 360×800 RESULT 画面 |

## 実測サイズ比・回転角（390×844）

| 食材・対象 | Before | After | 備考 |
| --- | ---: | ---: | --- |
| にんにく 1 配置の CSS 幅（配置 `290px` / 焼成 `358px` / RESULT `249.6px` 生地比） | 23.0%（66.7px / 82.3px / 57.5px、3 片豆型） | **23.0%**（66.7px / 82.3px / 57.5px、**4 片薄切り**） | 細身 4 バリアント・オープン芽芯線・繊細アウトライン＆先端ロースト |
| にんにく回転角 `(38, 70)` / `(62, 70)`（PizzaStage） | `0°` / `0°`（完全同一スタンプ） | **`+147.80°` / `-159.67°`**（角差 `52.5°`） | `--garlic-rotation` 配線済み |
| にんにく回転角 `(38, 70)` / `(62, 70)`（拡大見本 / ミニ見本） | `+4.03°` / `+4.17°`（角差 `0.14°`） | **`+147.80°` / `-159.67°`**（角差 `52.5°`） | PizzaStage と完全同期 |
| モッツァレラ 3 配置（非変更） | `CheesePoolCanvas`（角型端クリップ） | 非変更 | 溶け感・焼き斑とも良好（見本楕円のみ PR-R1 別 Gate） |

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
| --- | --- | ---: | ---: | --- |
| `teto-824-cycle21-grandma-hv-390x844.webm` (VP9 / yuv420p, 25fps ※環境同梱 ffmpeg が VP9/WebM 専用ビルドのため WebM 形式で保存) | 390×844 | 53.84s | 3,354,196 bytes | PASS |

Download: セッション内直接提出（リポジトリ非コミット、`TETO_HUMAN-VERIFICATION-POLICY.md` §6 準拠）

Video Verification: PASS

この動画で確認できる内容：
- ピザ図鑑 → 練習メニューからグランマピザを起動し、角型拡大見本ポップオーバーで薄切り 4 片のにんにくが左右異なる自然な角度（`+147.8°` / `-159.7°`）でモッツァレラ 3 個と好バランスに表示されること
- 角型生地伸ばし → 2 種ソース（トマトソース＋オリーブオイル）塗布 → モッツァレラ 3 個配置 → にんにく 2 配置の一連の工程で、トレイの選択アイコン（`🧄` 絵文字）が変わらず、配置直後に薄切り生アイボリーのにんにく 4 片が左右異なる向きで自然に乗ること
- 焼成（ジャスト中央 66 付近）でモッツァレラの有機メルトと連動しながら、にんにくが `raw` → `warming` → `toasted`（黄金アイボリー＋香ばしい先端焦げ）へリアルタイム変化し、RESULT まで破綻なく表示されること
