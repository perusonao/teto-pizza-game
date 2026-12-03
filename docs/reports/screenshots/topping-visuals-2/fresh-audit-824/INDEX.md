# Topping Visuals 2.0 — READ-ONLY Fresh Audit スクリーンショット一覧（Issue #824）

- **撮影対象コミット（最新 `main`）**: `59fc70a11d2da72d46905b3343977733dc29aa6c`
- **実行環境**: `TETO_TEST_HOOKS=1 npx vite --port 5183`（ローカル dev サーバ、コード未変更）
- **ブラウザ / フォント**: Playwright Chromium（`/opt/ms-playwright/chromium-1255/chrome-linux64/chrome`, headless）、Linux `Noto Color Emoji`
  - 注意: 絵文字で描画される食材（`pieceVisual` 未設定）は OS の絵文字フォントに依存する。例: `🥚` は Noto Color Emoji では薄茶の斑点殻、iPhone Safari（Apple Color Emoji）では白〜クリーム色の殻で描かれる（いずれも黄身・白身が存在しない殻付き生卵である点は同じ）。
  - WebKit・実機 iPhone Safari・共有 Preview・Production は未使用。
- **viewport / 解像度**: `390×844`（主 viewport）、`deviceScaleFactor: 2`（実画像 780×1688）
- **焼成条件**: `bakeToTarget` で各レシピのターゲット中央（Free Cook は 58–78 の中央 = ジャスト）に停止して RESULT 到達。配置直後は着地アニメーション（220ms）完了後（550ms 待機）に撮影。
- **監査台帳本体**: [`../../../TETO_TOPPING-VISUALS-2_Fresh-Audit.md`](../../../TETO_TOPPING-VISUALS-2_Fresh-Audit.md)

## 1. 全画面キャプチャ（390×844 @2x、優先対象の実プレイ画面）

| ファイル | 対象レシピ / 食材 | 画面・状態 |
|---|---|---|
| [`bismarck_0-order-board.png`](./bismarck_0-order-board.png) | ビスマルク（P0 玉子 + モッツァレラ）他 | 注文ボード（`OrderBoardScreen` / `PizzaThumbnail`） |
| [`bismarck_1-reference-popover.png`](./bismarck_1-reference-popover.png) | ビスマルク（P0 玉子 + モッツァレラ） | 注文の見本表示（ミニ見本 `ReferenceThumbnail` + 拡大見本 `ReferencePreview`） |
| [`bismarck_2-placed.png`](./bismarck_2-placed.png) | ビスマルク（P0 玉子 + モッツァレラ） | ピザ上に配置直後（`PizzaStage` PREPARE + 選択トレイ） |
| [`bismarck_3-result-baked.png`](./bismarck_3-result-baked.png) | ビスマルク（P0 玉子 + モッツァレラ） | 完成後 RESULT（ジャスト焼成 + カット後） |
| [`melanzane_1-reference-popover.png`](./melanzane_1-reference-popover.png) | メランザーネ（P0 ナス + バジル + モッツァレラ） | 注文の見本表示（`ReferencePreview`） |
| [`melanzane_3-result-baked.png`](./melanzane_3-result-baked.png) | メランザーネ（P0 ナス + バジル + モッツァレラ） | 完成後 RESULT（ジャスト焼成） |
| [`prosciutto-funghi_1-reference-popover.png`](./prosciutto-funghi_1-reference-popover.png) | プロシュットフンギ（生ハム + マッシュルーム） | 注文の見本表示（`ReferencePreview`） |
| [`prosciutto-funghi_3-result-baked.png`](./prosciutto-funghi_3-result-baked.png) | プロシュットフンギ（生ハム + マッシュルーム） | 完成後 RESULT（ジャスト焼成） |

## 2. 優先レシピ 4 状態比較ボード（実画面の切り抜き派生物）

各行は左から `注文カード / 選択` ・ `見本ポップオーバー` ・ `配置直後` ・ `完成後 RESULT` の 4 状態を実画面キャプチャから並べて比較したもの。

| ファイル | 収録レシピ | 主な確認対象 |
|---|---|---|
| [`board_priority_p0_p1.png`](./board_priority_p0_p1.png) | `bismarck`, `breakfast-pizza`, `melanzane-pizza`, `pesto-pollo`, `shirasu-pizza` | P0（玉子・ナス）、P1（モッツァレラ・ベーコン・チキン・しらす）、P2（大葉） |
| [`board_priority_p2_a.png`](./board_priority_p2_a.png) | `prosciutto-funghi`, `veggie-supreme-pizza`, `ratatouille-pizza`, `goulash-pizza`, `ikura-salmon-pizza` | #824 コメント（生ハム・マッシュルーム）、P2（ピーマン・パプリカ・パプリカパウダー・サーモン・大葉）、クリームチーズ |
| [`board_priority_p2_b.png`](./board_priority_p2_b.png) | `hawaiian`, `margherita`, `marinara`, `quattro-formaggi`, `peking-duck-pizza` | P2（パイナップル・バジル・オレガノ）、Pilot 1/2（パルミジャーノ・きゅうり）、ハム・にんにく・フォンティーナ・北京ダック |

## 3. 全 137 食材カタログ比較ボード（実画面の切り抜き派生物）

全 137 食材（ソース 25 + チーズ 17 + 具材 95）について、実ゲーム画面（`InventoryOverlay` / `PizzaStage` 配置直後 / `PizzaStage` 完成後 RESULT / `PizzaThumbnail` / `ReferencePreview`）から取得した全件一覧。

| ファイル | 内容 |
|---|---|
| [`board_all_25_sauces.png`](./board_all_25_sauces.png) | 全 25 ソース：選択アイコン / 配置直後（焼成前） / 完成後（RESULT ジャスト） |
| [`board_all_17_cheeses.png`](./board_all_17_cheeses.png) | 全 17 チーズ：選択アイコン / 配置直後（トマトソース上） / 完成後（RESULT ジャスト） |
| [`board_toppings_emoji_40.png`](./board_toppings_emoji_40.png) | 絵文字描画の具材 40 種（`pieceVisual` なし）：選択アイコン / 配置直後 / 完成後 |
| [`board_toppings_svg_1.png`](./board_toppings_svg_1.png) | 専用 SVG 描画の具材 55 種の前半 1–28：選択アイコン / 配置直後 / 完成後 |
| [`board_toppings_svg_2.png`](./board_toppings_svg_2.png) | 専用 SVG 描画の具材 55 種の後半 29–55：選択アイコン / 配置直後 / 完成後 |
| [`board_refs_1.png`](./board_refs_1.png) | 全 137 食材カバー 66 レシピの前半 1–33：左 `PizzaThumbnail`（注文ボード/図鑑） / 右 `ReferencePreview`（調理中見本） |
| [`board_refs_2.png`](./board_refs_2.png) | 全 137 食材カバー 66 レシピの後半 34–66：左 `PizzaThumbnail` / 右 `ReferencePreview` |
