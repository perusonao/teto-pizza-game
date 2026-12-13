# Topping Visuals 2.0 Cycle 46: フルッティディマーレ（`frutti-di-mare`）— Before / After

Issue #824。`MENU_CATALOG` の順で Cycle 44（`boscaiola`、PR #1193）・Cycle 45（`pescatore`、PR #1195）の次、第4段階の `frutti-di-mare`。レシピはトマトソース×1、あさり×2、ムール貝×2、エビ×2、イカ×2（チーズなし、焼き 48〜88、カットなし）。Cycle 44 のポルチーニ、Cycle 45 のムール貝とは変更食材が重ならない。

| 具材 | 判定 | 理由 |
| --- | --- | --- |
| `squid`（イカ）×2 | 実問題 → 修正 | ピザ上の描画が未登録で、別生物のピンク色のタコ絵文字 🐙 が小さい固定サイズで載り、焼いても変化しなかった（Fresh Audit 行 68） |
| `clam`（あさり）×2 | 変更なし | Cycle 30 既対応（`ClamPlaced`、生地径 28%・焼成連動） |
| `shrimp`（エビ）×2 | 変更なし | Cycle 28 既対応（`ShrimpPlaced`、生地径 30%・焼成連動） |
| `mussel`（ムール貝）×2 | 変更なし | Cycle 45（PR #1195）で並行対応中のため非変更 |
| `tomato-sauce` ×1 | 変更なし | ソースヒートマップ描画（既存判定どおり） |

## 撮り方

Playwright Chromium（`iphone-390x844` / `iphone-360x800`、ローカル実行）。手順は `e2e/topping-visuals-frutti-di-mare.spec.ts`: 見本ダイアログを開く → 生地 → トマトソース → あさり・ムール貝・エビ・イカを見本の位置に置く（着地アニメーション完了後に撮影） → 58〜78 の範囲で焼く → RESULT。Before は `src/` 変更前の状態で同一手順により撮影。WebKit（`webkit-390x844` / `webkit-360x800`）および `e2e/t24.spec.ts`（`frutti-di-mare` の市場購入〜研究〜発見〜図鑑）もローカルで通過確認済み。

| 画面 | 390×844 | 360×800 |
| --- | --- | --- |
| reference | `before/reference-iphone-390x844.png` / `after/…` | `before/reference-iphone-360x800.png` / `after/…` |
| select | `before/select-iphone-390x844.png` / `after/…` | `before/select-iphone-360x800.png` / `after/…` |
| placed | `before/placed-iphone-390x844.png` / `after/…` | `before/placed-iphone-360x800.png` / `after/…` |
| result | `before/result-iphone-390x844.png` / `after/…` | `before/result-iphone-360x800.png` / `after/…` |

`comparison-board-before-after.png`: 上段 Before、下段 After（390×844 の見本・配置・RESULT）。

## 画面上の変化

- イカ: 輪切りイカリング 2 枚（`SquidRings`）。大小非対称の 2 枚（幅広の胴側 約 4.2 cm と細めの尾側 約 3.4 cm、30 cm ピザ換算、壁厚 約 6〜7 mm）が自然に重なり、中央の空洞からトマトソース（またはチーズ）が透けて見える。外縁に赤紫の薄皮アクセントと細かな色素点、立体的な側面の厚みと光沢を付与。描画枠は生地径の 28%（見本ダイアログ・サムネイルも同じ）。
- 回転を ±180° に分散（`--squid-rotation`）。2 か所が同じスタンプに見えない。
- 焼成（`data-squid-bake-state`: `raw` → `warming` → `roasted` → `charred`、他の placed 描画と同じしきい値）: 半透明の真珠色 → 不透明な乳白色 → 淡いきつね色の焼き縁と焼き点（JUST 焼き） → 濃い焦げ縁。各リングは加熱で少し縮む（100% → 86%）。
- 変わらないもの: トレイのチップ（🐙）、ショップ、図鑑、ほかの具材。同じ操作で Before・After とも 82 点（★★★★☆、内訳 15 / 9.5 / 20 / 17.7 / 20）で完全一致。両幅とも横はみ出しなし。
- 描画は具材単位のため、イカを使うオリジナルピザにも同じ描画が入る。

寸法は一般的なスルメイカ／ヤリイカの輪切りを想定した描画上の基準（1 viewBox 単位 ≈ 1.31 mm）であり、実測写真からの計測値ではない。
