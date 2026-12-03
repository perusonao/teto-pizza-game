# B案 Phase 5 — legacy 撤去リスト（コードレベル）

- 状態：**調査中（作成途中）**。調査とリスト作成のみ。コードの削除・変更は行っていない。
- 調査基準：`main` の `f88d8eb`（2026-12-03）。行番号・シンボルはこのコミットに固定。
- 関連：[Epic #901](https://github.com/perusonao/teto-pizza-game/issues/901)、[Phase 0–1 設計 §6 Q11](TETO_SHOP-GROWTH-RESTRUCTURE_PHASE0-1_DESIGN_2026-11-25.md)、[Phase 4 切替設計](TETO_SHOP-GROWTH_PHASE4_SWITCH_DESIGN_2026-11-28.md)、[R4 読み替え表](TETO_SHOP-GROWTH_R4_DISCOVERY-DEPENDENCY_READTHROUGH_2026-11-26.md)
- 撤去カテゴリ（Owner 承認済み）：①進行モデル切替の仕組み ②legacy 専用の画面・導線 ③legacy 専用の状態・進行ロジック ④legacy 専用のテスト・フィクスチャ ⑤legacy 前提の文言・ドキュメント
- 残すもの：shop と共有するコード（結果画面・モーダル基盤など）、共有レコード（図鑑の発見記録、購入済みヒント、在庫、Pitz、特別注文（Dinner）の記録）
- 不変事項：セーブキー `teto-pizza-save-v1`、リポジトリ名・URL

## 0. 再開手順（作業が途中で止まった場合）

1. 下の「進捗」表で未完了の節を確認する。
2. 調査基準コミット `f88d8eb` と現在の `main` の差分（`git diff f88d8eb origin/main --stat -- src e2e`）を確認し、記載済みの行番号がずれていれば更新する。
3. 未完了の節から調査を続け、節ごとにコミットする。

### 進捗

| 節 | 状態 |
|---|---|
| §1 ① 切替の仕組み | 完了 |
| §2 ② legacy 専用の画面・導線 | 未着手 |
| §3 ③ legacy 専用の状態・進行ロジック | 未着手 |
| §4 ④ legacy 専用のテスト・フィクスチャ | 未着手 |
| §5 ⑤ 文言・ドキュメント | 未着手 |
| §6 要確認 | 未着手 |
| §7 共通のデグレ確認（セーブ互換を含む） | 未着手 |

## 読み方

- 各項目は「対象（ファイル／シンボル、`f88d8eb` の行）」「撤去内容」「影響を受ける shop 側の振る舞い」「デグレ確認の方法」を持つ。
- 「撤去内容」の **削除** はファイルまたはシンボルを丸ごと消すこと、**畳み込み** は `legacy`/`shop` の分岐を shop 側の式だけに置き換えること。
- デグレ確認の「§7-A〜§7-F」は §7 の共通確認手順を指す。**§7-A（既存セーブ `teto-pizza-save-v1` の読込）はすべての撤去 PR で必須。**
- 判断に迷う項目は確定させず、§6「要確認」に回している（項目内に「→ §6 Kn」と記す）。

## 1. カテゴリ① 進行モデル切替の仕組み

### 1-1. モデル ID と選択処理（ファイル削除）

| # | 対象 | 撤去内容 | 影響を受ける shop 側の振る舞い | デグレ確認 |
|---|---|---|---|---|
| 1-1a | `src/logic/progression/progressionModelId.ts`（型 `ProgressionModelId = "legacy" \| "shop"`） | 削除。型を参照する箇所（`pendingRound.ts:17,82`、`finalizeRound.ts:26,104`、`progressionModel.ts:27,67`、`progressionParam.ts`、`progressionPreviewOptIn.ts`）から引数・フィールドごと外す | なし（型のみ）。ただし R8 ジャーナルの `originMode` の型が消えるので 1-3 と同じ PR で扱う | `npm run typecheck`、§7-A、§7-C |
| 1-1b | `src/logic/progression/progressionModelFlag.ts` 全体（`PROGRESSION_MODEL_DEV_KEY`、`PROGRESSION_MODEL_PRODUCTION_DEFAULT`、`devChoice`、`previewChoice`、`resolveProgressionModelId`、`PROGRESSION_MODEL_ID`、`progressionModelId()`） | 削除 | 起動時のモデル選択がなくなり、常に shop。**準備条件 `canEnableShopProgression()` が偽のときの legacy 退避もなくなる**（→ §6 K1） | 本番ビルドの無指定起動で shop の HOME（評判・注文ボード）が出ること（§7-B）。`e2e-production/progression-startup.spec.ts` の置き換え（4-1 参照） |
| 1-1c | `src/logic/progression/progressionParam.ts`（`parseProgressionParam`） | 削除 | **本番の `?progression=legacy` 許可（Phase 4 設計 §2 で Phase 5 までと決定）が終わる**。`?progression=legacy` 付き URL は無視され shop で起動する | 本番ビルドで `?progression=legacy` を付けても shop の HOME が出ること、セーブが書き換わらないこと（§7-B） |
| 1-1d | `src/logic/progression/progressionPreviewOptIn.ts`（`PROGRESSION_PREVIEW_KEY = "teto-pizza-preview-progression-model"`、`resolveProgressionPreviewDecision`） | 削除 | Preview/DEV で `?progression=` が無効になる。Preview に残る記憶キー `teto-pizza-preview-progression-model` は読まれなくなる（消去処理を足すかは → §6 K2） | `src/preview/previewIsolation.gate.test.ts` の本番バンドル走査から当該キーの項目を外し、他の Preview キーの検査が残ること |
| 1-1e | `src/logic/progression/reputationTable.ts:67–72` `canEnableShopProgression()` | 呼び出し元（`progressionModelFlag.ts:55`、`pendingRound.ts:320`）が消えるので削除候補。`isReputationTableComplete` は残す | なし（現行データで常に真） | `reputationTable.gate.test.ts` が表の完備を引き続き検査すること（4-2 参照） |

### 1-2. モデルの差し込み口（port）の畳み込み

| # | 対象 | 撤去内容 | 影響を受ける shop 側の振る舞い | デグレ確認 |
|---|---|---|---|---|
| 1-2a | `src/logic/progression/progressionModel.ts:97–111` `LEGACY_PROGRESSION` | 削除 | なし | `progressionModel.legacyEquivalence.test.ts` の削除（4-2）と同時 |
| 1-2b | 同 `:132–136` `SHOP_PROGRESSION`（表が未完なら `LEGACY_PROGRESSION` に落ちる三項）、`:143–150` `progressionModelFor` / `activeProgressionModel` | `SHOP_PROGRESSION = shopProgressionFor(REPUTATION_TABLE)` に畳み込み、`activeProgressionModel()` は残すか直接参照に置換（→ §6 K3）。`progressionModelFor(id)` は削除 | 進行の全導出（材料の入荷、章、メニュー、技法の到達、カタログ、段階）。値は変わらない | §7-C（注文→提供→結果）、§7-D（メニュー開発）、`shopProgression.test.ts` ほか shop 系テスト一式 |
| 1-2c | 同 `:66–95` `ProgressionModel.id` フィールドと `.id === "shop"` / `!== "shop"` / `=== "legacy"` の判定 | `id` を外し、次の判定をすべて shop 側の式に畳み込む：`gameReducer.ts:829,956,1024,1904,1909,1952,1964,2110,2869`、`roundCommit.ts:83,105`、`dinnerView.ts:139`、`dinnerProgression.ts:7`、`shopHintState.ts:35`、`recipeChapters.ts:76`、`discoveryHint.ts:679`、`DexOverlay.tsx:263` | 研究ポイント獲得、注文ボード、練習ラウンド（Pizza Select・再挑戦が報酬なし）、メニュー開発の判明、提供報酬の評判、Dinner の初回評判 +5、判明精算、ヒント購入、図鑑の段階表示 | 各行に対応する shop テスト（`gameReducer.shop*.test.ts`、`gameReducer.orderBoard.test.ts`、`gameReducer.dinnerSettlement.test.ts`）が無修正で通ること。§7-C、§7-D、§7-E |
| 1-2d | `src/logic/progression/shopStatus.ts:13` `SHOP_MODEL_ACTIVE` | 定数を削除し、`true` として畳み込む：`App.tsx:161,173,266,519,1258,1485–1487,1576,1651,1692,1713,1733,1735`、`GameScreen.tsx:415,693,875,1333,1334,1529`、`shopStatus.ts:32` | HOME の評判表示・注文導線・研究ポイント残高・在庫導線、Dinner の shop 版ミッション（`shopDinnerMission`）、結果画面の「次の注文」、ヒント帯、段階見出し | §7-C、§7-E、HOME のスクリーンショット前後比較（390×844） |
| 1-2e | `src/logic/dough2/dough2Flag.ts`（`DOUGH2_ACTIVE = SHOP_MODEL_ACTIVE`） | 削除し `true` として畳み込む：`App.tsx:1412`、`GameScreen.tsx:281,286,514,1186,1196,1200–1203`、`PizzaStage.tsx:357`。偽側の旧生地 UI は 2-3 で撤去 | 生地作り 2.0（丸・四角）の完了判定・ゲージ・文言 | `e2e` の生地系 spec と Dough 2.0 テスト、生地工程のスクリーンショット前後比較 |
| 1-2f | `src/logic/progression/shopCopy.ts`（`SHOP_COPY_ACTIVE`、`shopCopy(legacy, shop)`） | 削除。51 か所の `shopCopy(a, b)` を `b` に、`SHOP_COPY_ACTIVE ? x : y` を `x` に置換（一覧は 5-1） | 画面の文言すべて（値は変わらない） | 文言を固定する shop 側 UI テスト（`shopModelUi.phase*.test.tsx`）が無修正で通ること。§7-F |
| 1-2g | `src/state/finalizeRound.ts:99–103` `resolveMenuDevelopmentPizza(…, mode = progressionModelId())`、`finalizeRound(input, mode?)` | `mode` 引数を外し、常に `SHOP_DEVELOPMENT_SOURCES`（採用 60 品だけを照合）で判定 | Free Cooking（メニュー開発）の照合対象が採用品に限られる挙動 | `gameReducer.shopCatalog3a.test.ts`、§7-D |

### 1-3. R8 中断復帰ジャーナルの起点モード

| # | 対象 | 撤去内容 | 影響を受ける shop 側の振る舞い | デグレ確認 |
|---|---|---|---|---|
| 1-3a | `src/state/pendingRound.ts:81–82,152,318–323`（`originMode`、shop 不成立時の `held: "unresolvable"`） | 書き込み側の `originMode: progressionModelId()` は shop 固定に。**読み込み側は残す**：`originMode` を持たない v1 ジャーナルと `originMode: "legacy"` のジャーナルが既存セーブに残りうるため。精算方法は未決（→ §6 K4） | 起動時・HOME 復帰時の未完ラウンドの精算 | §7-A の R8 ケース（v1・v2 legacy・v2 shop・settled・held の各ジャーナルを持つセーブ） |
| 1-3b | `src/state/pendingRoundSettle.ts:44`、`src/state/startup.ts:37–40`（`progressionModelFor(originMode ?? "legacy")`） | 1-3a の決定に従う | 同上、起動時の材料入荷の再計算 | 同上 |
