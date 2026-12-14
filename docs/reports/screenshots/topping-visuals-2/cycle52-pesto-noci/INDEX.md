# Topping Visuals 2.0 Cycle 52: ペスト・ノーチピザ（`pesto-noci-pizza`）— Before / After

Issue #824。`MENU_CATALOG` の順で Cycle 51（#53 `pesto-burrata-pizza`、PR #1219、Draft・open）の次を確認し、**#54 ペスト・ノーチピザ（`pesto-noci-pizza`）** を選定した。レシピはペスト×1・はちみつ×1・ゴルゴンゾーラ×2・くるみ×3（焼き 48〜88、カットなし）。構成食材のうち `gorgonzola`（`GorgonzolaChunks`）は既対応、`pesto` / `honey` はソース描画（ソース一括調整の範囲）で、ピザ上描画が未登録なのは `walnut` のみ。open 中の topping-visuals PR は #1219（`burrata`）のみで、対象食材は重ならない。

| 具材 | 判定 | 理由 |
| --- | --- | --- |
| `walnut`（くるみ）×3 | 実問題 → 修正 | `placedVisuals` 未登録のため、選択アイコン `walnut-kernel`（太い濃色輪郭の脳型 1 粒＋浮遊する 2 つ目の小片）が小さい固定サイズ・0° 固定でそのまま流用され、3 個が同じ向きの小さなスタンプに見えた。焼成変化もなし。ちぎれた割りくるみ 3 片（半割り・割れ 1/4・かけら）の一つまみ（`WalnutPieces`・28%・±180°・焼成 4 段階）へ刷新 |
| `gorgonzola` ×2 | 変更なし | `GorgonzolaChunks`（既対応） |
| `pesto` / `honey` | 変更なし | ソース描画（ソース一括調整 PR-S1 の範囲外） |

## 撮り方

Playwright Chromium（`iphone-390x844` / `iphone-360x800`、ローカル実行）。手順は `e2e/topping-visuals-pesto-noci.spec.ts`: 図鑑 → 練習 → ペスト・ノーチピザ見本ダイアログ開閉 → 生地 → ペスト＋はちみつ → ゴルゴンゾーラ 2 個 `(50, 24)` / `(38, 79)` → トレイ選択確認 → くるみ 3 個 `(73, 36)` / `(58, 79)` / `(76, 63)` を見本位置に配置 → 58〜78（ジャスト）で焼成 → RESULT。Before は変更前の `main`（`c22d9b4`）で同一手順（placed 専用の断言のみ除外）により撮影。

| 画面 | 390×844 | 360×800 |
| --- | --- | --- |
| reference | `before/reference-iphone-390x844.png` / `after/reference-iphone-390x844.png` | `before/reference-iphone-360x800.png` / `after/reference-iphone-360x800.png` |
| select | `before/select-iphone-390x844.png` / `after/select-iphone-390x844.png` | `before/select-iphone-360x800.png` / `after/select-iphone-360x800.png` |
| placed | `before/placed-iphone-390x844.png` / `after/placed-iphone-390x844.png` | `before/placed-iphone-360x800.png` / `after/placed-iphone-360x800.png` |
| result | `before/result-iphone-390x844.png` / `after/result-iphone-390x844.png` | `before/result-iphone-360x800.png` / `after/result-iphone-360x800.png` |

`comparison-board-before-after.png`: 上段 Before、下段 After（390×844 の見本・配置・RESULT）。

## 画面上の変化

- **くるみ（`WalnutPieces`）**: 半割り（2 つの膨らみ＋中央の溝、30 cm ピザ換算で約 3.1 cm）・割れ 1/4（約 1.8 cm）・かけら（約 1.2 cm）の 3 片を一つまみに。クリーム〜タン色の果肉・薄い渋皮の縁・折れ皺・淡いハイライト・密着コンタクトシャドウ（浮遊底面影楕円は廃止）。4 段階 `bakeHeat`（`raw` → `warming` → `roasted` → `charred`）でハチミツ色 → 香ばしいくるみ褐色（縁が濃く）→ 焦げ色へ、かすかに縮む。±180° 決定論的回転分散（`--walnut-rotation`）。ゴルゴンゾーラ（白青）とは色相・形ともに区別できる。
- **変わらないもの**: トレイのチップ（`walnut-kernel` 維持、`ingredients.ts` / `IngredientGlyph.tsx` / `WalnutGlyph` / `App.css` 非変更）、ショップ、図鑑、ゴルゴンゾーラ、ソース、レシピ、採点、保存形式（`teto-pizza-save-v1`）。同一操作で Before・After とも **87 点（★★★★☆、内訳 15 / 14.8 / 20 / 16.7 / 20）** で完全一致、両幅とも横はみ出しなし。
