# Topping Visuals 2.0 Cycle 35: プロシュットフンギ（`prosciutto-funghi`）— Before / After

Issue #824。`MENU_CATALOG` の順で Cycle 34（`ratatouille-pizza`、PR #1178）の次。Cycle 29（`puttanesca-pizza`、PR #1162）は別担当で停止中のため飛ばしています。レシピはトマトソース1、モッツァレラ2、マッシュルーム2、生ハム3（焼き 48〜88、カットなし）。

| 具材 | 判定 | 理由 |
| --- | --- | --- |
| `prosciutto-crudo`（生ハム）×3 | 実問題 → 修正 | ピザ上の描画が登録されておらず、選択用の 🍥（なると巻き）の絵文字がそのまま生地に載っていた。白地にピンクの渦で、生ハムにも肉にも見えない。焼いても変化なし |
| `mushroom` ×2 | PASS、変更なし | PR #1000 の `MushroomSlices` |
| `mozzarella` ×2、`tomato-sauce` | PASS、変更なし | これまでのサイクルと同じ判定 |

## 撮り方

WebKit（Playwright の `webkit-390x844` / `webkit-360x800`）を GitHub Actions で実行。手順は `e2e/topping-visuals-prosciutto-funghi.spec.ts`: 見本ダイアログを開く → ソースを塗る → モッツァレラ2個 → マッシュルームと生ハムを見本の位置に置く → 60〜76 の範囲で焼く → RESULT。この環境では Playwright のブラウザを取得できないため、`e2e-webkit.yml` を一時ブランチで `workflow_dispatch` し、PNG をジョブログに出力して取得しました。

- **before**: `claude/cycle35-before-capture`（main `e087cdb`、Cycle 34 マージ後）。スペックは撮影のみで、新しい描画の確認は外しています。run 48999812106。
- **after**: `claude/cycle35-after-capture`（このサイクルのブランチ）。スペックは両幅で PASS。run 49000411664。

| 画面 | 390×844 | 360×800 |
| --- | --- | --- |
| reference（見本ダイアログ） | `before-390x844-reference.png` / `after-390x844-reference.png` | `before-360x800-reference.png` / `after-360x800-reference.png` |
| select（トレイ） | `before-390x844-select.png` / `after-390x844-select.png` | `before-360x800-select.png` / `after-360x800-select.png` |
| placed（置いた直後、生） | `before-390x844-placed.png` / `after-390x844-placed.png` | `before-360x800-placed.png` / `after-360x800-placed.png` |
| result（焼き上がり） | `before-390x844-result.png` / `after-390x844-result.png` | `before-360x800-result.png` / `after-360x800-result.png` |

`comparison-board-before-after.png`: 上段 Before、下段 After（390×844 の見本・配置・RESULT と 360×800 の配置）。

## 画面上の変化

- 生ハム: 紙のように薄い1枚を S 字に3つ折りでふんわり重ねた形。濃いローズ色の赤身、薄い縁は明るく透け、各折りの外側に乳白色の脂の帯（折り返しで表裏が入れ替わるため帯は交互の側に付き、3つの帯で1枚の外縁がつながって見える）、淡いサシと筋の継ぎ目、ゆるいひだ、折り返しの影。30 cm ピザで約 8.5 × 5 cm、描画枠は生地の32%。見本ダイアログでも同じ32%。
- 回転を ±180° に分散（`--prosciutto-rotation`）。3枚が同じスタンプに見えません。
- 焼成（`data-prosciutto-bake-state` raw → warming → roasted → charred、他の placed 描画と同じしきい値）: 脂が透き通って艶が出る → 赤身がれんが色になり、縁がカリッと焼けて茶色く反り、脂が黄金色に → 先端が焦げる。乾いて少し縮みます（raw 100% → charred 91%）。
- 変わらないもの: トレイのチップ（🍥、選択用の絵）、ショップ、図鑑、マッシュルーム、モッツァレラ、ソース。同じ操作で Before・After とも 89 点、内訳も同一（生地 15/15、ソース量 14.8/25、個数 20/20、レイアウト 18.9/20、焼き 20/20）。両幅とも横はみ出しなし。
- 生ハムを使う他のレシピ（ハモンセラーノピザ、ルーコラ・エ・グラナ、スペックエブリー、ピンサ・ロマーナ）にも同じ描画が入ります（描画は具材単位、これまでのサイクルと同じ）。

参照資料: 今回は写真をダウンロードしていません（Cycle 29 の PR #1162 が `SOURCES.md` を変更中のため編集していません）。寸法は、生ハム1枚がおよそ 25 × 10 cm・厚さ1 mm 前後で、ピザにはたたんで載せるという一般的な使い方に基づく描画上の想定で、写真から測った値ではありません。
