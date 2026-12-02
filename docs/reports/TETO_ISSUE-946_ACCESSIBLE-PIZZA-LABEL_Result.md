# Issue #946 カット後のピザ読み上げ用ラベル修正 Result Report

Date: 2026-12-02  
Issue: https://github.com/perusonao/teto-pizza-game/issues/946  
Base: `main` `6cb7c68389335d469fccfd46b0d2e17904dc3b97`

## 原因

`PizzaStage` はカット後の見た目を作るため、1つの具材が切れ目をまたぐ場合に、その具材の描画要素を切片ごとに複製してクリップ表示する。これらの要素は視覚表現専用だが、アクセシビリティツリーから除外されていなかったため、スクリーンリーダーが複製された絵文字も読み上げ、実際に置いた数より多く聞こえていた。

結果画面の読み上げ用材料一覧自体は、描画コピーではなく canonical な `pizza.toppings` を `pizzaIngredientListItems` で集計しており、数は正しかった。スコア計算・画面表示・材料リストのデータには問題がなかった。

## 修正内容

- `PizzaStage` の具材描画要素に `aria-hidden="true"` を付け、カット描画のための視覚コピーを読み上げ対象から除外した。
- 結果画面のピザボタンは、従来どおり canonical な `pizza.toppings` から生成した非表示材料一覧を `aria-describedby` で参照する。
- スコア計算、画面表示、材料リストの集計ロジックは変更していない。

## 回帰テスト

`PizzaStage.ingredientList.test.tsx` に、ペパロニ4個をカット線上へ配置するケースを追加した。

- 切片描画により DOM 上の視覚コピーが4個を超えることを確認する。
- すべての視覚コピーが `aria-hidden="true"` であることを確認する。
- 読み上げ用材料一覧は `ペパロニ ×4` であり、`ペパロニ ×8` にならないことを確認する。

## テスト結果

| Command | Result |
|---|---|
| `npm test -- --run src/components/PizzaStage.pieces.test.tsx src/components/PizzaStage.resultScale.test.tsx src/components/PizzaStage.ingredientList.test.tsx` | PASS — 3 files / 34 tests |
| `npm run lint` | PASS — errors 0（既存 warnings のみ） |
| `npm run build` | PASS |
| `npm test` | ローカル実行は利用制限によるセッション中断で最終サマリー未取得。全量の最終確認は PR CI で行う。 |

## スコープ確認

- スコア計算: 変更なし
- 画面表示: 変更なし
- 材料リストの集計: 変更なし
- Issue #954 / Issue #959: 変更なし
- Preview / Production: 変更なし
- Merge / Ready 化: 実施しない

## Human Verification

見た目・操作・ゲームプレイを変更しないアクセシビリティツリー上の修正であり、回帰テストで描画コピーと canonical な読み上げ一覧の境界を検証した。Preview deploy、スクリーンショット、動画は実施していない。
