# Topping Visuals 2.0 Cycle 40: キューバンピザ（`cuban-pizza`）— Before / After

Issue #824。`MENU_CATALOG` の順で Cycle 39（`curry-pizza-japan`、PR #1188）の次。レシピはマスタード（塗るソース）1、スイスチーズ2、豚肉3、ハム2、ピクルス1（焼き 48〜88、カットなし）。Cycle 39 のチキン・たまねぎ、Cycle 38 の青ねぎ・ナス・にんにくとは具材が重ならない。

| 具材 | 判定 | 理由 |
| --- | --- | --- |
| `pork`（豚肉）×3 | 実問題 → 修正 | ピザ上の描画が登録されておらず、選択用の絵文字 🐖（豚の全身）が小さい固定サイズで載り、焼いても変化しなかった |
| `ham` ×2 | 変更なし | Cycle 12 の `HamSlices` |
| `pickles` ×1 | 変更なし | 専用の `pickle-slices` |
| `swiss-cheese` ×2、`mustard` | 変更なし | これまでと同じ判定（チーズ・ソースはキャンバス／CSS 描画） |

## 撮り方

WebKit（Playwright の `webkit-390x844` / `webkit-360x800`）を GitHub Actions で実行。手順は `e2e/topping-visuals-cuban-pizza.spec.ts`: 見本ダイアログを開く → マスタードを塗る → スイスチーズ2個 → 豚肉・ハム・ピクルスを見本の位置に置く → 58〜78 の範囲で焼く → RESULT。一時 workflow（`e2e-webkit.yml` を 1 シャードにして PNG をログへ出力）で `workflow_dispatch` し、取得後に撤去した。

- **before**: このブランチの `55f42489`（描画変更なし、撮影専用 spec）、run 49078674509
- **after**: 描画コミット `8086a63b` を含む `fb7f0488`、run 49079154184。スペックは両幅で PASS

| 画面 | 390×844 | 360×800 |
| --- | --- | --- |
| reference | `before-reference-webkit-390x844.png` / `after-…` | `before-reference-webkit-360x800.png` / `after-…` |
| select | `before-select-webkit-390x844.png` / `after-…` | `before-select-webkit-360x800.png` / `after-…` |
| placed | `before-placed-webkit-390x844.png` / `after-…` | `before-placed-webkit-360x800.png` / `after-…` |
| result | `before-result-webkit-390x844.png` / `after-…` | `before-result-webkit-360x800.png` / `after-…` |

`comparison-board-before-after.png`: 上段 Before、下段 After（390×844 の見本・配置・RESULT と 360×800 の配置）。

## 画面上の変化

- 豚肉: ローストポークの切り身3枚のひとつかみ（`PorkSlices`）。1枚は約 4×2.7 cm（30 cm ピザ換算）、厚み約 5 mm。淡いピンクベージュの切り口に縦のきめ、外側に白いクリーム色の脂身の層と細い茶色の外皮、下辺に厚みの帯。描画枠は生地の30%（見本ダイアログも同じ）。
- 回転を ±180° に分散（`--pork-rotation`）。3か所が同じスタンプに見えない。
- 焼成（`data-pork-bake-state` raw → warming → roasted → charred、他の placed 描画と同じしきい値）: 脂身が透けてつや → 黄金色に色づき切り口の縁が焼ける → 縁が黒く焦げる。各切れは少し縮む（100% → 92%）。
- 変わらないもの: トレイのチップ（🐖）、ショップ、図鑑、ほかの具材、チーズ、ソース。同じ操作で Before・After とも 89 点、内訳も同一。両幅とも横はみ出しなし。
- 豚肉を使うもう1つのレシピ（ポルケッタピザ）にも同じ描画が入る（描画は具材単位）。

寸法は、ローストポークを厚めに切った一般的な1枚という描画上の想定で、写真から測った値ではない。
