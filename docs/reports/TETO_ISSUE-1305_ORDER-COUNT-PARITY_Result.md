# Issue #1305 — 注文カードの材料個数 vs 必要個数・判定（現行 main での再判定）

- 対象: 定期テストプレイ セッション57（2026-12-19）で報告された「注文カードの材料個数が、実際に必要な個数・提供時の判定と一致しない」
- 判定日 / 基準: 2026-12-19、`main` = `d25d551`
- **結論: 現行 main では再現しない。ランタイムコードの変更なし。** スコア計算・セーブ形式には触れていない。
  再発検知のため、不一致を全レシピで固定する回帰テストのみ追加した。

## 切り分け（表示と判定のどちらが正か）

カードの個数（`orderBoardCardView` → `OrderCardIngredient.need`）を、判定側の各権威と突き合わせた。

| 突き合わせ先 | 方法 | 結果 |
|---|---|---|
| 在庫判定 `recipeStockShortage` / `orderFeasibility` | 同一の `finiteRequirementNeed`（scatter は `max(1, minCount)`、spread は 1）。在庫を 0 / need-1 / need / need+2 にして ✓✗・在庫・不足数を比較（starterStock あり・なし） | 不一致 0 |
| 採点の理想量（見本 `getReferencePizza` の配置数、量係数 Q の `target`） | 全 116 レシピの scatter 材料でカード個数と比較 | 不一致 0 |
| プレイヤー見本（`getPlayerReferencePizza`） | 同上 | 不一致 0 |
| 完成ゲート `evaluatePizzaCompletion`（recipe / order 両方針） | カード表示どおりの個数で組んだピザを評価 | 材料個数・欠落による FAILED は 0 件 |
| 量係数 `computeScoringV2().components.quantity.factor` | 同じピザ | 全レシピ 1（減点なし） |
| 重複行・上級注文・常連リクエスト | `requiredIngredients` の重複 id、上級注文／常連の個数変更 | 重複なし。いずれも個数を変えない |
| 文言テンプレート | `在庫{have}／必要{need}`、`不足 ×{n}`（n = need − have） | 取り違えなし |

表示も判定も同一の `minCount` 由来で、どちらかが誤っている箇所は見つからなかった（「どちらを正にするか」の判断は発生しない）。

## 仕様上の注意（不一致ではない・変更していない）

- ボード注文のラウンド種別は `GUIDED`。完成ゲートは `recipe` 方針で **各材料 1 個以上で PASS**。カードの「必要N」は **理想量（量係数 Q の target = `minCount`）**。
  少なく作っても完成はするが量係数で減点、多すぎても減点（既存仕様 #215）。`order` 方針（各材料 `minCount` 必須）は Lunch Rush / Dinner のみ。
- カードで材料が不足のときは「不足 ×n」（差分）だけが出て、必要総数・在庫は出ない（足りているときは「在庫／必要」）。
  例: フンギ（マッシュルーム必要3・在庫1）は「不足 ×2」。値は正しいが、`×2` を「必要数」と読み違える余地はある。
  表示仕様の変更になるため本 PR では触れていない（要望があれば別 Issue で Owner 判断）。
- 実プレイ（セッション57）で観測した具体的な注文・材料は Issue に記載がなく、本件では特定できていない。
  上記の読み違い、または 1 ラウンド内で在庫が変わる操作（市場購入・入れ替え直後など）との組み合わせが原因だった可能性は、
  再現手順が得られた時点で再判定する。

## 追加した固定（回帰テスト）

`src/state/orderBoard.cardCountParity1305.test.ts`（4 件）

1. カード必要数 = 見本配置数（採点・プレイヤー見本）
2. 在庫を境界値にしたときのカード ✓✗・在庫・不足数 = `orderFeasibility`
3. カード表示どおりの個数で組んだピザが、完成ゲート（両方針）PASS・量係数 1
4. ラウンド種別と完成方針（GUIDED = recipe、Lunch Rush / Dinner = order）

検出力の確認: カードの必要数を一時的に +1 にすると 1〜3 が失敗することを確認し、元に戻した。

## 検証

- `npx tsc -b`: エラーなし
- `npx oxlint`: exit 0（既存 warning のみ）
- `vitest`: 新規 4 件 + 関連（orderBoardUi / gameReducer.orderBoard / recipeSetFeasibility / completionGate / playerReference / quantityComponent）計 111 件 pass

## スクリーンショット（390×844、`docs/reports/screenshots/issue-1305-order-count-parity/`）

- `before-main-390x844-board.png` / `before-main-390x844-cards.json` — 現行 main
- `after-390x844-board.png` / `after-390x844-cards.json` — 本ブランチ

見た目・DOM テキストを変更していないため、Before / After はバイト単位で同一（`cmp` / `diff` 確認済み）。
カード（マルゲリータ: モッツァレラ 必要3・バジル 必要2 = `minCount`、フンギ: マッシュルーム 不足 ×2 = 必要3 − 在庫1）。
HV 動画は UI/ゲームプレイ変更がないため対象外。

## 未確認

- 実機・WebKit、具材工程での見本表示の画面実測（個数は見本データ `getReferencePizza` / `getPlayerReferencePizza` で検証）
- セッション57 の該当注文の特定
