# Topping Visuals 2.0 Cycle 54: いくらとサーモンのピザ（`ikura-salmon-pizza`）— Before / After

Issue #824。`MENU_CATALOG` の順で Cycle 53（`apple-cinnamon-dessert`、PR #1227）の次を確認。#58 `peruvian-aji-amarillo`（`black-olive` / `chicken` は対応済み、`aji-amarillo` は問題なし）と #59 `south-african-boerewors`（`onion` / `sausage` は対応済み、`chutney` は問題なし）はピザ上描画が未登録の食材がないためスキップし、最後の **#60 `ikura-salmon-pizza`**（クリームチーズ×2・サーモン×3・いくら×2〔仕上げ〕・大葉×1〔仕上げ〕、NO_SAUCE、焼き 48〜88、カットなし）を選定。

| 具材 | 判定 | 理由 |
| --- | --- | --- |
| `shiso`（大葉）×1 | 要観察 → 修正 | Fresh Audit 行 51（P2 / PR-T6）。選択アイコン `shiso-leaf`（暗い輪郭＋床の影の楕円）が `xs` クラスの固定サイズ（約 1.5 cm）でそのまま載り、実物（5〜8 cm）よりはるかに小さい緑の点に見えていた。丸ごと 1 枚の鋸歯葉（`ShisoPlaced`・生地径比 26%・±180°・焼成 4 段階）へ刷新 |
| `cream-cheese` / `salmon` / `salmon-roe` | 変更なし | 既存判定どおり（`cream-cheese` は Cycle 25、`salmon` / `salmon-roe` は問題なし） |

## 撮り方

Playwright Chromium（`iphone-390x844` / `iphone-360x800`、ローカル実行）。手順は `e2e/topping-visuals-ikura-salmon.spec.ts`: 図鑑 → 練習 → 見本ダイアログ開閉 → 生地 → クリームチーズ 2 個 → サーモン 3 個 → 58〜78 で焼成 → 仕上げ（大葉 1 枚・いくら 2 粒を見本位置に配置）→ RESULT。Before は変更前の `main`（`8f24e64`）で同一手順により撮影。

| 画面 | 390×844 | 360×800 |
| --- | --- | --- |
| reference | `before/reference-iphone-390x844.png` / `after/reference-iphone-390x844.png` | `before/reference-iphone-360x800.png` / `after/reference-iphone-360x800.png` |
| select | `before/select-iphone-390x844.png` / `after/select-iphone-390x844.png` | `before/select-iphone-360x800.png` / `after/select-iphone-360x800.png` |
| placed（仕上げ） | `before/placed-iphone-390x844.png` / `after/placed-iphone-390x844.png` | `before/placed-iphone-360x800.png` / `after/placed-iphone-360x800.png` |
| result | `before/result-iphone-390x844.png` / `after/result-iphone-390x844.png` | `before/result-iphone-360x800.png` / `after/result-iphone-360x800.png` |

`comparison-board-before-after.png`: 上段 Before、下段 After（390×844 の見本・仕上げ・RESULT）。

## 画面上の変化

- **大葉（`ShisoPlaced`）**: 幅広の卵形で先が尖り、縁が鋭い鋸歯の 1 枚葉（30 cm ピザ換算で約 6 cm。描画枠は生地径の 26%）。淡い中肋・左右 5 対の側脈・短い切り口の茎・右半分の明るい面・密着コンタクトシャドウ。選択アイコンの暗い輪郭と床の影の楕円は描かない。±180° 決定論的回転（`--shiso-rotation`）、4 段階 `bakeHeat`（わずかに縮み、焦げた場合のみ縁が茶色く縮れる。仕上げで載せる分は生のまま）。
- **仕上げ（POST_BAKE）の大きさ**: 仕上げ層の `PostBakePiece` は従来 `toppingSizeClass` の大きさ固定だったため、`glyphPx`（生地径比のフォントサイズ）を任意で受け取れるようにし、`PizzaStage` の `POST_BAKE_DOUGH_SCALED`（現状 `shiso` のみ）に限って有効化。他の仕上げ食材（いくら等）は従来どおり。焼成フィルターは付けない（オーブンの後に載せるため）。
- **変わらないもの**: トレイのチップ・ショップ・図鑑の `shiso-leaf`（`ingredients.ts` / `IngredientGlyph.tsx` / `App.css` 非変更）、レシピ、採点、保存形式（`teto-pizza-save-v1`）。同一操作で Before・After とも **99 点（★5、内訳 15 / 32.5 / 31.4 / 20）** で完全一致、両幅とも横はみ出しなし。他の大葉レシピ（`shirasu-pizza` / `ume-shiso-pizza` / `yuzu-shrimp-pizza`）にも同じ絵が適用される（食材単位の描画のため）。

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
| --- | --- | ---: | ---: | --- |
| `teto-824-cycle54-ikura-salmon-shiso-hv-390x844.mp4` | 390×844 | 23.56s | 351,533 bytes | PASS |

- Codec: H.264 (`yuv420p`, `faststart`), 25 fps。Playwright の動画録画（ffmpeg）がこの環境で使えないため、フレーム撮影を MP4 化したもの（コマ送り気味）。
- Download: セッション内直接提出（リポジトリ非コミット）
