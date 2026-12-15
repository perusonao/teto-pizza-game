# Topping Visuals 2.0 Cycle 58: ニュージーランドラムピザ（`new-zealand-lamb-pizza`）— Before / After

Issue #824。`MENU_CATALOG` は Cycle 54 で一巡済みで、Shop モデルで到達できる食材の *実問題* は Cycle 55（`goat-cheese`）と次サイクル候補の `swiss-cheese` を残すのみ。`swiss-cheese` は別サイクルの対象になり得るため、重ならないよう Fresh Audit 台帳（`docs/reports/TETO_TOPPING-VISUALS-2_Fresh-Audit.md`）で P1（PR-T1）・P2（PR-T5）の *実問題*（絵文字そのまま）として残っている Legacy 食材から、**ラム（`lamb` 🐑）とさつまいも（`sweet-potato` 🍠）** を使う **ニュージーランドラムピザ** を選定した。レシピはモッツァレラ×2・ローズマリー×1・ラム×3・さつまいも×2（NO_SAUCE、焼き 46〜86、カットなし）。open 中の topping-visuals PR（#1227 `apple`、#1230 `shiso`、#1232 `goat-cheese`）と食材は重ならない。

| 具材 | 判定 | 理由 |
| --- | --- | --- |
| `lamb`（ラム）×3 | 実問題 → 修正 | `placedVisuals` 未登録のため、ヒツジ全身の絵文字（🐑）がそのままピザ上に乗り、肉に見えなかった。焼成変化もなし。ローストラムの輪切り（メダイヨン）3 枚の一つまみ（`LambSlices`・30%・±180°・焼成 4 段階）へ刷新 |
| `sweet-potato`（さつまいも）×2 | 実問題 → 修正 | 丸ごとの焼き芋の絵文字（🍠）がそのまま乗っていた。焼きさつまいもの角切り 4 個（`SweetPotatoChunks`・30%・±180°・焼成 4 段階）へ刷新 |
| `mozzarella` / `rosemary` | 変更なし | `CheesePoolCanvas` / `RosemaryScatter`（既対応） |

## 撮り方（注意: Legacy 食材）

ラムとさつまいもは現行 Shop モデルでは入手経路がなく（`reachedFiniteMaterialIds` に含まれない）、このレシピもメニューに載っていない（全カタログ専用）。そのため E2E（`e2e/topping-visuals-new-zealand-lamb.spec.ts`）は、2 食材を直接所持・在庫にした fixture save でメニュー開発（ターゲットなしの試作、テスト専用フック）を開始し、`NEW_ZEALAND_LAMB_PIZZA_REFERENCE` と同じ位置（ラム `(76, 63)` / `(25, 36)` / `(50, 52)`、さつまいも `(58, 79)` / `(22, 63)`）に配置して 58〜78（ジャスト）で焼成 → RESULT まで進める。見本ダイアログはこの経路にないため、見本表示は Vitest（`PizzaVisualPieces.test.tsx`）で確認した。Before は変更前の `main`（`2ffb974`）で同一手順（placed 専用の断言のみ除外）により撮影。Playwright Chromium（`iphone-390x844` / `iphone-360x800`、ローカル実行）。

| 画面 | 390×844 | 360×800 |
| --- | --- | --- |
| select | `before/select-iphone-390x844.png` / `after/select-iphone-390x844.png` | `before/select-iphone-360x800.png` / `after/select-iphone-360x800.png` |
| placed | `before/placed-iphone-390x844.png` / `after/placed-iphone-390x844.png` | `before/placed-iphone-360x800.png` / `after/placed-iphone-360x800.png` |
| result | `before/result-iphone-390x844.png` / `after/result-iphone-390x844.png` | `before/result-iphone-360x800.png` / `after/result-iphone-360x800.png` |

`comparison-board-before-after.png`: 上段 Before、下段 After（390×844 の配置・RESULT）。

## 画面上の変化

- **ラム（`LambSlices`）**: 約 3.4 × 2.8 cm（30 cm ピザ換算）のローストラム 3 枚。ばら色〜レンガ赤の赤身、周囲を巡るクリーム白の脂身、細い繊維目、ハーブ（ローズマリー・胡椒）の点、厚みの暗い帯、密着コンタクトシャドウ（浮遊底面影楕円なし）。4 段階 `bakeHeat`（`raw` → `warming` → `roasted` → `charred`）で赤がローズブラウン → 焼き茶色へ、脂が半透明で艶、縁が焦げ、わずかに縮む。±180° 決定論的回転分散（`--lamb-rotation`）。豚肉（淡いピンクの楕円）・牛肉（暗い角切りブロック）と形・色で区別できる。
- **さつまいも（`SweetPotatoChunks`）**: 約 2.2 cm の焼きさつまいも 4 個。黄金オレンジの果肉、片側に残した紫赤の皮、細い繊維、淡い艶。4 段階 `bakeHeat` で琥珀色 → カラメル斑・焼き縁 → 焦げ。±180° 回転分散（`--sweet-potato-rotation`）。
- **変わらないもの**: トレイのチップ（絵文字を維持、`ingredients.ts` / `IngredientGlyph.tsx` / `App.css` 非変更）、ショップ、図鑑、レシピ、採点、保存形式（`teto-pizza-save-v1`）。同一操作で Before・After とも RESULT は「焼き加減: ジャスト」で一致、両幅とも横はみ出しなし。
