# Topping Visuals 2.0 Cycle 29: プッタネスカ（`puttanesca-pizza`）— Before / After

Issue #824。`MENU_CATALOG` の 29 番目（Cycle 28 `pesto-gamberi` の次）。レシピはトマトソース 1、アンチョビ 3、ブラックオリーブ 2、ケッパー 2、にんにく 2（チーズ工程なし、焼き 40〜80、6 等分カット）。

| 具材 | 判定 | 根拠 |
| --- | --- | --- |
| `capers`（ケッパー）×2 | **実問題 → 修正** | `placedVisuals` 未登録のため選択アイコン `CaperCluster`（`32×32` 固定 px・`sizeClass: xs`）を流用。配置時 19.6px（生地径比 **6.8%**）、RESULT 時は `0.75×` で **14.7px（5.9%）** と極小で明るい緑の三つ葉塊に見え、実物の「パラパラと散らしたオリーブカーキの蕾（1 粒 7〜10mm）」の量感・色・焼成変化・回転分散がなかった |
| `anchovy` ×3 | PASS（非変更） | Cycle 13 の placed SVG（`AnchovyFillets`, 28%） |
| `black-olive` ×2 | PASS（非変更） | Cycle 16 の placed SVG（`BlackOliveRings`, 17%） |
| `garlic` ×2 | PASS（非変更） | Cycle 8 / 21 の placed SVG（`GarlicSlices`, 23%） |
| `tomato-sauce` ×1 | ソースのため対象外 | `SauceHeatmapCanvas` |

## 実物参照写真（`docs/reports/topping-visuals-2/real-refs/SOURCES.md` 登録済み）

- `docs/reports/topping-visuals-2/real-refs/puttanesca-pizza-capers.jpg`（焼成後のプッタネスカ上のケッパー配置・焼き色・蕾の開き）
- `docs/reports/topping-visuals-2/real-refs/capers-pickled-closeup.jpg`（塩漬け・酢漬けケッパーの蕾の有機形状・オリーブカーキ色・重なる苞葉・淡色ルチン斑点）
- `docs/reports/screenshots/topping-visuals-2/cycle13-napoli/real-napoli-classic.jpg`（アンチョビ・ブラックオリーブとの相対サイズ比較）

## 撮り方

Playwright WebKit（`webkit-390x844` / `webkit-360x800`）で実行。手順は `e2e/topping-visuals-puttanesca.spec.ts`：見本ダイアログを開く → 生地を伸ばす → トマトソースを塗る → 具材トレイ（選択アイコン確認）→ アンチョビ 3・ブラックオリーブ 2・ケッパー 2・にんにく 2 を見本位置に配置 → 40〜80 内で焼成 → 6 等分カット → RESULT。

- **before**: Milestone 1（`e95df2b`、ベース `main` `0982acb`）で撮影。
- **after**: 最新 `main`（`c5e2b67`、Cycle 28・30〜36 および `#1171` カット減点内訳表示を含む）をマージ後の `b28aabe` で撮影。スペックは WebKit / Chromium 両幅（4 プロジェクト）で PASS。

※ Before 撮影時（`0982acb`）から After 撮影時（`c5e2b67` マージ後）の間に `main` 側へ `#1171`（RESULT 内訳の「カット減点」行表示）が入ったため、RESULT カード最下行のレイアウト差はその `main` 取り込みによるものです。本 PR による採点・保存形式・レシピ定義への変更はありません。

| 画面 | 390×844 | 360×800 |
| --- | --- | --- |
| reference（見本ダイアログ） | `before-390x844-reference.png` / `after-390x844-reference.png` | `before-360x800-reference.png` / `after-360x800-reference.png` |
| select（トレイ） | `before-390x844-select.png` / `after-390x844-select.png` | `before-360x800-select.png` / `after-360x800-select.png` |
| placed（置いた直後、生） | `before-390x844-placed.png` / `after-390x844-placed.png` | `before-360x800-placed.png` / `after-360x800-placed.png` |
| result（焼き上がり＋6 等分カット） | `before-390x844-result.png` / `after-390x844-result.png` | `before-360x800-result.png` / `after-360x800-result.png` |

`comparison-board-before-after.png`: 上段 Before、下段 After（390×844 の見本・配置・RESULT と 360×800 の配置）。

## 画面上の変化

- **ケッパー（`CaperBuds`）**: 1 ピースを**塩漬け・酢漬けケッパーの蕾 7 粒の自然な散らし**へ刷新。3 種の有機シルエット（`teardrop` / `plump` / `splitTip`）、重なり合う苞葉の折り目、微細な淡色ルチン斑点、自然なオリーブカーキ色、密着影を描画。
- **サイズ統一（生地径比 24%）**: `CAPERS_GLYPH_DIAMETER_RATIO = 0.24` により、見本ダイアログ・PREPARE・BAKE・CUT・RESULT のすべてで 24% を維持（30cm ピザ換算で 1 粒約 10.5〜12.5mm ≒ 生地径の 3.5〜4.2%、ブラックオリーブ輪切りの約 1/2.5）。RESULT での過剰縮小を解消。
- **±180° 決定論的回転分散**: `capersPlacementRotation` / `--capers-rotation` により左右 2 配置が異なる向きに散らばり、同一スタンプ感を排除。
- **焼成 4 段階連動（`data-capers-bake-state`）**: `raw` → `warming`（オイルの艶）→ `roasted`（深い茶褐色オリーブ化・蕾先端の焼き色・微収縮 95.5%）→ `charred`（暗焦げ・収縮 92%）。6 等分カット線でも破綻なく描画。
- **非変更**: トレイ・Shop・図鑑の選択アイコン（32×32 `CaperCluster`、`ingredients.ts` / `IngredientGlyph.tsx` 非変更）、アンチョビ・ブラックオリーブ・にんにく・トマトソース、採点ロジック、セーブ形式（`teto-pizza-save-v1`）。両幅とも横はみ出しなし（`scrollWidth <= innerWidth`）。

## Human Verification Videos

| Video | Viewport | Duration | Size | Codec | Verification |
| --- | --- | ---: | ---: | --- | --- |
| `teto-824-cycle29-puttanesca-hv-390x844.webm` | 390×844 | 69.08s | 4,496,335 bytes (4.3 MB) | VP9 / yuv420p (25 fps) | PASS |

- 形式補足: 実行環境に H.264 エンコーダがなく Playwright 同梱 ffmpeg（`libvpx-vp9` のみ対応）のため WebM（VP9）で出力（`TETO_HUMAN-VERIFICATION-POLICY.md` §5 準拠）。動画ファイルはリポジトリへ非コミット（`artifacts/review/` 配下・gitignore 済み）。
- Download: セッション内直接提出（`artifacts/review/teto-824-cycle29-puttanesca-hv-390x844.webm`）
- Video Verification: PASS（`ffmpeg` による全尺デコード検証 0 エラー、390×844 全画面フレーミングおよび RESULT 到達フレーム目視確認済み）

### この動画で確認できる内容

- ホーム → 図鑑 → 練習メニューからプッタネスカを選択し、調理画面へ遷移する流れ
- 見本ダイアログ（24% スケールの散らしケッパー蕾 2 配置と他具材のバランス）
- 生地成形 → トマトソース塗布 → 具材ステップでのトレイ選択アイコン（従来の `CaperCluster` が維持されていること）
- アンチョビ 3・ブラックオリーブ 2・ケッパー 2・にんにく 2 の配置（左右のケッパーが異なる回転角の 7 粒散らしとして描画されること）
- オーブン焼成（ジャスト焼きによるケッパーの `raw` → `roasted` 色変化）→ 6 等分カット → RESULT 画面（カット線跨ぎでも 24% スケール・焼き色・レイアウト崩れなし）
