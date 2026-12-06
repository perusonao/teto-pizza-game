# Issue #824 Cycle 11 — バンビーノ (`bambino`) 検証・修正スクリーンショット

- 対象ベース: 初期検証 `main` `ccf7c18` → PR #1033（サイクル12 ハワイアン `HamSlices`）マージ済み `main` `bb2f77b` を取り込み統一
- 撮影環境: Linux Chromium（Playwright）、`390×844`（主 viewport）および `360×800`
- 調理手順: `BAMBINO_REFERENCE` 座標に準拠
  - 生地: 円形（Dough Shaping 2.0 全面伸ばし）
  - ソース: トマトソース全面塗布
  - チーズ: モッツァレラ ×2 `(50, 24)`, `(73, 36)`
  - 具材:
    - ハム ×2 `(76, 63)`, `(58, 79)`
    - コーン ×3 `(38, 79)`, `(22, 63)`, `(25, 36)`
  - 焼成: ジャスト中央（`bakeTarget: 46–86` → `66`）→ 3 本 6 等分カット → RESULT

## 収録ファイル

| ファイル | 内容 |
| --- | --- |
| `comparison-board-real-vs-game.png` | 実物写真 3 枚（Pexels License ×2 / Wikimedia CC BY 3.0 ×1）と Before（骨付き肉 `🍖`＋丸ごと皮付きトウモロコシ `🌽`）／After（`main` の `HamSlices` 薄切りカットハム＋本 PR の `CornKernels` スイートコーン粒クラスター）の並列比較ボード |
| `real-ref-bambino-ham-corn.jpg` | 実物参考写真 1：ハムとコーンの薪窯ナポリピッツァ（Pexels Photo 29021748 / Nano Erdozain / Pexels License） |
| `real-ref-ham-pizza-topdown.jpg` | 実物参考写真 2：トマトソース・チーズ上の扇形薄切りハムの俯瞰（Pexels Photo 20300403 / Melissa Ayala / Pexels License） |
| `real-ref-corn-pizza-topdown.jpg` | 実物参考写真 3：トマトソース・チーズ上のスイートコーン粒散布の俯瞰（Wikimedia Commons `File:Pizza_with_corn.jpg` / Dezidor / CC BY 3.0） |
| `before-390x844-reference.png` | Before 390×844 拡大見本ポップオーバー（`🍖`・`🌽` 絵文字） |
| `before-390x844-placed.png` | Before 390×844 具材配置後（`🍖` ×2＋`🌽` ×3） |
| `before-390x844-baked.png` | Before 390×844 焼成後・カット前（358px 生地上） |
| `before-390x844-result.png` | Before 390×844 RESULT 画面（6 等分カット後、249.6px 生地上） |
| `before-360x800-placed.png` | Before 360×800 具材配置後 |
| `before-360x800-result.png` | Before 360×800 RESULT 画面 |
| `after-390x844-reference.png` | After 390×844 拡大見本ポップオーバー（`main` `ham-slices` 28%・`corn-kernels` 27% 生地比同期） |
| `after-390x844-placed.png` | After 390×844 具材配置後（`main` の薄切りカットハム ×2＋黄金スイートコーン粒 ×3、トレイは `🍖`・`🌽` 維持） |
| `after-390x844-baked.png` | After 390×844 焼成後・カット前（`roasted` 状態：縁に焼き目のついた薄切りハム＋先端に焼き目のついたコーン粒） |
| `after-390x844-result.png` | After 390×844 RESULT 画面（6 等分カット後、249.6px 生地上・カット欠けなし） |
| `after-360x800-placed.png` | After 360×800 具材配置後 |
| `after-360x800-result.png` | After 360×800 RESULT 画面 |

## 3観点による比較判定（Before vs 実物参考写真）

| 食材 | 判定 | ①大きさ・色・形 | ②全体のバランス | ③本物への近さ |
| --- | --- | --- | --- | --- |
| **`ham`（ハム ×2）** | **実問題あり（P1）→ `main` PR #1033 に統一** | マンガ風の骨付き肉塊 `🍖`（茶色の皮＋白い骨断面）。配置 35px / 12.1%、焼成 35px / 9.8%、RESULT 26px / 10.4%。 | 358px 焼成生地に対して 9.8% と小さく、溶けたモッツァレラ（19.6%〜28.0%）に比べ量感が不足。 | 実物の薄切りロゼピンク色ハム（`prosciutto cotto` / ロースハム）と大きく乖離。先行マージされた PR #1033（サイクル12）の `HamSlices` を正として採用。 |
| **`corn`（コーン ×3）** | **実問題あり（P1）→ 本 PR で実装** | 緑の皮付き丸ごとトウモロコシ 1 本 `🌽`（`xs`）。配置 24px / 8.3%、焼成 24px / 6.7%、RESULT 18px / 7.2%。 | 焼成生地上 6.7% と極小で、緑の皮が不自然に浮き、甘いコーン粒の量感が全く出ていない。 | 実物の黄金スイートコーン粒散布と完全に乖離。本 PR で `CornKernels` を新規追加。 |
| **`mozzarella`（モッツァレラ ×2）** | **問題なし（PASS）** | 配置時の白玉から焼成後の溶けプール＋焼き目へ自然に変化（配置 24.1% / 焼成 19.6% / RESULT 28.0%）。 | 生地・ソースとの比率が妥当。 | 実物バンビーノの溶けチーズとして自然（非変更）。 |
| **`tomato-sauce`（トマトソース ×1）** | **問題なし（PASS）** | 全面塗布の赤みと焼成後のわずかな暗化・馴染みが自然。 | ベース層として他食材の視認性を阻害しない。 | 実物トマトソースベースとして妥当（非変更）。 |

## 実測サイズ比（390×844）

| 食材・対象 | Before | After | 比較の目安 |
| --- | ---: | ---: | --- |
| ハム 1 配置の枠（生地比・`main` PR #1033） | 35px / 12.1%（焼成 9.8% / RESULT 10.4%・骨付き肉 `🍖`） | **81.2px / 28.0%**（焼成 100.2px / 28.0%、RESULT 70.0px / 28.0%） | `main`（PR #1033）の薄切りカットハム 3 片クラスター（扇形・長方形・角切り） |
| コーン 1 配置の枠（生地比・本 PR） | 24px / 8.3%（焼成 6.7% / RESULT 18px・7.2%・丸ごと皮付き `🌽`） | **78.3px / 27.0%**（焼成 96.7px / 27.0%、RESULT 67.5px / 27.0%） | 9 粒の自然な散布・1 粒 約 **3.5〜4.3%**（30cm ピザに 10.5〜13mm のスイートコーン粒相当、計 27 粒） |

## 結論

- **`ham` は先行マージされた `main`（PR #1033）の `HamSlices` を正として統一し、本 PR（サイクル11）の差分は `CornKernels` の追加（`placedVisuals` + `DOUGH_SCALED_GLYPHS` + 見本比率同期 + `bakeHeat` 連動）およびバンビーノ固有テスト・検証ドキュメントに整理**。
- 選択アイコン（トレイ `🍖`・`🌽`）・`IngredientGlyph`・`ingredients.ts`・`PizzaThumbnail`・スコア計算・セーブ形式・レシピ定義は一切非変更。
