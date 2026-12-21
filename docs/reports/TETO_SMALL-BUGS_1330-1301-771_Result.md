# 小さいバグ候補 3 件（#1330 / #1301 / #771）の現行 main 再確認・回帰テスト結果

- **基準 `main`:** `2030655`（2026-12-21）
- **作業ブランチ:** `fix/small-bugs-1330-1301-771`
- **対象外としたもの:** Issue `#1134`（UI アイコン SVG 化）、記録用 Draft PR が既にある Issue（`#1088` は PR `#1321`、`#1122`・`#951` は PR `#1275`、`#320` は PR `#1274`）、仕様判断・設計・機能追加・Epic・Owner HOLD 指定（`#843`・`#467` 等）。

## 1. 結論サマリ

オープン Issue 全 67 件を精査した結果、上記除外条件を除いた「仕様判断が要らず依存のない小さいバグ・表示不具合」の候補 3 件（`#1330`・`#1301`・`#771`）はいずれも**現行 `main` で本番コード修正が不要（実装済み／仕様どおりの挙動／別承認ゲート待ち）**だった。

| Issue | 概要 | 現行 `main`（`2030655`）の判定 | 本ブランチでの対応 |
|---|---|---|---|
| `#1330` | ブレックファストピザのモッツァレラ個数が注文ボード／見本と調理画面で一致しない | **必要個数は全経路 2 で一致（不整合なし）。調理画面の `×3` は残り在庫数表示** | 回帰テスト `src/data/breakfastPizzaCount1330.test.tsx` を追加して全経路 2 とトレイ在庫表示を固定 |
| `#1301` | iOS アプリで上下スクロールのラバーバンドと長押しメニューを抑える | **PR `#1309`（`9e25ae2`）で実装・マージ済み**（Issue 未クローズのみ） | 実装・単体テスト（`src/shared/nativeFeel.test.ts`）の通過を再確認。コード変更なし |
| `#771` | `[P3・要実機確認]` 結果画面の材料チップ: ピーマンの glyph（1.45em）がラベルに近い | **不具合未確定・実装は Owner 別承認ゲート**。なお PR `#1284`（`601a7b0`）で `gap: 3px` が入り負マージン 2.7px を上回る余白あり | 現行 CSS / DOM 構造を確認・記録。コード変更なし |

---

## 2. 各 Issue の詳細確認

### Issue #1330: ブレックファストピザのモッツァレラ個数

- **確認した経路（すべて `2` で一致）:**
  - `src/data/recipes.ts:324-333`: `breakfast-pizza` の `mozzarella` は `minCount: 2`（`tomato-sauce: 1`、`egg: 1`、`bacon: 3`）。
  - `src/data/recipeMaterials.ts`: `minCount: 2` / `need: 2` / `pieceCount: 2`。
  - `src/state/orderBoard.ts:495-529`（`orderBoardCardView`）および `src/screens/OrderBoardScreen.tsx:223`: `need: 2`（表示は `在庫3／必要2` や `必要2`）。
  - `src/data/playerReference.ts`（`getPlayerReferencePizza`）および `src/data/referencePizza.ts:726-743`（`BREAKFAST_PIZZA_REFERENCE`）: `mozzarella` は 2 個。
  - `src/data/hints.ts:254`（`buildHintLine`）: `countUsedIngredient(pizza, "mozzarella") < 2`。
- **調理画面で `×3` と見えた理由:**
  - `src/components/IngredientTray.tsx:533,595-599` の `×${shownStock}` は必要個数ではなく **残り在庫数**（`src/logic/trayStockDisplay.ts`）。
  - `SHOP_SCALE_ENABLED = true`（2026-12-13）によりスターター食材のモッツァレラも有限在庫（`starterStock`）となったため、残り在庫が 3 個のときに材料ボタンへ `×3` と表示される。
  - 注文ボードは `在庫3／必要2` と明示する一方、調理トレイは数値のみ `×3` のため、「必要個数 3」と読み違えられた可能性が高い。
- **判断が必要な点（本 PR では変更しない）:**
  - 調理トレイの `×N` 表記を「在庫N」等に変えるか、必要個数を併記するかは UI/UX の仕様判断が必要（既存レイアウト・複数テスト・PR `#1273` にも影響）。
- **追加テスト:** `src/data/breakfastPizzaCount1330.test.tsx`（2 ケース）。

### Issue #1301: iOS アプリのラバーバンドと長押しメニュー抑止

- **確認結果:** PR `#1309`（マージコミット `9e25ae2`、2026-12-20）で以下が `main` に反映済み。
  - `src/index.css`: `html` / `body` の `overscroll-behavior: none`、`body { position: fixed }`、`-webkit-touch-callout: none`、`user-select: none`、`img, svg, canvas` の `-webkit-user-drag: none`、入力欄・`[data-selectable]` の選択許可。
  - `src/shared/nativeFeel.ts` / `src/main.tsx`: `contextmenu` / `dragstart` の抑止（入力欄は除外）。
  - テスト: `src/shared/nativeFeel.test.ts`（4 件 pass）、`e2e/native-feel-1301.spec.ts`。
- **未完了:** Owner による TestFlight 実機確認と Issue `#1301` のクローズ判断。

### Issue #771: `[P3・要実機確認]` 結果画面の材料チップ（ピーマン glyph）

- **確認結果:**
  - Issue 本文に「不具合として確定していない」「ゲート: Owner の優先度判断。実装・PR は別承認」と明記されているため、本番 CSS は変更していない。
  - 現行 `main` では PR `#1284`（`601a7b0`）により `.original-pizza__ingredient`（`src/App.css:2385-2394`）が `display: inline-flex; align-items: center; gap: 3px;` になっている。
  - `<IngredientGlyph>`（`src/components/ResultPanel.tsx:663`）とラベル文字の間に `3px` の flex gap が入るため、`.ingredient-glyph--green-pepper-strips`（`src/App.css:8885-8890`）の負マージン `-0.225em`（12px 時 `-2.7px`）の張り出しを上回る余白が確保されている。
- **未完了:** Owner による実機（iPhone Safari）確認と、問題なければクローズする判断。

---

## 3. 検証結果

- 本番コード・UI 変更なし（テスト 1 ファイル・本レポートのみ）のため、`TETO_HUMAN-VERIFICATION-POLICY.md` §2 により HV 動画・Before/After スクリーンショットは対象外。
- ローカル検証結果（すべて PASS）:
  - 対象 Vitest 5 ファイル 141 件 pass（`breakfastPizzaCount1330.test.tsx` 2 件、`recipeMaterials.parity1311.test.tsx` 7 件、`orderIngredientCount1310.test.ts` 121 件、`nativeFeel.test.ts` 4 件、`trayStockDisplay.test.ts` 7 件）
  - `npm run lint`（oxlint）: 0 errors（新規 warning なし）
  - `npm run build`（`tsc -b && vite build`）: pass
