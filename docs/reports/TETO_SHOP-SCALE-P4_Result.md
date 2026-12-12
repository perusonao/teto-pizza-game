# 店の規模＋食材庫 P4（拡張の開店祝い・増えた枠・評判 275 の入荷）— Result Report

- PR: [#1158](https://github.com/perusonao/teto-pizza-game/pull/1158)（Draft・`SHOP_SCALE_ENABLED` 配下。merge しない・Draft 解除しない。Owner 判断待ち）。Refs #972
- 設計: `docs/design/TETO_SHOP-SCALE-AND-PANTRY_DESIGN-DRAFT_2026-12-09.md` §3.1・§4.2 (a)・§4.9 (3)・§6.2・§7 P4 行（C-5、Q-2a）
- 有効範囲: Preview／DEV の `?shopScale=on` のみ。**OFF（本番・既定）は現行どおり**（昇格の知らせに枠・開店祝いは出ず、台帳 `grants`・在庫も増えない）。

## 設計書での P4 の範囲と、この PR の扱い

| 設計書の P4 | 扱い |
|---|---|
| 拡張の UI（ホームの店の状態エリア）と昇格 | #1002 PR-A〜D で実装済み（本番 ON）。作り直さず、そこへ配線した |
| 解放内容: 枠 | 昇格の知らせに「メニュー 8→16 品／仕入れ 10→20 種」。枠数は保存した新ランクから決まる（M-4）。空き枠への自動追加は P3 の M-6 のまま。「見直す」から選択画面 |
| 解放内容: 開店祝い（Q-2a） | 開いた非スターター材料に**ピザ 3 枚分**（具材 k×3 個、ソース 3 回分）。拡張費・昇格と同じ遷移・同じ 1 回の書き込み。台帳 `grants` の `rank-N` で一度きり |
| 評判 275 の入荷条件（C-5） | 「達人に昇格済み かつ 評判 275」は、店の段階が保存したランクで頭打ちになる既存の仕組み（#1002 PR-D）で**すでに成立**。入荷した遷移で同じ量を支給（台帳 `mid-275`）。条件の分岐は足していない |

## 実装したもの

| 範囲 | 中身 | 主なファイル |
|---|---|---|
| 支給の純関数 | `applyOpeningGrant`（台帳に key が無いときだけ渡す・スターターは `inventory` に入れない・渡した材料は「持っている材料」にも入れる・何も変わらなければ同じ参照）、量 `openingGrantUnits` | `state/shopScaleGrants.ts` |
| 拡張 | `EXPAND_SHOP` で支給（`rank-N`。評判がすでに 275 で途中入荷も同時に開くときは `mid-275` も同じ支給で済ませる）。通知に `openingGrant`・`slotGain` | `state/gameReducer.ts` |
| 評判 275 の入荷 | `withMidStageGrant`: 新しく入荷した途中入荷分がある遷移でだけ支給。既に入荷済みのセーブへは遡って渡さない | `state/gameReducer.ts` |
| 画面 | 昇格の知らせに枠の増加・見直すボタン・開店祝い。結果画面の入荷のお知らせに一言（評判 275） | `components/ShopPromotionDialogs.tsx`・`ResultPanel.tsx`・`App.tsx`・`App.css` |

## Owner への質問（PR コメント、作業は止めていない）

1. 開店祝いの材料を「持っている材料」にも入れた（入れないと在庫はあるのに使えない）。副作用で市場は初回パックでなく補充の値段になる。
2. すでに評判 275 を超えている既存セーブへは遡って渡さない。
3. 評判 275 の条件は既存の仕組みで成立しているので、新しい条件分岐は足していない。

## 既存テストの追随（新規行の追随であり、期待値の調整ではない）

- `src/logic/discoveryLadder.test.ts`: 材料パックの数式（`materialShop`）を読むモジュールの一覧（`bridges`）に `../state/shopScaleGrants.ts` を 1 行追加（P1-b の `starterPantry.ts`、P2 の `marketCart.ts`・`pantry.ts` と同じ種類の追随。理由コメント付き）。
- ガード「退役した EP4 のギフト表現（🎁 等）が本番 UI にない」（`ShopOverlay.test.tsx`）は、最初の実装の 🎁 に反応して落ちた。ガードは変えず、実装側を ✨ に差し替えた。

## テスト

- 追加: `state/gameReducer.shopScaleP4.test.ts`（12）・`state/roundCommit.shopScaleP4.test.ts`（2）・`components/ShopPromotionDialogs.scale.test.tsx`（2）・`e2e/shop-scale-p4.spec.ts`（2）
- 観点: 支給量（k×3、市場パックの 3/10）・一度きり（台帳・同じ拡張の再実行）・OFF で何も変わらない・既存在庫に足す・スターターを `inventory` に入れない・拡張＝1 回の書き込み＋再読み込みで残る・stale な画面からの再実行は `already-expanded`・評判 275 の入荷（達人で支給／人気店のままなら入荷も支給もなし／昇格と同時は 1 回）・増えた枠の表示・「見直す」・OFF
- 結果（ローカル）:
  - `tsc -b` OK
  - vitest 全件: 814 ファイル成功・3 スキップ／14,189 テスト成功・19 スキップ・2 todo、失敗 0（最初の実行では上の 2 件のガードが落ち、対応後に全件成功）
  - e2e（Chromium・iphone-390x844）: `shop-scale-p4` 2 件、`rank-up-promotion` 4 件、`shop-scale-p2` 3 件、`shop-scale-p3` 4 件（計 13 件）すべて成功
- WebKit・Layout Contract Gate は CI で確認（ローカルに WebKit なし）。

## Human Verification Video

| Video | Viewport | Duration | Size | Codec |
|---|---|---:|---:|---|
| `shop-scale-p4-hv-390x844.mp4` | 390×844 | 15.1 s | 約 0.2 MB | H.264 |

Download: セッション内直接提出（リポジトリには commit しない）

Video Verification: PASS

この動画で確認できること: ホームの昇格ボタン → 確認 → 昇格の知らせ（メニュー 8→16 品・仕入れ 10→20 種・開店祝い）→「見直す」でメニュー選択画面（16 品まで）。

- 動画は環境の都合でブラウザのスクリーンキャスト（変化したフレームを時刻つきで連結）から作った。開店祝いの行頭の絵文字は録画後に 🎁 から ✨ へ差し替えた（上のガード対応）ため、動画の該当行だけ 🎁 になっている。スクリーンショットは差し替え後。

## スクリーンショット（`docs/reports/screenshots/shop-scale-p4/`）

- before（フラグ OFF ＝現行）: `01-off-promotion`
- after（ON）: `02-on-promotion`・`03-on-menu-picker`
