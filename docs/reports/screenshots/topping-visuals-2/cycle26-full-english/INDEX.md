# Issue #824 Cycle 26 — フルイングリッシュピザ (`full-english-pizza`) 検証・修正スクリーンショット

- 撮影環境: Linux Chromium（Playwright）、`390×844`（主 viewport）と `360×800`
- レシピ構成: ソースなし・モッツァレラ ×2・ベーコン ×1・たまご ×1・ソーセージ ×2・ベイクドビーンズ ×2
- Before のベース: `main` `c1ffd2c5`

## 実物参考写真（検証用の内部参照のみ）

出典・ライセンスは `docs/reports/topping-visuals-2/real-refs/SOURCES.md` の Cycle 26 節。

- `full-english-pizza-beans.jpg` — ピザ／トースト上のベイクドビーンズの盛り方
- `full-english-breakfast-plate.jpg` — 4 食材の相対サイズと色
- `breakfast-pizza-egg-bacon.jpg` — ピザ径に対する玉子とベーコンの大きさ

## 材料ごとの判定

| 材料 | 判定 | 根拠 |
| --- | --- | --- |
| `baked-beans` ×2 | **修正** | 絵文字 `🫘`（濃い赤茶の乾燥豆 3 粒）が生地径の約 1 割（目測）で置かれ、実物のトマトソースをまとったオレンジ色の豆の山に見えない |
| `bacon` ×1 | 非変更（検証のみ） | Cycle 17 の placed SVG（生地径比 27%） |
| `egg` ×1 | 非変更（検証のみ） | 目玉焼き placed SVG（生地径比 34%） |
| `sausage` ×2 | 非変更（検証のみ） | Cycle 20 の placed SVG（生地径比 27%） |
| `mozzarella` ×2 | 非変更 | `CheesePoolCanvas` |

## 修正内容

`BakedBeans`（`src/components/placedVisuals/`）: トマトソースをまとった淡いオレンジの豆 12 粒のひとすくい。生地径比 30%、180° の回転分散、焼き加減 4 段階（`raw` → `warmed` → `roasted` → `charred`）。選択アイコン・採点・保存形式は非変更。

## 比較ボード

![comparison](comparison-board-real-vs-game.png)

## 収録ファイル

`before-*` / `after-*` × `390x844` / `360x800` × `select`・`reference`・`placed`・`result`
