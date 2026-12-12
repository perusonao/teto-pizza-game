# 店の規模＋食材庫 P3（メニュー枠・仕入れ枠）— Result Report

- PR: Draft（`SHOP_SCALE_ENABLED` 配下。merge しない・Draft 解除しない。Owner 判断待ち）。Refs #972
- 設計: `docs/design/TETO_SHOP-SCALE-AND-PANTRY_DESIGN-DRAFT_2026-12-09.md` §3.3・§4.1・§4.9・§7 P3 行（F-4／F-5／F-6、M-5〜M-8、Q-9a〜d、Q-10c）
- 有効範囲: Preview／DEV の `?shopScale=on` のみ。**OFF（本番・既定）は現行どおり**（枠の画面・ボタンは出ず、注文ボード・市場は絞り込まない）。

## 確定値

| 店の規模 | 屋台 | 小さな店 | 人気店 | 有名店 | 伝説の店 |
|---|---|---|---|---|---|
| メニュー枠 | 8 | 16 | 26 | 38 | 52 |
| 仕入れ枠 | 10 | 20 | 32 | 50 | 68 |

## 実装したもの

| 範囲 | 中身 | 主なファイル |
|---|---|---|
| 枠のマスタ・有効な選択 | 規模ごとの枠数。保存された選択を「いま候補になれるもの」で絞った有効な選択として扱う。決定は `rev` 付きで保存（候補外・重複・枠超え・メニュー 0 品は受け付けない） | `logic/progression/shopScale.ts`・`state/shopSlots.ts`・`state/startup.ts` |
| 選択画面 | メニュー・仕入れ共通。枠いっぱいで「あと◯品はずしてね」、決めずに閉じるとホーム（Q-9b・Q-9c）、いつでも入れ替え（Q-9d） | `components/ShopSlotPicker.tsx`・`ShopSlotPicker.css`・`ShopSlotScreens.tsx`・`App.tsx` |
| 注文ボード | 抽選元はメニュー枠の中だけ。新しい注文は「いま作れる」レシピからだけ引く（F-5）。選び直し待ちの間も既存の注文は消えない | `state/orderBoard.ts`・`regularsBoard.ts`・`screens/OrderBoardScreen.tsx`・`state/gameReducer.ts` |
| 市場の絞り込み | 仕入れ枠の外の非スターター食材は市場に並ばない。スターターは常に枠の外で買える（M-8）。注文ボードの不足表示も枠外は「買えない」 | `logic/marketCart.ts`・`components/ShopScaleBody.tsx` |
| 食材庫 | 仕入れ枠の外の食材は印が付き、タップメニューに「仕入れを入れ替える」。持ち物は枠に関係なく残る | `components/PantryPane.tsx` |
| 結果画面 | 新しく開発したピザがメニュー枠に入らないとき「メニューに入れる？」の入れ替え導線 | `components/ResultPanel.tsx` |

## 決定事項（Owner、2026-12-11）

- Q-P3-1: **A**。メニューから作れる注文が 1 件もないときは空のまま案内する。
- Q-P3-2: **A**。「常連の満足度順」の並びと「常連の顔」は常連 v1 の画面で追加する（この PR には入れない）。
- 枠が増えたときの演出・選び直し（§4.9 (3)）は P4 の範囲。

## 既存テストの追随（設計どおりの後追い）

- `App.inventoryOverlay.test.tsx`（P1-b）: ON で市場を開くと初回は仕入れ枠の選択画面が出るため、確定してから食材庫タブを開く。
- `gameReducer.starterPantry.test.ts`（P1-b）: F-5 により、作れる注文が無い状態で開いたボードは空になる。材料があるうちにボードを開いてから使い切る流れに変更。
- `e2e/shop-scale-p2.spec.ts` 2 件: 市場を開いた直後に選択画面を確定する 1 行を追加。
- 期待値を合わせるための変更ではなく、仕様（P3 の画面・F-5）に沿った手順の更新。

## テスト

- 追加: `state/shopSlots.test.ts`・`state/gameReducer.shopSlots.test.ts`・`components/ShopSlotPicker.test.tsx`・`components/ShopScaleBody.supply.test.tsx`・`e2e/shop-scale-p3.spec.ts`
- 結果: CI（head `027dfd0`）17 件すべて成功（vitest 3 シャード・build・Layout Contract Gate・WebKit Gate 360×800／390×844）。`tsc -b` OK。
- WebKit 360×800 の `home-leave-confirm-939` が 1 回落ちたが、P3 と無関係（フラグ OFF）で、失敗ジョブの再実行 1 回で通った。

## Human Verification Videos

| Video | Viewport | Duration | Size | Codec |
|---|---|---:|---:|---|
| `shop-scale-p3-hv-390x844.mp4` | 390×844 | 43.4 s | 約 1.1 MB | H.264 |

Download: セッション内直接提出（リポジトリには commit しない）

Video Verification: PASS

この動画で確認できること:
- メニュー枠: 初回に選択画面（屋台 8 品まで）→ 9 品目で決められず「あと1品はずしてね」→ 決めると注文ボード（メニュー 8/8）→ いつでもの編集
- 仕入れ枠: 市場の初回に選択画面（10 種まで）→ 枠外の食材は市場に並ばない → 食材庫には枠外の印、タップメニューから入れ替えへ
- 結果画面: 枠に入らない新ピザの「メニューに入れる？」→ 入れ替えて注文ボードへ

録画手順: e2e の `HV_VIDEO=1`（人が読める間を置く）。3 シナリオの録画を 1 本に連結して MP4/H.264 に変換。

## スクリーンショット（`docs/reports/screenshots/shop-scale-p3/`）

- `01-menu-picker`・`02-menu-picker-over`・`03-order-board`・`04-supply-picker`・`05-market`・`06-pantry-outside`・`07-pantry-menu-outside`・`08-result-swap`
- before（フラグ OFF ＝現行）: `09-off-order-board`
