# Topping Visuals 2.0 Cycle 49: ディアボラ（`diavola-pizza`）— Before / After

Issue #824。`MENU_CATALOG` の順で Cycle 48（`thai-chicken-pizza`、PR #1206）の次、第 5 段階の 1 品目である **ディアボラ（`diavola-pizza`）**。レシピはトマトソース×1・モッツァレラ×3・サラミピカンテ×2（焼き 48〜88、カットなし）。open 中の Cycle 46（#1203 `frutti-di-mare` / `squid`）とは対象食材が重ならない。

| 具材 | 判定 | 理由 |
| --- | --- | --- |
| `spicy-salami`（サラミピカンテ）×2 | 実問題 → 修正 | Fresh Audit 行 67（P1 / PR-T1）。ピザ上描画が未登録のため、選択アイコンと同じ 🍒（緑の茎付きさくらんぼ 2 粒）が小さい固定サイズ（配置時 12.1% / RESULT 時 10.4%）で載り、甘い果物に見える「さくらんぼピザ」になっており焼成変化もなかった。イタリアの辛口サラミ（*salame piccante*）薄切り 2 枚重ね（`SpicySalamiSlices`・30%・±180°・焼成 4 段階）へ刷新 |
| `mozzarella`（モッツァレラ）×3 | 変更なし | チーズキャンバス描画（既存判定どおり） |
| `tomato-sauce`（トマトソース）×1 | 変更なし | ソースヒートマップ描画（既存判定どおり） |

## 撮り方

Playwright Chromium（`iphone-390x844` / `iphone-360x800`、ローカル実行）。手順は `e2e/topping-visuals-diavola-pizza.spec.ts`: 図鑑 → 練習 → ディアボラ見本ダイアログ開閉 → 生地 → トマトソース → モッツァレラ 3 個 → トレイ選択確認 → サラミピカンテ 2 個を見本位置（`(73, 36)` / `(58, 79)`）に配置 → 58〜78 の範囲（ジャスト）で焼成 → RESULT。Before は変更前の `main`（`04ea313`）で同一手順により撮影。WebKit（`webkit-390x844` / `webkit-360x800`）および `e2e/t24.spec.ts`（`diavola-pizza` エンドツーエンド回帰）もローカルで通過を確認済み。

| 画面 | 390×844 | 360×800 |
| --- | --- | --- |
| reference | `before/reference-iphone-390x844.png` / `after/reference-iphone-390x844.png` | `before/reference-iphone-360x800.png` / `after/reference-iphone-360x800.png` |
| select | `before/select-iphone-390x844.png` / `after/select-iphone-360x844.png` | `before/select-iphone-360x800.png` / `after/select-iphone-360x800.png` |
| placed | `before/placed-iphone-390x844.png` / `after/placed-iphone-390x844.png` | `before/placed-iphone-360x800.png` / `after/placed-iphone-360x800.png` |
| result | `before/result-iphone-390x844.png` / `after/result-iphone-390x844.png` | `before/result-iphone-360x800.png` / `after/result-iphone-360x800.png` |

`comparison-board-before-after.png`: 上段 Before、下段 After（390×844 の見本・配置・RESULT）。

## 画面上の変化

- **サラミピカンテ（`SpicySalamiSlices`）**: やや楕円の薄切り 2 枚重ね（30 cm ピザ換算で ~5.1〜5.3 × 4.4〜4.6 cm、描画枠は生地径の 30%）。トマトソース・モッツァレラの双方に対してくっきり際立つ深みのあるスパイス赤（`#aa241b` / `#961e16`）、薄い天然ケーシング縁、粗く不整形なクリーム色・パプリカ色の脂粒（`lardo` 12 粒を全面に自然な密度で配置）、赤唐辛子フレーク（`peperoncino` 8 片）と淡黄の唐辛子種（4 粒）、粗挽き黒胡椒粒（5 粒）、密着コンタクトシャドウを描画し、`pepperoni` とも明確に差別化。
- **焼成 4 段階（`raw` → `warming` → `roasted` → `charred`）**: わずかに熱収縮（100% → 91%）しながら縁が波打って反り、焦げ縁アークと唐辛子オイル（`olio piccante`）の艶が加わる。オーブンローストフィルタ下でも泥茶色にならず、食欲をそそるスパイス赤を保つ色設計。±180° 決定論的回転分散（`--spicy-salami-rotation`）。
- **変わらないもの**: トレイのチップ（🍒 維持、`ingredients.ts` 非変更）、ショップ、図鑑、モッツァレラ・トマトソース、レシピ、採点、保存形式（`teto-pizza-save-v1`）。同一操作で Before・After とも **88 点（★★★★☆、内訳 15 / 14.8 / 20 / 18.7 / 20）** で完全一致、両幅とも横はみ出しなし。

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
| --- | --- | ---: | ---: | --- |
| `teto-824-cycle49-diavola-pizza-hv-390x844.mp4` | 390×844 | 34.60s | 574,972 bytes | PASS |

- Codec: H.264 (`avc1`, `yuv420p`, `faststart`), 25 fps, `ffprobe` / 全フレームデコード検証 PASS
- Download: セッション内直接提出（リポジトリ非コミット）

Video Verification: PASS

確認ポイント：
- 見本ダイアログおよび右上サムネイルに `SpicySalamiSlices`（30%・回転分散）が描画され、🍒 さくらんぼ絵文字が解消されていること
- 具材トレイのチップは既存の 🍒 選択表現を維持していること（選択アイコンとピザ上表現の責務分離）
- ピザ上への 2 箇所配置で異なる向き（±180° 決定論的回転）と全面マーブリング・赤唐辛子フレークが視認できること
- 焼成中のリアルタイム変化（生 → 温まり → ローストの縁反り・唐辛子オイルの艶）を経て、RESULT 画面（動画内 92 点・★★★★★）でもくっきりとしたスパイス赤のサラミピカンテとして表示されること
