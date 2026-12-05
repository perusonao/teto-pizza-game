# Issue #824 Cycle 7 — ペパロニピザ (`pepperoni`) 検証・修正スクリーンショット

- 対象ベース: `main` `4d0bf6a`
- 撮影環境: Linux Chromium（Playwright、DPR 2）、`390×844`（主 viewport）および `360×800`
- 調理手順: `PEPPERONI_REFERENCE` 座標に準拠
  - 生地: 円形（Dough Shaping 2.0 全面伸ばし）
  - ソース: トマトソース全面塗布
  - チーズ: モッツァレラ ×2 `(50, 35)`, `(50, 65)`
  - 具材: ペパロニ ×4 `(30, 32)`, `(70, 32)`, `(30, 68)`, `(70, 68)`
  - 焼成: ジャスト中央（`bakeTarget: 50–90` → `70`）→ 3 本 6 等分カット → RESULT

## 収録ファイル

| ファイル | 内容 |
| --- | --- |
| `comparison-board-real-vs-game.png` | 実物写真 2 枚（Wikimedia CC0）と Before（`🔴` 絵文字）／After（`PepperoniSlices` SVG・焼成カップ＆チャー）の並列比較ボード |
| `before-390x844-reference.png` | Before 390×844 拡大見本ポップオーバー（`🔴` 絵文字） |
| `before-390x844-placed.png` | Before 390×844 具材配置後（`🔴` 絵文字 ×4） |
| `before-390x844-baked.png` | Before 390×844 焼成後・カット前（358px 生地上） |
| `before-390x844-result.png` | Before 390×844 RESULT 画面（6 等分カット後、196px 生地上） |
| `before-360x800-placed.png` | Before 360×800 具材配置後 |
| `before-360x800-result.png` | Before 360×800 RESULT 画面 |
| `after-390x844-reference.png` | After 390×844 拡大見本ポップオーバー（`pepperoni-slices` SVG・生地比 27.5% 同期） |
| `after-390x844-placed.png` | After 390×844 具材配置後（`raw` 状態 2 枚重ね ×4＝計 8 枚、トレイは `🔴` 維持） |
| `after-390x844-baked.png` | After 390×844 焼成後・カット前（`cupped` 状態：波打つ縁の反り・焦げ縁・内側の脂艶） |
| `after-390x844-result.png` | After 390×844 RESULT 画面（6 等分カット後、196px 生地上・カット欠けなし） |
| `after-360x800-placed.png` | After 360×800 具材配置後 |
| `after-360x800-result.png` | After 360×800 RESULT 画面 |

## 実測サイズ比（390×844）

| 食材・対象 | Before（`🔴`） | After（`pepperoni-slices`） | 比較の目安 |
| --- | ---: | ---: | --- |
| 1 配置の SVG 枠（生地比） | 35px / 12.1%（焼成 9.8% / RESULT 13.3%） | **79.8px / 27.5%**（焼成 98.4px / 27.5%、RESULT 53.9px / 27.5%） | 2 枚重ね枠 27.5%（`mushroom` 26.5%・`basil` 26% と整合） |
| ペパロニ 1 枚の直径（生地比） | 12.1%（単一赤丸・計 4 枚のみ） | **約 13.5〜14.8%**（2 枚重ね ×4＝計 8 枚） | 12 インチ径に 1.6〜1.8 インチ（40〜46mm）で 13.3〜15.0% |

## 結論

- **Before で実問題あり**（汎用絵文字 `🔴` のまま、色・形・脂身・縁の反り・量感がいずれも実物と乖離）。
- **`placedVisuals`（`PepperoniSlices` + `DOUGH_SCALED_GLYPHS` + 見本比率同期 + `bakeHeat` 連動カップ＆チャー）で修正**。
- モッツァレラ（溶けチーズプール＋焼き目）およびトマトソース（全面塗布・焼成暗化）は実物と比較して現行描画に問題なし。
- 選択アイコン（トレイ `🔴`）・スコア計算・セーブ形式・レシピ定義には一切変更なし。
