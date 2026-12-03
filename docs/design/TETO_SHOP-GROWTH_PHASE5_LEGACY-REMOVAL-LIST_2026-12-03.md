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
| §2 ② legacy 専用の画面・導線 | 完了 |
| §3 ③ legacy 専用の状態・進行ロジック | 未着手 |
| §4 ④ legacy 専用のテスト・フィクスチャ | 途中（4-3 Vitest の実測待ち。手順は 4-3 に記載） |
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

## 2. カテゴリ② legacy 専用の画面・導線

shop と共有している画面（結果画面 `ResultPanel`、モーダル基盤、HOME、図鑑、市場、Pizza Select、Dinner 画面）は残し、**legacy のときだけ描かれる枝**を撤去する。

| # | 対象 | 撤去内容 | 影響を受ける shop 側の振る舞い | デグレ確認 |
|---|---|---|---|---|
| 2-1 | `src/screens/HomeScreen.tsx:398–476`（`onTakeOrder` 未指定時の旧 CTA 列：「🍕 ピザを作る」「ランチラッシュ」「🎨 レシピ発見」の 2+1 構成。内側の `onTakeOrder ?` 分岐とその下の練習リンク `:471–476` は死にコード） | 削除。`onTakeOrder` を必須プロパティにし、`:350–397` の 2×2 グリッドだけにする | HOME の 4 ボタン（注文を受ける／メニュー開発／市場／ランチラッシュ）とロック表示 | HOME スクリーンショット前後比較（新規セーブ・メニュー 1 品以上の 2 状態、390×844）、`HomeScreen.ctaLayout.test.tsx` の shop ケース |
| 2-2 | `src/screens/HomeScreen.tsx:493–529`（`!shopHome` の図鑑・材料・ランキングのカード、`!onTakeOrder` のお店カード）、`:157–188`（legacy の看板ヘッダー `app-header--shop-sign`）、`:539–551`（legacy のフッター `home-footer`） | 削除。`shopHome` 判定（`:140`）と `:148,313,533` の三項を shop 側に畳み込む | shop の HOME では、図鑑は状態欄のボタン（`:237`）、材料は市場から（`openInventoryFromShop`）、ランキングは結果画面の「ランキングを見る」から開く。**HOME からランキングへ直接行く導線は shop には現状もない**（撤去で変わらない）。`onOpenRanking` プロパティは未使用になるので削除 | 状態欄から図鑑、市場から材料、結果画面からランキングが開くこと。HOME スクリーンショット前後比較 |
| 2-3 | `src/screens/HomeScreen.tsx:140,143,198,261`（`shopStatus` / `researchPointBalance` が `null` のときの非表示分岐） | `shopStatus` を非 null 前提に畳み込む（→ §6 K1：表が未完のときの扱い） | 評判・ランク・研究ポイントの表示 | 同 2-1 |
| 2-4 | `src/components/ShopOverlay.tsx:155–163,249–278`（`shopStatus` が `null` のときの「あと○つ発見で新しい材料が入荷」「⭐あと○個で新しい材料が入荷」「新しいピザを発見すると、材料が入荷します」） | 削除。`nextMaterialHint` / `nextStarGateHint` の呼び出しも消える（3-2） | 市場の「評判があと○で○○：新しい材料が入荷」行、空表示の文 | `ShopOverlay*.test.tsx` の shop ケース、市場スクリーンショット前後比較 |
| 2-5 | `src/components/DexOverlay.tsx:263,321,355,358–374,400–403,437,490–491,518–563`（`isShop` が偽のときの旧カード・章の縦積み・章見出し `chapter.titleJa`） | `isShop` を外して shop 側の描画だけにする | 図鑑の段階タブ、ロック表示、サムネイル付きカード、ヒント折りたたみ | `DexOverlay.p7.test.tsx` ほか shop の図鑑テスト、図鑑スクリーンショット前後比較 |
| 2-6 | `src/screens/GameScreen.tsx:687–693`（章見出しの `SHOP_MODEL_ACTIVE ? stageMenuHeading : chapter.titleJa`、「第○章」表記） | 畳み込み | 調理画面・結果の段階見出し（「一人前のメニュー」など） | Issue #956 O-3 のテスト、結果画面スクリーンショット |
| 2-7 | 旧生地 UI：`GameScreen.tsx:286（旧文）,514,1186,1196,1200–1201` の `!DOUGH2_ACTIVE` 側、`SquareDoughSteps`・`SquareDoughGauge`・`SquareDoughNext`、`DOUGH_SIZE_STATUS_TEXT`、`SQUARE_DOUGH_OPERATION_TEXT`、`PizzaStage.tsx` の放射ストレッチ分岐（`applyStretchPoint`） | 削除候補。範囲は `docs/reports/TETO_DOUGH-SHAPING-2.0_IMPL-S1S2_Result.md`「legacy の扱いと Phase 5」に列挙済み。ただし `DOUGH_HINT` / `DOUGH_HINT_EXPLICIT` はゲーム状態に入る文なので扱いが別（→ §6 K6） | 生地工程（丸・四角）の操作・完了・ゲージ | Dough 2.0 の単体テスト・e2e、生地工程の動画（HV 対象） |
| 2-8 | `src/components/HintSheet.tsx` の Pitz 購入の描画：`:251–253`（`next` / `ladder` / `ladderClosed`）、`:368–456`（Hint 5.0 ラダー、Selectable、TARGET の購入ボタン）、`:485–` の `SelectableView` 系サブコンポーネント、`:879–1070`（Hint 5.0 の盤面と「これまでにわかったこと」アーカイブ） | 削除。shop の `shopBody` だけにする。**購入済みヒント（`discoveryHintFacts` / `discoveryHintPurchases`）の記録自体は残す**（shop のヒント盤が `legacyHintMapping` で読む。3-3 参照）。旧アーカイブ表示を shop 側に残すかは → §6 K7 | ヒントシート（研究ポイントでの購入、既知の材料表示、研究対象の選択、空表示） | `shopModelUi.phase3d.test.tsx`、`e2e/shop-hints-3d.spec.ts`、購入済みヒントを持つ旧セーブでヒント盤の「判明済み」が出ること（§7-A） |
| 2-9 | `src/App.tsx:1692–1699`（`shopHint` が `undefined` の枝）、`:1713`（練習リンクの条件）、`:1735`（`onOpenInventory`） | 畳み込み | 図鑑のヒント購入、練習導線、市場→材料 | 同 2-5・2-4 |
| 2-10 | `src/App.tsx:1258`（`handleTakeOrder` の `SHOP_MODEL_ACTIVE` 条件）、`:519`（HOME 到達時の判明精算の条件） | 畳み込み | 注文ボード、HOME 到達時の判明精算とメニュー入り案内 | `gameReducer.orderBoard.test.ts`、`e2e/shop-stage-3b.spec.ts`、§7-E |
| 2-11 | `src/screens/PizzaSelectScreen.tsx:209`（`SHOP_COPY_ACTIVE &&` の段階表示）と legacy の見出し | 畳み込み | 練習用 Pizza Select の見出しと段階ごとの数 | `shopModelUi.phase2b.test.tsx` |
| 2-12 | `src/state/pizzaSelect.ts` の `recipeCardState` / `buildRecipeSections`（コメントで「legacy、UI 未使用、テストのために保持」と明記） | 削除（テスト `pizzaSelect.test.ts:42–200`、`gameReducer.materialShop.test.ts:232–240` の該当ケースも 4-3 で一緒に） | なし（UI 未使用） | `npm run typecheck`、`grep` で参照ゼロ |

## 3. カテゴリ③ legacy 専用の状態・進行ロジック

| # | 対象 | 撤去内容 | 影響を受ける shop 側の振る舞い | デグレ確認 |
|---|---|---|---|---|
| 3-1 | 材料ラダーの発見数基準：`src/state/materialEntitlement.ts:42–83`（`creditedDiscoveredCount`、`resolveShopEntitlement`）、`src/logic/techniques/runtime.ts` の legacy 到達規則（`LEGACY_PROGRESSION.isMaterialReached` 経由） | 削除。ただし `resolveShopEntitlement` は開発用の `src/dev/discoveryProgressionModel.ts`、`src/devtools/stateModel.ts` からも呼ばれる（→ §6 K8）。`ingredientUnlockStep`・`obtainableIngredientIds`・`buildMaterialUnlockNotice`・`newShopMaterialCount`・`ingredientCollectionCount` は shop も使うので**残す** | 材料の入荷（`resolveShopModelEntitlement` がラダー順を使う）、入荷通知、市場の NEW 数 | `shopMaterialStages.test.ts`、`shopProgression.test.ts`、§7-A（旧セーブの所持材料・入荷済み材料が減らないこと） |
| 3-2 | `src/logic/materialShop.ts:158–228`（`nextMaterialHint`、`nextStarGateHint`）と `discoveredRecipeCount` / `countsTowardLadder` の市場での利用 | 削除（呼び出し元は 2-4 だけ）。`src/data/ingredients.ts` のコメント参照も整理 | なし | `materialShop.test.ts` の価格・パック系ケースが残ること |
| 3-3 | Pitz でヒントを買う処理：`gameReducer.ts:2274–2319`（`PURCHASE_DISCOVERY_HINT`、`PURCHASE_SELECTABLE_HINT`、`PURCHASE_HINT5_RUNG`）、`src/state/discoveryHint.ts` の `unlockNextHint`・`purchaseSelectableHintFact`・`requestDeductionHintFact`・`requestHint5RungFact`、`src/logic/discovery/` の `hintPurchase.ts`・`hint5Ladder.ts`・`deductionRequest.ts`・`deductionHint.ts`・`hint5Flag.ts`（`HINT5_LADDER_ENABLED`） | 削除候補。**残す**：`hintFactMigration.ts` の `legacyHintMapping`、`selectableHint.ts` の `parseHintFactId`（shop のヒント盤が旧購入記録を読む）、セーブの `discoveryHintPurchases` / `discoveryHintFacts` の読み書き。モジュール単位での切り分けは → §6 K7 | 研究ポイントのヒント購入と、旧購入済みヒントの引き継ぎ表示 | `shopHints.test.ts`、`shopProgress.hints3d.test.ts`、§7-A（購入済みヒントを持つセーブ） |
| 3-4 | 章の legacy 規則：`src/state/recipeChapters.ts:36–40` `legacyRecipeChapter`、`:47–49` `recipeChapter(recipe, ladder?)` | **要確認**（→ §6 K5）。shop も `catalogChapterOf(...) ?? legacyRecipeChapter(...)`（`progressionModel.ts:118`）と `interimMenuCatalog`（`shopProgression.ts:66–70`）で使う | 採用外レシピの章、暫定カタログ | — |
| 3-5 | `src/state/recipeChapters.ts:55–79`（`dexRecipes`・`dexDiscoveredCount` の `recipes === RECIPES` 分岐、`menuCountableDex` の `model.id !== "shop"`） | 畳み込み | 図鑑・HOME の「メニュー n/60」、段階ごとの x/12 | `shopModelUi.phase3a.test.tsx`、HOME・図鑑の数の表示 |
| 3-6 | 通常ラウンド報酬の legacy 枝：`gameReducer.ts:1904`（`progression.id === "legacy"` の発見判定）、`:1024`（Pizza Select・再挑戦を `GUIDED` のまま報酬ありにする legacy 枝）、`:829`（研究ポイントの legacy 除外）、`:1952,1964`（注文報酬・評判の legacy 除外） | 畳み込み | 提供報酬（Pitz・評判・段階係数・条件ボーナス）、練習の無報酬、メニュー開発ボーナス、判明 | `gameReducer.shopService.test.ts`、`gameReducer.shopPractice.test.ts`、`gameReducer.shopResearchPoints3c.test.ts`、`gameReducer.orderBoard.test.ts`、§7-C、§7-D |
| 3-7 | Dinner の legacy 定義：`src/mission/dinner/dinnerReward.ts:48–51` `DINNER_REWARD_TABLES`（`dinner-phase1-untuned`、金額なし）、ミッション定義の legacy の制限時間・品質（`shopDinnerMission` が上書きしている元値）、`App.tsx:161,173`、`dinnerView.ts:139`、`dinnerProgression.ts:6–7`（legacy はメニュー条件なし） | `shopDinnerMission` の値を定義に畳み込み、legacy テーブルを削除。**保存レコード（`dinnerMissionRecordsState`、`firstClearRewarded`、`clears`）はテーブル ID を持たないので影響しない**（`dinnerMissionRecordsSave.ts:27–60`）。未払い記録の請求権（Phase 4 設計 §4）は shop 側の処理なので残る | 特別注文の 360 秒・★3・GOLD/SILVER/BRONZE、初回 150 Pitz、メニュー・在庫ガード、ロック画面の進捗 | `dinnerSettlement.test.ts`、`gameReducer.dinnerSettlement.test.ts`、`gameReducer.shopPhase3e.test.ts`、`e2e/shop-dinner-3e.spec.ts`、§7-A の Dinner ケース |
| 3-8 | Lunch Rush・Pizza Select・研究候補の menu 判定の legacy 注記（`lunchRush.ts:114,128`、`recipeDiscoveryState.ts:34,83,153`、`pizzaSelect.ts:198,214`、`discoveryHint.ts:677–679`、`hintTarget.ts:75,89`） | 処理は port 経由で既に共通。1-2 の畳み込みに合わせて legacy の注記を消すだけ | Lunch Rush の候補、図鑑・研究候補 | `lunchRush*.test.ts`、`e2e/lunch-rush-*.spec.ts` |
| 3-9 | 開発・Preview 用の legacy 前提ツール：`src/dev/discoveryProgressionModel.ts`・`src/dev/DiscoveryProgressionInspector.tsx`（発見数モデルの検査画面）、`src/devtools/starStates.ts`・`presets.ts`・`StateEditor.tsx:86`（★ゲートのプリセット）、`src/logic/economySimulation.ts`・`src/logic/testSupport/discoveryHintEconomySim.ts` | 要確認（→ §6 K8）。本番バンドルに入らないが、legacy の発見数・★ゲートを前提にしている | なし（本番外） | 本番ビルドの成果物に `dev/` が含まれないことの既存ゲート |
| 3-10 | データ項目 `ladderCredit`（`src/data/recipes.ts`、`lateCatalog.ts`、`contentTrain/trainSpec.ts`）、`starGates`、`LATE_ENTITLEMENT_FLOORS`（`src/data/discoveryLadder.ts`） | **撤去しない候補**。R4 読み替え表 1 行目で「既存データは価格順・legacy 回帰・Phase 5 撤去判断のため残す」とされ、コンテンツ列車キット（`tools/train-kit`、`tools/content-train`）も生成・検査に使う（→ §6 K9） | 材料の価格帯・ラダー順（shop の入荷順に使う） | `src/data/catalogLedger.test.ts`、`recipeBatch.validator.test.ts`、train-kit の preflight |

## 4. カテゴリ④ legacy 専用のテストとフィクスチャ

**Q11 ルール**（Phase 0–1 設計 §6）：撤去 PR で対象テストの一覧表を提示し、Owner 承認のうえで移設／削除を判断する。本節はその一覧表の下書き。ここでの「削除」「付け替え」は提案であり、撤去 PR で Owner 承認を得るまで確定しない。

### 4-0. 規模（ で計測）

| 区分 | 件数 | 固定の仕方 |
|---|---|---|
| Vitest： を読み込みファイル全体を legacy に固定 | 170 ファイル |  で  /  を  に |
| Vitest：shop を明示する （対照として残す側） | 18 ファイル | 同じモックで  に |
| e2e： を直接読み込む spec | 114 本 |  を付けて  |
| e2e：起動ヘルパー経由で legacy になる spec | 36 本 |  の ・・・・・、 の  |
| e2e：本番ビルドの起動検査 | 1 本 |  |
| e2e 全体 | 177 本中 150 本が legacy 起動 | — |

**含意**：legacy 固定のテストの大半は「legacy 専用の振る舞い」を検証しているのではなく、Phase 4 で既定が shop に変わったときに旧 seed・旧導線のまま動かすために legacy を明示したもの（Phase 4 設計 §5）。したがって④の大半は**削除ではなく shop への付け替え**になる。とくに e2e は起動ヘルパー（、）を shop の HOME（「注文を受ける」「メニュー開発」）に合わせて作り直すことが前提作業になる（→ §6 K10）。

### 4-1. フィクスチャ・ヘルパー（撤去対象）

| # | 対象 | 撤去内容 | 影響を受ける shop 側の振る舞い | デグレ確認 |
|---|---|---|---|---|
| 4-1a |  | 4-3 の付け替え・削除がすべて済んだ後に削除 | なし | src/components/ShopOverlay.shelf.test.tsx:import "../test/legacyProgression";
src/components/ShopOverlay.locked.test.tsx:import "../test/legacyProgression";
src/components/ChangelogOverlay.test.tsx:import "../test/legacyProgression";
src/components/DexOverlay.research.test.tsx:import "../test/legacyProgression";
src/components/PizzaStage.doughStretch.test.tsx:import "../test/legacyProgression";
src/components/shopModelUi.phase3a.legacy.test.tsx:import "../test/legacyProgression";
src/components/IngredientGlyph.test.tsx:import "../test/legacyProgression";
src/components/shopModelUi.phase3c.legacy.test.tsx:import "../test/legacyProgression";
src/components/shopModelUi.phase3b.legacy.test.tsx:import "../test/legacyProgression";
src/components/ResultPanel.failedHint676.test.tsx:import "../test/legacyProgression";
src/components/ShopOverlay.test.tsx:import "../test/legacyProgression";
src/components/IngredientTray.stockDisplay.test.tsx:import "../test/legacyProgression";
src/components/TechniqueUi.test.tsx:import "../test/legacyProgression";
src/components/DexOverlay.silhouette.test.tsx:import "../test/legacyProgression";
src/components/shopModelUi.phase2b.legacy.test.tsx:import "../test/legacyProgression";
src/components/PizzaStage.mayoSqueeze.test.tsx:import "../test/legacyProgression";
src/components/DexOverlay.researchIdentity.test.tsx:import "../test/legacyProgression";
src/components/FreeCook.ui.test.tsx:import "../test/legacyProgression";
src/components/ShopOverlay.starGate.test.tsx:import "../test/legacyProgression";
src/components/DexOverlay.hint.test.tsx:import "../test/legacyProgression";
src/components/ResultPanel.test.tsx:import "../test/legacyProgression";
src/components/DexOverlay.discovery.test.tsx:import "../test/legacyProgression";
src/components/378.stockBlockedResearch.test.tsx:import "../test/legacyProgression";
src/components/PizzaStage.squarePan.test.tsx:import "../test/legacyProgression";
src/App.allOwnedTray.test.tsx:import "./test/legacyProgression";
src/App.materialEntitlement.test.tsx:import "./test/legacyProgression";
src/App.test.tsx:import "./test/legacyProgression";
src/App.dinner.test.tsx:import "./test/legacyProgression";
src/App.homeDiscovery.test.tsx:import "./test/legacyProgression";
src/App.fullGameReset.test.tsx:import "./test/legacyProgression";
src/App.playerReference.test.tsx:import "./test/legacyProgression";
src/dev/DiscoveryProgressionInspector.test.tsx:import "../test/legacyProgression";
src/dev/discoveryProgressionModel.test.ts:import "../test/legacyProgression";
src/App.cookingTimingBackground.test.tsx:import "./test/legacyProgression";
src/App.hint5Ladder.test.tsx:import "./test/legacyProgression";
src/App.saveProtectionUi.test.tsx:import "./test/legacyProgression";
src/mission/lunchRush.test.ts:import "../test/legacyProgression";
src/mission/lunchRush.exclusion.test.ts:import "../test/legacyProgression";
src/App.dialogStacking.test.tsx:import "./test/legacyProgression";
src/App.leaveHomeConfirm939.test.tsx:import "./test/legacyProgression";
src/App.pizzaSelectRouting.test.tsx:import "./test/legacyProgression";
src/data/expansionBatch22.test.ts:import "../test/legacyProgression";
src/data/expansionBatch21.test.ts:import "../test/legacyProgression";
src/data/lateCatalog.pinsa.test.ts:import "../test/legacyProgression";
src/data/lateCatalog.bbq.test.ts:import "../test/legacyProgression";
src/data/expansionBatch23b.test.ts:import "../test/legacyProgression";
src/data/lateCatalog.tahini.test.ts:import "../test/legacyProgression";
src/data/lateCatalog.late4.test.ts:import "../test/legacyProgression";
src/data/newSaucesA.flammkuchen.test.ts:import "../test/legacyProgression";
src/data/lateCatalog.dengaku.test.ts:import "../test/legacyProgression";
src/data/catalogLedger.test.ts:import "../test/legacyProgression";
src/data/lateCatalog.yuzu.test.ts:import "../test/legacyProgression";
src/data/recipes.grandmaPizza.test.ts:import "../test/legacyProgression";
src/App.techniques.test.tsx:import "./test/legacyProgression";
src/App.dexHint.test.tsx:import "./test/legacyProgression";
src/App.lk8Backstop.test.tsx:import "./test/legacyProgression";
src/state/discoveryHint.test.ts:import "../test/legacyProgression";
src/state/gameReducer.hint5.invalidTaxonomy.test.ts:import "../test/legacyProgression";
src/state/discoveryNo27.pestoPollo.test.ts:import "../test/legacyProgression";
src/state/gameReducer.mayoTrail.test.ts:import "../test/legacyProgression";
src/state/discoveryHint.researchChoice.test.tsx:import "../test/legacyProgression";
src/state/starterStock.test.ts:import "../test/legacyProgression";
src/state/gameReducer.deductionHint.test.ts:import "../test/legacyProgression";
src/state/gameReducer.selectableHint.test.ts:import "../test/legacyProgression";
src/state/gameReducer.shopHints3d.legacy.test.ts:import "../test/legacyProgression";
src/state/useDinnerRuntime.test.tsx:import "../test/legacyProgression";
src/state/gameReducer.hintSheet.test.ts:import "../test/legacyProgression";
src/state/w1Activation.test.tsx:import "../test/legacyProgression";
src/state/gameReducer.researchRows.test.ts:import "../test/legacyProgression";
src/state/gameReducer.hintPurchase.test.ts:import "../test/legacyProgression";
src/state/roundKind.test.ts:import "../test/legacyProgression";
src/state/gameReducer.failedResearch.test.ts:import "../test/legacyProgression";
src/state/pinsa.production.test.ts:import "../test/legacyProgression";
src/state/gameReducer.progressionFlagOff.test.ts:import "../test/legacyProgression";
src/state/pendingRound.journal.test.ts:import "../test/legacyProgression";
src/state/gameReducer.branchingPool.test.ts:import "../test/legacyProgression";
src/state/homeDiscoveryRoute.test.ts:import "../test/legacyProgression";
src/state/finalizeRound.test.ts:import "../test/legacyProgression";
src/state/discoveryExpansion1.pestoGamberi.test.ts:import "../test/legacyProgression";
src/state/gameReducer.researchExclusions.test.ts:import "../test/legacyProgression";
src/state/gameReducer.researchLoop.test.ts:import "../test/legacyProgression";
src/state/gameReducer.selectDough.test.ts:import "../test/legacyProgression";
src/state/gameReducer.selectPan.test.ts:import "../test/legacyProgression";
src/state/gameReducer.hint5.flagOff.test.ts:import "../test/legacyProgression";
src/state/gameReducer.shopResearchPoints3c.legacy.test.ts:import "../test/legacyProgression";
src/state/gameReducer.freeCook.test.ts:import "../test/legacyProgression";
src/state/gameReducer.dinnerAmbiguous.test.ts:import "../test/legacyProgression";
src/state/heldJournalDiscard.test.ts:import "../test/legacyProgression";
src/state/gameReducer.researchStableIdentity.test.ts:import "../test/legacyProgression";
src/state/pizzaSelect.test.ts:import "../test/legacyProgression";
src/state/pendingRound.matrix.test.ts:import "../test/legacyProgression";
src/state/gameReducer.shopPractice.flagOff.test.ts:import "../test/legacyProgression";
src/state/discoveryHint.guards.test.ts:import "../test/legacyProgression";
src/state/pinsa.onBuild.test.ts:import "../test/legacyProgression";
src/state/gameReducer.hint5.test.ts:import "../test/legacyProgression";
src/state/recipeDiscoveryState.test.ts:import "../test/legacyProgression";
src/state/gameReducer.finishFreeCook.test.ts:import "../test/legacyProgression";
src/state/gameReducer.shopProgress.flagOff.test.ts:import "../test/legacyProgression";
src/state/gameReducer.pitzReward.test.ts:import "../test/legacyProgression";
src/state/gameReducer.batch6StarNotice.test.ts:import "../test/legacyProgression";
src/state/discoveryHint.walk.test.ts:import "../test/legacyProgression";
src/state/gameReducer.test.ts:import "../test/legacyProgression";
src/state/gameReducer.researchTarget.test.ts:import "../test/legacyProgression";
src/state/gameReducer.materialShop.test.ts:import "../test/legacyProgression";
src/state/gameReducer.dinnerSettlement.test.ts:import "../test/legacyProgression";
src/state/gameReducer.lk8Backstop.test.ts:import "../test/legacyProgression";
src/state/gameReducer.inventoryConsumption.test.ts:import "../test/legacyProgression";
src/state/pendingRound.test.ts:import "../test/legacyProgression";
src/state/pizzaSelect.promptCountGuard.test.ts:import "../test/legacyProgression";
src/state/resultNearMiss.test.ts:import "../test/legacyProgression";
src/state/discoveryHint.pool.production26.test.tsx:import "../test/legacyProgression";
src/state/discoveryHint.pool.test.ts:import "../test/legacyProgression";
src/state/gameReducer.undoStock.test.ts:import "../test/legacyProgression";
src/state/gameReducer.dinner.test.ts:import "../test/legacyProgression";
src/state/gameReducer.freeCookBakeWindow.test.ts:import "../test/legacyProgression";
src/state/discoveryExpansion2.wave2.test.ts:import "../test/legacyProgression";
src/state/gameReducer.orderBoard.legacy.test.ts:import "../test/legacyProgression";
src/state/gameReducer.discovery.test.ts:import "../test/legacyProgression";
src/state/discoveryExpansion3.pestoTrapanese.test.ts:import "../test/legacyProgression";
src/state/gameReducer.completionGate.test.ts:import "../test/legacyProgression";
src/state/persistence.compat.progress.test.ts:import "../test/legacyProgression";
src/state/gameReducer.guidedDough.test.ts:import "../test/legacyProgression";
src/state/gameReducer.deductionHint.flagOff.test.ts:import "../test/legacyProgression";
src/state/gameReducer.missionShortage.test.ts:import "../test/legacyProgression";
src/state/gameReducer.shopService.flagOff.test.ts:import "../test/legacyProgression";
src/state/gameReducer.techniques.aussie.test.ts:import "../test/legacyProgression";
src/state/gameReducer.techniques.test.ts:import "../test/legacyProgression";
src/state/recipeChapters.test.ts:import "../test/legacyProgression";
src/state/gameReducer.techniques.privacy.test.ts:import "../test/legacyProgression";
src/logic/catalog/largeCatalogFixtures.test.ts:import "../../test/legacyProgression";
src/logic/catalog/hand.handOff.test.ts:import "../../test/legacyProgression";
src/logic/catalog/catalogComposition.test.ts:import "../../test/legacyProgression";
src/logic/discovery/expansionBatch15.step58.test.ts:import "../../test/legacyProgression";
src/logic/discovery/branchingPool.test.ts:import "../../test/legacyProgression";
src/logic/discovery/researchLabels.batch8a.test.ts:import "../../test/legacyProgression";
src/logic/discovery/nearMiss.test.ts:import "../../test/legacyProgression";
src/logic/discovery/hintTarget.test.ts:import "../../test/legacyProgression";
src/logic/discovery/expansionBatch16.step67.test.ts:import "../../test/legacyProgression";
src/logic/discovery/researchCohortLetter.test.ts:import "../../test/legacyProgression";
src/logic/progression/progressionModel.legacyEquivalence.test.ts:import "../../test/legacyProgression";
src/logic/discoveryHintEconomy.sim.test.ts:import "../test/legacyProgression";
src/logic/researchAttempt.sim.test.ts:import "../test/legacyProgression";
src/logic/researchAttempt.sim.sweepOne.test.ts:import "../test/legacyProgression";
src/logic/researchAttempt.sim.sweepFull.test.ts:import "../test/legacyProgression";
src/logic/researchAttempt.sim.mainOne.test.ts:import "../test/legacyProgression";
src/logic/techniques/techniques.tq1c.test.ts:import "../../test/legacyProgression";
src/logic/techniques/techniques.tray.test.ts:import "../../test/legacyProgression";
src/logic/techniques/techniques.dough.test.ts:import "../../test/legacyProgression";
src/logic/techniques/panSwitch.test.ts:import "../../test/legacyProgression";
src/logic/techniques/runtime.test.ts:import "../../test/legacyProgression";
src/logic/techniques/dexView.test.ts:import "../../test/legacyProgression";
src/logic/techniques/doughSwitch.test.ts:import "../../test/legacyProgression";
src/logic/researchAttempt.replayAudit.test.ts:import "../test/legacyProgression";
src/logic/hint5Economy.sim.test.ts:import "../test/legacyProgression";
src/App.freeCookTrayPaging.test.tsx:import "./test/legacyProgression";
src/App.humanFeelFix3.test.tsx:import "./test/legacyProgression";
src/preview/hvSeeds.test.ts:import "../test/legacyProgression";
src/screens/HomeScreen.discovery.test.tsx:import "../test/legacyProgression";
src/screens/GameScreen.panSwitch.test.tsx:import "../test/legacyProgression";
src/screens/GameScreen.researchContext.test.tsx:import "../test/legacyProgression";
src/screens/GameScreen.researchRows.test.tsx:import "../test/legacyProgression";
src/screens/HomeScreen.ctaLayout.test.tsx:import "../test/legacyProgression";
src/screens/GameScreen.doughStatus.test.tsx:import "../test/legacyProgression";
src/screens/GameScreen.hintSheet.test.tsx:import "../test/legacyProgression";
src/screens/GameScreen.makingStepNav.test.tsx:import "../test/legacyProgression";
src/screens/GameScreen.openPoolNav.test.tsx:import "../test/legacyProgression";
src/screens/PizzaSelectScreen.test.tsx:import "../test/legacyProgression";
src/screens/DinnerMissionScreen.test.tsx:import "../test/legacyProgression";
src/App.hintSheet.test.tsx:import "./test/legacyProgression";
src/App.w1Migration.test.tsx:import "./test/legacyProgression"; がゼロ |
| 4-1b | （、） | 4-4 の付け替え後に削除 | なし | e2e/expansion3-pesto-trapanese.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/expansion3-pesto-trapanese.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/discovery3-pool2-production.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/discovery3-pool2-production.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/batch12-supreme-norma.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/batch12-supreme-norma.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/new-sauces-u3.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/new-sauces-u3.spec.ts:    await page.goto(legacyProgressionUrl("/"));
e2e/new-sauces-u3.spec.ts:    await page.goto(legacyProgressionUrl("/"));
e2e/research-stable-identity.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/research-stable-identity.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/lunch-rush-r8-restore.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/lunch-rush-r8-restore.spec.ts:  await page.goto(legacyProgressionUrl("./?missionDuration=300"));
e2e/expansion-batch10-pr1.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/expansion-batch10-pr1.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/expansion-batch8b.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/expansion-batch8b.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/home-research-entry-parity.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/home-research-entry-parity.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/dev-state-star-presets.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/dev-state-star-presets.spec.ts:const editorUrl = () => legacyProgressionUrl(`${servers.origin}${PREVIEW_BASE}?dev=state`);
e2e/dev-state-star-presets.spec.ts:  await page.goto(legacyProgressionUrl(`${servers.origin}${PROD_BASE}?dev=state`));
e2e/discovery-dex-hint.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/discovery-dex-hint.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/r8-pending-round.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/r8-pending-round.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/r8-pending-round.spec.ts:  await page.goto(legacyProgressionUrl("/?freeFinish=on"));
e2e/r8-pending-round.spec.ts:  await page.goto(legacyProgressionUrl()); // the reload without ?freeFinish=on: completing the journal does not depend on the gate
e2e/r8-pending-round.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/changelog.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/changelog.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/shop-hints-3d.spec.ts:import { LEGACY_PROGRESSION_QUERY } from "./support/legacyProgression";
e2e/discovery-hint-facts-save.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/discovery-hint-facts-save.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/herb-glyphs-417.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/herb-glyphs-417.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/cooking-sear-hv.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/cooking-sear-hv.spec.ts:  await page.goto(legacyProgressionUrl(`/${query}`));
e2e/new-sauces-b1.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/new-sauces-b1.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/b18.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/b18.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/t25i7-yogurt-gestures.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/t25i7-yogurt-gestures.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/b17.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/b17.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/cheese-pool-s2b-perf.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/cheese-pool-s2b-perf.spec.ts:  await page.goto(legacyProgressionUrl(`/?cheese=${mode}`));
e2e/cheese-pool-s2b-perf.spec.ts:    await page.goto(legacyProgressionUrl("/"));
e2e/b12.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/b12.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/batch13-potato-mayo.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/batch13-potato-mayo.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/expansion-batch8a.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/expansion-batch8a.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/dinner-settlement-dm4-3.spec.ts:import { LEGACY_PROGRESSION_QUERY } from "./support/legacyProgression";
e2e/batch14-moussaka.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/batch14-moussaka.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/gestures.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/gestures.ts:  await page.goto(legacyProgressionUrl(`/${query}`));
e2e/gestures.ts:  await page.goto(legacyProgressionUrl());
e2e/gestures.ts:  await page.goto(legacyProgressionUrl(`/${query}`));
e2e/gestures.ts:  await page.goto(legacyProgressionUrl(`/?missionDuration=${durationSeconds}`));
e2e/gestures.ts:  await page.goto(legacyProgressionUrl());
e2e/gestures.ts:  await page.goto(legacyProgressionUrl());
e2e/discovery-dex-aggregated.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/discovery-dex-aggregated.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/layout-contract.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/layout-contract.spec.ts:  await page.goto(legacyProgressionUrl(`/${query}`));
e2e/discovery-research-target.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/discovery-research-target.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/save-protection-pr2.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/save-protection-pr2.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/issue-733-icons.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/issue-733-icons.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/discovery-research-rows.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/discovery-research-rows.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/b18-hv-preview.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/b18-hv-preview.spec.ts:    await visit(page, legacyProgressionUrl(`${origin}${PREVIEW_BASE}?hv=${c.hv}`));
e2e/b18-hv-preview.spec.ts:  await visit(page, legacyProgressionUrl(`${origin}${PREVIEW_BASE}?hv=b18-bbq`));
e2e/b18-hv-preview.spec.ts:  await visit(page, legacyProgressionUrl(`${origin}${PREVIEW_BASE}?hint5=1&hv=normal`));
e2e/viewport-1screen.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/viewport-1screen.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/viewport-1screen.spec.ts:    await page.goto(legacyProgressionUrl("/"));
e2e/viewport-1screen.spec.ts:    await page.goto(legacyProgressionUrl("/?missionDuration=1"));
e2e/viewport-1screen.spec.ts:  await page.goto(legacyProgressionUrl("/?missionDuration=1"));
e2e/b11-s1.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/b11-s1.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/research-failed-trial.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/research-failed-trial.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/cooking-prep.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/cooking-prep.spec.ts:  await page.goto(legacyProgressionUrl(`/${query}`));
e2e/cooking-prep.spec.ts:    await page.goto(legacyProgressionUrl(`/${query}`));
e2e/b19.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/b19.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/held-journal-discard.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/held-journal-discard.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/discovery-hint-sheet.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/discovery-hint-sheet.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/b22.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/b22.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/discovery-research-choice.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/discovery-research-choice.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/progression2-discovery-ladder.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/progression2-discovery-ladder.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/b15.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/b15.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/r8-hv.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/r8-hv.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/shop-service-orders-2a.spec.ts:import { LEGACY_PROGRESSION_QUERY } from "./support/legacyProgression";
e2e/dough-kind-chips-p2.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/dough-kind-chips-p2.spec.ts:  await page.goto(legacyProgressionUrl(`/${query}`));
e2e/research-stock-blocked-378.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/research-stock-blocked-378.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/contract-2-1-final.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/contract-2-1-final.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/shop-practice-2b.spec.ts:import { LEGACY_PROGRESSION_QUERY } from "./support/legacyProgression";
e2e/discovery-near-miss-result.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/discovery-near-miss-result.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/lunch-rush-material-shortage.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/lunch-rush-material-shortage.spec.ts:  await page.goto(legacyProgressionUrl(`./${query}`));
e2e/new-sauces-u1.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/new-sauces-u1.spec.ts:    await page.goto(legacyProgressionUrl("/"));
e2e/new-sauces-u1.spec.ts:    await page.goto(legacyProgressionUrl("/"));
e2e/t25i7.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/t25i7.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/lunch-rush-result-ranking-phase4.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/lunch-rush-result-ranking-phase4.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/hint5-preview.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/hint5-preview.spec.ts:const previewUrl = (query: string) => legacyProgressionUrl(`${origin}${PREVIEW_BASE}${query}`);
e2e/hint5-preview.spec.ts:    await visit(page, legacyProgressionUrl(`${origin}${PROD_BASE}?hint5=1&hv=cheese-none`));
e2e/hint5-preview.spec.ts:    await visit(page, legacyProgressionUrl(`${origin}${PROD_BASE}?hint5=0`));
e2e/batch6-pr3-hv.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/batch6-pr3-hv.spec.ts:  await page.goto(legacyProgressionUrl(`/${query}`));
e2e/discovery-research-result.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/discovery-research-result.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/ingredient-shelf-shop.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/ingredient-shelf-shop.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/b23b.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/b23b.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/cheese-pool-s2b2-video.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/cheese-pool-s2b2-video.spec.ts:  await page.goto(legacyProgressionUrl(`/?cheese=${MODE}`));
e2e/dynamic-cooking-steps.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/dynamic-cooking-steps.spec.ts:    await page.goto(legacyProgressionUrl("/"));
e2e/discovery-inspector-scroll.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/discovery-inspector-scroll.spec.ts:const URL = legacyProgressionUrl("/teto-pizza-game/?inspector=discovery");
e2e/discovery-inspector-scroll.spec.ts:  await page.goto(legacyProgressionUrl("/teto-pizza-game/"));
e2e/expansion1-pesto-gamberi.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/expansion1-pesto-gamberi.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/shop-catalog-3a.spec.ts:import { LEGACY_PROGRESSION_QUERY } from "./support/legacyProgression";
e2e/discovery3-no27-pesto-pollo.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/discovery3-no27-pesto-pollo.spec.ts:    await page.goto(legacyProgressionUrl());
e2e/discovery3-no27-pesto-pollo.spec.ts:    await page.goto(legacyProgressionUrl());
e2e/issue-758-shiso.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/issue-758-shiso.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/ingredient-shelf-inventory.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/ingredient-shelf-inventory.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/pan-switch-f4b.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/pan-switch-f4b.spec.ts:  await page.goto(legacyProgressionUrl(`/${query}`));
e2e/cheese-pool-s2b2-cut.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/cheese-pool-s2b2-cut.spec.ts:  await page.goto(legacyProgressionUrl(`/?cheese=${query}&cheesePx=62`));
e2e/b23.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/b23.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/save-forward-compat-3-4b.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/save-forward-compat-3-4b.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/cheese-pool-s2b-capture.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/cheese-pool-s2b-capture.spec.ts:  await page.goto(legacyProgressionUrl(`/?cheese=${mode}`));
e2e/discovery3-oracle-neutralization.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/discovery3-oracle-neutralization.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/b16.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/b16.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/b20a.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/b20a.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/order-board.spec.ts:import { LEGACY_PROGRESSION_QUERY } from "./support/legacyProgression";
e2e/expansion-batch7a.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/expansion-batch7a.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/dex-silhouette-422.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/dex-silhouette-422.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/discovery-recipe-discovery-s0.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/discovery-recipe-discovery-s0.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/discovery-recipe-discovery-s0.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/batch6-pr3-star-notice.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/batch6-pr3-star-notice.spec.ts:  await page.goto(legacyProgressionUrl(`/${query}`));
e2e/research-ux-phase1.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/research-ux-phase1.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/research-ux-phase1.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/new-sauces-u2.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/new-sauces-u2.spec.ts:    await page.goto(legacyProgressionUrl("/"));
e2e/new-sauces-u2.spec.ts:    await page.goto(legacyProgressionUrl("/"));
e2e/save-dinner-records-dm4-2.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/save-dinner-records-dm4-2.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/save-dinner-records-dm4-2.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/support/legacyProgression.ts:export function legacyProgressionUrl(path = "/") {
e2e/support/familyTray.ts:import { legacyProgressionUrl } from "./legacyProgression";
e2e/support/familyTray.ts:  await page.goto(legacyProgressionUrl());
e2e/making-ui-1screen.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/making-ui-1screen.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/making-ui-1screen.spec.ts:    await page.goto(legacyProgressionUrl("/"));
e2e/b21.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/b21.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/discovery-research-dex.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/discovery-research-dex.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/t25.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/t25.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/ingredient-icons-417-phase1-2.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/ingredient-icons-417-phase1-2.spec.ts:  await page.goto(legacyProgressionUrl(root));
e2e/discovery-result-dex-link-457.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/discovery-result-dex-link-457.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/discovery-hint5-ladder.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/discovery-hint5-ladder.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/canvas-mozzarella-optin-486.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/canvas-mozzarella-optin-486.spec.ts:  await page.goto(legacyProgressionUrl(`/${query}`));
e2e/canvas-mozzarella-optin-486.spec.ts:    await page.goto(legacyProgressionUrl("/"));
e2e/canvas-mozzarella-optin-486.spec.ts:    await page.goto(legacyProgressionUrl("/?cheeseCanvas=1"));
e2e/t24.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/t24.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/original-result-duplicate-notice.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/original-result-duplicate-notice.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/progression2-p3-3-onboarding.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/progression2-p3-3-onboarding.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/progression2-p3-3-onboarding.spec.ts:    await page.goto(legacyProgressionUrl());
e2e/new-bbq.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/new-bbq.spec.ts:    await page.goto(legacyProgressionUrl("/"));
e2e/new-bbq.spec.ts:    await page.goto(legacyProgressionUrl("/"));
e2e/tq-1d-no-sauce.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/tq-1d-no-sauce.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/pilot-e-ingredient-icons.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/pilot-e-ingredient-icons.spec.ts:    await page.goto(legacyProgressionUrl("/"));
e2e/dinner-mission.spec.ts:import { LEGACY_PROGRESSION_QUERY } from "./support/legacyProgression";
e2e/late4.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/late4.spec.ts:      await page.goto(legacyProgressionUrl("/"));
e2e/late4.spec.ts:    await page.goto(legacyProgressionUrl("/"));
e2e/shop-research-points-3c.spec.ts:import { LEGACY_PROGRESSION_QUERY } from "./support/legacyProgression";
e2e/completion-gate-partial-quantity.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/completion-gate-partial-quantity.spec.ts:    await page.goto(legacyProgressionUrl("/"));
e2e/new-sauces-a.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/new-sauces-a.spec.ts:    await page.goto(legacyProgressionUrl("/"));
e2e/new-sauces-a.spec.ts:    await page.goto(legacyProgressionUrl("/"));
e2e/shop-stage-3b.spec.ts:import { LEGACY_PROGRESSION_QUERY } from "./support/legacyProgression";
e2e/shop-buttons-sticky-tabs-455.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/shop-buttons-sticky-tabs-455.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/free-cooking-phase3-2.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/free-cooking-phase3-2.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/discovery3-notebook-n1.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/discovery3-notebook-n1.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/stage-size-stability.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/stage-size-stability.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/stage-size-stability.spec.ts:    await page.goto(legacyProgressionUrl("/?dinnerDuration=900"));
e2e/shop-locked-422.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/shop-locked-422.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/expansion2-wave2.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/expansion2-wave2.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/discovery3-ip1-open-pool-nav.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/discovery3-ip1-open-pool-nav.spec.ts:  await page.goto(legacyProgressionUrl());
e2e/failed-hint-676.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/failed-hint-676.spec.ts:  await page.goto(legacyProgressionUrl("/"));
e2e/pizza-cutting-phase4b.spec.ts:import { legacyProgressionUrl } from "./support/legacyProgression";
e2e/pizza-cutting-phase4b.spec.ts:    await page.goto(legacyProgressionUrl("/")); がゼロ |
| 4-1c |  と  の legacy 起動 | shop の起動に置換（セーブ seed は shop の評判・メニューを含む形に） | すべての e2e の入口 | 置換後に全 e2e（Chromium、WebKit 390×844 / 360×800、Layout Contract Gate）が通ること |
| 4-1d | （ で legacy に入ること、Preview/DEV キーを読まないことの検査） |  が無視されて shop で起動する検査に書き換え（1-1c）。無指定・未知値・旧セーブの検査は残す | 本番ビルドの起動 | 本番ビルドを配信して実行（Phase 4 設計 §5 の入口） |

### 4-2. 切替の仕組みそのものを検証するテスト（削除）

| # | 対象 | 撤去内容 | 残す検証 |
|---|---|---|---|
| 4-2a |  | 削除 | — |
| 4-2b |  | 削除（ の等価性） | — |
| 4-2c | 、、、、 | 削除（「legacy では shop の機能が動かない」ことの対照） | 対応する shop 側テストは残す |
| 4-2d |  | 一部残す：起点モードのない v1 ジャーナル・ のジャーナルを読めること（§6 K4 の決定に従う） | 旧ジャーナルの読込 |
| 4-2e |  の進行モデルのキー検査部分 | 該当ケースだけ削除 | 他の Preview キーの隔離検査 |
| 4-2f |  の  のケース | 1-1e の決定に従う | 表の完備・単調性の検査 |

### 4-4. e2e の一覧（初回仕分け）

直接 legacy を指定している spec のうち、shop の対照も持つもの（legacy のケースだけ削除し、ファイルは残す）：
、、、、、、、、

legacy 専用の画面・処理を検証している spec（2-x・3-x の撤去と一緒に削除候補）：
- 旧生地 UI（2-7）：、、、、、（いずれも起動ヘルパー経由。Dough 2.0 で同等の検証があるかを撤去 PR で照合）
- Pitz のヒント購入・Hint 5.0（3-3）：、、、（後者は購入済みヒントの保存互換を含むので、保存部分は §7-A に移す）
- 発見数ラダー・★ゲート（3-1・3-2）：、、、、
- 旧 HOME 導線（2-1）：、

上記以外（コンテンツ列車 〜・・・・・ 等、調理・焼成・カット・結果画面・Lunch Rush・Dinner・セーブ系）は、**検証内容がモデル非依存で入口だけ legacy** の見込みが高い。4-1c の起動ヘルパー置換後に shop で実行し、通らないものだけ個別に仕分ける（→ §6 K10）。

<details><summary>e2e：直接 legacy を指定する spec（114 本）</summary>

- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 

</details>

<details><summary>e2e：起動ヘルパー経由で legacy になる spec（36 本）</summary>

- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 
- 

</details>
