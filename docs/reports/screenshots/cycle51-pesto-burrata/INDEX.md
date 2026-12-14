# Topping Visuals 2.0 Cycle 51: ペスト・ブッラータピザ（`pesto-burrata-pizza`）— Before / After

Issue #824。`MENU_CATALOG` の順で Cycle 50（#51 `goulash-pizza`、PR #1210）の次を確認した。#52 `baingan-bharta-pizza` は構成食材（ナス・フレッシュトマト・たまねぎ・パクチー）がすべて既対応で、残りはチーズ／ソースのみ。次の **#53 `pesto-burrata-pizza`** にピザ上描画が未登録の `burrata`（Fresh Audit 行 15・*要観察* / P2 PR-C2）が含まれるため選定した。レシピはペスト×1・オリーブオイル×1・ブッラータ×2・フレッシュトマト×2（焼き 48〜88、カットなし）。open 中の topping-visuals PR はなく、他食材と重ならない。

| 具材 | 判定 | 理由 |
| --- | --- | --- |
| `burrata`（ブッラータ）×2 | 実問題 → 修正 | ピザ上描画が未登録のため、選択アイコン `burrata-torn-ball`（結び目の立体丸玉＋濃い茶の輪郭＋底面影楕円）がそのまま流用され、「丸ごと 1 玉が立っている」アイコン的な見た目で浮いていた。焼成変化も 0° 固定。つぶれて口の裂けた殻から、ストラッチャテッラのクリームが流れ出る俯瞰表現（`BurrataTorn`・28%・±180°・焼成 4 段階）へ刷新 |
| `fresh-tomato`（フレッシュトマト）×2 | 変更なし | Cycle 24 既対応（`FreshTomatoSlices`） |
| `pesto` / `olive-oil` | 変更なし | ソース描画（ソース一括調整の範囲） |

## 撮り方

Playwright Chromium（`iphone-390x844` / `iphone-360x800`、ローカル実行）。手順は `e2e/topping-visuals-pesto-burrata.spec.ts`: 図鑑 → 練習 → ペスト・ブッラータピザ見本ダイアログ開閉 → 生地 → ペスト → オリーブオイル → チーズ（ブッラータ 2 個を見本位置 `(50, 24)` / `(58, 79)`）→ 具材（フレッシュトマト `(73, 36)` / `(76, 63)`）→ 58〜78 の範囲で焼成 → RESULT。Before は変更前の `main`（`498154e`）で同一手順により撮影（新描画に依存する assertion のみ除外）。

| 画面 | 390×844 | 360×800 |
| --- | --- | --- |
| reference | `before/reference-iphone-390x844.png` / `after/reference-iphone-390x844.png` | `before/reference-iphone-360x800.png` / `after/reference-iphone-360x800.png` |
| select | `before/select-iphone-390x844.png` / `after/select-iphone-390x844.png` | `before/select-iphone-360x800.png` / `after/select-iphone-360x800.png` |
| placed | `before/placed-iphone-390x844.png` / `after/placed-iphone-390x844.png` | `before/placed-iphone-360x800.png` / `after/placed-iphone-360x800.png` |
| result | `before/result-iphone-390x844.png` / `after/result-iphone-390x844.png` | `before/result-iphone-360x800.png` / `after/result-iphone-360x800.png` |

`comparison-board-before-after.png`: 上段 Before、下段 After（390×844 の見本・配置・RESULT）。

## 画面上の変化

- **ブッラータ（`BurrataTorn`）**: 選択アイコンの結び目付き立体丸玉・茶色の輪郭・底面影楕円を完全に廃止。30 cm ピザ換算で約 8 cm（生地径の 28%）の、つぶれた象牙色の殻＋ギザギザに手でちぎった口＋口から右下へ流れ出る淡いクリームの池＋ほぐれたストラッチャテッラの筋 4 本、殻の折れ皺 2 本、濡れたハイライトで描く。初期 After では口の黄色い楕円と筋が目玉焼きの黄身に見えたため（#824 の発端である玉子とチーズの混同を避けるため）、口を鋭い多角形に・色を殻に近い淡色に変え、筋を口の外のクリームの池まで長く伸ばした。4 段階 `bakeHeat`（`raw` → `warming` → `roasted` → `charred`）で、`roasted` 以降に殻・池へ焼き色スポットが 3 つ現れ、全段階で淡いチーズ色を保つ。±180° 決定論的回転分散（`--burrata-rotation`）を適用。
- **変わらないもの**: トレイのチップ・ショップ・図鑑の `burrata-torn-ball`（`ingredients.ts` / `IngredientGlyph.tsx` / `App.css` 非変更、E2E でチップに placed 描画が混入しないことを確認）、フレッシュトマト、レシピ、採点、保存形式（`teto-pizza-save-v1`）。両幅とも横はみ出しなし。

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
| --- | --- | ---: | ---: | --- |
| `teto-824-cycle51-pesto-burrata-hv-390x844.mp4` | 390×844 | 28.40s | 373,859 bytes | PASS |

- Codec: H.264 (`yuv420p`, `faststart`), 25 fps, `ffprobe` / 全フレームデコード検証 PASS。Playwright 標準録画は本環境の ffmpeg 版数不一致で出力されないため、一定間隔のフレーム撮影を `ffmpeg` で MP4 化した（コマ送り気味。滑らかなジェスチャー確認が必要なら実機 HV で補う）
- Download: セッション内直接提出（リポジトリ非コミット）

Video Verification: PASS

確認ポイント：
- 見本ダイアログ・右上サムネイルで、ブッラータが裂けた殻とクリームの流れ出しとして描かれ、結び目の立体丸玉が解消されていること
- トレイのチップは既存の `burrata-torn-ball` 選択アイコンを維持していること（選択アイコンとピザ上表現の責務分離）
- ブッラータ 2 個が異なる向きで置かれ、ペスト上で玉子の黄身やフレッシュトマトと区別できること
- 焼成後の RESULT 画面で、淡いチーズ色のまま焼き色スポットが加わること
