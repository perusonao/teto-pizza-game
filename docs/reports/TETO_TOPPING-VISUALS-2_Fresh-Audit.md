# Topping Visuals 2.0 — READ-ONLY Fresh Audit 監査台帳（全 137 食材・4 画面経路・改善提案）

- **状態**: **READ-ONLY Fresh Audit（Draft・docs-only・実装なし）**。`src/**`・`e2e/**`・テスト・golden・CI は一切変更していない。マージ・Draft 解除・Production ON・共有 Preview 更新は禁止。
- **関連 Issue**: [#824](https://github.com/perusonao/teto-pizza-game/issues/824)（関連: #417 / #479 / #514 / #749 / #758 / #712 / #825、先行 PR-0 資料: [`TETO_TOPPING-VISUALS-2_PR0_Baseline-and-Design.md`](./TETO_TOPPING-VISUALS-2_PR0_Baseline-and-Design.md)）
- **監査対象 `main` SHA**: `59fc70a11d2da72d46905b3343977733dc29aa6c`（2026-12-03 `git fetch origin main` で確認）
- **監査母集団**: `src/data/ingredients.ts` 公開の全 **137 食材**（`LATE_CATALOG_PRODUCTION = true` により全 137 種・116 レシピが本番有効。うち現行 Shop モデルの 60 レシピで使用される **77 食材**を `Shop`、残る **60 食材**を `Legacy` として全件を網羅）
- **スクリーンショット証跡**: [`docs/reports/screenshots/topping-visuals-2/fresh-audit-824/INDEX.md`](./screenshots/topping-visuals-2/fresh-audit-824/INDEX.md)（全 18 PNG：実プレイ全画面 8 枚＋優先 15 レシピ 4 状態比較ボード 3 枚＋全 137 食材ボード 5 枚＋全 137 食材カバー 66 レシピ見本ボード 2 枚）

---

## 0. 要約（Executive Summary）

最新 `main`（`59fc70a`）の全 137 食材について、**(a) 選択アイコン / (b) ピザ上に配置した直後 / (c) 完成後（RESULT ジャスト焼成）/ (d) 注文の見本表示（注文ボード `PizzaThumbnail` ＋ 調理中 `ReferenceThumbnail` / `ReferencePreview`）**の 4 経路をコード棚卸しし、実ゲーム画面（390×844）で全 137 食材を目視検証した。

### 全 137 食材の分類集計

| カテゴリ | 全件数 | **実問題** | *要観察* | 問題なし |
|---|---:|---:|---:|---:|
| ソース（`sauce`） | 25 | 1 | 6 | 18 |
| チーズ（`cheese`） | 17 | 10 | 4 | 3 |
| 具材（`topping`） | 95 | 35 | 20 | 40 |
| **合計（全母集団）** | **137** | **46** | **30** | **61** |
| （内訳）Shop モデル 60 レシピ使用食材 | 77 | 26 | 18 | 33 |
| （内訳）Legacy / 全カタログ専用食材 | 60 | 20 | 12 | 28 |

要対応（実問題＋要観察）の計 **76 食材**の優先度内訳：**P0 = 2 種**（`egg`, `eggplant`）、**P1 = 33 種**、**P2 = 41 種**。

### 主要な発見（最新 `main` の事実）

1. **P0 玉子（ビスマルク）の根本原因を 4 画面すべてで確認**: `egg` は `pieceVisual` 未設定の絵文字 `🥚`（殻付き生卵）であり、**黄身も白身も絵として存在しない**。注文ボード・見本ポップオーバー・配置直後・完成後の全画面で殻付き生卵が表示される。さらに完成後 RESULT では `egg` が `0.75×` 縮小（約 24px）される一方、`mozzarella` は `0.75×` 免除かつ `CheesePoolCanvas` で約 46px へ広がるため主役の玉子がチーズより小さく見え、iPhone（Apple Color Emoji の白い殻）では溶けモッツァレラと直接混同する（§3）。
2. **注文の見本表示（`PizzaThumbnail` / `ReferencePreview`）にも同一の不自然さがそのまま露出する**: 見本表示の共有レンダラー `PizzaVisualPieces.tsx:73` と `PizzaThumbnail.tsx:67-71` がピザ上と同じ `IngredientPieceVisual` / `IngredientGlyph(variant="placed")` を呼ぶため、殻付き玉子・丸ごとナス・なると巻き生ハム・毒キノコ・キウイきゅうり・生きた動物（カモ/ブタ/ヒツジ/タコ/フグ/鯉のぼり）が**注文カードと見本ポップオーバーにもそのまま出る**。さらに `mozzarella` は `PizzaStage` だけ `CheesePoolCanvas` だが、見本表示は硬い 28×23px の CSS 楕円のままで溶け感に乖離がある（§2.3・§6 `PR-R1`）。
3. **PR #917（`iconVisual` 導入）による「選択アイコンとピザ上の逆転乖離」が新発生**: PR #917 で `mushroom`（`button-mushrooms`）・`bacon`（`bacon-rashers`）・`basil`（`basil-leaves`）に `iconVisual` のみが追加された結果、選択トレイでは写実的な SVG が表示されるのに、ピザ上に置いた瞬間に**毒キノコ `🍄`・絵文字 `🥓`・シダ枝 `🌿`**へ戻る乖離が生じている。逆に `hot-dog` は `iconVisual: hot-dog-in-bun` ＋ `pieceVisual: hot-dog-slices` で責務分離に成功している唯一の好例。
4. **チーズ 17 種中 10 種が実問題**: `mozzarella` 以外のチーズは溶け Canvas を持たず、7 種（`cashew-cheese`/`grana-padano`/`catupiry`/`goat-cheese`/`paneer`/`swiss-cheese`/`cheddar`）は汎用 `.pizza-cheese`（20×20px 単色丸＋白枠）にフォールバックし、特に `catupiry`/`goat-cheese`/`paneer` は**完全に同じ白い丸**で区別不能。さらに `cream-cheese` は**銀ホイル包装紙に包まれたままの直方体**、`fontina` は**オレンジのビー玉**、`parmigiano` は**バターの角切り**に見える。
5. **未配線 SVG の発見**: `src/components/stagedGlyphs/StagedGlyphs.tsx` 内に `cheddar-cubes`（`cheddar` 用）と `bonito-flake-curls`（`bonito-flakes` 用、現状は鳥の羽根 `🪶`）の専用 SVG が既に実装済みだが、`lateCatalog.ts` に未接続のままになっている。
6. **サイズ・バランス（`toppingSizeClass` × RESULT `0.75×`）の偏り**: `shiso` は絵品質が高いが `xs`（RESULT 0.525×＝約 14.7px）で葉野菜として極小、`black-olive`（`⚫` `s`）は約 12px の黒点、`oregano`/`paprika-powder`（`xs`）は小山が潰れる一方、`prosciutto-crudo`（`🍥` `xl`）と `pepperoni`/`salami`（`🔴`/`🟤` `m`）は異質さが強調される大きさになっている。
7. **ソースの低コントラスト**: 25 ソース中 18 種は問題ないが、`yogurt-sauce`（`#f7f3e8`）は生地とほぼ完全に同化して**実問題**。`olive-oil` は `PizzaThumbnail`（注文ボード）でソースなし生地と区別困難、`sour-cream`/`fromage-blanc-sauce`/`honey`/`fresh-cream-sauce`/`soy-sauce` は**要観察**。

---

## 1. 監査の前提・検証環境（Provenance）

| 項目 | 内容 |
|---|---|
| 対象リポジトリ / `main` SHA | `perusonao/teto-pizza-game` / `59fc70a11d2da72d46905b3343977733dc29aa6c` |
| 編集範囲 | **docs-only**（本書と `docs/reports/screenshots/topping-visuals-2/fresh-audit-824/**` のみ。`src/**`・`e2e/**`・設定・golden は無変更） |
| 撮影サーバ | `TETO_TEST_HOOKS=1 npx vite --port 5183`（ローカル dev サーバ、共有 Preview / Production 未使用） |
| ブラウザ / フォント | Playwright Chromium headless（`/opt/ms-playwright/chromium-1255/chrome-linux64/chrome`）、Linux `Noto Color Emoji` |
| viewport / 倍率 | `390×844`（主 viewport）、`deviceScaleFactor: 2`（実画像 780×1688） |
| 検証カバレッジ | ① 優先 16 レシピを注文ボード（Shop）／選択画面（Legacy）→見本ポップオーバー→配置直後→ジャスト焼成 RESULT まで全工程プレイ撮影。② 全 112 散らし食材（チーズ 17＋具材 95）を 17 バッチで配置直後・RESULT 焼成後を全件撮影。③ 全 25 ソースを単体塗布・RESULT 焼成で全件撮影。④ 全 137 選択アイコンを `InventoryOverlay` から全件撮影。⑤ 全 137 食材を 100% カバーする 66 レシピの `PizzaThumbnail` と `ReferencePreview` を全件撮影。 |
| 監査観点（3 軸） | ① 大きさ・色・形がその食材として妥当か / ② ピザ上でのバランス（他食材との大きさの釣り合い・量感）が妥当か / ③ 配置直後・完成後・見本表示のいずれでも本物に近いか |
| 先行作業・重複チェック | PR #872（PR-0 資料・4 食材のみ撮影、マージ済み）、Draft PR #874（`parmigiano` placed + `surface` 境界、open）、Draft PR #875（`parmigiano` 散布 #825、open）、open PR #782（`EggplantGlyph` 未配線）。本ブランチは新規パスのみ作成し既存 PR とのファイル競合ゼロ。 |
| 環境差の注意 | 絵文字描画（`pieceVisual` なし 40 具材等）は OS フォントに依存する（例：`🥚` は Linux Noto では斑点茶殻、iPhone Apple Color Emoji では白〜クリーム殻）。WebKit・実機 iPhone Safari での最終 HV は後続の実装 PR で実施する。 |

---

## 2. 全 4 経路の描画アーキテクチャ棚卸し

### 2.1 コード上の描画分岐マップ（最新 `main`）

```text
[1] 食材データ (src/data/ingredients.ts + lateCatalog.ts: 全 137 種)
    ├─ category: "sauce" (25) / "cheese" (17) / "topping" (95)
    ├─ iconVisual?: DedicatedIngredientVisual   ← PR #917 追加（7 種: tomato-sauce, olive-oil, mozzarella, basil, mushroom, bacon, hot-dog）
    ├─ pieceVisual?: DedicatedIngredientVisual  ← 専用 SVG（64 種: sauce 3 / cheese 6 / topping 55）
    ├─ emoji: string                            ← フォールバック絵文字（全 137 種に存在）
    └─ bakeRoastResistant?: boolean             ← 焼成の弱ロースト曲線（basil, oregano, rosemary, parsley, mint, shiso, green-onion, cilantro）

[2] IngredientGlyph (src/components/IngredientGlyph.tsx:29-33)
    visual = (variant === "selection") ? (iconVisual ?? pieceVisual) : pieceVisual
    ├─ visual あり → DedicatedIngredientSvg(visual, variant)
    │     ※ StagedGlyph (5 種: cauliflower/daikon/liver-pate/lime/asparagus) のみ selection/placed で形状差分あり
    │     ※ その他 59 種は selection と placed で同一 SVG を描画
    └─ visual なし → <>{ingredient.emoji}</>

[3] IngredientPieceVisual (src/components/IngredientPieceVisual.tsx:26-57)
    ├─ cheese かつ pieceVisual なし → <span class="pizza-cheese pizza-cheese--<id>" style="--cheese-color">
    │     ※ 専用 CSS あり (4 種): mozzarella / gorgonzola / parmigiano / fontina (src/App.css:981-1017)
    │     ※ 専用 CSS なし (7 種): 汎用 .pizza-cheese（20×20px 単色円＋1.5px 白枠）
    ├─ cheese かつ pieceVisual あり (6 種) → <span class="pizza-cheese--<id> pizza-cheese--glyph"><IngredientGlyph variant="placed"/></span>
    └─ topping (95 種) → <span class="ingredient-piece-visual__emoji"><IngredientGlyph variant="placed"/></span>
```

### 2.2 全呼び出し箇所マトリクス（4 経路別）

| 経路 | コンポーネント・行 | 呼ぶ描画部品 | 実際の見え方（特記事項） |
|---|---|---|---|
| **(a) 選択アイコン** | `ShopOverlay.tsx:316` / `DexOverlay.tsx:381` / `ResultPanel.tsx:463` / `HintSheet.tsx:416,584,1001,1053` / `ResearchBoardPanel.tsx:28` / `TrialNotebookSheet.tsx:39` / `MissionShortagePanel.tsx:36` | `IngredientGlyph`（`variant="selection"` 既定） | `iconVisual ?? pieceVisual ?? emoji`。`pieceVisual` なしチーズは `🧀`/`🔶` 絵文字になる。 |
| **(a) 選択アイコン（トレイ・在庫）** | `IngredientTray.tsx:529,533` / `InventoryOverlay.tsx:92,96` | cheese かつ `!iconVisual && !pieceVisual` のみ `IngredientPieceVisual`、他は `IngredientGlyph(selection)` | `mozzarella` は `mozzarella-ball` SVG だが、`parmigiano`/`fontina`/汎用 7 チーズは CSS 形状になる。 |
| **(a) 選択アイコン（ドラッグ中）** | `IngredientTray.tsx:705,708` | **全 cheese** が `IngredientPieceVisual`、他は `IngredientGlyph(selection)` | `mozzarella` だけトレイ（`mozzarella-ball`）とドラッグ中（CSS 楕円）で切り替わる。 |
| **(b) ピザ上に配置した直後** | `PizzaStage.tsx:1430-1550`（ソース）<br>`PizzaStage.tsx:1551-1641`（チーズ・具材） | ソース: `SauceHeatmapCanvas`（`olive-oil` のみ光沢層追加）<br>`mozzarella`: **`CheesePoolCanvas`**（`CHEESE_CANVAS_DEFAULT_ON = true`, 70px 枠）<br>他チーズ・具材: `IngredientPieceVisual`（`bakeProgress === null` でフィルタなし）<br>`mayo` ドラッグ線: `<svg class="pizza-squeeze-trail">` | 基準フォント `28px × --piece-rank-scale`（`xs:0.70 / s:0.85 / m:1.00 / l:1.15 / xl:1.30`、実寸 19.6〜36.4px）。着地アニメ 220ms。 |
| **(c) 完成後（RESULT / POST_BAKE）** | `PizzaStage.tsx:1153-1173,1557,1591-1618`<br>`PostBakePiece.tsx:46` | `mozzarella`: `CheesePoolCanvas`（`bakeHeat` で有機メルト＋焼き斑、**RESULT `0.75×` 免除**）<br>他チーズ: `cheeseStyle`（`--bake-melt-scale: 1.16`＋`brightness/saturate/sepia`）＋ **RESULT `0.75×`**<br>具材: `toppingPieceStyle`（`toppingVisualFrame`: ジャスト時 `brightness:0.97 / saturate:1.04 / sepia:0.08`、ハーブ系は `sepia:0`）＋ **RESULT `0.75×`**<br>後乗せ具材: `PostBakePiece`（焼成フィルタなし・RESULT `0.75×` あり） | **重要**: 非チーズ具材は焼成前後で**形状変化ゼロ**、ジャスト焼成の色変化も微小な `sepia(0.08)` のみ。さらに RESULT で `0.75×` 縮小（`xs` は `14.7px`、`s` は `17.85px`）されるため、小クラス食材の細部が潰れやすい。 |
| **(d) 注文の見本表示（注文ボード・図鑑・選択）** | `OrderBoardScreen.tsx:61` / `DexOverlay.tsx:361` / `PizzaSelectScreen.tsx:80,152` → `PizzaThumbnail.tsx:47-74` | ソース: `.pizza-thumbnail__base`（単色ベタ塗り、`olive-oil` 光沢なし）<br>チーズ: `IngredientPieceVisual`（`mozzarella` も CSS 楕円）<br>具材: `IngredientGlyph(variant="placed")` | 種別ごとに 1 個のみ配置（`minCount` 非展開、`--piece-rank-scale` 非適用）。絵文字・CSS チーズの不自然さがそのまま露出。 |
| **(d) 注文の見本表示（調理中ミニ見本・拡大見本）** | `GameScreen.tsx:849,857,897,908,917` / `DinnerGameUi.tsx:50,54` → `ReferenceThumbnail.tsx:56` / `ReferencePreview.tsx:132` / `PlayerReferencePreview.tsx:110` → `PizzaVisualPieces.tsx:73` | ソース: `SauceHeatmapCanvas`（`IDEAL_SAUCE_FIXTURE`）<br>チーズ・具材: `renderPizzaVisualPieces` → `IngredientPieceVisual`（`--piece-rank-scale` 適用） | `minCount` 展開された実座標配置だが、`mozzarella` は `CheesePoolCanvas` ではなく CSS 楕円。ピザ上と同じ絵文字・未分離 SVG がそのまま表示される。 |

### 2.3 アーキテクチャ上の重要論点（後続 PR へのインプット）

1. **PR #872（Q3）で見送り対象だった「見本表示」の扱い**: PR-1（`parmigiano` 単体）では golden 維持のため `PizzaVisualPieces.tsx:73` に `surface="selection"` を明示する案が採られたが、本監査で見本表示を全件検証した結果、**見本表示だけ旧絵文字（殻卵・なると巻き・毒キノコ・キウイ・生きた動物）が残ると注文体験の説得力が大きく損なわれる**ことが確認された。placed 表現が HV を通過した段階で、`PizzaVisualPieces.tsx` と `PizzaThumbnail.tsx` を placed 表現へ切り替える専用 Gate PR（`PR-R1`、golden 再基準化込み）を設けるべきである。
2. **焼成前後差の表現上限**: 現行の `toppingVisualFrame` は要素全体への一括 CSS `filter` のみのため、「白身だけ白く固まり、黄身は鮮やかな黄色を保つ」「ナスの果肉だけ飴色に、皮は紫を保つ」といった**部位別の焼成変化**は表現できない。第 1 段階（既存フィルタ前提の色設計）でも絵文字脱却で劇的に改善するが、玉子・ナス・肉類の完成度を高める第 2 段階として `--bake-heat` CSS 変数（`PizzaStage.tsx` 変更・別 Gate）の設計を継続する価値が高い。
3. **#749 Fry との安全境界（再確認）**: `src/data/fryIngredients.ts` の `canFryIngredient("eggplant")` は `getIngredient("eggplant")?.pieceVisual !== undefined` で休眠／有効を切り替える。したがって `eggplant` に `pieceVisual` を付けてはならず、placed 描画は PR-0 設計どおり `placedVisuals/registry.ts`（id 引き）で分離する。

---

## 3. 重点検証：玉子（ビスマルク）深掘り分析（P0）

ビスマルク（`bismarck`：トマトソース 1 / モッツァレラ 3 / たまご 1）の実プレイ 4 画面（390×844 @2x）を連続確認した。

| 注文ボード（`PizzaThumbnail`） | 見本ポップオーバー（`ReferencePreview`） | 配置直後（`PizzaStage`） | 完成後 RESULT（ジャスト焼成） |
|---|---|---|---|
| ![注文ボード](./screenshots/topping-visuals-2/fresh-audit-824/bismarck_0-order-board.png) | ![見本](./screenshots/topping-visuals-2/fresh-audit-824/bismarck_1-reference-popover.png) | ![配置直後](./screenshots/topping-visuals-2/fresh-audit-824/bismarck_2-placed.png) | ![完成後](./screenshots/topping-visuals-2/fresh-audit-824/bismarck_3-result-baked.png) |

### 確認観点ごとの結論

1. **黄身が見えるか？ → 見えない（実問題）**
   - `egg` は `pieceVisual` 未設定で絵文字 `🥚`（U+1F95A：殻付き生卵）がそのまま描画されるため、**黄身の部位そのものが存在しない**。
   - 注文ボードの客セリフは「まんなかに卵がのったビスマルク食べたい！とろとろのやつにして！」だが、全 4 画面を通じて「割られていない殻付き卵」のまま焼かれ、とろとろの黄身は一切見えない。
2. **白身がチーズと混同しないか？ → 混同する／そもそも白身が存在しない（実問題）**
   - 現行は白身が描かれていない。さらに絵文字フォント依存により、iPhone Safari（Apple Color Emoji）では `🥚` が**白〜クリーム色の平滑な楕円**で描かれるため、溶けた白い `mozzarella`（`CheesePoolCanvas`）と同系色・同質感になり「複数のチーズ状の塊」に埋もれる（Issue #824 発端の観察を構造的に再現・裏付け）。
   - Linux Noto Color Emoji（本撮影）では斑点のある薄茶の殻卵として描かれるが、やはり目玉焼きではなく「焼かれた殻付き卵」に見える。
3. **大きさ・バランス・量感は妥当か？ → 不妥当（実問題）**
   - 完成後 RESULT では、ピザ全体が縮小される際に `egg`（サイズ区分 `l`）へ `toppingPhaseScale = 0.75` が掛かり約 24px（幅約 18px）へ縮む一方、`mozzarella`（`CheesePoolCanvas`）は `0.75×` が免除されて約 46px へ広がる。その結果、**ビスマルクの主役である玉子が周囲のチーズ塊 1 個より小さく貧弱に見える**。
4. **注文の見本表示ではどう見えるか？ → 不自然（実問題）**
   - 注文ボード（`PizzaThumbnail`）では 1 種 1 個配置のため中央ではなく右上に殻卵が寄って見え、拡大見本（`ReferencePreview`）およびミニ見本（`ReferenceThumbnail`）ではモッツァレラ 3 個の白丸＋中央の殻卵 1 個が「目・口・鼻の顔」のように見えてしまう。

### 玉子（`egg`）の改善設計案（`PR-P0-Egg`）

- **形（単一体・複数に見えない制約）**: 1 ピース＝**白身と黄身が一体となった目玉焼き 1 個**（64×64 viewBox・自己完結 SVG）。白身は真円ではなく自然な非対称の柔らかな波打ち輪郭（1 枚のつながった膜）とし、中央ややオフセット位置に丸い黄身を置く（チーズ塊が複数並んでいるようには絶対に見せない）。
- **色・質感（チーズとの明確な分離）**:
  - **黄身**: 鮮やかな山吹〜濃橙黄（例: 外周 `#e68a00` / 本体 `#ffb300` / 艶ハイライト `#fff3c4`）＋細い濃橙輪郭（`#9e5200`）で、RESULT 縮小（24px 級）でも一目で黄身が飛び込んでくるコントラストを確保。
  - **白身**: モッツァレラの温クリーム白（`#fffdf5`〜`#f3ead0`）と色相を離し、清潔な青み寄り白（`#fafcff`）＋外周に薄い半透明帯・繊細な焼き縁（`#d8c29d`）を配して、溶けチーズの上に載っても境界が読めるようにする。
- **配置直後と完成後の差の付け方**:
  - *第 1 段階（`PizzaStage.tsx` 無変更）*: 既存 `toppingPieceStyle` の `sepia(0.08)` が掛かっても黄身がくすまず白身が黄ばみすぎないパレットに調整（配置直後＝瑞々しい生〜半熟感、完成後＝落ち着いた火入れ感）。
  - *第 2 段階（`--bake-heat` 別 Gate）*: 配置直後は白身をやや半透明（`opacity: 0.72`）・焼き縁なし、完成後（ジャスト）は白身を不透明白（`opacity: 0.98`）＋外縁に香ばしい薄茶のカリッとリングを表示し、黄身は鮮やかな半熟色を維持する。
- **見本表示の同期**: `PR-R1`（Reference Gate）にて `ReferencePreview` / `ReferenceThumbnail` / `PizzaThumbnail` でも目玉焼き 1 個として表示し、注文カードのセリフ「まんなかに卵がのったビスマルク」と視覚を一致させる。

---

## 4. Issue #824 優先観察対象（表の P0/P1/P2 ＋ コメント候補）検証サマリー

優先 15 レシピの 4 状態比較ボード（左から：`注文カード` / `見本ポップオーバー` / `配置直後` / `完成後 RESULT`）：

| P0・P1（玉子 / ベーコン / ナス / チキン / しらす） | P2・コメント（生ハム / マッシュルーム / ピーマン / パプリカ / サーモン） | P2・Pilot 1/2（パイナップル / バジル / オレガノ / パルミジャーノ / きゅうり） |
|---|---|---|
| ![P0/P1](./screenshots/topping-visuals-2/fresh-audit-824/board_priority_p0_p1.png) | ![P2-A](./screenshots/topping-visuals-2/fresh-audit-824/board_priority_p2_a.png) | ![P2-B](./screenshots/topping-visuals-2/fresh-audit-824/board_priority_p2_b.png) |

| 区分 | 食材（ID / 名称） | 分類 | 最新 main 実画面の根拠（配置直後・完成後・見本表示） | 割当 PR 単位 |
|---|---|---|---|---|
| P0（表） | `egg`（たまご／ビスマルク） | **実問題** | 殻付き生卵`🥚`のまま。黄身・白身が存在せず、見本は顔状、完成後は`0.75×`縮小で溶けモッツァレラより小さくiOS白殻ではチーズと混同。 | PR-P0-Egg |
| P0（追記） | `eggplant`（ナス） | **実問題** | 丸ごと生ナス`🍆`のまま（使用12レシピ）。果肉・焼き色なし。見本・配置・完成とも同一。 | PR-P0-Eggplant（#782再利用・`pieceVisual`禁止） |
| P1（表） | `mozzarella`（モッツァレラ） | **要観察** | PizzaStage上は`CheesePoolCanvas`で有機的に溶け焼き斑もあり良好。ただし注文ボード・見本表示のみ硬いCSS楕円のままで完成時と乖離。 | PR-R1（見本表示のみメルトSVG化） |
| P1（表） | `bacon`（ベーコン） | **要観察** | 選択アイコンは`bacon-rashers`SVGだが、ピザ上・見本は`🥓`絵文字のまま乖離。焼成前後のカリッと感・脂身質感差も弱い。 | PR-T2 |
| P1（表） | `chicken`（チキン） | **実問題** | 骨付きドラムスティック`🍗`がそのまま3本乗る（使用9レシピ）。見本・配置・完成ともピザ具材として不自然。 | PR-T1 |
| P1（表） | `whitebait`（しらす ※Issue表記 `shirasu`） | **問題なし** | Issue #739案Dの濃輪郭・拡大3匹小魚SVGにより、`shirasu-pizza`の見本・配置・完成とも小サイズで明確に魚と判別可能。 | —（提案不要） |
| P2（表） | `shiso`（大葉 ※Issue表記 `shiso-leaf`） | **要観察** | `shiso-leaf`の絵品質は高いが`sizeClass: xs`（RESULT約14.7px）で実物大葉より極端に小さく、他葉野菜（`xl`）とのバランスが弱い。 | PR-T6 |
| P2（表） | herbs（`basil`/`oregano`/`rosemary`/`parsley`/`mint`/`cilantro`/`arugula`） | **混在（実2/観2/問3）** | `rosemary`・`cilantro`・`arugula`は**問題なし**。`basil`（`🌿`シダ絵文字、`iconVisual`と乖離）・`oregano`（緑の三角山）は**要観察**。`parsley`（`☘️`シャムロック）・`mint`（`🍀`四つ葉）は**実問題**。 | PR-T2 / PR-T5 / PR-T6 |
| P2（表） | `green-pepper`（ピーマン） | **問題なし** | `green-pepper-strips`の緑輪切り2個が写実的で、見本・配置・完成とも極めて判別しやすい。 | —（提案不要） |
| P2（表） | `bell-pepper`（パプリカ）／`paprika-powder`（パプリカパウダー） | **要観察（2種）** | `bell-pepper`は赤ソース上でリンゴ/ハートにやや誤認。`paprika-powder`は赤粉の小山で赤ソース上コントラスト弱＆散布感不足。 | PR-T6 |
| P2（表） | `salmon`（サーモン） | **問題なし** | `salmon-fillet`の橙白縞切り身が見本・配置・完成（`pesto-salmone`/`ikura-salmon-pizza`）とも明瞭にサーモンと識別できる。 | —（提案不要） |
| P2（表） | `pineapple`（パイナップル） | **問題なし** | `pineapple-wedges`の黄色い扇形カット果肉2片が見本・配置・完成（`hawaiian`）とも明瞭かつ好バランス。 | —（提案不要） |
| #824 コメント | `prosciutto-crudo`（生ハム） | **実問題（P1）** | 巨大なピンク渦巻きのなると巻き`🍥`（`xl`）。`prosciutto-funghi`等の見本・配置・完成で最も目立つ不一致。 | PR-T1 |
| #824 コメント | `mushroom`（マッシュルーム） | **実問題（P1）** | 選択アイコンは`button-mushrooms`SVGなのに、ピザ上・見本は赤地白斑点の毒キノコ`🍄`のまま乖離。 | PR-T2 |
| PR-0 Pilot 1/2 | `parmigiano`（パルミジャーノ）／`cucumber`（きゅうり） | **実問題（P1×2）** | `parmigiano`は21×9pxの黄色いバター板（#874/#875進行中）。`cucumber`はデータ上の`🥝`キウイ誤指定により全画面でキウイ断面。 | PR-C1（#874/#875） / PR-P1-Cucumber |

---

## 5. 全 137 食材 監査台帳（完全母集団）

> **見方**:
> - **区分**: `Shop`＝現行 Shop モデル 60 レシピで使用（77 種）、`Legacy`＝全 116 レシピカタログ専用（60 種）。
> - **描画経路**: `a:` 選択アイコン / `b:` ピザ上配置直後 / `c:` 完成後 RESULT / `d:` 注文の見本表示。
> - **改善提案**: ユーザー要件どおり「**実問題**」「*要観察*」のみに具体的な変更案（形・色・質感・焼成前後差・見本対応）と `[優先度 / PR 単位]` を記載。「問題なし」は `—（提案不要）`。

### 5.1 ソース全 25 種（実問題 1 / 要観察 6 / 問題なし 18）

証跡ボード：![全 25 ソース](./screenshots/topping-visuals-2/fresh-audit-824/board_all_25_sauces.png)

| # | 食材ID / 名称 | 区分 / レシピ数 / サイズ | 描画経路（a:選択 / b:配置直後 / c:完成後 / d:見本） | 分類 | 実画面所見（大きさ・色・形 / バランス・量感 / 配置・完成・見本） | 改善提案（実問題・要観察のみ／優先度・PR単位） |
|---:|---|---|---|---|---|---|
| 1 | `tomato-sauce`<br>トマトソース | Shop / 36件 / `—` | a:SVG `tomato-sauce-bowl` / b:Canvas 塗面 `#c73b2e` / c:Canvas 塗面 + bake filter / d:見本: `SauceHeatmapCanvas` / 注文カード: ベタ塗り | 問題なし | 色・塗り広がりともトマトソースとして妥当。配置直後は鮮やかな赤、完成後は焼成フィルタで程よく濃くなり、注文カード・見本ポップオーバーでも明確に視認できる。選択アイコンは専用SVG（tomato-sauce-bowl）。 | —（提案不要） |
| 2 | `olive-oil`<br>オリーブオイル | Shop / 17件 / `—` | a:SVG `olive-oil-bottle` / b:Canvas 塗面 `#e9d9a0` + 光沢層 / c:Canvas 塗面 + bake filter / d:見本: `SauceHeatmapCanvas` / 注文カード: ベタ塗り | *要観察* | PizzaStage（配置直後・完成後）とReferencePreviewでは`.pizza-sauce-oil-sheen`と専用フィルタで艶と黄緑味が出て視認できるが、注文ボード/図鑑の`PizzaThumbnail`はベタ塗り`#e9d9a0`のためソースなし生地（`#f0d9a0`）とほぼ見分けがつかない。 | **[P2 / PR-S1]** 形・質感：`PizzaThumbnail`のベース層にも`olive-oil`用の淡い光沢ハイライト（斜めシマー＋薄い黄緑縁）を追加し、注文ボード上でソースなしピザと即区別できるようにする。焼成前後差は現行の艶維持で可。 |
| 3 | `pesto`<br>ジェノベーゼソース | Shop / 11件 / `—` | a:絵文字 `🌿` / b:Canvas 塗面 `#6b8e3d` / c:Canvas 塗面 + bake filter / d:見本: `SauceHeatmapCanvas` / 注文カード: ベタ塗り | 問題なし | 濃いバジル緑（`#6b8e3d`）が生地・チーズと好対照。配置直後・完成後・見本表示のいずれでもジェノベーゼソースとして明確に識別でき、量感も適切。 | —（提案不要） |
| 4 | `fromage-blanc-sauce`<br>フロマージュブランソース | Shop / 3件 / `—` | a:絵文字 `🥛` / b:Canvas 塗面 `#fffdf8` / c:Canvas 塗面 + bake filter / d:見本: `SauceHeatmapCanvas` / 注文カード: ベタ塗り | *要観察* | 白系ソース（`#fffdf8`）のため生生地上では淡い白輪として読めるが、完成後は生地の焼き色と馴染んで境界がやや曖昧になり、見本表示（`moussaka-style-pizza`等）でも白チーズと重なると視認性が下がる。 | **[P2 / PR-S1]** 色・質感：ベース色をわずかに冷白色寄りのクリーム（縁に薄い陰影）に調整し、焼成後は中央に薄い焼き斑/艶を載せることで「白チーズ塊」ではなく「塗られたクリームベース」と区別しやすくする。見本表示も同じヒートマップ色へ連動。 |
| 5 | `doubanjiang`<br>豆板醤 | Shop / 1件 / `—` | a:絵文字 `🫙` / b:Canvas 塗面 `#8a2b1c` / c:Canvas 塗面 + bake filter / d:見本: `SauceHeatmapCanvas` / 注文カード: ベタ塗り | 問題なし | 赤茶色（`#8a2b1c`）がトマトソースとも黒系ソースとも区別でき、配置直後・完成後・見本表示とも十分なコントラストと量感がある。 | —（提案不要） |
| 6 | `curry-ketchup`<br>カレーケチャップ | Shop / 5件 / `—` | a:絵文字 `🍛` / b:Canvas 塗面 `#d9892b` / c:Canvas 塗面 + bake filter / d:見本: `SauceHeatmapCanvas` / 注文カード: ベタ塗り | 問題なし | 暖かみのあるカレー橙色（`#d9892b`）で配置直後・完成後・見本表示とも視認性良好。焼成後はやや深みが増して自然。 | —（提案不要） |
| 7 | `mustard`<br>マスタード | Shop / 1件 / `—` | a:絵文字 `🟡` / b:Canvas 塗面 `#d4b020` / c:Canvas 塗面 + bake filter / d:見本: `SauceHeatmapCanvas` / 注文カード: ベタ塗り | 問題なし | 落ち着いたマスタード黄（`#d4b020`）で、配置直後・完成後・見本表示とも生地と識別可能（`cuban-pizza`見本で確認）。 | —（提案不要） |
| 8 | `umeboshi-paste`<br>梅肉 | Legacy / 1件 / `—` | a:SVG `umeboshi-paste-dab` / b:Canvas 塗面 `#b8405a` / c:Canvas 塗面 + bake filter / d:見本: `SauceHeatmapCanvas` / 注文カード: ベタ塗り | 問題なし | 梅肉らしい紅紫ピンク（`#b8405a`）でトマトソースと明確に区別でき、配置直後・完成後・見本表示とも視認性が高い。選択アイコンも専用SVG（`umeboshi-paste-dab`）。 | —（提案不要） |
| 9 | `sour-cream`<br>サワークリーム | Shop / 2件 / `—` | a:SVG `sour-cream-dab` / b:Canvas 塗面 `#f1ecdc` / c:Canvas 塗面 + bake filter / d:見本: `SauceHeatmapCanvas` / 注文カード: ベタ塗り | *要観察* | 淡クリーム色（`#f1ecdc`）が生生地（`#faf1dc`系）と非常に近く、配置直後・完成後ともに塗り広げ境界が弱い。見本表示（`goulash-pizza`・`mexican-elote-pizza`）でもソースあり/なしがパッと見で判別しづらい。 | **[P2 / PR-S1]** 色・質感：乳白色の明度差とわずかな輪郭コントラスト（酸味クリームらしいマットな白さ）を補強し、焼成後も縁が淡く残るようにする。見本`PizzaThumbnail`でも生地色より明確に明るい白で塗り分けを示す。 |
| 10 | `honey`<br>はちみつ | Shop / 1件 / `—` | a:絵文字 `🐝` / b:Canvas 塗面 `#e8a93a` / c:Canvas 塗面 + bake filter / d:見本: `SauceHeatmapCanvas` / 注文カード: ベタ塗り | *要観察* | 黄金色（`#e8a93a`）は配置直後の生生地上では見えるが、完成後（ジャスト焼成）の焼き色生地（`#eec27a`〜`#c9863c`）と色相が重なり、はちみつの存在感が薄れる。 | **[P2 / PR-S1]** 色・質感：オリーブオイルと同様の透明な艶ハイライト層（琥珀色の光沢スジ）を`honey`にも適用し、焼成後の焼き色生地上でも「とろりとした蜜の照り」が読めるようにする。見本表示にも同系の艶を反映。 |
| 11 | `buffalo-sauce`<br>バッファローソース | Shop / 2件 / `—` | a:絵文字 `🦬` / b:Canvas 塗面 `#ec5a12` / c:Canvas 塗面 + bake filter / d:見本: `SauceHeatmapCanvas` / 注文カード: ベタ塗り | 問題なし | 鮮やかな辛口オレンジ赤（`#ec5a12`）でトマトソースより明るく、配置直後・完成後・見本表示（`buffalo-cauliflower-pizza`）とも明瞭に識別できる。 | —（提案不要） |
| 12 | `aji-amarillo`<br>アヒアマリージョ | Shop / 1件 / `—` | a:絵文字 `🟨` / b:Canvas 塗面 `#ffe60f` / c:Canvas 塗面 + bake filter / d:見本: `SauceHeatmapCanvas` / 注文カード: ベタ塗り | 問題なし | 鮮烈な黄色（`#ffe60f`）で配置直後・完成後・見本表示（`peruvian-aji-amarillo`）とも高い視認性を持つ。 | —（提案不要） |
| 13 | `chutney`<br>チャツネ | Shop / 1件 / `—` | a:絵文字 `🥭` / b:Canvas 塗面 `#876e00` / c:Canvas 塗面 + bake filter / d:見本: `SauceHeatmapCanvas` / 注文カード: ベタ塗り | 問題なし | オリーブ黄土色（`#876e00`）でペストともカレーとも異なる独自色。配置直後・完成後・見本表示（`south-african-boerewors`）とも明確。 | —（提案不要） |
| 14 | `peanut-sauce`<br>ピーナッツソース | Shop / 1件 / `—` | a:絵文字 `🥄` / b:Canvas 塗面 `#faa078` / c:Canvas 塗面 + bake filter / d:見本: `SauceHeatmapCanvas` / 注文カード: ベタ塗り | 問題なし | 柔らかいサーモンベージュ（`#faa078`）で配置直後・完成後・見本表示（`thai-chicken-pizza`）とも生地と区別でき視認性良好。 | —（提案不要） |
| 15 | `sweet-bean-sauce`<br>甜麺醤 | Shop / 1件 / `—` | a:絵文字 `🟪` / b:Canvas 塗面 `#50001e` / c:Canvas 塗面 + bake filter / d:見本: `SauceHeatmapCanvas` / 注文カード: ベタ塗り | 問題なし | 深い赤紫茶（`#50001e`）で甜麺醤のコクが伝わり、配置直後・完成後・見本表示（`peking-duck-pizza`）とも高いコントラストを持つ。 | —（提案不要） |
| 16 | `yuzu-kosho`<br>柚子胡椒 | Shop / 1件 / `—` | a:絵文字 `🍃` / b:Canvas 塗面 `#a3ad52` / c:Canvas 塗面 + bake filter / d:見本: `SauceHeatmapCanvas` / 注文カード: ベタ塗り | 問題なし | 明るい若草色（`#a3ad52`）でペストより軽やかな緑として区別でき、配置直後・完成後・見本表示（`yuzu-shrimp-pizza`）とも良好。 | —（提案不要） |
| 17 | `miso-sauce`<br>味噌だれ | Legacy / 1件 / `—` | a:絵文字 `🍯` / b:Canvas 塗面 `#9a5b2e` / c:Canvas 塗面 + bake filter / d:見本: `SauceHeatmapCanvas` / 注文カード: ベタ塗り | 問題なし | 味噌らしい茶褐色（`#9a5b2e`）で配置直後・完成後・見本表示（`eggplant-dengaku-pizza`）とも視認性良好。 | —（提案不要） |
| 18 | `tahini`<br>タヒニ | Legacy / 1件 / `—` | a:絵文字 `🥣` / b:Canvas 塗面 `#7b6a58` / c:Canvas 塗面 + bake filter / d:見本: `SauceHeatmapCanvas` / 注文カード: ベタ塗り | 問題なし | ごまペーストらしいグレイッシュブラウン（`#7b6a58`）で、配置直後・完成後・見本表示（`eggplant-tahini-pizza`）とも独自色として識別できる。 | —（提案不要） |
| 19 | `bbq-sauce`<br>バーベキューソース | Legacy / 1件 / `—` | a:絵文字 `🔥` / b:Canvas 塗面 `#5c3018` / c:Canvas 塗面 + bake filter / d:見本: `SauceHeatmapCanvas` / 注文カード: ベタ塗り | 問題なし | 濃いスモーキーブラウン（`#5c3018`）で配置直後・完成後・見本表示（`bbq-chicken-pizza`）とも明瞭。 | —（提案不要） |
| 20 | `soy-sauce`<br>醤油ソース | Legacy / 1件 / `—` | a:絵文字 `🫗` / b:Canvas 塗面 `#2a1a12` / c:Canvas 塗面 + bake filter / d:見本: `SauceHeatmapCanvas` / 注文カード: ベタ塗り | *要観察* | 非常に暗い黒茶（`#2a1a12`）のため、完成後のジャスト焼成でも「焦げたピザ」とやや誤認しやすい（`wasabi-beef-pizza`見本・ソース単体で確認）。 | **[P2 / PR-S1]** 色・質感：赤みを含んだ焦がし醤油の琥珀茶（明度をわずかに上げ艶を出す）へ調整し、焼成後の焦げオーバーレイ（黒茶）と混同しないようにする。 |
| 21 | `fresh-cream-sauce`<br>クリームソース | Legacy / 1件 / `—` | a:絵文字 `🧈` / b:Canvas 塗面 `#efb9b4` / c:Canvas 塗面 + bake filter / d:見本: `SauceHeatmapCanvas` / 注文カード: ベタ塗り | *要観察* | 名称は「クリームソース」だが描画色がサーモンピンク（`#efb9b4`）で、たらこクリーム用途に引っ張られた色になっている（`tarako-cream-pizza`見本・ソース単体で確認）。単体ではクリームソースと直感しにくい。 | **[P2 / PR-S1]** 色：たらこ由来のピンクではなく、温かみのあるアイボリーホワイト（`fromage-blanc-sauce`よりやや黄味寄りの生クリーム色）へ整理するか、名称/用途との整合を確認する。焼成後は縁に淡い焼き色。 |
| 22 | `okonomiyaki-sauce`<br>お好み焼きソース | Legacy / 1件 / `—` | a:絵文字 `🍶` / b:Canvas 塗面 `#5a3420` / c:Canvas 塗面 + bake filter / d:見本: `SauceHeatmapCanvas` / 注文カード: ベタ塗り | 問題なし | 濃いソース茶色（`#5a3420`）で配置直後・完成後・見本表示（`okonomiyaki-style-pizza`）ともお好み焼きソースらしく視認できる。 | —（提案不要） |
| 23 | `balsamic-vinegar`<br>バルサミコ酢 | Legacy / 1件 / `—` | a:絵文字 `🏺` / b:Canvas 塗面 `#3c1a4a` / c:Canvas 塗面 + bake filter / d:見本: `SauceHeatmapCanvas` / 注文カード: ベタ塗り | 問題なし | 深い紫黒（`#3c1a4a`）でバルサミコ酢らしい気品ある色味。配置直後・完成後・見本表示とも視認性良好。 | —（提案不要） |
| 24 | `kebab-sauce`<br>ケバブソース | Legacy / 1件 / `—` | a:SVG `kebab-sauce-swirl` / b:Canvas 塗面 `#d86a35` / c:Canvas 塗面 + bake filter / d:見本: `SauceHeatmapCanvas` / 注文カード: ベタ塗り | 問題なし | スパイシーなオレンジ茶（`#d86a35`）で配置直後・完成後・見本表示（`swedish-kebab-pizza`）とも明瞭。選択アイコンも専用SVG（`kebab-sauce-swirl`）。 | —（提案不要） |
| 25 | `yogurt-sauce`<br>ヨーグルトソース | Legacy / 1件 / `—` | a:絵文字 `🤍` / b:Canvas 塗面 `#f7f3e8` / c:Canvas 塗面 + bake filter / d:見本: `SauceHeatmapCanvas` / 注文カード: ベタ塗り | **実問題** | 色`#f7f3e8`が生地色とほぼ完全に同化し、配置直後・完成後ともにソースを塗ったかどうか判別困難（`board_all_25_sauces.png` #25）。見本表示（`reina-pepiada-pizza`等）でもソースの存在がほぼ消えている。 | **[P2 / PR-S1]** 色・質感：青みを含んだ清潔な白（`#fcfdff`系＋不透明度引き上げ＋微細な輪郭シャドウ）に変更し、生生地・焼成生地・見本表示のいずれでも「白いヨーグルトソース」が一目で分かるコントラストを確保する。焼成後はわずかにマットな乳白を維持。 |

### 5.2 チーズ全 17 種（実問題 10 / 要観察 4 / 問題なし 3）

証跡ボード：![全 17 チーズ](./screenshots/topping-visuals-2/fresh-audit-824/board_all_17_cheeses.png)

| # | 食材ID / 名称 | 区分 / レシピ数 / サイズ | 描画経路（a:選択 / b:配置直後 / c:完成後 / d:見本） | 分類 | 実画面所見（大きさ・色・形 / バランス・量感 / 配置・完成・見本） | 改善提案（実問題・要観察のみ／優先度・PR単位） |
|---:|---|---|---|---|---|---|
| 1 | `mozzarella`<br>モッツァレラ | Shop / 81件 / `l` | a:SVG `mozzarella-ball`（ドラッグ時はCSS楕円） / b:`CheesePoolCanvas`（生玉） / c:`CheesePoolCanvas`（有機メルト＋焼き斑・RESULT 0.75×免除） / d:CSS楕円 `.pizza-cheese--mozzarella` | *要観察* | PizzaStage上の配置直後・完成後は`CheesePoolCanvas`により有機的に溶け、焼き目斑も入って基準品質（問題なし）。一方、注文ボード（`PizzaThumbnail`）と調理中の見本表示（`ReferenceThumbnail`/`ReferencePreview`）では硬い28×23pxのCSS楕円（`.pizza-cheese--mozzarella`）のままで、完成時の溶け感・量感と大きく乖離している。ビスマルクでは殻付き卵と並んだ際に白塊の主役が強すぎる印象もある。 | **[P1 / PR-R1]** 見本表示：配置直後/完成後の`CheesePoolCanvas`は維持し、見本表示（`ReferencePreview`/`PizzaThumbnail`）のみ柔らかな不定形メルト形状の軽量SVG（淡クリーム＋控えめな艶）へ揃えることで、注文見本と完成ピザの印象を一致させる（golden更新Gate対象）。 |
| 2 | `gorgonzola`<br>ゴルゴンゾーラ | Shop / 4件 / `m` | a:Shop等 `🧀`・Tray/在庫は専用CSS `.pizza-cheese--gorgonzola` / b:専用CSS `.pizza-cheese--gorgonzola` / c:同CSS＋`cheeseStyle`＋RESULT 0.75× / d:同CSS | *要観察* | 専用CSS（`.pizza-cheese--gorgonzola`）で青カビ斑点は判別できるが、均整な円盤＋4つの丸点＋白枠のため、完成後（`quattro-formaggi`）でも「ボタン／サイコロ」のように硬く見え、チーズの溶け感・崩れ感が乏しい。見本・配置直後・完成後とも同一形状。 | **[P2 / PR-C2]** 形・質感・焼成差：不定形の崩した青カビチーズ片（2〜3片のまとまり、青緑の葉脈状マーブル）のplaced SVGに変更。配置直後は角のある白塊＋青緑脈、完成後は輪郭がやや広がり淡い焼き色＋青カビが沈む表現（既存`cheeseStyle`＋将来`--bake-heat`）。 |
| 3 | `parmigiano`<br>パルミジャーノ | Shop / 6件 / `s` | a:Shop等 `🧀`・Tray/在庫は専用CSS `.pizza-cheese--parmigiano` / b:専用CSS `.pizza-cheese--parmigiano` / c:同CSS＋`cheeseStyle`＋RESULT 0.75× / d:同CSS | **実問題** | 専用CSS（`.pizza-cheese--parmigiano`）が21×9pxの黄色い長方形板（-18°回転）であり、`quattro-formaggi`・`black-truffle-pizza`・PR-0比較のいずれでも「バターの角切り／付箋」に見える。配置直後・完成後・見本表示すべて同一の板状で、削り・振りかけの量感が全くない（PR #874/#875が進行中）。 | **[P1 / PR-C1]** 形・色・質感・焼成差：既存PR #874/#875の方針に沿い、直線矩形を廃して薄いカール削り片＋細粒の自然な散布表現へ置換。淡黄（`#f6e6a8`系）で`ricotta-salata`（白）・`truffle`（黒）と差別化。焼成後は縁が淡い金褐色に色づき下のチーズに馴染む表現。見本表示も後続Reference Gateで同期。 |
| 4 | `fontina`<br>フォンティーナ | Shop / 1件 / `l` | a:Shop等 `🧀`・Tray/在庫は専用CSS `.pizza-cheese--fontina` / b:専用CSS `.pizza-cheese--fontina` / c:同CSS＋`cheeseStyle`＋RESULT 0.75× / d:同CSS | **実問題** | 専用CSS（`.pizza-cheese--fontina`）がオレンジ色の光沢球体＋白縁リングになっており、`quattro-formaggi`の配置直後・完成後・見本表示すべてで「卵黄／ビー玉／みかん玉」に見える。チーズとしての溶け感・不定形さがない。 | **[P1 / PR-C2]** 形・色・質感・焼成差：白縁リングと球体グラデを廃し、柔らかな黄金クリーム色の不定形スライス／溶けかけの塊のplaced SVGへ変更。配置直後は淡い山吹色の不規則片、完成後は`cheeseStyle`の広がりと焼き色でとろけた黄金チーズに見せる。 |
| 5 | `cashew-cheese`<br>カシューチーズ | Legacy / 1件 / `s` | a:Shop等 `🧀`・Tray/在庫は汎用CSS丸 `#efe3c2` / b:汎用CSS丸 20×20px `#efe3c2` / c:同CSS丸＋`cheeseStyle`＋RESULT 0.75× / d:同CSS丸 | **実問題** | 専用CSSも`pieceVisual`も未設定で、汎用`.pizza-cheese`（20×20px単色丸＋白枠）にフォールバック。`vegan-cashew-cheese-pizza`の配置直後・完成後・見本表示すべてで正体不明のベージュ円盤に見える（`grana-padano`等と形状同一）。 | **[P2 / PR-C3]** 形・色・質感・焼成差：植物性クリームチーズらしいマットな淡ベージュの不定形スプーンすくい／小塊のplaced SVGを用意。配置直後は柔らかいなだらか塊、完成後は表面がわずかに乾いて薄い焼き色がつく表現。 |
| 6 | `grana-padano`<br>グラナ・パダーノ | Legacy / 1件 / `xs` | a:Shop等 `🧀`・Tray/在庫は汎用CSS丸 `#f1de9a` / b:汎用CSS丸 20×20px `#f1de9a` / c:同CSS丸＋`cheeseStyle`＋RESULT 0.75× / d:同CSS丸 | **実問題** | 汎用`.pizza-cheese`の単色黄丸＋白枠（サイズ`xs`で極小）。`rucola-e-grana`の配置直後・完成後・見本表示すべてで小さな黄色い点にしか見えず、削りハードチーズの量感・形状が全くない。 | **[P2 / PR-C3]** 形・色・質感・焼成差：薄く削ったフレーク片（`parmigiano`よりやや白み寄りの象牙黄、広めの薄片2〜3枚）のplaced SVGに変更。サイズクラスも`xs`のまま視認できる輪郭を設計し、焼成後は縁がわずかに香ばしく色づく表現。 |
| 7 | `cream-cheese`<br>クリームチーズ | Shop / 7件 / `l` | a:SVG `cream-cheese-block` / b:`.pizza-cheese--glyph`+SVG `cream-cheese-block` / c:同SVG＋`cheeseStyle`(1.16×・sepia)＋RESULT 0.75× / d:同SVG（`PizzaVisualPieces`/`PizzaThumbnail`） | **実問題** | `pieceVisual: cream-cheese-block`が**銀色のアルミホイル包装紙に包まれたままの直方体ブロック**を描いており、`ikura-salmon-pizza`・`pesto-salmone`・`jalapeno-popper-pizza`の配置直後・完成後・見本表示すべてで包装付き市販品がそのまま乗っている。サイズ`l`で存在感も大きすぎる。 | **[P1 / PR-C2]** 形・色・質感・焼成差：選択アイコンは現行`cream-cheese-block`（#417領域）を維持しつつ、ピザ上（placed）は**包装のない柔らかな乳白色のクリームチーズのひとすくい／角丸ダイス2〜3片**に分離。配置直後は艶のある真っ白な柔塊、完成後は角が丸く緩み縁にわずかな焼き目がつく表現。 |
| 8 | `catupiry`<br>カトゥピリ | Legacy / 2件 / `l` | a:Shop等 `🧀`・Tray/在庫は汎用CSS丸 `#f7efd8` / b:汎用CSS丸 20×20px `#f7efd8` / c:同CSS丸＋`cheeseStyle`＋RESULT 0.75× / d:同CSS丸 | **実問題** | 汎用`.pizza-cheese`の白丸＋白枠。`goat-cheese`・`paneer`と実画面上ほぼ完全に同一の白い円盤（`board_all_17_cheeses.png`）で、`brazilian-catupiry-corn-pizza`の見本・完成後では生地に埋もれて識別不能。 | **[P2 / PR-C3]** 形・色・質感・焼成差：ブラジル風カトゥピリの特徴である「絞り出した波紋／渦巻き状のクリーミーな白筋」をplaced SVGで表現。配置直後は滑らかな象牙白の絞り形、完成後は焼き目で表面がほんのりきつね色になる表現。 |
| 9 | `feta`<br>フェタ | Legacy / 3件 / `l` | a:SVG `feta-cubes` / b:`.pizza-cheese--glyph`+SVG `feta-cubes` / c:同SVG＋`cheeseStyle`(1.16×・sepia)＋RESULT 0.75× / d:同SVG（`PizzaVisualPieces`/`PizzaThumbnail`） | 問題なし | `pieceVisual: feta-cubes`の白い角切り2片が、配置直後・完成後・見本表示（`moussaka-style-pizza`等）のいずれでもフェタチーズのダイスとして明確に識別でき、サイズ・コントラストとも妥当。 | —（提案不要） |
| 10 | `ricotta`<br>リコッタ | Legacy / 2件 / `l` | a:SVG `ricotta-mound` / b:`.pizza-cheese--glyph`+SVG `ricotta-mound` / c:同SVG＋`cheeseStyle`(1.16×・sepia)＋RESULT 0.75× / d:同SVG（`PizzaVisualPieces`/`PizzaThumbnail`） | *要観察* | `pieceVisual: ricotta-mound`は白い粒感でリコッタらしさは伝わるが、底面に皿／器のような横長ベース（`path d='M12 48h40...'`）と濃い接地影が付いており、ピザ上（`pizza-bianca-ricotta`等）では小さな容器ごと乗っているように見える。 | **[P2 / PR-C2]** 形・質感・焼成差：選択アイコンは現行維持し、ピザ上（placed）では底面の皿パーツと強い接地影を外して、ふわっと落とした不定形のリコッタ塊（微細な粒ハイライト）にする。完成後は頂点にわずかな黄金色の焼き目を乗せる。 |
| 11 | `goat-cheese`<br>ヤギのチーズ | Shop / 1件 / `l` | a:Shop等 `🧀`・Tray/在庫は汎用CSS丸 `#f4f1e6` / b:汎用CSS丸 20×20px `#f4f1e6` / c:同CSS丸＋`cheeseStyle`＋RESULT 0.75× / d:同CSS丸 | **実問題** | 汎用`.pizza-cheese`の白丸＋白枠で、`catupiry`・`paneer`と見分けがつかない（`board_all_17_cheeses.png`）。`california-style-pizza`の見本・完成後でも単なる白い丸シールに見える。 | **[P2 / PR-C3]** 形・色・質感・焼成差：シェーブル（ヤギチーズ）らしい「ほろっと割れた厚めの輪切り／崩し片（チョーク状のマット白＋小さな割れ目）」をplaced SVGで作成。完成後は縁が薄くきつね色に色づく表現。 |
| 12 | `paneer`<br>パニール | Legacy / 1件 / `l` | a:Shop等 `🧀`・Tray/在庫は汎用CSS丸 `#f6f1de` / b:汎用CSS丸 20×20px `#f6f1de` / c:同CSS丸＋`cheeseStyle`＋RESULT 0.75× / d:同CSS丸 | **実問題** | 汎用`.pizza-cheese`の白丸＋白枠で、`catupiry`・`goat-cheese`と完全に区別不能。`tandoori-paneer-pizza`のカレーソース上でも白い円盤にしか見えない。 | **[P2 / PR-C3]** 形・色・質感・焼成差：パニール特有の「溶けずに形を保つ焼き目付きの角切りキューブ（2片、表面に香ばしいスパイス色の焼き面）」をplaced SVGで作成（`feta`の真っ白キューブと焼き色・角の丸みで明確に差別化）。 |
| 13 | `swiss-cheese`<br>スイスチーズ | Shop / 1件 / `l` | a:Shop等 `🧀`・Tray/在庫は汎用CSS丸 `#f1dfa0` / b:汎用CSS丸 20×20px `#f1dfa0` / c:同CSS丸＋`cheeseStyle`＋RESULT 0.75× / d:同CSS丸 | **実問題** | 汎用`.pizza-cheese`の淡黄色ベタ丸＋白枠。`board_all_17_cheeses.png`で特徴ゼロの黄色円盤になっており、スイスチーズ（穴あきチーズ）と判別できない。 | **[P2 / PR-C3]** 形・色・質感・焼成差：淡いクリームイエローの薄い角丸スライスに大小の気泡穴（2〜3個）を備えたplaced SVGへ変更。完成後は穴の縁がやや広がり溶けた艶と淡い焼き色がつく表現。 |
| 14 | `ricotta-salata`<br>リコッタサラータ | Legacy / 1件 / `l` | a:SVG `ricotta-salata-shavings` / b:`.pizza-cheese--glyph`+SVG `ricotta-salata-shavings` / c:同SVG＋`cheeseStyle`(1.16×・sepia)＋RESULT 0.75× / d:同SVG（`PizzaVisualPieces`/`PizzaThumbnail`） | 問題なし | `pieceVisual: ricotta-salata-shavings`の薄い白い削り片3枚重ねが、配置直後・完成後・見本表示（`pizza-alla-norma`等）で視認性・質感とも良好。 | —（提案不要） |
| 15 | `burrata`<br>ブッラータ | Shop / 2件 / `l` | a:SVG `burrata-torn-ball` / b:`.pizza-cheese--glyph`+SVG `burrata-torn-ball` / c:同SVG＋`cheeseStyle`(1.16×・sepia)＋RESULT 0.75× / d:同SVG（`PizzaVisualPieces`/`PizzaThumbnail`） | *要観察* | `pieceVisual: burrata-torn-ball`は巾着状の結び目でブッラータと即判別できるが、濃い接地影付きで立体的な丸ごと1玉が立っているアイコン寄りの見た目。ピザ上（`pesto-burrata-pizza`）では少し浮いて見える。 | **[P2 / PR-C2]** 形・質感：選択アイコンは現行維持し、ピザ上（placed）では接地影を弱めて少し平たく開いた「ちぎりブッラータ（外皮＋中からとろけ出すストラッチャテッラ）」の俯瞰表現に寄せると実物感が増す。 |
| 16 | `brie`<br>ブリーチーズ | Shop / 1件 / `l` | a:SVG `brie-wedge` / b:`.pizza-cheese--glyph`+SVG `brie-wedge` / c:同SVG＋`cheeseStyle`(1.16×・sepia)＋RESULT 0.75× / d:同SVG（`PizzaVisualPieces`/`PizzaThumbnail`） | 問題なし | `pieceVisual: brie-wedge`の白カビ皮＋クリーム色断面のくさび片が、`speck-e-brie`の配置直後・完成後・見本表示でブリーチーズとして明瞭に識別できる。 | —（提案不要） |
| 17 | `cheddar`<br>チェダーチーズ | Legacy / 1件 / `l` | a:Shop等 `🔶`・Tray/在庫は汎用CSS丸 `#f2a33a` / b:汎用CSS丸 20×20px `#f2a33a` / c:同CSS丸＋`cheeseStyle`＋RESULT 0.75× / d:同CSS丸 | **実問題** | 汎用`.pizza-cheese`のオレンジ単色丸＋白枠（`taco-pizza`の見本・完成後、`board_all_17_cheeses.png`）。実は`StagedGlyphs.tsx`に`cheddar-cubes`専用SVGが既に存在するが**未配線**のまま放置されている。 | **[P1 / PR-C3]** 形・色・質感・焼成差：既存の未配線`cheddar-cubes`（またはシュレッド/薄片のplaced版）を接続・調整し、鮮やかなチェダー橙の角切り／シュレッド片として描画する。完成後は縁が丸く溶けて艶が増す表現。 |

### 5.3 具材（トッピング）全 95 種（実問題 35 / 要観察 20 / 問題なし 40）

証跡ボード：
- 絵文字描画 40 種（`pieceVisual` なし）：![絵文字具材 40 種](./screenshots/topping-visuals-2/fresh-audit-824/board_toppings_emoji_40.png)
- 専用 SVG 描画 55 種（前半 1–28）：![SVG 具材 1/2](./screenshots/topping-visuals-2/fresh-audit-824/board_toppings_svg_1.png)
- 専用 SVG 描画 55 種（後半 29–55）：![SVG 具材 2/2](./screenshots/topping-visuals-2/fresh-audit-824/board_toppings_svg_2.png)
- 全 137 食材カバー 66 レシピの見本表示（左：`PizzaThumbnail` / 右：`ReferencePreview`）：
  - 前半 1–33：![見本 1/2](./screenshots/topping-visuals-2/fresh-audit-824/board_refs_1.png)
  - 後半 34–66：![見本 2/2](./screenshots/topping-visuals-2/fresh-audit-824/board_refs_2.png)

| # | 食材ID / 名称 | 区分 / レシピ数 / サイズ | 描画経路（a:選択 / b:配置直後 / c:完成後 / d:見本） | 分類 | 実画面所見（大きさ・色・形 / バランス・量感 / 配置・完成・見本） | 改善提案（実問題・要観察のみ／優先度・PR単位） |
|---:|---|---|---|---|---|---|
| 1 | `basil`<br>バジル | Shop / 5件 / `xl` | a:SVG `basil-leaves` / b:絵文字 `🌿` / c:絵文字 `🌿`＋ハーブ弱ロースト＋RESULT 0.75× / d:絵文字 `🌿` | *要観察* | PR #917で選択アイコンは`basil-leaves`専用SVGになったが、`pieceVisual`未設定のため配置直後・完成後・見本表示（`margherita`・`melanzane-pizza`）は絵文字`🌿`（シダ・細葉の枝）のまま。アイコンとピザ上で別植物に見え、バジル特有の丸く艶のある葉形ではない。 | **[P1 / PR-T2]** 形・色・質感・焼成差：選択アイコン（`basil-leaves`）とは責務を分けつつ、ピザ上は「ちぎった丸みのあるスイートバジル生葉 2枚（濃い緑＋淡い葉脈ハイライト、自然な重なり）」のplaced SVGにする。`bakeRoastResistant: true`は維持し、配置直後は瑞々しい明緑、完成後は少ししんなりした深緑へ穏やかに変化させる。 |
| 2 | `garlic`<br>にんにく | Shop / 10件 / `s` | a:絵文字 `🧄` / b:絵文字 `🧄` / c:絵文字 `🧄`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🧄` | **実問題** | 絵文字`🧄`（皮付きの丸ごとニンニク1玉）がそのまま置かれる。`marinara`・`puttanesca-pizza`等の配置直後・完成後・見本表示すべてで、未調理の丸ごとニンニク玉が乗っていてピザの具材に見えない（使用10レシピ）。 | **[P1 / PR-T3]** 形・色・質感・焼成差：薄い半透明アイボリーの「ニンニクスライス 2〜3枚（中央に微細な芽芯の輪郭）」のplaced SVGに変更。配置直後は白っぽい生スライス、完成後は縁が香ばしいきつね色（ガーリックチップ寄り）に色づく表現。 |
| 3 | `oregano`<br>オレガノ | Shop / 10件 / `xs` | a:SVG `oregano-flakes` / b:SVG `oregano-flakes` / c:同SVG＋ハーブ弱ロースト＋RESULT 0.75× / d:SVG `oregano-flakes` | *要観察* | `pieceVisual: oregano-flakes`（`OreganoPile`）は緑の三角山型。配置直後・完成後・見本表示（`marinara`・`ratatouille-pizza`等、使用10レシピ）でサイズ`xs`（RESULT時約15px）に縮小されると細かい葉片が潰れて「小さな緑の山／苔」に見えやすい。`herbGlyphs.tsx`に視認性改善候補`OreganoPileB2`が存在するが未採用。 | **[P2 / PR-T6]** 形・質感・バランス：ピザ上（placed）では1つの三角山ではなく、**乾燥オレガノの粗い小片が5〜6片ふわっと散った配置**（山型シルエット＋底面影を外す）にするとピザ上の実物感と`xs`での視認性が上がる（または`OreganoPileB2`のコントラスト強化を検証）。 |
| 4 | `cherry-tomato`<br>チェリートマト | Shop / 1件 / `s` | a:絵文字 `🍅` / b:絵文字 `🍅` / c:絵文字 `🍅`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🍅` | *要観察* | 絵文字`🍅`（ヘタ付き丸ごとトマト、サイズ`s`）のためミニトマトとして一応読めるが、絵文字特有の光沢・立体感が専用SVG（`tomato-slice`等）とタッチ不一致。配置直後・完成後・見本（`genovese`）とも未カットで焼成感も乏しい。 | **[P2 / PR-T6]** 形・色・質感・焼成差：半分にカットしたチェリートマト 2片（真っ赤な果皮＋ジューシーな種室断面、ヘタなし）のplaced SVG（Style Lock V2準拠）に置き換え。焼成後は皮が少ししわ寄り艶が増す表現。 |
| 5 | `egg`<br>たまご | Shop / 5件 / `l` | a:絵文字 `🥚` / b:絵文字 `🥚` / c:絵文字 `🥚`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🥚` | **実問題** | 【最優先 P0 確認済み】絵文字`🥚`（殻付き生卵）がそのまま置かれ、**黄身も白身も一切存在しない**。注文ボードでは右上に殻卵1個、見本ポップオーバー（`bismarck`）ではモッツァレラ3白丸＋中央の殻卵1個が「顔」状に見える。完成後RESULTでは`0.75×`縮小されて溶けモッツァレラより小さく、iPhone（Apple Color Emojiの白い殻）ではチーズ塊と直接混同する（使用5レシピ）。 | **[P0 / PR-P0-Egg]** 形・色・質感・焼成差：1ピース＝**白身と黄身が一体となった目玉焼き1個**のplaced SVGを新規作成（複数個に見えない単一体、自然な非対称輪郭）。中心に鮮やかな濃黄〜山吹色の丸い黄身（艶ハイライト付き）、周囲にモッツァレラのクリーム白と区別できる「薄く透け感のある白身＋わずかに波打つ縁」を描く。サイズも見本・RESULTともに主役として読める足跡（`l`相当でRESULT縮小耐性のある黄身面積）を確保。焼成前は半透明気味の生白身＋生黄身、焼成後は白身が不透明白＋外縁に薄い香ばしい焼き色、黄身は半熟の鮮やかな山吹色を保つ（第1段階は既存フィルタで黄身鮮度を保つ色設計、第2段階で`--bake-heat`対応）。見本表示もReference Gateで同期必須。 |
| 6 | `mushroom`<br>マッシュルーム | Shop / 5件 / `m` | a:SVG `button-mushrooms` / b:絵文字 `🍄` / c:絵文字 `🍄`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🍄` | **実問題** | PR #917で選択アイコンは茶色の`button-mushrooms`専用SVGになったが、`pieceVisual`未設定のため配置直後・完成後・見本表示（`prosciutto-funghi`・`veggie-supreme-pizza`等、使用5レシピ）は**赤地に白斑点の毒キノコ絵文字`🍄`**のまま（Issue #824コメントの観察と完全一致）。 | **[P1 / PR-T2]** 形・色・質感・焼成差：選択アイコン（丸ごとマッシュルーム）と分け、ピザ上は**T字断面の薄切りマッシュルームスライス 2〜3枚**（淡ベージュの果肉＋茶色の傘縁＋薄茶のひだ）のplaced SVGにする。焼成後は水分が抜けて縁が茶色く縮んだロースト感を出す。 |
| 7 | `onion`<br>たまねぎ | Shop / 22件 / `s` | a:絵文字 `🧅` / b:絵文字 `🧅` / c:絵文字 `🧅`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🧅` | **実問題** | 絵文字`🧅`（茶色い薄皮付き丸ごと玉ねぎ1玉）がそのまま配置される。使用**22レシピ**と具材中最多クラスにもかかわらず、`veggie-supreme-pizza`・`goulash-pizza`・`pizza-moscow`等の配置直後・完成後・見本表示すべてで皮付き丸玉が乗っており不自然さが極めて目立つ。 | **[P1 / PR-T3]** 形・色・質感・焼成差：**薄切りオニオンリング／半月スライス 2〜3片**（白〜淡紫の層状リング、内側に透け感）のplaced SVGを作成。配置直後はパリッとした白リング、完成後は透明感と淡い飴色の焼き目が出る表現。見本表示にも反映。 |
| 8 | `sausage`<br>ソーセージ | Shop / 10件 / `m` | a:SVG `sausage-slices` / b:SVG `sausage-slices` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `sausage-slices` | 問題なし | `pieceVisual: sausage-slices`の濃い焼き色＋脂粒入り2枚スライスが、配置直後・完成後・見本表示（`meat-lovers`・`salsiccia-e-friarielli`等、使用10レシピ）で明確にソーセージとして識別できる。 | —（提案不要） |
| 9 | `pepperoni`<br>ペパロニ | Shop / 3件 / `m` | a:絵文字 `🔴` / b:絵文字 `🔴` / c:絵文字 `🔴`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🔴` | **実問題** | 絵文字`🔴`（単なる真っ赤なベタ円）で、肉感・脂粒・焼き縮みがゼロ。`meat-lovers`の配置直後・完成後・見本表示すべてで赤い丸シールに見え、サイズ`m`ながらベタ塗り面積が大きいため隣接食材を圧迫する。 | **[P1 / PR-T1]** 形・色・質感・焼成差：深紅の薄切りペパロニ 2枚重ね（細かい白〜淡桃の脂粒、わずかに波打つ縁、内側に軽い皿状の反り影）のplaced SVGを作成。配置直後は平らな赤スライス、完成後は縁が濃赤茶にカリッと焦げて油艶が出る表現。 |
| 10 | `anchovy`<br>アンチョビ | Shop / 2件 / `s` | a:絵文字 `🐟` / b:絵文字 `🐟` / c:絵文字 `🐟`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🐟` | **実問題** | 絵文字`🐟`（丸ごとの青い生き魚）がそのまま置かれる。`puttanesca-pizza`等の配置直後・完成後・見本表示すべてで小魚キャラクターが泳いでいるように見え、塩漬けフィレに見えない。 | **[P1 / PR-T4]** 形・色・質感・焼成差：細長い茶銀色の「アンチョビフィレ 2本（やや波打つ細身、銀皮の光沢ラインと赤茶の身）」のplaced SVGへ変更。焼成後はやや縮んで油艶が増す表現。 |
| 11 | `tuna`<br>ツナ | Shop / 3件 / `m` | a:絵文字 `🐠` / b:絵文字 `🐠` / c:絵文字 `🐠`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🐠` | **実問題** | 絵文字`🐠`（黄色と黒縞の熱帯魚エンゼルフィッシュ）がそのまま置かれる。配置直後・完成後・見本表示すべてで熱帯魚がピザに乗っており食材として破綻している（使用3レシピ）。 | **[P1 / PR-T4]** 形・色・質感・焼成差：ほぐしたフレーク状のツナ塊（淡いピンクベージュの繊維束が2〜3房重なる不定形）のplaced SVGを作成。焼成後は表面の繊維端がほんのり香ばしく色づく表現。 |
| 12 | `rosemary`<br>ローズマリー | Shop / 4件 / `xs` | a:SVG `rosemary-sprigs` / b:SVG `rosemary-sprigs` / c:同SVG＋ハーブ弱ロースト＋RESULT 0.75× / d:SVG `rosemary-sprigs` | 問題なし | `pieceVisual: rosemary-sprigs`の枝付き針葉2本が、配置直後・完成後・見本表示（`pizza-bianca-ricotta`等）でローズマリーとして鮮明に識別でき、`bakeRoastResistant: true`により焼成後も緑を保っている。 | —（提案不要） |
| 13 | `bacon`<br>ベーコン | Shop / 9件 / `l` | a:SVG `bacon-rashers` / b:絵文字 `🥓` / c:絵文字 `🥓`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🥓` | *要観察* | PR #917で選択アイコンは`bacon-rashers`専用SVGになったが、`pieceVisual`未設定のため配置直後・完成後・見本表示（`breakfast-pizza`等、使用9レシピ）は絵文字`🥓`のまま。ベーコン帯とは読めるが、選択アイコンと絵柄が違い、絵文字調の光沢のまま焼成前後のカリッと感・脂身の質感差が弱い。 | **[P1 / PR-T2]** 形・色・質感・焼成差：ピザ上用の**カット済み短冊ベーコン片 2〜3枚**（赤身＋クリーム色脂身の層、少し反った厚み）のplaced SVGをStyle Lock V2で統一。配置直後はピンク寄りの生ベーコン、完成後は赤身が深茶赤に縮み脂身が透けて縁がカリッと焦げる表現。 |
| 14 | `ham`<br>ハム | Shop / 8件 / `m` | a:絵文字 `🍖` / b:絵文字 `🍖` / c:絵文字 `🍖`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🍖` | **実問題** | 絵文字`🍖`（マンガ風の骨付き肉塊）がそのまま置かれる。`hawaiian`・`meat-lovers`・`capricciosa`等（使用8レシピ）の配置直後・完成後・見本表示すべてで骨付き肉が乗っており、他食材との縮尺・リアルさから大きく逸脱。 | **[P1 / PR-T1]** 形・色・質感・焼成差：薄切りのロゼピンク色ハム片（やや波打つ角丸・扇形の薄切り 2枚重ね、薄い脂筋）のplaced SVGに変更。配置直後は柔らかい淡ピンク、完成後は縁が薄くカールして香ばしい焼き色がつく表現。 |
| 15 | `black-olive`<br>ブラックオリーブ | Shop / 13件 / `s` | a:絵文字 `⚫` / b:絵文字 `⚫` / c:絵文字 `⚫`＋通常ロースト＋RESULT 0.75× / d:絵文字 `⚫` | *要観察* | 絵文字`⚫`（単色の黒い塗りつぶし円）。サイズ`s`のため完成後RESULT（`veggie-supreme-pizza`・`puttanesca-pizza`等、使用13レシピ）では約12pxの小さな黒点になり、種抜き輪切りの穴や艶がなく「焦げ粒／黒ゴマ」に近く見える（#824コメントでは一応黒円盤として読めたとの評価もあり要観察とする）。 | **[P2 / PR-T6]** 形・色・質感・焼成差：中央に穴の空いた**輪切りブラックオリーブ 2〜3枚**（濃紫黒のリング＋内側の暗い空洞＋表面のオイル艶ハイライト）のplaced SVGへ改善。サイズ`s`でも穴と艶で一目でオリーブと識別でき、量感も適正化。 |
| 16 | `capers`<br>ケッパー | Shop / 1件 / `xs` | a:SVG `caper-cluster` / b:SVG `caper-cluster` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `caper-cluster` | 問題なし | `pieceVisual: caper-cluster`のオリーブ緑の蕾3粒が、配置直後・完成後・見本表示（`puttanesca-pizza`）でケッパーらしいサイズ・色・形として妥当。 | —（提案不要） |
| 17 | `clam`<br>あさり | Shop / 4件 / `s` | a:SVG `clam-valve` / b:SVG `clam-valve` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `clam-valve` | 問題なし | `pieceVisual: clam-valve`の殻模様入りあさりが、配置直後・完成後・見本表示（`pescatore`・`frutti-di-mare`等）で明瞭に識別できる。 | —（提案不要） |
| 18 | `corn`<br>コーン | Shop / 5件 / `xs` | a:絵文字 `🌽` / b:絵文字 `🌽` / c:絵文字 `🌽`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🌽` | **実問題** | 絵文字`🌽`（緑の皮付き丸ごとトウモロコシ1本、サイズ`xs`）。`brazilian-catupiry-corn-pizza`・`pizza-salad`等（使用5レシピ）の配置直後・完成後・見本表示すべてで極小の皮付き丸ごとトウモロコシになっており、コーン粒の量感がない。 | **[P1 / PR-T3]** 形・色・質感・焼成差：明るい黄色の**スイートコーン粒 5〜7粒のまとまり**（少し不揃いな丸角粒＋淡い白ハイライト）のplaced SVGに変更。焼成後は粒の先端にほんのり焼き目が入る表現。 |
| 19 | `eggplant`<br>ナス | Shop / 12件 / `m` | a:絵文字 `🍆` / b:絵文字 `🍆` / c:絵文字 `🍆`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🍆` | **実問題** | 【最優先 P0 確認済み】絵文字`🍆`（ヘタ付き丸ごと生ナス）がそのまま配置される。`melanzane-pizza`・`ratatouille-pizza`・`eggplant-dengaku-pizza`等（使用**12レシピ**）の配置直後・完成後・見本表示すべてで未調理の丸ごとナスが小さく置かれており、果肉・焼き色が皆無。 | **[P0 / PR-P0-Eggplant]** 形・色・質感・焼成差：既存の未配線PR #782（`EggplantGlyph`輪切りA案）を再利用し、`ingredients.ts`の`pieceVisual`は**絶対に付けず**（#749 Fryの`canFryIngredient('eggplant')`休眠を維持）placedVisualsレジストリ経由で接続。濃い紫の皮＋淡クリーム果肉＋微細な種点の輪切り（または半月切り）2片とし、焼成前は淡白な果肉、完成後は果肉が柔らかく飴色寄り・皮縁が香ばしく色づく表現。見本表示もReference Gateで同期。 |
| 20 | `fresh-tomato`<br>トマト | Shop / 12件 / `m` | a:SVG `tomato-slice` / b:SVG `tomato-slice` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `tomato-slice` | 問題なし | `pieceVisual: tomato-slice`の非対称輪切り＋種室断面が非常に写実的で、配置直後・完成後・見本表示（`pesto-pollo`・`veggie-supreme-pizza`等、使用12レシピ）のいずれでも基準品質。 | —（提案不要） |
| 21 | `pineapple`<br>パイナップル | Shop / 3件 / `m` | a:SVG `pineapple-wedges` / b:SVG `pineapple-wedges` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `pineapple-wedges` | 問題なし | 【P2 優先確認済み】`pieceVisual: pineapple-wedges`の黄色い扇形カット果肉2片が、配置直後・完成後・見本表示（`hawaiian`・`pizza-overload`等）で明確にパイナップルと識別でき、サイズ・量感とも妥当。 | —（提案不要） |
| 22 | `potato`<br>じゃがいも | Legacy / 2件 / `m` | a:絵文字 `🥔` / b:絵文字 `🥔` / c:絵文字 `🥔`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🥔` | **実問題** | 絵文字`🥔`（泥・芽点付きの丸ごと茶色じゃがいも）がそのまま配置される。`pesto-patate`等の配置直後・完成後・見本表示すべてで未調理の丸ごと芋が乗っている。 | **[P1 / PR-T3]** 形・色・質感・焼成差：皮付き（または皮むき）の**薄切りスライス／くし切りポテト 2〜3片**（淡黄色のホクホク果肉＋薄い茶皮縁）のplaced SVGに変更。完成後は表面に黄金色の焼き目が付く表現。 |
| 23 | `chicken`<br>チキン | Shop / 9件 / `m` | a:絵文字 `🍗` / b:絵文字 `🍗` / c:絵文字 `🍗`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🍗` | **実問題** | 【P1 優先確認済み】絵文字`🍗`（骨付きチキンレッグ／ドラムスティック）がそのまま置かれる。`pesto-pollo`・`bbq-chicken-pizza`・`thai-chicken-pizza`・`peruvian-aji-amarillo`等（使用**9レシピ**）の配置直後・完成後・見本表示すべてで骨付き脚が3本乗っており、ピザの具材として不自然。 | **[P1 / PR-T1]** 形・色・質感・焼成差：骨なしの**一口大ローストチキン切り身 2〜3片**（不規則な丸みのある白〜淡茶の鶏肉繊維＋表面にこんがりグリル焼き目）のplaced SVGへ変更。配置直後は淡い火入れ鶏肉色、完成後は焼き目が濃くなり艶が増す表現。 |
| 24 | `shrimp`<br>エビ | Shop / 4件 / `m` | a:SVG `shrimp-curl` / b:SVG `shrimp-curl` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `shrimp-curl` | 問題なし | `pieceVisual: shrimp-curl`の尾付きむきエビが、配置直後・完成後・見本表示（`pescatore`・`yuzu-shrimp-pizza`等）で写実的かつ視認性良好。 | —（提案不要） |
| 25 | `parsley`<br>パセリ | Shop / 5件 / `xs` | a:絵文字 `☘️` / b:絵文字 `☘️` / c:絵文字 `☘️`＋ハーブ弱ロースト＋RESULT 0.75× / d:絵文字 `☘️` | **実問題** | 絵文字`☘️`（アイルランドの三つ葉シャムロック、サイズ`xs`）。`vongole`・`pescatore`等（使用5レシピ）の配置直後・完成後・見本表示すべてでクローバー記号に見え、刻みパセリに見えない。 | **[P2 / PR-T5]** 形・色・質感・焼成差：濃緑の**刻みパセリ／イタリアンパセリの小葉ちらし**（ギザギザのある細片5〜6片）のplaced SVGへ変更。`bakeRoastResistant: true`維持で焼成後も鮮やかな緑を保つ。 |
| 26 | `bell-pepper`<br>パプリカ | Shop / 5件 / `m` | a:SVG `bell-pepper-quarter` / b:SVG `bell-pepper-quarter` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `bell-pepper-quarter` | *要観察* | 【P2 優先確認済み】`pieceVisual: bell-pepper-quarter`は赤い縦割りパプリカ断面だが、トマトソース上（`ratatouille-pizza`等、使用5レシピ）で完成後サイズに縮小されると「半割りリンゴ／イチゴ／ハート」にもやや見える。 | **[P2 / PR-T6]** 形・色・質感：赤一色の縦割り1片ではなく、**黄パプリカ＋赤パプリカの細切り短冊（または波打つ肉厚スライス 2本）**のplaced SVGにするとトマトソース上でもコントラストが立ち、リンゴ・イチゴとの誤認が解消する。焼成後は縁にわずかな焼き目。 |
| 27 | `zucchini`<br>ズッキーニ | Shop / 3件 / `m` | a:絵文字 `🥒` / b:絵文字 `🥒` / c:絵文字 `🥒`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🥒` | **実問題** | 絵文字`🥒`（丸ごとの緑きゅうり1本）がそのまま置かれる。`ratatouille-pizza`・`vegan-cashew-cheese-pizza`等（使用3レシピ）の配置直後・完成後・見本表示すべてで未カットのきゅうり1本に見える。 | **[P1 / PR-T3]** 形・色・質感・焼成差：濃い深緑の皮＋淡黄白の緻密な果肉（きゅうりの透明感ある淡緑果肉と差別化）を持つ**輪切りズッキーニ 2枚**のplaced SVGに変更。完成後は表面にうっすらグリル焼き色が入る表現。 |
| 28 | `almond`<br>アーモンド | Legacy / 1件 / `s` | a:絵文字 `🥜` / b:絵文字 `🥜` / c:絵文字 `🥜`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🥜` | **実問題** | 絵文字`🥜`（殻付きピーナッツ）が使われており、**別食材（落花生）**になっている。`pesto-trapanese`の配置直後・完成後・見本表示すべてで殻付きピーナッツが乗っている。 | **[P2 / PR-T5]** 形・色・質感・焼成差：茶皮またはローストした**スライスアーモンド／粒アーモンド 3〜4片**（先端が尖った涙型の淡クリーム薄片＋茶縁）のplaced SVGに変更。焼成後は縁が香ばしいきつね色になる表現。 |
| 29 | `pine-nuts`<br>松の実 | Legacy / 1件 / `xs` | a:絵文字 `🌰` / b:絵文字 `🌰` / c:絵文字 `🌰`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🌰` | **実問題** | 絵文字`🌰`（丸ごとの栗）が使われており、**別食材（栗）**に見える。`baba-ganoush-pizza`の配置直後・完成後・見本表示すべてで茶色い栗が乗っている。 | **[P2 / PR-T5]** 形・色・質感・焼成差：象牙色〜淡黄色の細長い涙型**松の実 4〜5粒**のplaced SVGへ変更。焼成後は先端に香ばしい薄茶のロースト色が入る表現。 |
| 30 | `prosciutto-crudo`<br>生ハム | Shop / 5件 / `xl` | a:絵文字 `🍥` / b:絵文字 `🍥` / c:絵文字 `🍥`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🍥` | **実問題** | 【#824 コメント確認済み】絵文字`🍥`（ピンク渦巻きのなると巻き、サイズ`xl`＝1.3×）がそのまま置かれる。`prosciutto-funghi`・`rucola-e-grana`・`speck-e-brie`等（使用5レシピ）の配置直後・完成後・見本表示すべてで**巨大ななると巻き**が目立ち、最も違和感の大きい食材の1つ。 | **[P1 / PR-T1]** 形・色・質感・焼成差：薄く透け感のある**ドレープ状に折りたたんだ生ハム薄切り 1〜2枚**（深いルビーピンクの赤身＋繊細な白脂のマーブル、柔らかなひだ影）のplaced SVGを作成。サイズ`xl`を活かしてふわっと広がる自然な量感にし、焼成後は縁が少し縮んで深い赤茶寄りに変化（後乗せレシピでは瑞々しい生ピンク維持）。 |
| 31 | `green-pepper`<br>ピーマン | Shop / 4件 / `m` | a:SVG `green-pepper-strips` / b:SVG `green-pepper-strips` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `green-pepper-strips` | 問題なし | 【P2 優先確認済み】`pieceVisual: green-pepper-strips`の緑のピーマン輪切り2個が、配置直後・完成後・見本表示（`veggie-supreme-pizza`・`tandoori-paneer-pizza`等）で非常に写実的かつ判別しやすい（#824コメントの好評評価とも一致）。 | —（提案不要） |
| 32 | `salami`<br>サラミ | Legacy / 1件 / `m` | a:絵文字 `🟤` / b:絵文字 `🟤` / c:絵文字 `🟤`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🟤` | **実問題** | 絵文字`🟤`（単色の茶色いベタ円）で、肉感・脂粒ゼロ。`calabresa-argentina`の配置直後・完成後・見本表示すべてで大きな茶色の丸シールに見える。 | **[P1 / PR-T1]** 形・色・質感・焼成差：ペパロニ（鮮紅）より落ち着いた暗赤茶の**薄切りサラミ 2枚**（粗めの白い脂粒が点在する断面＋薄い外皮縁）のplaced SVGへ変更。焼成後は縁がわずかに反って艶が出る表現。 |
| 33 | `arugula`<br>ルッコラ | Shop / 5件 / `xl` | a:SVG `arugula-leaves` / b:SVG `arugula-leaves` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `arugula-leaves` | 問題なし | 【P2 優先確認済み】`pieceVisual: arugula-leaves`の切れ込みあるルッコラ葉束が、サイズ`xl`も含め配置直後・完成後・見本表示（`rucola-e-grana`・`california-style-pizza`等）で写実的・好バランス（#824コメント評価とも一致）。 | —（提案不要） |
| 34 | `lemon`<br>レモン | Shop / 4件 / `m` | a:絵文字 `🍋` / b:絵文字 `🍋` / c:絵文字 `🍋`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🍋` | **実問題** | 絵文字`🍋`（丸ごとレモン1個）がそのまま配置される。`shirasu-pizza`・`pesto-salmone`・`pizza-asparagi-limone`等（使用4レシピ）の配置直後・完成後・見本表示すべてで切っていないレモンが丸ごと乗っている。 | **[P1 / PR-T3]** 形・色・質感・焼成差：鮮やかな黄色の皮＋白い内皮＋放射状の淡黄果肉房が見える**薄い半月切り／輪切りレモンスライス 1〜2枚**のplaced SVGに変更（`orange-slices`と色・半月形で明確に区別）。焼成後（POST_BAKE含む）は瑞々しい透け感を保つ。 |
| 35 | `salmon`<br>サーモン | Shop / 3件 / `l` | a:SVG `salmon-fillet` / b:SVG `salmon-fillet` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `salmon-fillet` | 問題なし | 【P2 優先確認済み】`pieceVisual: salmon-fillet`のサーモンピンク＋白脂縞の切り身が、配置直後・完成後・見本表示（`pesto-salmone`・`ikura-salmon-pizza`・`pizza-moscow`）で明瞭にサーモンと識別できる。 | —（提案不要） |
| 36 | `salt-cod`<br>塩ダラ | Legacy / 1件 / `l` | a:絵文字 `🐡` / b:絵文字 `🐡` / c:絵文字 `🐡`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🐡` | **実問題** | 絵文字`🐡`（トゲのある丸いフグ）がそのまま配置される。`bacalhau`の配置直後・完成後・見本表示すべてで生きたフグが3匹乗っており食材として破綻。 | **[P1 / PR-T4]** 形・色・質感・焼成差：白身魚の**ほぐした塩ダラ（バカラオ）の身片 2〜3房**（象牙白の層状フレーク＋わずかな焼き色）のplaced SVGへ変更。焼成後は繊維の角にきつね色の焦げ目が入る表現。 |
| 37 | `baked-beans`<br>ベイクドビーンズ | Shop / 1件 / `s` | a:絵文字 `🫘` / b:絵文字 `🫘` / c:絵文字 `🫘`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🫘` | *要観察* | 絵文字`🫘`（茶色い豆3粒）で豆自体は読めるが、絵文字調の光沢とトマト煮込み感の欠如があり、他の専用SVG具材とタッチがやや浮く（`full-english-pizza`で確認）。 | **[P2 / PR-T6]** 形・色・質感・焼成差：トマトソースをまとったオレンジ茶色の小粒豆 4〜5粒のまとまり（Style Lock V2準拠のplaced SVG）へ統一し、焼成後はソースが少し煮詰まった艶を出す。 |
| 38 | `palm-heart`<br>パルミット | Legacy / 1件 / `l` | a:絵文字 `🌴` / b:絵文字 `🌴` / c:絵文字 `🌴`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🌴` | **実問題** | 絵文字`🌴`（南国のヤシの木丸ごと）がそのまま配置される。`palmito-pizza`の配置直後・完成後・見本表示すべてでヤシの木が3本生えており食材に見えない。 | **[P1 / PR-T3]** 形・色・質感・焼成差：パルミット（ヤシの芽の水煮）の実物どおり、**象牙白〜淡クリームの輪切り円筒スライス 2〜3枚**（同心円状の層模様）のplaced SVGに変更。焼成後は表面にほんのり焼き色が付く表現。 |
| 39 | `sauerkraut`<br>ザワークラウト | Legacy / 1件 / `m` | a:絵文字 `🥫` / b:絵文字 `🥫` / c:絵文字 `🥫`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🥫` | **実問題** | 絵文字`🥫`（密閉された金属缶詰）がそのまま配置される。`polish-kielbasa`の配置直後・完成後・見本表示すべてで缶詰ごと焼かれている。 | **[P1 / PR-T3]** 形・色・質感・焼成差：淡い黄金白〜薄黄色の**細切り発酵キャベツのひと掴み**（`cabbage-shreds`より細く柔らかい曲線束、わずかな艶）のplaced SVGに変更。焼成後は端に薄い焼き目が入る表現。 |
| 40 | `pork`<br>豚肉 | Shop / 3件 / `m` | a:絵文字 `🐖` / b:絵文字 `🐖` / c:絵文字 `🐖`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🐖` | **実問題** | 絵文字`🐖`（生きたピンクのブタ全身）がそのまま配置される。`cuban-pizza`・`okonomiyaki-style-pizza`等（使用3レシピ）の配置直後・完成後・見本表示すべてでピンクのブタが立っており破綻。 | **[P1 / PR-T1]** 形・色・質感・焼成差：香ばしく火入れした**薄切りローストポーク／プルドポーク片 2〜3片**（淡茶ピンクの肉質＋白い脂縁＋焼き色）のplaced SVGへ変更（`beef`の赤身角切り・`ham`のピンク薄切りと色形で差別化）。 |
| 41 | `friarielli`<br>フリアリエッリ | Legacy / 1件 / `xl` | a:絵文字 `🥦` / b:絵文字 `🥦` / c:絵文字 `🥦`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🥦` | **実問題** | 絵文字`🥦`（太い茎のブロッコリー木、サイズ`xl`）がそのまま配置される。`salsiccia-e-friarielli`の配置直後・完成後・見本表示すべてで巨大なブロッコリーになっており、菜の花系の葉茎野菜（フリアリエッリ）に見えない。 | **[P2 / PR-T5]** 形・色・質感・焼成差：細い茎＋濃い緑のギザギザ葉＋小さな蕾をまとめた**ソテー済みフリアリエッリ（菜の花系）の小束**のplaced SVGに変更。焼成後はオイルが絡んだ深緑のしんなり感を出す。 |
| 42 | `jalapeno`<br>ハラペーニョ | Legacy / 1件 / `s` | a:絵文字 `🟩` / b:絵文字 `🟩` / c:絵文字 `🟩`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🟩` | **実問題** | 絵文字`🟩`（単色の緑四角ブロック）がそのまま配置される。`jalapeno-popper-pizza`の配置直後・完成後・見本表示すべてで緑の正方形タイルにしか見えない。 | **[P1 / PR-T3]** 形・色・質感・焼成差：濃い緑の皮＋淡緑の内壁＋中央に白い種と仕切りが見える**輪切りハラペーニョ 2〜3枚**（`green-pepper`の角張ったピーマン輪切りより小さく丸い円形輪切りで差別化）のplaced SVGに変更。 |
| 43 | `sardine`<br>イワシ | Legacy / 1件 / `l` | a:絵文字 `🎏` / b:絵文字 `🎏` / c:絵文字 `🎏`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🎏` | **実問題** | 絵文字`🎏`（ポール付きの鯉のぼり）がそのまま配置される。`pizza-moscow`の配置直後・完成後・見本表示すべてで鯉のぼりが翻っており破綻。 | **[P1 / PR-T4]** 形・色・質感・焼成差：青銀色の皮と小ぶりな背身を持つ**オイルサーディンの開き身 1〜2尾分**（アンチョビより太く青銀皮が鮮明）のplaced SVGへ変更。焼成後は皮目に香ばしい焼き色が入る表現。 |
| 44 | `hot-dog`<br>ホットドッグ | Legacy / 1件 / `l` | a:SVG `hot-dog-in-bun` / b:SVG `hot-dog-slices` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `hot-dog-slices` | 問題なし | `iconVisual: hot-dog-in-bun`（パン挟み選択アイコン）と`pieceVisual: hot-dog-slices`（輪切りソーセージ3枚）の責務分離が実装済みの唯一の好例。配置直後・完成後・見本表示（`pizza-overload`）とも妥当。 | —（提案不要） |
| 45 | `avocado`<br>アボカド | Shop / 2件 / `l` | a:絵文字 `🥑` / b:絵文字 `🥑` / c:絵文字 `🥑`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🥑` | **実問題** | 絵文字`🥑`（大きな茶色の種が入ったままの半割りアボカド、サイズ`l`）がそのまま配置される。`california-style-pizza`・`reina-pepiada-pizza`の配置直後・完成後・見本表示すべてで種付き半玉がそのまま乗っている。 | **[P2 / PR-T5]** 形・色・質感・焼成差：種を外した**くし切り／三日月スライスのアボカド 2〜3片**（外縁が深緑〜黄緑、内側がクリーミーな淡黄緑のグラデーション風多層パス）のplaced SVGに変更。 |
| 46 | `artichoke`<br>アーティチョーク | Shop / 1件 / `m` | a:SVG `artichoke-quarter` / b:SVG `artichoke-quarter` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `artichoke-quarter` | 問題なし | `pieceVisual: artichoke-quarter`のくし切りアーティチョーク芯が、配置直後・完成後・見本表示（`spinach-artichoke-pizza`）で明瞭かつ均整が取れている。 | —（提案不要） |
| 47 | `spinach`<br>ほうれん草 | Shop / 1件 / `xl` | a:SVG `spinach-leaves` / b:SVG `spinach-leaves` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `spinach-leaves` | 問題なし | `pieceVisual: spinach-leaves`の濃緑ほうれん草2葉が、サイズ`xl`で配置直後・完成後・見本表示（`spinach-artichoke-pizza`）とも明瞭かつ自然な量感。 | —（提案不要） |
| 48 | `mint`<br>ミント | Legacy / 2件 / `xs` | a:絵文字 `🍀` / b:絵文字 `🍀` / c:絵文字 `🍀`＋ハーブ弱ロースト＋RESULT 0.75× / d:絵文字 `🍀` | **実問題** | 絵文字`🍀`（四つ葉のクローバー、サイズ`xs`）。配置直後・完成後・見本表示すべてでクローバー記号に見え、ミントの葉に見えない（使用2レシピ）。 | **[P2 / PR-T5]** 形・色・質感・焼成差：爽やかな青緑＋細かい鋸歯と葉脈を持つ**対生のミントの若葉 2〜3枚**のplaced SVGに変更（`shiso`単葉・`basil`丸葉と輪郭と色相で差別化）。`bakeRoastResistant: true`維持。 |
| 49 | `lamb`<br>ラム | Legacy / 2件 / `m` | a:絵文字 `🐑` / b:絵文字 `🐑` / c:絵文字 `🐑`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🐑` | **実問題** | 絵文字`🐑`（生きた白いヒツジ全身）がそのまま配置される。`moussaka-style-pizza`・`new-zealand-lamb-pizza`の配置直後・完成後・見本表示すべてでヒツジが立っており破綻。 | **[P1 / PR-T1]** 形・色・質感・焼成差：こんがり焼いた**一口大ラム肉スライス／ダイス 2〜3片**（深い赤茶の焼き目＋やや濃い赤身の断面＋ハーブ香る質感）のplaced SVGへ変更。 |
| 50 | `sweet-potato`<br>さつまいも | Legacy / 1件 / `m` | a:絵文字 `🍠` / b:絵文字 `🍠` / c:絵文字 `🍠`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🍠` | **実問題** | 絵文字`🍠`（丸ごと焼き芋アイコン）がそのまま置かれる。`new-zealand-lamb-pizza`の配置直後・完成後・見本表示すべてで焼き芋丸ごとが乗っている。 | **[P2 / PR-T5]** 形・色・質感・焼成差：赤紫の皮縁＋鮮やかな黄金色の果肉を持つ**輪切り／半月切りさつまいも 2枚**のplaced SVGに変更。焼成後は表面に軽いキャラメリゼの焼き色が入る表現。 |
| 51 | `shiso`<br>大葉 | Shop / 5件 / `xs` | a:SVG `shiso-leaf` / b:SVG `shiso-leaf` / c:同SVG＋ハーブ弱ロースト＋RESULT 0.75× / d:SVG `shiso-leaf` | *要観察* | 【P2 優先確認済み】`pieceVisual: shiso-leaf`のギザギザ葉・葉脈の描写品質自体は非常に高い。ただし`sizeClass: xs`（0.70×、RESULT時0.525×＝約14.7px）のため、`shirasu-pizza`・`ikura-salmon-pizza`で実物の大葉より不自然に小さく、`basil`/`arugula`/`spinach`（`xl`＝1.30×）と比べ面積比約1/4でバランスが弱い。 | **[P2 / PR-T6]** 大きさ・バランス・形：大葉1枚そのままならサイズ区分を`xs`→`m`（またはplaced側で千切り大葉の小山表現にするか）を検討し、`shirasu-pizza`・`ikura-salmon-pizza`上で他食材と釣り合う量感にする。`bakeRoastResistant: true`は維持（POST_BAKEレシピは生鮮緑のまま）。 |
| 52 | `whitebait`<br>しらす | Shop / 2件 / `s` | a:SVG `whitebait-school` / b:SVG `whitebait-school` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `whitebait-school` | 問題なし | 【P1 優先確認済み】`pieceVisual: whitebait-school`（Issue #739案Dの拡大＋濃輪郭）により、`shirasu-pizza`・`ume-shiso-pizza`の配置直後・完成後・見本表示のいずれでも小サイズで小魚（しらす）と明確に視認できる。 | —（提案不要） |
| 53 | `green-onion`<br>青ねぎ | Shop / 2件 / `xs` | a:SVG `green-onion-slices` / b:SVG `green-onion-slices` / c:同SVG＋ハーブ弱ロースト＋RESULT 0.75× / d:SVG `green-onion-slices` | 問題なし | `pieceVisual: green-onion-slices`の緑外縁＋白芯の輪切り3個が、`peking-duck-pizza`・`sichuan-eggplant-pizza`等の配置直後・完成後・見本表示で鮮明に青ねぎと識別できる。 | —（提案不要） |
| 54 | `beef`<br>牛肉 | Shop / 5件 / `m` | a:SVG `beef-slices` / b:SVG `beef-slices` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `beef-slices` | 問題なし | `pieceVisual: beef-slices`（Issue #733の焼き目付き角切り3片）が、`goulash-pizza`・`wasabi-beef-pizza`等の配置直後・完成後・見本表示で牛肉片として明瞭に識別できる。 | —（提案不要） |
| 55 | `paprika-powder`<br>パプリカパウダー | Shop / 3件 / `xs` | a:SVG `paprika-powder-pile` / b:SVG `paprika-powder-pile` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `paprika-powder-pile` | *要観察* | 【P2 優先確認済み】`pieceVisual: paprika-powder-pile`は赤い粉の山型。`goulash-pizza`の白ソース上では視認できるが、赤系ソース上では埋もれやすく、また「振りかけた粉」より「赤い小山（塊）」に見える。`xs`サイズでRESULT時は極小。 | **[P2 / PR-T6]** 形・質感：底面影と三角山シルエットを外し、鮮やかな赤橙の細かい粉粒をやや広めに散らした「振りかけスパイス」表現のplaced SVGにすると、白ソース上でも赤ソース上でも実物らしくなる。 |
| 56 | `wurstel`<br>ヴルステル | Legacy / 1件 / `m` | a:SVG `wurstel-links` / b:SVG `wurstel-links` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `wurstel-links` | 問題なし | `pieceVisual: wurstel-links`の切れ目入り淡橙ソーセージ2本が、`currywurst`の配置直後・完成後・見本表示で明瞭に識別できる。 | —（提案不要） |
| 57 | `pickles`<br>ピクルス | Shop / 1件 / `s` | a:SVG `pickle-slices` / b:SVG `pickle-slices` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `pickle-slices` | 問題なし | `pieceVisual: pickle-slices`の波切り輪切り＋ガーキンが、`cuban-pizza`の配置直後・完成後・見本表示で明確にピクルスと識別できる。 | —（提案不要） |
| 58 | `porcini`<br>ポルチーニ | Shop / 2件 / `m` | a:SVG `porcini-slice` / b:SVG `porcini-slice` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `porcini-slice` | 問題なし | `pieceVisual: porcini-slice`の茶色いキノコ2本が、`boscaiola`等の配置直後・完成後・見本表示で自然なキノコとして視認できる。 | —（提案不要） |
| 59 | `mussel`<br>ムール貝 | Shop / 2件 / `s` | a:SVG `mussel-shell` / b:SVG `mussel-shell` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `mussel-shell` | 問題なし | `pieceVisual: mussel-shell`の黒紺殻＋橙色の身が、`pescatore`・`frutti-di-mare`の配置直後・完成後・見本表示で一目でムール貝と識別できる。 | —（提案不要） |
| 60 | `mayo`<br>マヨネーズ | Legacy / 4件 / `s` | a:SVG `mayo-drop` / b:SVG `mayo-drop`（ドラッグ時は線描画） / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `mayo-drop` | *要観察* | ドラッグ線引き（`.pizza-squeeze-trail`）時は自然なマヨ線になるが、単タップ配置および注文の見本表示（`okonomiyaki-style-pizza`等）では`mayo-drop`（白い涙滴1粒）が描かれ、ニンニク片や白雫に見えてマヨネーズの量感が伝わりにくい。 | **[P2 / PR-T6]** 形・見本表示：単タップ配置／見本表示用のplaced表現を「短い波状マヨネーズ絞り筋（2〜3のうねり、クリーム白＋薄黄縁）」へ改良すると、見本表示とドラッグ実調理の見た目が一致する（焼成後は表面に薄い焼き目）。 |
| 61 | `cinnamon`<br>シナモン | Shop / 2件 / `s` | a:SVG `cinnamon-powder-pile` / b:SVG `cinnamon-powder-pile` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `cinnamon-powder-pile` | *要観察* | `pieceVisual: cinnamon-powder-pile`は茶色の小山型。`moussaka-style-pizza`・`apple-cinnamon-dessert`の配置直後・完成後・見本表示で「土の塊／ひき肉」に見えやすく、振りかけたシナモンパウダー感に欠ける。 | **[P2 / PR-T6]** 形・質感：三角山と底面影を外し、温かみのある赤茶（シナモン色）の細かい粉末と数粒の散りドット（`powdered-sugar-dessert`の茶色版のような散布表現）へ変更する。 |
| 62 | `cilantro`<br>パクチー | Shop / 5件 / `xs` | a:SVG `cilantro-leaf` / b:SVG `cilantro-leaf` / c:同SVG＋ハーブ弱ロースト＋RESULT 0.75× / d:SVG `cilantro-leaf` | 問題なし | `pieceVisual: cilantro-leaf`の3枚扇葉パクチーが、`bbq-chicken-pizza`・`thai-chicken-pizza`等の配置直後・完成後・見本表示で他ハーブと明確に区別できる。 | —（提案不要） |
| 63 | `walnut`<br>くるみ | Shop / 4件 / `s` | a:SVG `walnut-kernel` / b:SVG `walnut-kernel` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `walnut-kernel` | 問題なし | `pieceVisual: walnut-kernel`のくるみ実が、`pesto-noci-pizza`・`pizza-radicchio-noci`等の配置直後・完成後・見本表示で明確にくるみと識別できる。 | —（提案不要） |
| 64 | `apple`<br>りんご | Shop / 1件 / `s` | a:SVG `apple-dessert` / b:SVG `apple-dessert` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `apple-dessert` | *要観察* | `pieceVisual: apple-dessert`（PROVISIONAL）は赤縁のくさび片だが、サイズ`s`のRESULT・見本表示（`apple-cinnamon-dessert`）では中央の縦線＋種が小さく「赤い盾／ギターピック」のように見えやすい。 | **[P2 / PR-T7]** 形・色・質感：薄切りリンゴの**三日月スライス 2枚重ね**（外弧に鮮やかな赤皮＋内側に淡黄クリーム果肉、種を省略）へ変更すると、デザートピザ上のスライスリンゴとして即判別でき、焼成後のシナモン・焼き目も映える。 |
| 65 | `cucumber`<br>きゅうり | Shop / 2件 / `s` | a:絵文字 `🥝` / b:絵文字 `🥝` / c:絵文字 `🥝`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🥝` | **実問題** | 【PR-0 確認済み / Pilot 2】`ingredients.ts`の絵文字が**誤って`🥝`（U+1F95D キウイフルーツ）**になっているため、`peking-duck-pizza`・`pizza-salad`の選択アイコン・配置直後・完成後・見本表示の**全画面で茶色い皮と黒い種のキウイ断面**になっている。 | **[P1 / PR-P1-Cucumber]** 形・色・質感・焼成差：PR-0設計（§4.5）どおり、ピザ上は濃い緑の細い皮＋淡緑白の水っぽい果肉＋3房の淡い種（黒くしない）の**薄い輪切りきゅうり 2枚重ね**のplaced SVGへ置換。焼成フィルタによるオリーブ化を抑える明快な緑設計とする（選択アイコンの`🥝`→`🥒`1文字修正はOwner決定Q1どおり#417側の別PR）。 |
| 66 | `peking-duck`<br>北京ダック | Shop / 1件 / `m` | a:絵文字 `🦆` / b:絵文字 `🦆` / c:絵文字 `🦆`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🦆` | **実問題** | 絵文字`🦆`（生きたマガモ／アヒル全身）がそのまま配置される。`peking-duck-pizza`の配置直後・完成後・見本表示すべてで**生きたカモがチーズの上に乗っている**状態。 | **[P1 / PR-T1]** 形・色・質感・焼成差：飴色にパリッと焼き上げた**薄切り北京ダック肉 2〜3枚**（艶のある深い琥珀茶のパリパリ皮縁＋淡茶の鴨肉断面）のplaced SVGに変更。焼成後は皮の艶と濃い焼き色が引き立つ表現。 |
| 67 | `spicy-salami`<br>サラミピカンテ | Shop / 1件 / `m` | a:絵文字 `🍒` / b:絵文字 `🍒` / c:絵文字 `🍒`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🍒` | **実問題** | 絵文字`🍒`（緑の茎付きさくらんぼ2粒）が割り当てられており、**甘い果物に誤認**される。`diavola-pizza`の配置直後・完成後・見本表示すべてでさくらんぼピザになっている。 | **[P1 / PR-T1]** 形・色・質感・焼成差：赤唐辛子フレーク・パプリカ色の脂粒が効いた**辛口サラミ（ディアボラ用）の薄切り 2枚**（`pepperoni`よりやや暗めの赤橙＋唐辛子斑点＋反った縁）のplaced SVGを作成。 |
| 68 | `squid`<br>イカ | Shop / 1件 / `s` | a:絵文字 `🐙` / b:絵文字 `🐙` / c:絵文字 `🐙`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🐙` | **実問題** | 絵文字`🐙`（目のあるピンクのタコ全身）が割り当てられており、**別生物（タコ）かつ生き物キャラ**になっている。`frutti-di-mare`の配置直後・完成後・見本表示すべてでタコが乗っている。 | **[P1 / PR-T4]** 形・色・質感・焼成差：乳白色の**イカリング 2枚**（ぷりっとした白い輪切りリング＋わずかな赤紫の薄皮アクセント）のplaced SVGに変更。焼成後は縁に淡いきつね色の焼き目が入る表現。 |
| 69 | `cauliflower`<br>カリフラワー | Legacy / 1件 / `m` | a:SVG `cauliflower-floret`(`selection`) / b:SVG `cauliflower-floret`(`placed`) / c:同SVG(`placed`)＋通常ロースト＋RESULT 0.75× / d:SVG `cauliflower-floret`(`placed`) | *要観察* | `StagedGlyph`の`variant='placed'`で単房になるが、`buffalo-cauliflower-pizza`の見本・完成後では小さな白いキノコ／歯のようにやや見えやすく、房のモコモコ感と焼き色が弱い。 | **[P2 / PR-T7]** 形・色・質感：小房を2つ寄せたシルエット＋房の凹凸ラインを増やし、焼成後は頂点に薄いきつね色（バッファローソースが絡む想定の温かみあるクリーム色）を付けてキノコとの誤認を防ぐ。 |
| 70 | `salmon-roe`<br>いくら | Shop / 1件 / `xs` | a:SVG `salmon-roe-grains` / b:SVG `salmon-roe-grains` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `salmon-roe-grains` | 問題なし | `pieceVisual: salmon-roe-grains`の艶ある橙6粒が、`ikura-salmon-pizza`の配置直後（POST_BAKE）・完成後・見本表示で一目でいくらと識別できる。 | —（提案不要） |
| 71 | `white-sesame`<br>白ごま | Legacy / 1件 / `xs` | a:SVG `sesame-seeds` / b:SVG `sesame-seeds` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `sesame-seeds` | 問題なし | `pieceVisual: sesame-seeds`の淡色5粒が、`eggplant-dengaku-pizza`等の配置直後・完成後・見本表示で小サイズでも白ごまとして読める。 | —（提案不要） |
| 72 | `pomegranate`<br>ザクロ | Legacy / 1件 / `xs` | a:SVG `pomegranate-aril` / b:SVG `pomegranate-aril` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `pomegranate-aril` | 問題なし | `pieceVisual: pomegranate-aril`の艶あるルビー色涙粒6個が、`eggplant-tahini-pizza`の配置直後・完成後・見本表示で鮮明に識別できる。 | —（提案不要） |
| 73 | `wasabi`<br>わさび | Legacy / 1件 / `xs` | a:SVG `wasabi-dab` / b:SVG `wasabi-dab` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `wasabi-dab` | *要観察* | `pieceVisual: wasabi-dab`は淡緑のドーム状で、`wasabi-beef-pizza`の完成後・見本表示では小さな緑のグミ／ゼリーのようにやや平坦に見える。 | **[P2 / PR-T7]** 形・質感：すりおろしわさび特有の「細かいざらつき粒＋先がわずかに尖った小山（または2点の控えめな薬味添え）」に質感を加え、ツルッとしたグミ印象を軽減する。 |
| 74 | `cod-roe`<br>たらこ | Legacy / 1件 / `xs` | a:SVG `cod-roe-mass` / b:SVG `cod-roe-mass` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `cod-roe-mass` | 問題なし | `pieceVisual: cod-roe-mass`のコーラルピンク細粒塊が、`tarako-cream-pizza`の配置直後・完成後・見本表示でたらことして明確に識別できる。 | —（提案不要） |
| 75 | `nori`<br>のり | Legacy / 2件 / `xs` | a:SVG `nori-strips` / b:SVG `nori-strips` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `nori-strips` | 問題なし | `pieceVisual: nori-strips`の黒緑の刻みのり3本が、`tarako-cream-pizza`・`okonomiyaki-style-pizza`の配置直後・完成後・見本表示で明瞭に識別できる。 | —（提案不要） |
| 76 | `lettuce`<br>レタス | Legacy / 3件 / `m` | a:SVG `lettuce-leaf` / b:SVG `lettuce-leaf` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `lettuce-leaf` | 問題なし | `pieceVisual: lettuce-leaf`の波打つ淡緑レタス葉が、`taco-pizza`・`pizza-salad`等の配置直後・完成後・見本表示で良好に識別できる。 | —（提案不要） |
| 77 | `tortilla-chips`<br>トルティーヤチップス | Legacy / 1件 / `m` | a:SVG `tortilla-chip-triangles` / b:SVG `tortilla-chip-triangles` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `tortilla-chip-triangles` | 問題なし | `pieceVisual: tortilla-chip-triangles`の焼き斑入り三角チップ2枚が、`taco-pizza`の配置直後・完成後・見本表示で明確に識別できる。 | —（提案不要） |
| 78 | `cabbage`<br>キャベツ | Legacy / 1件 / `s` | a:SVG `cabbage-shreds` / b:SVG `cabbage-shreds` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `cabbage-shreds` | *要観察* | `pieceVisual: cabbage-shreds`は平行な緑の波線3本で、`okonomiyaki-style-pizza`の配置直後・完成後・見本表示では記号的（波マーク／湯気線風）に見えやすい。 | **[P2 / PR-T7]** 形・色・質感：平行な3本の同一波線を避け、角度と長さが異なる千切りキャベツ片 4〜5本（淡黄緑＋白芯のハイライト）をランダムに交差させた自然な盛り表現にする。 |
| 79 | `bonito-flakes`<br>かつお節 | Legacy / 1件 / `xs` | a:絵文字 `🪶` / b:絵文字 `🪶` / c:絵文字 `🪶`＋通常ロースト＋RESULT 0.75× / d:絵文字 `🪶` | **実問題** | 絵文字`🪶`（鳥の羽根）がそのまま配置される。`okonomiyaki-style-pizza`の配置直後・完成後・見本表示すべてで鳥の羽が乗っている。実は`StagedGlyphs.tsx`に`bonito-flake-curls`専用SVGが既に存在するが**未配線**。 | **[P1 / PR-T4]** 形・色・質感・焼成差：既存の未配線`bonito-flake-curls`（薄い淡茶のカール削り節 3片）を配線・必要に応じてサイズ調整（`xs`で細かすぎない輪郭太さを確認）して置き換える。 |
| 80 | `fennel`<br>フェンネル | Legacy / 1件 / `s` | a:SVG `fennel-slices` / b:SVG `fennel-slices` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `fennel-slices` | *要観察* | `pieceVisual: fennel-slices`は白半円＋緑先端で、`pizza-finocchi-salad`の配置直後・完成後・見本表示では玉ねぎやニンニク片とやや見分けがつきにくい。 | **[P2 / PR-T7]** 形・色：フェンネル特有の「薄切り球茎の繊細な弧状スライス＋羽毛状の細い緑葉（ディル風の繊葉）」を添えることで、玉ねぎ・ニンニクとの識別性を明確化する。 |
| 81 | `orange`<br>オレンジ | Legacy / 1件 / `s` | a:SVG `orange-slices` / b:SVG `orange-slices` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `orange-slices` | 問題なし | `pieceVisual: orange-slices`の鮮やかな輪切りオレンジが、`pizza-finocchi-salad`の配置直後・完成後・見本表示で一目で識別できる。 | —（提案不要） |
| 82 | `carrot`<br>にんじん | Legacy / 2件 / `s` | a:SVG `carrot-rounds` / b:SVG `carrot-rounds` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `carrot-rounds` | 問題なし | `pieceVisual: carrot-rounds`の鮮やかな橙輪切り2枚が、`pizza-cavolo-carote`・`banh-mi-pizza`の配置直後・完成後・見本表示で明瞭に識別できる。 | —（提案不要） |
| 83 | `red-cabbage`<br>紫キャベツ | Legacy / 1件 / `s` | a:SVG `red-cabbage-shreds` / b:SVG `red-cabbage-shreds` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `red-cabbage-shreds` | *要観察* | `pieceVisual: red-cabbage-shreds`は`cabbage`の色違い平行波線3本で、`pizza-cavolo-carote`の見本・完成後でも記号的な紫波マークに見えやすい。 | **[P2 / PR-T7]** 形・色・質感：`cabbage`と同様に平行波線を改め、角度をばらつかせた細切り紫キャベツ片 4〜5本（濃い赤紫＋白い葉脈筋）の自然な重なり表現にする。 |
| 84 | `sunflower-seeds`<br>ひまわりの種 | Legacy / 1件 / `xs` | a:SVG `sunflower-kernels` / b:SVG `sunflower-kernels` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `sunflower-kernels` | 問題なし | `pieceVisual: sunflower-kernels`の淡色粒3個が、`pizza-cavolo-carote`の配置直後・完成後・見本表示で種実として妥当。 | —（提案不要） |
| 85 | `radicchio`<br>ラディッキオ | Legacy / 1件 / `m` | a:SVG `radicchio-leaf` / b:SVG `radicchio-leaf` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `radicchio-leaf` | *要観察* | `pieceVisual: radicchio-leaf`は赤紫楕円に白い十字脈の葉だが、`pizza-radicchio-noci`のRESULT・見本表示では小さな「ラグビーボール／ビーツ」にやや見えやすい。 | **[P2 / PR-T7]** 形・質感：左右対称の閉じた楕円を避け、ちぎった赤紫の波打ち葉片 2枚（太めの白芯＋フリル状の濃いワイン赤縁）にして葉野菜らしさを強調する。 |
| 86 | `truffle`<br>トリュフ | Legacy / 1件 / `xs` | a:SVG `truffle-shavings` / b:SVG `truffle-shavings` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `truffle-shavings` | 問題なし | `pieceVisual: truffle-shavings`の黒茶の薄片3枚が、`black-truffle-pizza`の配置直後・完成後・見本表示でトリュフスライスとして明確に識別できる。 | —（提案不要） |
| 87 | `banana`<br>バナナ | Legacy / 1件 / `s` | a:SVG `banana-dessert` / b:SVG `banana-dessert` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `banana-dessert` | 問題なし | `pieceVisual: banana-dessert`の輪切りバナナ2枚が、`nutella-dessert-pizza`の配置直後・完成後・見本表示で明確に識別できる。 | —（提案不要） |
| 88 | `chocolate`<br>チョコレート | Legacy / 2件 / `s` | a:SVG `chocolate-dessert` / b:SVG `chocolate-dessert` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `chocolate-dessert` | 問題なし | `pieceVisual: chocolate-dessert`の板チョコ片2個が、`nutella-dessert-pizza`・`smore-dessert-pizza`の配置直後・完成後・見本表示で明瞭に識別できる。 | —（提案不要） |
| 89 | `powdered-sugar`<br>粉砂糖 | Legacy / 1件 / `xs` | a:SVG `powdered-sugar-dessert` / b:SVG `powdered-sugar-dessert` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `powdered-sugar-dessert` | 問題なし | `pieceVisual: powdered-sugar-dessert`の白い点状散布が、`nutella-dessert-pizza`の配置直後・完成後・見本表示で粉砂糖として視認できる。 | —（提案不要） |
| 90 | `graham-cracker`<br>グラハムクラッカー | Legacy / 1件 / `m` | a:SVG `graham-cracker-dessert` / b:SVG `graham-cracker-dessert` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `graham-cracker-dessert` | 問題なし | `pieceVisual: graham-cracker-dessert`の穴あき茶色ビスケットが、`smore-dessert-pizza`の配置直後・完成後・見本表示で明瞭に識別できる。 | —（提案不要） |
| 91 | `marshmallow`<br>マシュマロ | Legacy / 1件 / `s` | a:SVG `marshmallow-dessert` / b:SVG `marshmallow-dessert` / c:同SVG＋通常ロースト＋RESULT 0.75× / d:SVG `marshmallow-dessert` | 問題なし | `pieceVisual: marshmallow-dessert`の白い円筒2個が、`smore-dessert-pizza`の配置直後・完成後・見本表示でマシュマロとして妥当。 | —（提案不要） |
| 92 | `daikon`<br>大根 | Legacy / 1件 / `s` | a:SVG `daikon-matchsticks`(`selection`) / b:SVG `daikon-matchsticks`(`placed`) / c:同SVG(`placed`)＋通常ロースト＋RESULT 0.75× / d:SVG `daikon-matchsticks`(`placed`) | *要観察* | `StagedGlyph`の`variant='placed'`が白い細棒2本の交差になっており、`banh-mi-pizza`の配置直後・完成後・見本表示で「白い×印／割り箸」に見え、なます大根の量感も不足している。 | **[P2 / PR-T7]** 形・バランス：`placed`側を2本交差の`×`にせず、**千切り大根 4〜5本が緩やかに束ねて並んだ形**（淡い透明白＋薄緑グレーの控えめ輪郭）へ変更し、記号の`×`誤認と量感不足を解消する。 |
| 93 | `liver-pate`<br>レバーパテ | Legacy / 1件 / `m` | a:SVG `liver-pate-quenelle`(`selection`) / b:SVG `liver-pate-quenelle`(`placed`) / c:同SVG(`placed`)＋通常ロースト＋RESULT 0.75× / d:SVG `liver-pate-quenelle`(`placed`) | *要観察* | `StagedGlyph`の`variant='placed'`（ナイフを外した茶色楕円）が、`banh-mi-pizza`の配置直後・完成後・見本表示で「コーヒー豆／アーモンド／茶色い小石」に見える。 | **[P2 / PR-T7]** 形・質感：硬い単一楕円ではなく、**パテをすくって塗った柔らかな不定形の小塊 2点（表面の滑らかなペースト艶＋微細な黒胡椒粒）**に変更し、木の実との誤認を防ぐ。 |
| 94 | `lime`<br>ライム | Legacy / 1件 / `s` | a:SVG `lime-wedge`(`selection`) / b:SVG `lime-wedge`(`placed`) / c:同SVG(`placed`)＋通常ロースト＋RESULT 0.75× / d:SVG `lime-wedge`(`placed`) | 問題なし | `StagedGlyph`の`variant='placed'`（くし切りライム1片）が、`banh-mi-pizza`の配置直後・完成後・見本表示で鮮明かつ実物らしく識別できる（`selection`の丸ごと＋くし切りと適切に責務分離済み）。 | —（提案不要） |
| 95 | `asparagus`<br>アスパラガス | Legacy / 1件 / `m` | a:SVG `asparagus-spears`(`selection`) / b:SVG `asparagus-spears`(`placed`) / c:同SVG(`placed`)＋通常ロースト＋RESULT 0.75× / d:SVG `asparagus-spears`(`placed`) | 問題なし | `StagedGlyph`の`variant='placed'`（束ね紐を外した2本の穂先付きアスパラ）が、`pizza-asparagi-limone`の配置直後・完成後・見本表示で明瞭かつ自然に識別できる（`selection`の紐付き3本束と適切に責務分離済み）。 | —（提案不要） |

---

## 6. 改善提案の優先度（P0 / P1 / P2）× 実装 PR 分割計画

要対応の **76 食材**（実問題 46 ＋ 要観察 30）を、Issue #824 の優先度（P0→P1→P2）、既存 PR・他 Issue との競合回避（#874/#875/#782/#749/#417）、およびレビュー可能な変更サイズに基づき、以下の **15 の実装 PR 単位**へ整理した。

| PR 単位 | 優先度 | 対象件数 | 対象食材ID | 実装内容・境界メモ |
|---|---|---:|---|---|
| **PR-P0-Egg**<br>玉子（ビスマルク）placed SVG ＋ 目玉焼き表現（黄身/白身一体・チーズ差別化） | **P0** | 1（実1/観0） | `egg` | 最優先 Pilot。`src/components/placedVisuals/**` に `egg` 専用 SVG を追加（`surface` 境界は PR #874 が未マージなら本 PR または共通基盤 PR-0.5 として切り出し）。1ピース＝目玉焼き単一体。第1段階は既存フィルタで黄身鮮度を保つ色設計、第2段階で `--bake-heat`（`PizzaStage.tsx` 別Gate）で白身半透明→不透明＋縁焼き色へ拡張。 |
| **PR-P0-Eggplant**<br>ナス（eggplant）placed 輪切り接続（PR #782 再利用・#749 Fry 休眠維持） | **P0** | 1（実1/観0） | `eggplant` | 既存 open PR #782（`EggplantGlyph` 輪切り A案）を再利用し、placedVisuals レジストリ（id 引き）経由で接続。`ingredients.ts` に `pieceVisual` を付けないことで `canFryIngredient('eggplant') === false`（#749 Fry 休眠）を完全維持。全 12 ナス使用レシピへ反映。 |
| **PR-C1**<br>パルミジャーノ（parmigiano）削り片・散布表現（既存 PR #874 / #875 継続） | **P1** | 1（実1/観0） | `parmigiano` | 既に進行中の Draft PR #874（`surface` 境界 + placed SVG）および #875（#825 散布表現）の領域。本監査でも実問題（P1）を再確認。既存 PR の合流・HV を優先し重複実装しない。 |
| **PR-P1-Cucumber**<br>きゅうり（cucumber）輪切り placed SVG（Pilot 2） | **P1** | 1（実1/観0） | `cucumber` | PR-0（#872）の Pilot 2 計画に沿い、きゅうり輪切り placed SVG を追加。選択アイコンの誤絵文字 `🥝`→`🥒`（`ingredients.ts` 1文字）は Owner 決定 Q1 どおり #417 側の別 PR で分離対応。 |
| **PR-T1**<br>肉類コア（prosciutto-crudo / chicken / ham / pepperoni / salami / spicy-salami / pork / lamb / peking-duck） | **P1** | 9（実9/観0） | `pepperoni`, `ham`, `chicken`, `prosciutto-crudo`, `salami`, `pork`, `lamb`, `peking-duck`, `spicy-salami` | ピザ上で「なると巻き・骨付き肉・赤丸/茶丸・さくらんぼ・生きた動物（ブタ/ヒツジ/カモ）」になっている肉類 9 種を一括で薄切り/切り身 placed SVG 化（Shop 頻出の `prosciutto-crudo`/`chicken`/`ham`/`pepperoni`/`spicy-salami`/`peking-duck` を先行サブPRに分割も可）。 |
| **PR-T2**<br>PR #917 `iconVisual` 既存 3 種（mushroom / bacon / basil）のピザ上整合 | **P1** | 3（実1/観2） | `basil`, `mushroom`, `bacon` | 選択アイコンが既に専用 SVG 化されているのにピザ上・見本が絵文字（`🍄`毒キノコ・`🥓`・`🌿`シダ）のまま乖離している 3 種を placed SVG 化（スライスマッシュルーム・短冊ベーコン・丸葉バジル）。マルゲリータ／プロシュットフンギ／ブレックファストの体験改善効果が極めて大きい。 |
| **PR-T3**<br>野菜・果実スライス系（onion / garlic / corn / potato / zucchini / lemon / jalapeno / palm-heart / sauerkraut） | **P1** | 9（実9/観0） | `garlic`, `onion`, `corn`, `potato`, `zucchini`, `lemon`, `palm-heart`, `sauerkraut`, `jalapeno` | 使用22レシピの `onion`・10レシピの `garlic` を筆頭に、丸ごと絵文字・缶詰・ヤシの木・緑四角になっている野菜・果実 9 種をスライス／粒／細切り placed SVG 化（Shop 頻出の `onion`/`garlic`/`corn`/`lemon`/`zucchini` を先行分割可）。 |
| **PR-T4**<br>魚介・和風トッピング（anchovy / tuna / squid / sardine / salt-cod / bonito-flakes） | **P1** | 6（実6/観0） | `anchovy`, `tuna`, `salt-cod`, `sardine`, `squid`, `bonito-flakes` | 熱帯魚・タコ・鯉のぼり・フグ・鳥の羽根になっている魚介・乾物 6 種をフィレ／フレーク／イカリング／削り節へ置き換え。`bonito-flakes` は既に `StagedGlyphs.tsx` に存在する未配線 `bonito-flake-curls` を活用可能。 |
| **PR-C2**<br>チーズ重点改善（cream-cheese / fontina / gorgonzola / ricotta / burrata） | **P1/P2** | 5（実2/観3） | `gorgonzola`, `fontina`, `cream-cheese`, `ricotta`, `burrata` | 包装ホイル付き `cream-cheese` とビー玉状 `fontina`（P1）を最優先で placed SVG 化（非包装の柔塊・溶け黄金片）。併せて `gorgonzola`・`ricotta`（皿ベース除去）・`burrata`（ちぎり俯瞰化）の P2 質感統一を実施。 |
| **PR-C3**<br>汎用丸 CSS チーズ（cheddar / cashew-cheese / grana-padano / catupiry / goat-cheese / paneer / swiss-cheese） | **P1/P2** | 7（実7/観0） | `cashew-cheese`, `grana-padano`, `catupiry`, `goat-cheese`, `paneer`, `swiss-cheese`, `cheddar` | 専用描画が無く 20×20px 単色丸に落ちている 7 チーズに固有シルエットを付与。`cheddar`（P1）は既存の未配線 `cheddar-cubes` を活用可能。`catupiry`/`goat-cheese`/`paneer` の白丸3種重複を解消。 |
| **PR-R1**<br>注文の見本表示（ReferencePreview / ReferenceThumbnail / PizzaThumbnail）の placed 同期＆mozzarella 見本メルト化（別 Gate） | **P1** | 1（実0/観1） | `mozzarella` | 本監査で判明した構造課題への対応。`PizzaVisualPieces.tsx:73` および `PizzaThumbnail.tsx` を placed 表現へ切り替え、`mozzarella` 見本にも軽量メルト SVG を適用することで「注文カード・調理中見本・配置直後・完成後」の4画面を一貫させる。`rt01ReferenceBaseline.ts` golden 再基準化を伴うため Owner 別 Gate で実施。 |
| **PR-T5**<br>ナッツ・ハーブ・副菜絵文字（parsley / mint / almond / pine-nuts / friarielli / avocado / sweet-potato） | **P2** | 7（実7/観0） | `parsley`, `almond`, `pine-nuts`, `friarielli`, `avocado`, `mint`, `sweet-potato` | クローバー・殻付きピーナッツ・栗・ブロッコリー・種付き半割りアボカド・丸ごと焼き芋の 7 種を実物形状の placed SVG 化。 |
| **PR-T6**<br>要観察 SVG・絵文字の質感／サイズ調整（shiso / oregano / bell-pepper / paprika-powder / mayo / cinnamon / black-olive / cherry-tomato / baked-beans） | **P2** | 9（実0/観9） | `oregano`, `cherry-tomato`, `black-olive`, `bell-pepper`, `baked-beans`, `shiso`, `paprika-powder`, `mayo`, `cinnamon` | 大葉（`shiso`）の `xs` サイズ見直し・粉系（`oregano`/`paprika-powder`/`cinnamon`）の散布化・`mayo`単タップ/見本波線化・`bell-pepper`色形見直し・`black-olive`輪切り穴化など、既存描画の完成度引き上げ。 |
| **PR-T7**<br>後半バッチ SVG の微調整（apple / cauliflower / wasabi / cabbage / fennel / red-cabbage / radicchio / daikon / liver-pate） | **P2** | 9（実0/観9） | `apple`, `cauliflower`, `wasabi`, `cabbage`, `fennel`, `red-cabbage`, `radicchio`, `daikon`, `liver-pate` | Batch 21〜25 の PROVISIONAL / `StagedGlyph` 系で小サイズ誤認が起きた 9 種（`daikon`の`×`印化・`liver-pate`のコーヒー豆化・`cabbage`/`red-cabbage`の記号波線化など）をブラッシュアップ。 |
| **PR-S1**<br>ソース視認性調整（yogurt-sauce / olive-oil(Thumbnail) / fromage-blanc-sauce / sour-cream / honey / fresh-cream-sauce / soy-sauce） | **P2** | 7（実1/観6） | `olive-oil`, `fromage-blanc-sauce`, `sour-cream`, `honey`, `soy-sauce`, `fresh-cream-sauce`, `yogurt-sauce` | 生地と同化する `yogurt-sauce`（実問題）の白コントラスト強化、`olive-oil`の`PizzaThumbnail`光沢追加、`honey`の焼成後艶追加、`fromage-blanc-sauce`/`sour-cream`/`fresh-cream-sauce`/`soy-sauce`の色味調整。 |

### 推奨する着手順（依存関係と安全な進め方）

1. **共通基盤（`surface` 境界 ＋ `placedVisuals/registry.ts`）**: 既存 Draft PR #874（`PR-C1` `parmigiano`）をレビュー・HV・マージして共通基盤を確立する（もし P0 玉子を先行させる場合は `surface` 境界のみを最小 PR として先に切り出す）。
2. **P0 並列着工**: `PR-P0-Egg`（玉子・ビスマルク）と `PR-P0-Eggplant`（ナス・#782 再利用・`pieceVisual` 非付与）は互いに独立しており並列で実装・HV 可能。
3. **P1 Shop 頻出ライン**: `PR-P1-Cucumber` → `PR-T2`（PR #917 との乖離 3 種: `mushroom`/`bacon`/`basil`）→ `PR-T1`（生ハム・チキン・ハム・ペパロニ等）→ `PR-T3`（玉ねぎ・にんにく・コーン・レモン等）→ `PR-C2`（包装クリームチーズ・ビー玉フォンティーナ）→ `PR-T4`（魚介・かつお節）。
4. **注文の見本表示同期 Gate（`PR-R1`）**: P0〜P1 の主要 placed 表現が HV 通過した時点で、Owner 承認のうえ `PizzaVisualPieces.tsx`・`PizzaThumbnail.tsx` を placed 表現へ切り替え、`mozzarella` 見本メルト化＋`rt01ReferenceBaseline.ts` golden 再基準化を 1 つの独立 PR で行う。
5. **部位別焼成表現（第 2 段階・別 Gate）**: `PizzaStage.tsx` に `--bake-heat` CSS 変数を 1 本通す最小 PR を別 Gate で行い、玉子の白身透明→不透明化・ナス/肉類の縁焦げを強化する。
6. **P2 仕上げライン**: `PR-C3`（汎用丸チーズ 7 種）→ `PR-T5`（ナッツ・ハーブ絵文字）→ `PR-T6`（大葉サイズ・粉系・黒オリーブ・パプリカ等）→ `PR-T7`（後半バッチ SVG 微調整）→ `PR-S1`（ソースコントラスト調整）。

---

## 7. 未実施事項・制約・Owner 確認事項

- **未実施（意図的・本タスク範囲外）**: コード実装・CSS 変更・テスト/golden 更新・実機 iPhone Safari / WebKit 撮影・動画撮影（`TETO_HUMAN-VERIFICATION-POLICY.md` §2 により READ-ONLY Fresh Audit / docs-only は動画・Preview デプロイ免除）。
- **後続 PR 着手前に Owner 判断が要る点**:
  1. **優先順の確認**: PR #872 で設定された Pilot 順（`parmigiano` → `cucumber` → `egg`/`eggplant`）をそのまま維持するか、本監査結果を受けて P0（`egg`/`eggplant`）および Shop 頻出の `prosciutto-crudo`/`mushroom`/`onion` を前倒しするか。
  2. **見本表示の同期方針（`PR-R1` / 旧 Q3 の再評価）**: 本監査で注文ボード・見本ポップオーバーの乖離が顕著と確認されたため、placed 表現を見本表示へも反映する別 Gate（golden 再基準化込み）をロードマップに組み込んでよいか。
  3. **未配線アセットの活用**: `StagedGlyphs.tsx` 内の `cheddar-cubes`・`bonito-flake-curls` および open PR #782（`EggplantGlyph`）を本トラックで再利用してよいか。
  4. **`shiso` のサイズ区分見直し（`PR-T6`）**: 大葉の `toppingSizeClass`（現行 `xs`）を `m` へ上げるか、千切り表現に替えるか（`toppingSizeClass.ts` の変更可否）。
