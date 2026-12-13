# Topping Visuals 2.0 Cycle 47: 北京ダックピザ（`peking-duck-pizza`）— Before / After

Issue #824。`MENU_CATALOG` の順で Cycle 46（`frutti-di-mare`、PR #1203）の次、第4段階の **北京ダックピザ（`peking-duck-pizza`）**。レシピは甜麺醤×1・モッツァレラ×3・きゅうり×2・青ねぎ×2・北京ダック×2（焼き 48〜88、カットなし）。Cycle 46 のイカとは変更食材が重ならない。

| 具材 | 判定 | 理由 |
| --- | --- | --- |
| `cucumber`（きゅうり）×2 | 実問題 → 修正 | Fresh Audit 行 65 / PR-0 Pilot 2。ピザ上描画が未登録のため、選択アイコンと同じ 🥝（キウイフルーツ断面）が小さい固定サイズで載り、焼いても変化しなかった。薄切りきゅうり 2 枚（`CucumberSlices`・28%・±180°・焼成 4 段階）へ刷新 |
| `peking-duck`（北京ダック）×2 | 実問題 → 修正 | Fresh Audit 行 66。ピザ上描画が未登録のため、🦆（生きたマガモ全身）が小さい固定サイズで載り、焼いても変化しなかった。飴色パリパリ皮つき薄切り 3 枚（`PekingDuckSlices`・30%・±180°・焼成 4 段階）へ刷新 |
| `green-onion`（青ねぎ）×2 | 変更なし | Cycle 38 既対応（`GreenOnionRings`、32%・焼成連動） |
| `mozzarella`（モッツァレラ）×3 | 変更なし | チーズキャンバス描画（既存判定どおり） |
| `sweet-bean-sauce`（甜麺醤）×1 | 変更なし | ソースヒートマップ描画（`#50001e`、Fresh Audit 行 15 問題なし） |

## 撮り方

Playwright Chromium（`iphone-390x844` / `iphone-360x800`、ローカル実行）。手順は `e2e/topping-visuals-peking-duck-pizza.spec.ts`: 図鑑 → 練習 → 北京ダックピザ見本ダイアログ開閉 → 生地 → 甜麺醤 → モッツァレラ 3 個 → トレイ選択確認 → きゅうり・青ねぎ・北京ダックを見本位置に配置 → 58〜78 の範囲（ジャスト）で焼成 → RESULT。Before は変更前の `main`（`6f1c551`）で同一手順により撮影。WebKit（`webkit-390x844` / `webkit-360x800`）もローカルで E2E 通過を確認済み。

| 画面 | 390×844 | 360×800 |
| --- | --- | --- |
| reference | `before/reference-iphone-390x844.png` / `after/reference-iphone-390x844.png` | `before/reference-iphone-360x800.png` / `after/reference-iphone-360x800.png` |
| select | `before/select-iphone-390x844.png` / `after/select-iphone-390x844.png` | `before/select-iphone-360x800.png` / `after/select-iphone-360x800.png` |
| placed | `before/placed-iphone-390x844.png` / `after/placed-iphone-390x844.png` | `before/placed-iphone-360x800.png` / `after/placed-iphone-360x800.png` |
| result | `before/result-iphone-390x844.png` / `after/result-iphone-390x844.png` | `before/result-iphone-360x800.png` / `after/result-iphone-360x800.png` |

`comparison-board-before-after.png`: 上段 Before、下段 After（390×844 の見本・配置・RESULT）。

## 画面上の変化

- **きゅうり（`CucumberSlices`）**: 薄切り 2 枚重ね（丸切り＋やや斜め切り、30 cm ピザ換算で約 3.8〜4.5 cm、描画枠は生地径の 28%）。濃いエメラルドグリーンの薄い皮＋淡い点、みずみずしい淡い緑白の果肉、3 房に分かれた半透明の種ゼリーと胎座、淡い象牙色の小さな種（計 6 粒×2 枚、黒い種や白い芯なし）。焼成 4 段階（`raw` → `warming` → `roasted` → `charred`）でわずかに収縮（100% → 91%）しつつ、オーブンフィルタ下でも鮮やかな緑のきゅうりとして識別できる色設計。±180° 回転分散（`--cucumber-rotation`）。
- **北京ダック（`PekingDuckSlices`）**: そぎ切り 3 枚の重なり（30 cm ピザ換算で約 4.0〜4.5 × 2.3〜2.6 cm、描画枠は生地径の 30%）。外縁に幅のある艶やかな飴色〜マホガニーのパリパリ皮＋光沢ハイライト、皮直下のクリームゴールドの脂身リボン、温かみのある赤茶の鴨肉断面と筋繊維・厚みバンド。濃い甜麺醤の上でも明瞭に際立つコントラスト。焼成 4 段階（`raw` → `warming` → `roasted` → `charred`）でわずかに収縮（100% → 91%）し、皮の艶と切り口の焼き色が増す。±180° 回転分散（`--peking-duck-rotation`）。
- **変わらないもの**: トレイのチップ（🥝 / 🦆 維持、`ingredients.ts` 非変更）、ショップ、図鑑、青ねぎ・モッツァレラ・甜麺醤、レシピ、採点、保存形式（`teto-pizza-save-v1`）。同一操作で Before・After とも **90 点（★★★★☆、内訳 15 / 14.8 / 20 / 20 / 20）** で完全一致、両幅とも横はみ出しなし。
- きゅうりを使う別レシピ（`pizza-salad`）にも同じ placed 描画が適用される（描画は具材単位）。
