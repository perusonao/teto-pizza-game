# Issue #1306 現行 main 再確認レポート

- 対象 Issue: #1306（注文に表示された材料のボタンが調理画面にない）
- 確認ベース: `main` (`d25d551`)
- 判定: **現行 `main` では再現せず**（アプリコード変更なし。全レシピ網羅の回帰テスト `src/logic/orderToTrayCoverage.issue1306.test.ts` と 390×844 実測スクリーンショットのみ追加）
- スコープ制約: スコア計算・セーブ形式（`teto-pizza-save-v1`）には一切触れていない。

## 1. 確認内容と根拠

| 観点 | 確認結果（現行 `main`） | 根拠 |
|---|---|---|
| 全レシピの注文表示材料 vs 調理画面トレイ | 採用 60 レシピおよび全 `RECIPES` 116 レシピで **欠落 0 件**。全材料が該当工程（`SAUCE` / `CHEESE` / `TOPPING` / `FINISH`）のトレイに出現する | `orderBoardCardView`（`src/state/orderBoard.ts`）と `deriveCoreSteps`（`src/data/cookingProfiles.ts`）・`trayIngredientsFor` / `finishTrayIngredients`（`src/logic/prepareDock.ts`）の全件照合（`src/logic/orderToTrayCoverage.issue1306.test.ts`） |
| 1 工程あたりのボタン数（ページ送り） | 通常注文（ガイド付き）では全 116 レシピとも各工程 6 種以下（`MAX_INGREDIENT_PALETTE_SLOTS = 6`）。2 ページ目に隠れるケースは 0 件 | 同上 |
| 2 ソース／後乗せ（`POST_BAKE`）レシピ | ショップ採用の 2 ソース 3 種（`grandma-pizza` / `pesto-burrata-pizza` / `pesto-noci-pizza`）は `SAUCE` に 2 種とも表示。後乗せ 2 種（`ikura-salmon-pizza` / `yuzu-shrimp-pizza`）は `TOPPING`・`FINISH` とも表示 | `orderToTrayCoverage.issue1306.test.ts` および 390×844 実測 |
| 未所持・在庫切れ・未解禁のガード | 有限材料が未所持または在庫不足（スターター在庫不足含む）の場合、注文ボード側で `✗ <材料名> 不足 ×N` と理由（`市場で買う` / `仕入れ枠の外` / `まだ入荷していません`）を表示し、調理開始 CTA を出さず `TAKE_BOARD_ORDER` も reducer で拒否する | `recipeStockShortage`（`src/state/recipeDiscoveryState.ts`）・`orderFeasibility`（`src/state/orderBoard.ts`）・`TAKE_BOARD_ORDER`（`src/state/gameReducer.ts`） |
| 調理中に在庫 0 になった場合 | 所持済み材料は `IngredientTray` から消えず、無効化（`disabled`）＋`×0` バッジ（記憶注文では件数非表示のグレーアウト）で残る | `src/components/IngredientTray.tsx`（`renderChip`） |
| 特別注文（ディナー） | 全ミッション対象レシピに `POST_BAKE` はなく、`DINNER_START` が `isRecipeSetCookable` で所持・在庫を検証済み。調理画面は所持材料全件をカテゴリ別トレイ（6 件/ページ＋系統フィルタ）に表示する | `src/state/recipeSetFeasibility.ts`・`src/logic/orderToTrayCoverage.issue1306.test.ts` |

## 2. セッション 57 で発生した可能性のある見落とし要因（Owner 確認用）

現行コード上で「注文に表示された選べる材料のボタンが DOM に出ない」経路は見つからなかった。実プレイ（発見 34/60・評判 781・職人）で同様に感じられうる現行仕様としては以下が考えられる（仕様変更は未実施）。

1. **工程別分離**: 注文ボードのカードには全材料が 1 覧で並ぶ一方、調理画面では `ソース` → `チーズ` → `具材` に工程が分かれる（例: オリーブオイル・はちみつは `ソース`、マヨネーズは `具材`）。
2. **特別注文（ディナー）のページ送り**: 所持具材が多い段階では `具材` トレイが複数ページ（`◀ 1 / N ▶`）に分かれるため、1 ページ目に見当たらない具材がある。

該当した具体的なレシピ名・画面（通常注文／特別注文／メニュー開発）・工程が分かれば、その条件でピンポイント再確認できる。

## 3. 実測スクリーンショット（390×844、現行 `main`）

保存先: `docs/reports/screenshots/issue-1306-order-ingredients/`

- `1-order-board.png`: 注文ボード（`ペスト・ブッラータピザ`・`柚子えびピザ` は開始可能、`カプリチョーザ` は `✗ マッシュルーム 不足 ×2`・`✗ オレガノ 不足 ×1` で開始不可＋「市場で買う」）
- `2-pesto-burrata-sauce.png`: `ペスト・ブッラータピザ` の `ソース` 工程（`オリーブオイル`・`ジェノベーゼソース` の 2 ボタンが表示）
- `3-pesto-burrata-cheese.png`: `チーズ` 工程（`ブッラータ` が表示）
- `4-pesto-burrata-topping.png`: `具材` 工程（`トマト` が表示）

※ UI・コードを変更していないため Before/After の対ではなく現行 `main` の実測。HV 動画は `TETO_HUMAN-VERIFICATION-POLICY.md` §2（見た目/操作が変わらない変更）により対象外。
