# Topping Visuals 2.0 Cycle 50: グヤーシュピザ（`goulash-pizza`）— Before / After

Issue #824。`MENU_CATALOG` の順で Cycle 49（#49 `diavola-pizza`、PR #1208）の次を確認したところ、#50 `porcini-pizza`（ポルチーニ茸のピザ）は構成食材 4 種すべてが既対応（`mozzarella` `CheesePoolCanvas`、`porcini` Cycle 44、`garlic` Cycle 21、`parsley` Cycle 30）であったため、未着手の次の食材を含む **#51 グヤーシュピザ（`goulash-pizza`）** を選定した。レシピはサワークリーム×1・牛肉×3・たまねぎ×3・パプリカパウダー×2（チーズなし、焼き 48〜88、カットなし）。open 中の Cycle 46（#1203 `frutti-di-mare` / `squid`）とは対象食材が重ならない。

| 具材 | 判定 | 理由 |
| --- | --- | --- |
| `beef`（牛肉）×3 | 実問題 → 修正 | ピザ上描画が未登録のため、選択アイコン `beef-slices`（角丸四角 3 個＋底面影楕円）が小さい固定サイズ（配置時 9.66% / RESULT 時 8.41%）・0° 固定で流用され、焼成変化もなくオーブンフィルタ下で薄茶に褪せていた。包丁で切った一口大の角切り〜厚切り牛肉 3 切れ（`BeefChunks`・30%・±180°・焼成 4 段階）へ刷新 |
| `paprika-powder`（パプリカパウダー）×2 | 実問題 → 修正 | Fresh Audit 行 55（P2 / PR-T6）。ピザ上描画が未登録のため、選択アイコン `paprika-powder-pile`（赤い三角山＋浮遊底面影楕円）が `sizeClass: xs`（配置時 6.76% / RESULT 時 5.88%）・0° 固定で流用され「赤いミニ山 2 個」になっていた。分散ダスト 7 層＋84 粒の鮮やかなハンガリアンレッド〜朱橙スパイス散布（`PaprikaPowderScatter`・34%・±180°・焼成 4 段階）へ刷新 |
| `onion`（たまねぎ）×3 | 変更なし | Cycle 9 既対応（`OnionSlices`・34%・±180°・焼成連動） |
| `sour-cream`（サワークリーム）×1 | 変更なし | ソースヒートマップ描画（ソース一括調整 PR-S1 の範囲外） |

## 撮り方

Playwright Chromium（`iphone-390x844` / `iphone-360x800`、ローカル実行）。手順は `e2e/topping-visuals-goulash-pizza.spec.ts`: 図鑑 → 練習 → グヤーシュピザ見本ダイアログ開閉 → 生地 → サワークリーム → トレイ選択確認 → 牛肉 3 個 `(50, 24)` / `(38, 79)` / `(50, 52)`・たまねぎ 3 個 `(73, 36)` / `(22, 63)` / `(58, 79)`・パプリカパウダー 2 個 `(76, 63)` / `(25, 36)` を見本位置に配置 → 58〜78 の範囲（ジャスト）で焼成 → RESULT。Before は変更前の `main`（`99f2419`）で同一手順により撮影。WebKit（`webkit-390x844` / `webkit-360x800`）および `e2e/b17.spec.ts`（`goulash-pizza` Shop 購入〜研究〜発見〜図鑑 回帰）もローカルで通過を確認済み。

| 画面 | 390×844 | 360×800 |
| --- | --- | --- |
| reference | `before/reference-iphone-390x844.png` / `after/reference-iphone-390x844.png` | `before/reference-iphone-360x800.png` / `after/reference-iphone-360x800.png` |
| select | `before/select-iphone-390x844.png` / `after/select-iphone-390x844.png` | `before/select-iphone-360x800.png` / `after/select-iphone-360x800.png` |
| placed | `before/placed-iphone-390x844.png` / `after/placed-iphone-390x844.png` | `before/placed-iphone-360x800.png` / `after/placed-iphone-360x800.png` |
| result | `before/result-iphone-390x844.png` / `after/result-iphone-390x844.png` | `before/result-iphone-360x800.png` / `after/result-iphone-360x800.png` |

`comparison-board-before-after.png`: 上段 Before、下段 After（390×844 の見本・配置・RESULT）。

## 画面上の変化

- **牛肉（`BeefChunks`）**: 包丁で切った角のある一口大の牛肉ブロック 3 切れ（30 cm ピザ換算で ~2.4〜3.6 × 1.8〜2.6 cm、描画枠は生地径の 30%）。初期 After の目視確認で楕円寄りの丸みと中央の筋が豆類に近く見えたため、大小・縦横比を変えた多角形ブロック形状＋白い脂縁（`fat-rim`）＋短い自然な筋繊維・サシ＋厚み側面＋密着コンタクトシャドウへ刷新。4 段階 `bakeHeat`（`raw` → `warming` → `roasted` → `charred`）で生の鮮やかな赤身から、オーブンフィルタ下でも深みのあるローストマホガニー褐色・焼き目スポット・肉汁艶へと変化し、±180° 決定論的回転分散（`--beef-rotation`）を適用。
- **パプリカパウダー（`PaprikaPowderScatter`）**: 選択アイコンの赤い三角山＋底面影楕円を完全に廃止し、生地径 34%（`OreganoScatter` 等と統一）の範囲にハンガリアンレッド〜朱橙の微細粉粒 84 粒（`clump` 12 / `flake` 18 / `grain` 28 / `speck` 26）を中央密・外縁フェザーで散布。初期 After で下層ダスト雲が丸いシミに見えたため、不透明度を下げた 7 箇所の分散微細ダストへ調整し、白ソース（サワークリーム）上でも自然な振りかけ質感を実現。4 段階 `bakeHeat` と ±180° 回転分散（`--paprika-powder-rotation`）を適用。
- **変わらないもの**: トレイのチップ（`beef-slices`・`paprika-powder-pile` 維持、`ingredients.ts` / `IngredientGlyph.tsx` / `App.css` 非変更）、ショップ、図鑑、たまねぎ・サワークリーム、レシピ、採点、保存形式（`teto-pizza-save-v1`）。同一操作で Before・After とも **86 点（★★★★☆、内訳 15 / 14.8 / 20 / 16.1 / 20）** で完全一致、両幅とも横はみ出しなし。

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
| --- | --- | ---: | ---: | --- |
| `teto-824-cycle50-goulash-pizza-hv-390x844.mp4` | 390×844 | 42.84s | 667,263 bytes | PASS |

- Codec: H.264 (`avc1`, `yuv420p`, `faststart`), 25 fps, `ffprobe` / 全フレームデコード検証 PASS
- Download: セッション内直接提出（リポジトリ非コミット）

Video Verification: PASS

確認ポイント：
- 見本ダイアログおよび右上サムネイルで `BeefChunks`（30%・3 箇所回転分散）と `PaprikaPowderScatter`（34%・2 箇所回転分散）が描画され、極小の牛肉サイコロと赤い三角山が解消されていること
- 具材トレイのチップは既存の `beef-slices` / `paprika-powder-pile` 選択アイコンを維持していること（選択アイコンとピザ上表現の責務分離）
- ピザ上への配置で牛肉 3 箇所・パプリカパウダー 2 箇所がそれぞれ異なる向きで自然に広がり、たまねぎ・サワークリームと調和していること
- 焼成中のリアルタイム変化（生赤身 → 温まり → 香ばしいロースト褐色＋焼き目／パプリカの発色深まり）を経て、RESULT 画面（動画内 96 点・★★★★★・ジャスト）でも鮮明に識別できること
