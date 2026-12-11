# 店の規模＋食材庫 P2（市場｜食材庫 UI）— Result Report

- PR: Draft（`SHOP_SCALE_ENABLED` 配下。merge しない・Draft 解除しない。Owner 判断待ち）。Refs #972
- 設計: `docs/design/TETO_SHOP-SCALE-AND-PANTRY_DESIGN-DRAFT_2026-12-09.md` §4.5（食材庫・Q-5）・§4.7（カート・Q-7／Q-7b）・§4.13 (e)（待ちの見せ方・Q-16e）・Q-3a・Q-6b
- 有効範囲: Preview／DEV の `?shopScale=on` のみ。**OFF（本番・既定）は現行どおり**（`ShopOverlay` に `scale` が渡らず、reducer の `PURCHASE_CART` は no-op、注文ボードの補充待ちは `starterRefillWaitView` が OFF で `null`）。

## 実装したもの

| 範囲 | 中身 | 主なファイル |
|---|---|---|
| 市場カート＋確認 | 行の「−／＋」でパックを入れる→下部バーに「合計 → 残り」→「買う」で**確定 1 回の取引**（`PURCHASE_CART`、全部か無しか）。確定後はトーストと、買った行の「＋◯枚分」。足りないと「買う」は無効で不足額を表示 | `logic/marketCart.ts`・`components/MarketPane.tsx`・`ShopScaleBody.tsx`・`gameReducer.ts` |
| 市場｜食材庫タブ | 市場画面の中の切り替え（F-2）。カートは両タブをまたいで保つ。従来の「持っている材料」モーダルは ON のとき出さない（食材庫タブに統合） | `ShopScaleBody.tsx`・`ShopOverlay.tsx` |
| 所持食材グリッド | アイコン＋名前＋個数。ピザ◯枚分（Q-3a）。0 個はグレー、残りわずかは枠で強調。スターター 3 種も有限在庫で並ぶ | `PantryPane.tsx`・`logic/pantry.ts` |
| タップで使えるメニュー | カードのタップ→「使えるメニューを見る」（**発見済みレシピだけ**、「あと◯枚」）／「市場で買う」 | `PantryPane.tsx`・`logic/pantry.ts` |
| 不足食材→市場 | 注文ボードの「お店で買う」は足りない材料をカートに入れて市場を開く（Q-7b）。食材庫の 0 個・残りわずかのカードのメニューから「市場で買う」でカートに入れて市場へ | `ShopScaleBody.tsx`・`MarketPane.tsx` |
| 並び替え 2 種 | 棚の順（既定）／残りが少ない順（0 個が先頭）。検索・お気に入りは入れていない（Q-5） | `logic/pantry.ts` |
| R-1 待ちの見せ方（**仮置き 推奨案 A**） | 注文ボードに「補充までの時間＋一言＋市場への導線」。**文言（`STARTER_WAIT_COPY`）と表示条件（`shouldShowStarterWaitNotice`・`starterWaitMarketIds`）を `logic/starterWaitPresentation.ts` に分離**。画面は表示用データを描くだけ | `logic/starterWaitPresentation.ts`・`screens/OrderBoardScreen.tsx` |

食材庫・市場の一覧には、従来の市場の「次の入荷（評判）」の行と未入荷スロット（#422、数だけ）も残してある。

## 入れなかったもの（理由）

- 「仕入れ枠外」の印・仕入れ枠の絞り込み: 仕入れ枠は **P3**（枠のマスタ）で入る。
- 「下ごしらえあり」の印（Q-3c）: 今回の依頼範囲に含まれないため見送り（質問に記載）。
- メニュー枠／仕入れ枠・拡張・実機調整: P3〜P5。

## テスト

- 追加: `logic/pantry.test.ts`・`logic/marketCart.test.ts`・`logic/starterWaitPresentation.test.ts`・`components/ShopScaleBody.test.tsx`・`screens/OrderBoardScreen.starterPantry.test.tsx`（追記）・`state/gameReducer.starterPantry.test.ts`（`PURCHASE_CART` 追記）・`e2e/shop-scale-p2.spec.ts`
- 更新（設計どおりの後追い）: `logic/discoveryLadder.test.ts` の bridge 一覧に新規 importer 2 件を追記。`App.inventoryOverlay.test.tsx` の ON 側を「食材庫タブで個数を確認」に変更（OFF 側は不変）。
- 結果: vitest 全件 PASS／`tsc -b`・`vite build` OK／e2e（フラグ ON の新規 3 件＋既存の市場・注文ボード・食材庫系 32 件、iphone-390x844）PASS。

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `shop-scale-p2-hv-390x844.mp4`（H.264） | 390×844 | 27.7 s | 約 0.6 MB | PASS |

Download: セッション内直接提出（リポジトリには commit しない）

Video Verification: PASS

この動画で確認できること:
- 市場｜食材庫タブの切り替え、スターター行の「満タンまで あと◯時間◯分」
- カートに入れる（買わない）→ 合計と残りの確認 → 「買う」→ トースト・「＋◯枚分」
- 食材庫のグリッド（0 個グレー・残りわずか）、並び替え 2 種、カードのタップメニュー、逆引き（発見済みのみ）、「市場で買う」でカート入りの市場へ
- 注文ボードの補充待ち（案 A）と「市場で買う」→ 足りないスターターがカート入りの市場

## スクリーンショット（`docs/reports/screenshots/shop-scale-p2/`）

- before: `before-market-flag-off.png`（フラグ OFF ＝現行）
- after: `after-market*.png`・`after-pantry-*.png`・`after-order-board-*.png`・`after-home.png`
