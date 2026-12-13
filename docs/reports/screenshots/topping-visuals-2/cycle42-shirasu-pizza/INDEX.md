# Topping Visuals 2.0 Cycle 42: しらすピザ（`shirasu-pizza`）— Before / After

Issue #824。`MENU_CATALOG` の順で Cycle 39（`curry-pizza-japan`）・Cycle 40（`cuban-pizza`）・Cycle 41（`california-style-pizza`、PR #1190）の次、第4段階の `shirasu-pizza`。レシピはモッツァレラ2、レモン2、大葉1、しらす3（ソースなし、焼き 48〜88、カットなし）。Cycle 39 のチキン・たまねぎ、Cycle 41 のアボカド・ルッコラ、Cycle 40 の豚肉とは具材が重ならない。

| 具材 | 判定 | 理由 |
| --- | --- | --- |
| `lemon`（レモン）×2 | 実問題 → 修正 | ピザ上の描画が登録されておらず、選択用の絵文字 🍋（丸ごとのレモン）が小さい固定サイズで載り、焼いても変化しなかった |
| `shiso`（大葉）×1 | 変更なし（要観察） | 専用の `shiso-leaf`（#417）。小さいが葉として読める。別サイクルで観察 |
| `whitebait`（しらす）×3 | 変更なし（要観察） | 専用の `whitebait-school`（#739 調整済み）。魚として読める。一つかみの寄り方は別サイクルで観察 |
| `mozzarella` ×2 | 変更なし | これまでと同じ判定（チーズはキャンバス描画） |

## 撮り方

Playwright Chromium（`iphone-390x844` / `iphone-360x800`、ローカル実行）。手順は `e2e/topping-visuals-shirasu-pizza.spec.ts`: 見本ダイアログを開く → 生地 → モッツァレラ2個 → レモン・大葉・しらすを見本の位置に置く → 58〜78 の範囲で焼く → RESULT。Before は描画変更を退避した状態（`src` を変更前に戻して）同じ操作で撮影。WebKit は CI の実行に任せる（今回ローカルでは未実施）。

| 画面 | 390×844 | 360×800 |
| --- | --- | --- |
| reference | `before-reference-chromium-390x844.png` / `after-…` | `before-reference-chromium-360x800.png` / `after-…` |
| select | `before-select-chromium-390x844.png` / `after-…` | `before-select-chromium-360x800.png` / `after-…` |
| placed | `before-placed-chromium-390x844.png` / `after-…` | `before-placed-chromium-360x800.png` / `after-…` |
| result | `before-result-chromium-390x844.png` / `after-…` | `before-result-chromium-360x800.png` / `after-…` |

`comparison-board-before-after.png`: 上段 Before、下段 After（390×844 の見本・配置・RESULT）。

## 画面上の変化

- レモン: 輪切り2枚（`LemonSlices`）。丸い1枚（直径 約4.8 cm、30 cm ピザ換算）は薄い黄色の皮、白いワタ、9つの果肉の房を白い薄皮で区切り、中心に小さな芯。もう1枚は半月切り（約4.2 cm、5房、平らな切り口）で、丸い1枚の下に重なる。描画枠は生地の30%（見本ダイアログも同じ）。
- 回転を ±180° に分散（`--lemon-rotation`）。2か所が同じスタンプに見えない。
- 焼成（`data-lemon-bake-state` raw → warming → roasted → charred、他の placed 描画と同じしきい値）: つやが出る → くすんだ深い金色になり皮の縁が焼ける・房に焼き色の点 → 縁と房が黒く焦げる。各切れは少し縮む（100% → 92%）。
- 変わらないもの: トレイのチップ（🍋）、ショップ、図鑑、ほかの具材、チーズ。同じ操作で Before・After とも同じ点数。両幅とも横はみ出しなし。
- レモンを使う他のレシピ（ペストサルモーネ、ピッツァ・カヴォロ・エ・カロータ、焼成後にのせる遅いレシピ）にも同じ描画が入る（描画は具材単位）。

寸法は、薄切りにした一般的なレモン1個分という描画上の想定（1 viewBox 単位 ≈ 1.4 mm）で、写真から測った値ではない。
