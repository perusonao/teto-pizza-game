# 食材UI Cycle 57 キューバンピザ のスイスチーズ（#824）

`MENU_CATALOG` を一巡した後の Fresh Audit 台帳の残り 1 件（Cycle 55 でヤギのチーズを対応済み。`swiss-cheese` は次サイクル候補とされていた）。使うレシピはキューバンピザ（マスタード・スイスチーズ×2・豚肉×3・ハム×2・ピクルス×1、焼き 48〜88、カットなし）。変更前のスイスチーズは汎用の単色丸（白縁）で、ピザ上では小さな黄色い点にしか見えなかった。

- スイスチーズ1個につき、淡いアイボリー黄色の薄切り2枚が少し重なった形。角の丸い手切りの四角、切り口の縁、厚みの影、スイスらしい丸い「穴」（アイ）を描く。生地直径の30%（`l` サイズ、30 cm のピザで2枚合わせて約 9 cm）、配置座標から ±180° の向き。
- 焼き（`bakeHeat` 4段階）で淡い黄色 → つやのあるバター色 → 角と穴の周りに金色の焼き色 → 琥珀色に深まる。溶けて池にはならず、薄切りの形を保つ。
- 見本（拡大・ミニ）、配置、焼成、RESULT で同じ描画・同じ大きさ。選択アイコン（トレイのチップ・ショップ・図鑑）、`ingredients.ts`、レシピ、採点、保存形式は変更なし。豚肉（Cycle 40）・ハム・ピクルス・マスタードは変更なし。

Chromium（Playwright `iphone-390x844` / `iphone-360x800`）で `e2e/topping-visuals-cuban-swiss-cheese.spec.ts` の操作を使用。Before は同じ spec を `SWISS_BEFORE=1`（Swiss 固有のアサーション無し）で描画変更前のソースに対して実行。WebKit はこの環境にブラウザが無く未確認（CI で確認）。

| 画面 | 390×844 | 360×800 |
| --- | --- | --- |
| 見本 | [前](before/reference-iphone-390x844.png) / [後](after/reference-iphone-390x844.png) | [前](before/reference-iphone-360x800.png) / [後](after/reference-iphone-360x800.png) |
| 選択（チーズ） | [前](before/select-iphone-390x844.png) / [後](after/select-iphone-390x844.png) | [前](before/select-iphone-360x800.png) / [後](after/select-iphone-360x800.png) |
| 配置 | [前](before/placed-iphone-390x844.png) / [後](after/placed-iphone-390x844.png) | [前](before/placed-iphone-360x800.png) / [後](after/placed-iphone-360x800.png) |
| 結果 | [前](before/result-iphone-390x844.png) / [後](after/result-iphone-390x844.png) | [前](before/result-iphone-360x800.png) / [後](after/result-iphone-360x800.png) |

比較ボード: [comparison-board-before-after.png](comparison-board-before-after.png)
