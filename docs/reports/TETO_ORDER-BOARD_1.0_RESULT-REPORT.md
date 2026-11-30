# 注文ボード 1.0 — Result Report

- 設計の正本: `docs/design/TETO_ORDER-BOARD_1.0_DESIGN_2026-11-29.md`（仕様・定数の表・時間条件の式・解釈）
- 仕様: Owner 決定（2026-11-29）。基準: `main` = `2895bec`（P3 PR #932 マージ後）
- 状態: **Draft PR。マージ・Preview 更新・HV 判定は Owner 承認待ち**

## 実装内容

1. **注文ボード（shop モードのみ）** — 「注文を受ける」「次の注文へ」で注文ボード画面を開く。メニュー全体から互いに別レシピの注文を最大 3 件（在庫は候補の条件にしない）。カードに名前と見た目・注文文・必要材料（✓／✗不足 ×数）・条件・報酬の見込み。そろっていれば「この注文を作る」で PREPARE に直行、不足があれば不足材料と合計購入額、「お店で買う」でショップ（該当材料を先頭・バッジ・見出しで強調）。提供した枠だけ補充（直前の提供レシピは外す）、失敗した注文は残る、手動リロールなし。最初の注文（マルゲリータ誘導）は現行フローのまま。
2. **詰み防止** — 最低 1 件は実行可能（作れる／不足分の購入額 ≤ 残高）。無ければいちばん安く実行可能にできるメニューを 1 枠に強制。生成・開き直し・補充のたびに確認。性質テストで固定。
3. **条件（ボーナス型）** — ★3／★4 以上、調理 N 秒以内（手際と同じ `completedMs`。N = comfortableMs＋15 秒を 5 秒単位で切り上げ）。付与確率はプレイヤーの到達段階で上がる（表は設計書）。
4. **報酬** — 基本 Pitz × 段階係数（1.0/1.1/1.25/1.45/1.7）、条件ボーナス（★3 +30／★4 +60／時間 +40、評判 +1）。時間条件の注文は手際ボーナスを払わない。結果画面は既存の内訳に行を追加（条件の達成／未達、段階ボーナス、条件ボーナス、「手際ボーナス：時間条件に置き換え」）。
5. **不変** — legacy の注文、特別注文、ランチラッシュ、セーブキー `teto-pizza-save-v1`・セーブ形式・R8 ジャーナル形式。

## Owner の確認が要る点（設計書 §7 に詳細）

1. **段階係数の「段階」= 注文レシピの段階**で実装（ボードの選択に報酬差が出る）。プレイヤー到達段階にするなら 1 箇所の変更。
2. 条件の付与確率の「段階」= プレイヤーの到達段階。
3. ボードは**セッション内のみ**（再読込で引き直す）。保存が必要なら別途 `persistence.ts` の追加が要る。
4. 「最初の注文」の判定 = マルゲリータの `timesMade ≥ 1`。
5. R8 ジャーナルから完了したラウンドには条件ボーナスが付かない（段階係数は付く）。

## 既存テストの変更（すべて仕様変更への追従。削除・skip・緩和なし）

- e2e 6 本: `shop-service-orders-2a` / `shop-practice-2b` / `shop-research-points-3c` / `shop-stage-3b` / `r8-pending-round` / `ui-color-foundation`。マルゲリータ提供済みのセーブで「注文を受ける」「次の注文へ」が旧 ORDER 会話（「ピザを作る」）を開く前提だった箇所を、ボード経由（`e2e/support/orderBoard.ts` の `startBoardOrder`）に置き換えた。検証内容（報酬・評判・精算・配色）はそのまま。新規セーブの最初の注文は従来どおり会話で検証している。
- `src/logic/discoveryLadder.test.ts` の import 境界の許可リストに `../state/orderBoard.ts` を追加（ショップと同じ `materialOffer` の価格を読むため。ShopOverlay と同じ理由）。

## テスト

- 追加 unit: `src/state/orderBoard.test.ts`（22）、`src/state/gameReducer.orderBoard.test.ts`（16, shop）、`src/state/gameReducer.orderBoard.legacy.test.ts`（2, legacy）、`src/components/orderBoardUi.test.tsx`（10）。
- 追加 e2e: `e2e/order-board.spec.ts`（3: legacy 不変、新規セーブの誘導維持、ボード→購入→開始→提供→その枠だけ補充）。
- ローカル（Chromium 390×844）: 上記 + 影響する e2e 15 本 → 追従後 32/32 PASS。全 Vitest の結果は PR 本文に記載。`npm run lint`（既存 warning のみ）・`npm run build` PASS。

## 証跡

- before（main）: `docs/reports/screenshots/order-board/before/`（01 ホーム、02 旧「注文を受ける」= マルゲリータ固定、03 旧結果の内訳）
- after: `docs/reports/screenshots/order-board/after/`（01–02 ボード、03 不足カード、04 ショップの強調、05 購入後に開始可、06 結果の条件行、07 内訳、08 補充後のボード）

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `ORDER-BOARD_shop_390x844.mp4`（H.264） | 390×844 | 35.5 s | 0.82 MB | PASS |

Download: セッション内で直接提出（リポジトリには commit しない）。

Video Verification: PASS（ffprobe: h264, 390×844, 35.52 s, 819,607 bytes。全フレームのデコード成功。抜き出しフレームでホーム・ボード・ショップ・調理・結果・内訳を確認）

動画で確認すること:
- 「注文を受ける」でボードが開き、3 件が並ぶ（ビスマルク＝作れる、フンギ＝マッシュルーム不足、マルゲリータ＝時間条件付き）
- フンギの「お店で買う」→ ショップでマッシュルームが先頭・「注文に必要」→ 仕入れる → 閉じるとフンギが「この注文を作る」に変わる
- マルゲリータを選ぶと会話を挟まず調理開始 → 結果画面に「条件『調理 60 秒以内』：達成！ +40 Pitz・評判 +1」、内訳に「手際ボーナス：時間条件に置き換え」「条件ボーナス（達成）+40」
- 「次の注文へ」でボードに戻り、マルゲリータの枠だけがマリナーラに差し替わっている
- 録画は Math.random を固定シードにして、条件付きカードと不足カードが同時に出る盤面にしている（ゲームの計算には手を入れていない）

## フォローアップ（2026-11-29、Owner 判断の確定・ボードの保存・CI 修正）

### Owner 判断（確定、実装の変更なし）
段階係数 = 注文レシピの段階、条件の出現率 = プレイヤーの段階、初回マルゲリータ誘導の終了 = `timesMade ≥ 1`、R8 ジャーナルからの完了 = 段階係数あり・条件ボーナスなし。設計書 §7 を「確定」に更新した。

### 追加実装: ボード状態の保存
- セーブ（キー `teto-pizza-save-v1`、不変・スキーマ番号も不変）の top-level 任意項目 `orderBoard` = `{ v: 1, orders: [{ id, recipeId, condition }], nextSeq }`。3 枠の注文・各注文の条件・抽選の状態（次の id 連番）を保存する。詳細は設計書 §5.1。
- 書き込みは最新が勝つ。ボードを持たない保存（legacy・未抽選）は保存済みの値に触れない。内容が同じなら書かない。セーブ保護と同じ書き込み経路。
- 読み込みは fail-soft: 型違い・版違いは「ボードなし」→ 次に開いたときに新規抽選。壊れた注文だけを捨て、空いた枠は開いたときに補充（詰み防止も通常どおり）。
- 変更: `src/state/orderBoard.ts`（`serializeOrderBoard` / `sanitizeStoredOrderBoard`）、`src/state/persistence.ts`、`src/state/startup.ts`、`src/state/roundCommit.ts`、`src/state/gameReducer.ts`（`createInitialGameState` に復元するボードの引数を追加）、`src/App.tsx`（保存のきっかけに追加）。
- 既知の挙動（設計書 §5）: R8 ジャーナルから完了したボード注文は、ジャーナルが注文を記録しないためボードに残る（二重払いはない）。
- テスト: `src/state/persistence.orderBoard.test.ts`（13 件: 保存 → startup で同一の 3 枠・条件・抽選状態、開き直し・5 回連続リロードで引き直さない、最新が勝つ、ボードを持たない保存は触れない、キーを作らない・読んだものの書き戻しは書き込みなし、壊れた値 6 種で落ちず新規抽選、壊れた注文だけ捨てて補充、他項目に影響しない）。`e2e/order-board.spec.ts` に 2 件（実ブラウザで 3 回リロードして同じボード、壊れた保存値でもボードが開く）。

### CI 修正（head `fc98adb` で失敗していたチェック）

| チェック | 失敗したテスト | 原因 | 判定 |
|---|---|---|---|
| layout-chromium / Layout Contract Gate | `layout-contract.spec.ts` LC-S guided margherita・LC-S Lunch Rush（PREPARE の生地直径が下限未満。例 S390 で 221 < 272） | ボードのカードに付けた CSS クラス `.order-card*` が、調理画面の既存の注文行 `.order-card`（GameScreen）と同じ名前だった。末尾に追加した `.order-card { padding / border / flex }` などが既存の注文行に効き、注文行が高くなって生地が縮んだ | 製品側の不具合 |
| webkit-360x800 2/3・webkit-390x844 2/3 | 上と同じ LC-S 2 件 | 同上 | 製品側（フレークではない） |
| webkit-360x800 3/3 | `stage-size-stability.spec.ts` pointer smoke 360x640（CHEESE で生地直径が変わる） | 同上（注文行の高さが工程で変わり、生地の大きさが揺れた） | 製品側（フレークではない）。修正前の CSS では Chromium 360 でも同じく失敗することを確認した |

- 修正: ボードのクラス名を `board-order-card*` に変更した（`src/App.css` の追加ブロックと `src/screens/OrderBoardScreen.tsx`）。既存の `.order-card` 規則には触れていない。`data-testid` は変えていない。
- 切り分け: main（`2895bec`）のワークツリーで同じテストは PASS。main に本ブランチの `App.css` だけを入れると同じ失敗が出て、セレクタ追加の 1 行だけでは出ない。追加ブロックだけが原因と特定した。
- WebKit は手元に無いため、Chromium の 390×844・360×800・layout-chromium で確認した（layout-contract 12/12、stage-size-stability の対象 6 件、影響する e2e 合計 86 件 PASS）。最終判定は GitHub CI の WebKit シャード。
- テストの削除・スキップ・制限の緩和はしていない。

### Codex レビュー対応（head `7249af8`、P2）
- 指摘: CUT／仕上げの途中で HOME へ戻ると、R8 ジャーナルの完了が画面上の状態（進行中のボード注文を持つ）から行われるため、品質条件のボーナスが付き、その枠も差し替わっていた。再起動での完了ではどちらも起きず、設計書 §5（ジャーナルからの完了は条件ボーナスなし）とも食い違っていた。
- 修正: `src/state/pendingRoundSettle.ts` でジャーナル由来のラウンドの `activeBoardOrder` を `null` にした。HOME 経由でも再起動でも、段階係数あり・条件ボーナスなし・ボードの枠はそのまま、で一致する。
- テスト: `src/state/gameReducer.orderBoard.test.ts` に 1 件追加。修正前は HOME 経由が 150 Pitz・再起動が 120 Pitz で失敗し、修正後は同じ値になり、ボードも変わらないことを確認した。
