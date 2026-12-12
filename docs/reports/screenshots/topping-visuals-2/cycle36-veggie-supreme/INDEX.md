# Topping Visuals 2.0 Cycle 36: ベジースプリームピザ（`veggie-supreme-pizza`）— Before / After

Issue #824。`MENU_CATALOG` の順で Cycle 35（`prosciutto-funghi`、PR #1179）の次。Cycle 29（`puttanesca-pizza`、PR #1162）は別担当で停止中のため飛ばしています。レシピはトマトソース1、モッツァレラ2、ブラックオリーブ1、トマト1、マッシュルーム1、たまねぎ1、ピーマン2（焼き 40〜80、カットなし）。

| 具材 | 判定 | 理由 |
| --- | --- | --- |
| `green-pepper`（ピーマン）×2 | 実問題 → 修正 | ピザ上の描画が登録されておらず、選択用のアイコン（太い輪が2つつながった `GreenPepperStrips`、壁の厚みが輪の半径の約38%、濃い輪郭と床の影つき）がそのまま生地に載っていた。輪切りのピーマンに見えず、焼いても変化なし |
| `black-olive` ×1 | PASS、変更なし | Cycle 16 の `BlackOliveRings` |
| `fresh-tomato` ×1 | PASS、変更なし | Cycle 24 の描画 |
| `mushroom` ×1 | PASS、変更なし | PR #1000 の `MushroomSlices` |
| `onion` ×1 | PASS、変更なし | Cycle 9 の `OnionSlices` |
| `mozzarella` ×2、`tomato-sauce` | PASS、変更なし | これまでのサイクルと同じ判定 |

## 撮り方

WebKit（Playwright の `webkit-390x844` / `webkit-360x800`）を GitHub Actions で実行。手順は `e2e/topping-visuals-veggie-supreme.spec.ts`: 見本ダイアログを開く → ソースを塗る → モッツァレラ2個 → オリーブ、トマト、マッシュルーム、たまねぎ、ピーマンを見本の位置に置く → 52〜68 の範囲で焼く → RESULT。この環境では Playwright のブラウザを取得できないため、`e2e-webkit.yml` を一時ブランチで `workflow_dispatch` し、PNG をジョブログに出力して取得しました。

- **before**: `claude/cycle36-before-capture`（main `af0b82e`、Cycle 35 マージ後）。スペックは撮影のみで、新しい描画の確認は外しています。run 49012007452。
- **after**: `claude/cycle36-after-capture`（このサイクルのブランチ）。スペックは両幅で PASS。run 49012009404。

| 画面 | 390×844 | 360×800 |
| --- | --- | --- |
| reference（見本ダイアログ） | `before-390x844-reference.png` / `after-390x844-reference.png` | `before-360x800-reference.png` / `after-360x800-reference.png` |
| select（トレイ） | `before-390x844-select.png` / `after-390x844-select.png` | `before-360x800-select.png` / `after-360x800-select.png` |
| placed（置いた直後、生） | `before-390x844-placed.png` / `after-390x844-placed.png` | `before-360x800-placed.png` / `after-360x800-placed.png` |
| result（焼き上がり） | `before-390x844-result.png` / `after-390x844-result.png` | `before-360x800-result.png` / `after-360x800-result.png` |

`comparison-board-before-after.png`: 上段 Before、下段 After（390×844 の見本・配置・RESULT と 360×800 の配置）。

## 画面上の変化

- ピーマン: 薄い輪切り3枚をずらして重ねた形。輪はピーマンらしく3〜4か所のくぼみでゆるく角ばり、濃い緑の皮の外縁、明るい黄緑の果肉の断面、内側の縁、くぼみ部分の白いわた、皮の艶。1枚の直径は約 4〜5 cm、壁の厚みは 3〜4 mm（30 cm ピザ換算）。描画枠は生地の30%。見本ダイアログでも同じ30%。
- 回転を ±180° に分散（`--green-pepper-rotation`）。2つのピーマンが同じスタンプに見えません。
- 焼成（`data-green-pepper-bake-state` raw → warming → roasted → charred、他の placed 描画と同じしきい値）: 色が少し深まり艶が出る → 皮に焼きぶくれと焦げ目 → 縁が黒く焦げる。しんなりして少し縮みます（raw 100% → charred 93%）。
- 変わらないもの: トレイのチップ（選択用の `GreenPepperStrips`）、ショップ、図鑑、ほかの具材、モッツァレラ、ソース。同じ操作で Before・After とも 83 点、内訳も同一（生地 15/15、ソース量 14.8/25、個数 20/20、レイアウト 13.3/20、焼き 20/20）。両幅とも横はみ出しなし。
- ピーマンを使う他のレシピ（タンドリーパニール、ジャマイカンジャークチキン、ナイジェリアンスヤ）にも同じ描画が入ります（描画は具材単位、これまでのサイクルと同じ）。

参照資料: 今回は写真をダウンロードしていません（Cycle 29 の PR #1162 が `SOURCES.md` を変更中のため編集していません）。寸法は、ピーマン（日本の一般的な中玉、直径 5 cm 前後）を 3〜4 mm の輪切りにするという一般的な使い方に基づく描画上の想定で、写真から測った値ではありません。
