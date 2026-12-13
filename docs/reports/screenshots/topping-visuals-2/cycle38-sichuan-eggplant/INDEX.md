# Topping Visuals 2.0 Cycle 38: 四川風ナスピザ（`sichuan-eggplant-pizza`）— Before / After

Issue #824。`MENU_CATALOG` の順で Cycle 37（`flammkuchen`、PR #1185）の次。レシピは豆板醤（塗るソース）1、モッツァレラ2、ナス3、にんにく1、青ねぎ2（焼き 48〜88、カットなし）。

| 具材 | 判定 | 理由 |
| --- | --- | --- |
| `green-onion`（青ねぎ）×2 | 実問題 → 修正 | ピザ上の描画が登録されておらず、選択用のアイコン（`GreenOnionSlices`：直径約1 cm の太い輪3つが1か所に固まり、壁の厚みが半径の約3分の1、中央は薄緑で塗りつぶし、濃い輪郭と床の影つき）がそのまま生地に載っていた。小口切りの青ねぎを散らした見た目にならず、焼いても変化なし |
| `eggplant` ×3 | PASS、変更なし | Cycle 34 の `EggplantRounds` |
| `garlic` ×1 | PASS、変更なし | Cycle 8 / 21 の `GarlicSlices` |
| `mozzarella` ×2、`doubanjiang` | PASS、変更なし | これまでのサイクルと同じ判定（ソースは塗りのキャンバス描画） |

## 撮り方

WebKit（Playwright の `webkit-390x844` / `webkit-360x800`）を GitHub Actions で実行。手順は `e2e/topping-visuals-sichuan-eggplant.spec.ts`: 見本ダイアログを開く → 豆板醤を塗る → モッツァレラ2個 → ナス、にんにく、青ねぎを見本の位置に置く → 56〜78 の範囲で焼く → RESULT。この環境では Playwright のブラウザを取得できないため、`e2e-webkit.yml` を一時ブランチで `workflow_dispatch` し、PNG をジョブログに出力して取得しました。

- **before**: `claude/cycle38-before-capture`（main `be18bda`、Cycle 37 マージ後）。スペックは撮影のみで、新しい描画の確認は外しています。run 49072544732。
- **after**: `claude/cycle38-after-capture`（このサイクルのブランチ）。スペックは両幅で PASS。run 49072546387。

| 画面 | 390×844 | 360×800 |
| --- | --- | --- |
| reference（見本ダイアログ） | `before-390x844-reference.png` / `after-390x844-reference.png` | `before-360x800-reference.png` / `after-360x800-reference.png` |
| select（トレイ） | `before-390x844-select.png` / `after-390x844-select.png` | `before-360x800-select.png` / `after-360x800-select.png` |
| placed（置いた直後、生） | `before-390x844-placed.png` / `after-390x844-placed.png` | `before-360x800-placed.png` / `after-360x800-placed.png` |
| result（焼き上がり） | `before-390x844-result.png` / `after-390x844-result.png` | `before-360x800-result.png` / `after-360x800-result.png` |

`comparison-board-before-after.png`: 上段 Before、中段 After（390×844 の見本・配置・RESULT と 360×800 の配置）、下段は 390×844 の配置画面で青ねぎ2か所を拡大したもの（左2枚 Before、右2枚 After）。

## 画面上の変化

- 青ねぎ: 小口切りの青ねぎをひとつまみ散らした形（`GreenOnionRings`）。18切れで、1切れの直径は約 6〜9 mm、壁の厚みは約 1 mm（30 cm ピザ換算）。外側に濃い緑の皮の線、内側に白っぽい薄皮の線があり、真ん中は空洞でソースが見える。ほとんどは丸か少し楕円の輪で、根元寄りの白っぽい切れ（内側にもう1枚の葉が見える）が3つ、切るときに開いてC字になった切れが3つ、つぶれて平たくなった切れが2つ。散らばる範囲は直径約5〜6 cm。描画枠は生地の32%。見本ダイアログでも同じ32%。
- 回転を ±180° に分散（`--green-onion-rotation`）。2か所の青ねぎが同じスタンプに見えません。
- 焼成（`data-green-onion-bake-state` raw → warming → roasted → charred、他の placed 描画と同じしきい値）: 艶が出る → しんなりして少し深くくすんだ緑、いくつかの切れの縁に焼き色 → 縁が黒く焦げる。青ねぎは `bakeRoastResistant` なので、焦がさない限り緑のまま。少し縮みます（raw 100% → charred 92%）。
- 変わらないもの: トレイのチップ（選択用の `GreenOnionSlices`）、ショップ、図鑑、ほかの具材、モッツァレラ、ソース。同じ操作で Before・After とも 89 点、内訳も同一（生地 15/15、ソース量 14.8/25、個数 20/20、レイアウト 19.3/20、焼き 20/20）。両幅とも横はみ出しなし。
- 青ねぎを使うもう1つのレシピ（北京ダックピザ）にも同じ描画が入ります（描画は具材単位、これまでのサイクルと同じ）。

参照資料: 今回は写真をダウンロードしていません。寸法は、青ねぎ（万能ねぎなど、葉の太さ 5〜8 mm）を小口切りにして散らすという一般的な使い方に基づく描画上の想定で、写真から測った値ではありません。
