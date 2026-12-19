# Issue #972 現状確認（市場への改称・食材庫の新設）— 2026-12-19

対象: 現行 `main`（`51f1549`）。Issue 本文の項目ごとに、満たされているかを判定した。スコア計算・セーブ形式は変更していない。

## 結論

Issue #972 の決定事項は、1 件を除きすべて実装済み。残っていた 1 件は文言だけだったので、この PR で直した（`src/i18n/ja/menuDev.ts` の 1 行）。仕様判断が要る点は 1 件で、下の「保留」に選択肢を記録した。

## 項目ごとの判定

| # | Issue の項目 | 判定 | 根拠（`main`） |
|---|---|---|---|
| 1 | 買う場所の呼び名を「仕入れ」→「市場」 | 満たす | `src/i18n/ja/shop.ts` `title: "市場"`。設計書 F-1（`docs/design/TETO_SHOP-SCALE-AND-PANTRY_DESIGN-DRAFT_2026-12-09.md`）に「#981 で改称実装済み」とある |
| 2 | 食材庫の新設 | 満たす | `PantryPane.tsx`（食材庫タブ）、`logic/pantry.ts`。`SHOP_SCALE_ENABLED = true`（`src/state/shopScaleFlag.ts`）で本番 ON |
| 3 | 語彙: ホーム 2×2 ボタン | 満たす | `i18n/ja/home.ts` `action.market: "市場"` |
| 4 | 語彙: 下部タブ | 満たす | `i18n/ja/home.ts` `tabBar.market: "市場"` |
| 5 | 語彙: 買う画面の見出し | 満たす | `i18n/ja/shop.ts` `title: "市場"`、`i18n/ja/shopScale.ts` `tabMarket` |
| 6 | 語彙: 図鑑の材料不足の導線 | 満たす | `i18n/ja/dex.ts` `buy: "市場で買う"`、e2e `dex-p7.spec.ts` が検証 |
| 7 | 語彙: 注文ボードの材料不足の導線 | 満たす | `i18n/ja/orderBoard.ts` `buy: "市場で買う"`、`noOrders`・`shortageNotStocked` も「市場」 |
| 8 | 「食材を仕入れる」系 → 「市場で買う」系 | **1 件残りを修正** | `menuDev.ts` の `none.hint` が「市場で新しい材料を仕入れよう」だった → 「市場で新しい材料を買おう」に変更（この PR）。他の「仕入れ」はすべて「仕入れ枠」（下記） |
| 9 | 背景: ホームに「仕入れ」が二箇所ある | 満たす | #1245（#1221 P2-2、2026-12-15 マージ）で重複ボタンを削除し下部タブに一本化 |
| 10 | 背景: 所持食材を一覧する場所が無い | 満たす | 食材庫タブ（項目 2） |
| 11 | 設計論点 1: 食材庫の入口 | 決定済み・実装済み | 市場画面内の「市場｜食材庫」切り替えタブ（`ShopScaleBody.tsx`、設計書 §4.5 案 B） |
| 12 | 設計論点 2: ホーム 2×2 の再配分・重複解消 | 満たす | 項目 9。2×2 は 注文を受ける／メニュー開発／ランチラッシュ／特別注文（`HomeScreen.tsx`）。評価基準 #966 の優先順位は別 Issue |
| 13 | 設計論点 3: 食材庫の中身 | 満たす | 所持食材グリッド（アイコン＋名前＋個数、0 個はグレー `pantry-card--zero`）、タップで使えるメニュー、不足食材から「市場で買う」（カートへ入れて市場タブへ） |
| 14 | 設計論点 4: 市場の買い物 UI | 決定済み・実装済み | カート購入（`logic/marketCart.ts`、設計書 §4.7） |
| 15 | 関連 #970（未入荷プレースホルダの要約） | 実装済み | `i18n/ja/commonUi.ts`「未入荷 {count}種（評判が上がると入荷）」。#970 の状態はこの PR では扱わない |

## 保留（仕様判断が要る点）

**「仕入れ枠」「仕入れる材料を選ぼう」などの名前**（`i18n/ja/shopScale.ts`・`shopSlots.ts`・`pantry.ts`・`shopPromotion.ts`・`orderBoard.ts`）。設計書 F-1 は「『仕入れ』は『仕入れ枠』（市場に並べる食材の種類を選ぶ枠）の名前としてだけ使う」と決めているので、Issue 本文（2026-12-02）の「仕入れ」を市場に置き換える決定とは別物として残した。Issue 本文と設計書で読みが分かれるので、Owner の判断を待つ。

- A（現状維持・推奨）: 「仕入れ枠」のまま。設計書 F-1 どおり。変更なし
- B: 「市場の枠」「並べる材料の枠」などに改名。文言だけで済むが、約 15 か所と関連テスト・e2e・設計書の語彙を揃える必要がある
- C: 「仕入れ」を完全に無くす（B ＋ 設計書 F-1 の改訂）。セーブの表示名（`i18n/ja/save.ts`「メニュー・仕入れの選択」）も対象。保存キーは変えない

## 変更

- `src/i18n/ja/menuDev.ts`: `none.hint` を「🛒 市場で新しい材料を買おう」に変更
- `e2e/dex-p7.spec.ts`: 先頭コメントとテスト名の古い語彙（「食材を仕入れる」）を実態（「市場で買う」）に合わせた。検証内容は変えていない

UI 文言 1 行の変更で、レイアウト・導線は変わらない。HV 動画・スクリーンショットは、文言のみの変更として別途判断する（`docs/decisions/TETO_HUMAN-VERIFICATION-POLICY.md`）。

## 検証

- `npx tsc -b`: 通過
- `npm run lint`（oxlint）: エラー 0（既存の warning のみ）
- `vitest run`（`MenuDevTargetCard`・`ShopScaleBody`・`PantryPane`・`orderBoardUi`・`App.homeTabBar`・`App.footerTabs`・`i18n`・`logic/pantry`・`logic/marketCart`）: 9 ファイル / 181 tests 通過
