# B案 Phase 5 — legacy 撤去リスト（コードレベル）

- 状態：**撤去 PR-1〜PR-4 マージ済み、PR-5（ドキュメント）作業中**（2026-12-09）。§6 の要確認は K11・K12 を除き決定済み。下の「実施状況」を参照。以降の本文は、初版（2026-12-03）の調査記録として書き換えない。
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
| §3 ③ legacy 専用の状態・進行ロジック | 完了 |
| §4 ④ legacy 専用のテスト・フィクスチャ | 完了（研究シミュレーション 5 本の shop 実測は未実施） |
| §5 ⑤ 文言・ドキュメント | 完了 |
| §6 要確認 | 完了（K1〜K14） |
| §7 共通のデグレ確認（セーブ互換を含む） | 完了 |

## 実施状況（2026-12-09）

| PR | 内容 | 状態 |
|---|---|---|
| PR-1 [#1010](https://github.com/perusonao/teto-pizza-game/pull/1010) | テスト基盤の付け替え（4-1c、K10） | マージ済み |
| PR-2a [#1029](https://github.com/perusonao/teto-pizza-game/pull/1029) | 実行時の切替の撤去（K1〜K4） | マージ済み |
| Q11 書き換え（#1048・#1054・#1064・#1068・#1076・#1082） | legacy 固定テストの書き換え・削除 | マージ済み |
| PR-2b [#1065](https://github.com/perusonao/teto-pizza-game/pull/1065) | LEGACY 定数の畳み込みと削除（§1） | マージ済み |
| PR-3 [#1097](https://github.com/perusonao/teto-pizza-game/pull/1097) | 状態・ロジックの撤去（§3） | マージ済み |
| PR-4 [#1105](https://github.com/perusonao/teto-pizza-game/pull/1105) | 画面・導線の撤去（§2） | マージ済み。未使用 CSS の整理は別 PR（Owner 判断） |
| PR-5 | ドキュメント（§5-5） | 作業中。記録は [Phase 5 完了報告](../reports/TETO_PHASE5_LEGACY-REMOVAL_Result.md) |

要確認の状態：K1〜K10・K14 は決定・反映済み。**K11（ロールバック手段の消滅）・K12（shop でも出る legacy 前提の文言）は未決**で、[Issue #901 のコメント](https://github.com/perusonao/teto-pizza-game/issues/901#issuecomment-7539392559)に質問を投稿済み。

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

### 4-0. 規模（`f88d8eb` で計測）

| 区分 | 件数 | 固定の仕方 |
|---|---|---|
| Vitest：`src/test/legacyProgression.ts` を読み込みファイル全体を legacy に固定 | 170 ファイル | `vi.mock` で `PROGRESSION_MODEL_ID` / `progressionModelId()` を `"legacy"` に |
| Vitest：shop を明示する `vi.mock`（対照として残す側） | 18 ファイル | 同じモックで `"shop"` に |
| e2e：`e2e/support/legacyProgression.ts` を直接読み込む spec | 114 本 | `?progression=legacy` を付けて `page.goto` |
| e2e：起動ヘルパー経由で legacy になる spec | 36 本 | `e2e/gestures.ts` の `startFreshMargherita`・`startQuattroFormaggiHeavyInventory`・`startCapricciosaUnlocked`・`startLunchRushMission`・`startSalsicciaUnlocked`・`startMarinaraUnlocked`、`e2e/support/familyTray.ts` の `openWith` |
| e2e：本番ビルドの起動検査 | 1 本 | `e2e-production/progression-startup.spec.ts` |
| e2e 全体 | 177 本中 150 本が legacy 起動 | — |

**含意**：legacy 固定のテストは、Phase 4 で既定が shop に変わったときに旧 seed・旧導線のまま動かすため legacy を明示したもの（Phase 4 設計 §5）。当初は「固定を外すだけで通るものが大半」と見込んだが、**4-3 の実測では Vitest 165 ファイル中そのまま通るのは 9 ファイルだけ**で、残りは削除か shop の契約での書き換え（Q11 で 1 件ずつ Owner 承認）になる。e2e も起動ヘルパー（`e2e/gestures.ts`、`e2e/support/familyTray.ts`）を shop の HOME（「注文を受ける」「メニュー開発」）に合わせて作り直すことが前提作業になる（→ §6 K10）。e2e は未実測。

### 4-1. フィクスチャ・ヘルパー（撤去対象）

| # | 対象 | 撤去内容 | 影響を受ける shop 側の振る舞い | デグレ確認 |
|---|---|---|---|---|
| 4-1a | `src/test/legacyProgression.ts` | 4-3 の付け替え・削除がすべて済んだ後に削除 | なし | `grep -r "legacyProgression" src` がゼロ |
| 4-1b | `e2e/support/legacyProgression.ts`（`LEGACY_PROGRESSION_QUERY`、`legacyProgressionUrl`） | 4-4 の付け替え後に削除 | なし | `grep -r "legacyProgression" e2e` がゼロ |
| 4-1c | `e2e/gestures.ts:466,588,665,788,874,916` と `e2e/support/familyTray.ts:51` の legacy 起動 | shop の起動に置換（セーブ seed は shop の評判・メニューを含む形に） | すべての e2e の入口 | 置換後に全 e2e（Chromium、WebKit 390×844 / 360×800、Layout Contract Gate）が通ること |
| 4-1d | `e2e-production/progression-startup.spec.ts`（`?progression=legacy` で legacy に入ること、Preview/DEV キーを読まないことの検査） | `?progression=legacy` が無視されて shop で起動する検査に書き換え（1-1c）。無指定・未知値・旧セーブの検査は残す | 本番ビルドの起動 | 本番ビルドを配信して実行（Phase 4 設計 §5 の入口） |

### 4-2. 切替の仕組みそのものを検証するテスト（削除）

| # | 対象 | 撤去内容 | 残す検証 |
|---|---|---|---|
| 4-2a | `src/logic/progression/progressionModelFlag.test.ts` | 削除 | — |
| 4-2b | `src/logic/progression/progressionModel.legacyEquivalence.test.ts` | 削除（`LEGACY_PROGRESSION` の等価性） | — |
| 4-2c | `src/state/gameReducer.progressionFlagOff.test.ts`、`gameReducer.shop{Progress,Service,Practice}.flagOff.test.ts`、`gameReducer.shop{ResearchPoints3c,Hints3d}.legacy.test.ts`、`gameReducer.orderBoard.legacy.test.ts`、`src/components/shopModelUi.phase{2b,3a,3b,3c}.legacy.test.tsx` | 削除（「legacy では shop の機能が動かない」ことの対照） | 対応する shop 側テストは残す |
| 4-2d | `src/state/pendingRound.modeSwitch.test.ts` | 一部残す：起点モードのない v1 ジャーナル・`originMode: "legacy"` のジャーナルを読めること（§6 K4 の決定に従う） | 旧ジャーナルの読込 |
| 4-2e | `src/preview/previewIsolation.gate.test.ts` の進行モデルのキー検査部分 | 該当ケースだけ削除 | 他の Preview キーの隔離検査 |
| 4-2f | `src/logic/progression/reputationTable.gate.test.ts` の `canEnableShopProgression` のケース | 1-1e の決定に従う | 表の完備・単調性の検査 |

名前に `flagOff` を含むが進行モデルと無関係なもの（**対象外**）：`src/logic/prep/prepIngredient.flagOff.test.ts`、`src/logic/steam/steamIngredient.flagOff.test.ts`（調理工程の本番フラグ）。`src/state/persistence.legacyPantry.test.ts` は旧セーブの食材庫キーの互換検査なので**残す**（§7-A）。

### 4-3. Vitest（legacy 固定 170 ファイル）の仕分け

仕分けの方法：legacy 固定の 170 ファイルを、(1) そのまま（legacy）と (2) 固定を shop に差し替えた状態の 2 通りで実行し、(2) の結果で分ける。**リポジトリのファイルは変更しない**。(2) は作業ディレクトリ外に置いた次の設定で、`src/test/legacyProgression.ts` をメモリ上だけ書き換えて実行する。

```ts
// 作業ディレクトリ外に保存する（例：/tmp/phase5-probe/vitest.shopprobe.config.ts）。コミットしない。
import base from "<リポジトリの絶対パス>/vitest.config.ts";
const probe = {
  name: "phase5-shop-probe",
  enforce: "pre" as const,
  transform(code: string, id: string) {
    if (id.includes("?") || !id.replace(/\\/g, "/").endsWith("/src/test/legacyProgression.ts")) return null;
    const out = code
      .replace('PROGRESSION_MODEL_ID: "legacy"', 'PROGRESSION_MODEL_ID: "shop"')
      .replace('progressionModelId: () => "legacy"', 'progressionModelId: () => "shop"');
    if (out === code) throw new Error("probe: pattern not found");
    return out;
  },
};
(base as any).root = "<リポジトリの絶対パス>";
(base as any).plugins = [...((base as any).plugins ?? []), probe];
export default base;
```

```bash
grep -rl "test/legacyProgression\|\./legacyProgression\"\|\.\./legacyProgression\"" src | sort > /tmp/phase5-probe/legacy-pinned.txt
npx vitest run $(cat /tmp/phase5-probe/legacy-pinned.txt) --reporter=json --outputFile=/tmp/phase5-probe/baseline.json
npx vitest run --config /tmp/phase5-probe/vitest.shopprobe.config.ts $(cat /tmp/phase5-probe/legacy-pinned.txt) --reporter=json --outputFile=/tmp/phase5-probe/probe.json
```

分類：
- **付け替え（固定を外すだけ）**：(1)(2) とも全件成功。検証内容がモデル非依存。
- **要仕分け**：(2) で失敗するテストを含む。失敗したテストごとに「legacy 専用の振る舞い（§2・§3 の撤去対象）→ 削除」「shop に同等の契約がある → shop の期待値で書き換え（Q11 で Owner 承認）」に分ける。**期待値を shop に合わせて書き換えるだけで通すことはしない**（Epic #901 ガード）。

結果（`f88d8eb`、2026-12-03）：
- (1) legacy のまま：170 ファイル・3,550 件中 3,549 件成功、失敗 0、スキップ 1（計 4,340 秒。うち研究シミュレーション 5 本 `src/logic/researchAttempt.{sim,sim.mainOne,sim.sweepOne,sim.sweepFull,replayAudit}.test.ts` が約 3,900 秒）。
- (2) shop に差し替え：シミュレーション 5 本を除く 165 ファイルを 1 ファイルずつ（上限 120 秒）実行。**155 ファイルに失敗あり、そのまま通るのは 9 ファイル、時間切れ 1 ファイル**。テスト単位では 3418 件中 1073 件が失敗。（全ファイルを一度に流す方法は 2 回とも 2 時間・90 分の実行上限で停止したため、1 ファイルずつに切り替えた。時間切れの `expansionBatch15.step58.test.ts` が全体を止めていた可能性がある。）

**解釈**：legacy 固定のテストはほぼすべて、legacy と shop で**契約が違う部分**に触れている。代表的な失敗：
- 採用 60 品（`MENU_CATALOG`）に入っていないレシピは shop では開発（発見）できず、`NEW_DISCOVERY` ではなく `ORIGINAL` になる（例：`src/data/lateCatalog.bbq.test.ts`。コンテンツ列車の各レシピのテストが該当）→ §6 K14
- 図鑑・グリフ表示の対象が全レシピではなく 60 品になる（例：`src/components/IngredientGlyph.test.tsx`）
- 注文（GUIDED）ラウンドが初回登録でも発見扱いにならない、Pizza Select が練習扱いになる（例：`src/state/gameReducer.test.ts:80`）

したがって 4-0 で見込んだ「固定を外すだけの付け替え」は **9 ファイルだけ**で、残りは「削除」か「shop の契約での書き換え」になる。書き換えは期待値の変更そのものなので、**1 件ずつ Q11 の一覧表で Owner 承認を取る**こと（期待値を合わせて通すだけの書き換えは禁止）。

分類（初回。ファイル名と §2・§3 の対応から機械的に付けたもの。撤去 PR で失敗したテストの中身を見て確定する）：

| 分類 | ファイル数 |
|---|---|
| 付け替え（そのまま通る） | 9 |
| 削除候補（§2・§3 の撤去対象を検証） | 34 |
| 時間切れ（120 秒） | 1 |
| 書き換え要（shop の契約で再検証） | 121 |
| 未実測（研究シミュレーション） | 5 |

そのまま通る 9 ファイル：`src/components/ShopOverlay.locked.test.tsx`、`src/components/ShopOverlay.shelf.test.tsx`、`src/components/ShopOverlay.starGate.test.tsx`、`src/components/ShopOverlay.test.tsx`、`src/data/catalogLedger.test.ts`、`src/mission/lunchRush.test.ts`、`src/state/gameReducer.dinnerAmbiguous.test.ts`、`src/state/pendingRound.journal.test.ts`、`src/state/pizzaSelect.test.ts`

<details><summary>Vitest：legacy 固定 170 ファイルの shop での実測（ファイル別）</summary>

| ファイル | テスト数 | shop で失敗 | 初回分類 |
|---|---|---|---|
| `src/App.allOwnedTray.test.tsx` | 1 | 1 | 書き換え要（shop の契約で再検証） |
| `src/App.cookingTimingBackground.test.tsx` | 12 | 12 | 書き換え要（shop の契約で再検証） |
| `src/App.dexHint.test.tsx` | 3 | 3 | 書き換え要（shop の契約で再検証） |
| `src/App.dialogStacking.test.tsx` | 2 | 2 | 書き換え要（shop の契約で再検証） |
| `src/App.dinner.test.tsx` | 5 | 4 | 書き換え要（shop の契約で再検証） |
| `src/App.freeCookTrayPaging.test.tsx` | 3 | 3 | 書き換え要（shop の契約で再検証） |
| `src/App.fullGameReset.test.tsx` | 15 | 6 | 書き換え要（shop の契約で再検証） |
| `src/App.hint5Ladder.test.tsx` | 8 | 8 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/App.hintSheet.test.tsx` | 8 | 8 | 書き換え要（shop の契約で再検証） |
| `src/App.homeDiscovery.test.tsx` | 5 | 5 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/App.humanFeelFix3.test.tsx` | 12 | 12 | 書き換え要（shop の契約で再検証） |
| `src/App.leaveHomeConfirm939.test.tsx` | 5 | 4 | 書き換え要（shop の契約で再検証） |
| `src/App.lk8Backstop.test.tsx` | 3 | 2 | 書き換え要（shop の契約で再検証） |
| `src/App.materialEntitlement.test.tsx` | 12 | 12 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/App.pizzaSelectRouting.test.tsx` | 7 | 6 | 書き換え要（shop の契約で再検証） |
| `src/App.playerReference.test.tsx` | 9 | 9 | 書き換え要（shop の契約で再検証） |
| `src/App.saveProtectionUi.test.tsx` | 12 | 1 | 書き換え要（shop の契約で再検証） |
| `src/App.techniques.test.tsx` | 2 | 2 | 書き換え要（shop の契約で再検証） |
| `src/App.test.tsx` | 49 | 39 | 書き換え要（shop の契約で再検証） |
| `src/App.w1Migration.test.tsx` | 7 | 7 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/components/378.stockBlockedResearch.test.tsx` | 16 | 7 | 書き換え要（shop の契約で再検証） |
| `src/components/ChangelogOverlay.test.tsx` | 7 | 1 | 書き換え要（shop の契約で再検証） |
| `src/components/DexOverlay.discovery.test.tsx` | 15 | 15 | 書き換え要（shop の契約で再検証） |
| `src/components/DexOverlay.hint.test.tsx` | 46 | 44 | 書き換え要（shop の契約で再検証） |
| `src/components/DexOverlay.research.test.tsx` | 11 | 10 | 書き換え要（shop の契約で再検証） |
| `src/components/DexOverlay.researchIdentity.test.tsx` | 4 | 4 | 書き換え要（shop の契約で再検証） |
| `src/components/DexOverlay.silhouette.test.tsx` | 19 | 8 | 書き換え要（shop の契約で再検証） |
| `src/components/FreeCook.ui.test.tsx` | 11 | 4 | 書き換え要（shop の契約で再検証） |
| `src/components/IngredientGlyph.test.tsx` | 243 | 1 | 書き換え要（shop の契約で再検証） |
| `src/components/IngredientTray.stockDisplay.test.tsx` | 6 | 4 | 書き換え要（shop の契約で再検証） |
| `src/components/PizzaStage.doughStretch.test.tsx` | 13 | 6 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/components/PizzaStage.mayoSqueeze.test.tsx` | 13 | 11 | 書き換え要（shop の契約で再検証） |
| `src/components/PizzaStage.squarePan.test.tsx` | 13 | 1 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/components/ResultPanel.failedHint676.test.tsx` | 18 | 1 | 書き換え要（shop の契約で再検証） |
| `src/components/ResultPanel.test.tsx` | 63 | 4 | 書き換え要（shop の契約で再検証） |
| `src/components/ShopOverlay.locked.test.tsx` | 10 | 0 | 付け替え（そのまま通る） |
| `src/components/ShopOverlay.shelf.test.tsx` | 16 | 0 | 付け替え（そのまま通る） |
| `src/components/ShopOverlay.starGate.test.tsx` | 8 | 0 | 付け替え（そのまま通る） |
| `src/components/ShopOverlay.test.tsx` | 152 | 0 | 付け替え（そのまま通る） |
| `src/components/TechniqueUi.test.tsx` | 11 | 1 | 書き換え要（shop の契約で再検証） |
| `src/components/shopModelUi.phase2b.legacy.test.tsx` | 6 | 6 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/components/shopModelUi.phase3a.legacy.test.tsx` | 6 | 6 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/components/shopModelUi.phase3b.legacy.test.tsx` | 5 | 5 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/components/shopModelUi.phase3c.legacy.test.tsx` | 1 | 1 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/data/catalogLedger.test.ts` | 2 | 0 | 付け替え（そのまま通る） |
| `src/data/expansionBatch21.test.ts` | 36 | 2 | 書き換え要（shop の契約で再検証） |
| `src/data/expansionBatch22.test.ts` | 50 | 4 | 書き換え要（shop の契約で再検証） |
| `src/data/expansionBatch23b.test.ts` | 28 | 2 | 書き換え要（shop の契約で再検証） |
| `src/data/lateCatalog.bbq.test.ts` | 19 | 2 | 書き換え要（shop の契約で再検証） |
| `src/data/lateCatalog.dengaku.test.ts` | 18 | 2 | 書き換え要（shop の契約で再検証） |
| `src/data/lateCatalog.late4.test.ts` | 20 | 2 | 書き換え要（shop の契約で再検証） |
| `src/data/lateCatalog.pinsa.test.ts` | 22 | 1 | 書き換え要（shop の契約で再検証） |
| `src/data/lateCatalog.tahini.test.ts` | 18 | 2 | 書き換え要（shop の契約で再検証） |
| `src/data/lateCatalog.yuzu.test.ts` | 16 | 1 | 書き換え要（shop の契約で再検証） |
| `src/data/newSaucesA.flammkuchen.test.ts` | 13 | 3 | 書き換え要（shop の契約で再検証） |
| `src/data/recipes.grandmaPizza.test.ts` | 25 | 2 | 書き換え要（shop の契約で再検証） |
| `src/dev/DiscoveryProgressionInspector.test.tsx` | 5 | 3 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/dev/discoveryProgressionModel.test.ts` | 19 | 5 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/logic/catalog/catalogComposition.test.ts` | 7 | 1 | 書き換え要（shop の契約で再検証） |
| `src/logic/catalog/hand.handOff.test.ts` | 27 | 2 | 書き換え要（shop の契約で再検証） |
| `src/logic/catalog/largeCatalogFixtures.test.ts` | 6 | 1 | 書き換え要（shop の契約で再検証） |
| `src/logic/discovery/branchingPool.test.ts` | 29 | 2 | 書き換え要（shop の契約で再検証） |
| `src/logic/discovery/expansionBatch15.step58.test.ts` | — | — | 時間切れ（120 秒） |
| `src/logic/discovery/expansionBatch16.step67.test.ts` | 13 | 9 | 書き換え要（shop の契約で再検証） |
| `src/logic/discovery/hintTarget.test.ts` | 59 | 19 | 書き換え要（shop の契約で再検証） |
| `src/logic/discovery/nearMiss.test.ts` | 39 | 15 | 書き換え要（shop の契約で再検証） |
| `src/logic/discovery/researchCohortLetter.test.ts` | 21 | 8 | 書き換え要（shop の契約で再検証） |
| `src/logic/discovery/researchLabels.batch8a.test.ts` | 9 | 3 | 書き換え要（shop の契約で再検証） |
| `src/logic/discoveryHintEconomy.sim.test.ts` | 6 | 4 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/logic/hint5Economy.sim.test.ts` | 5 | 1 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/logic/progression/progressionModel.legacyEquivalence.test.ts` | 261 | 53 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/logic/techniques/dexView.test.ts` | 6 | 5 | 書き換え要（shop の契約で再検証） |
| `src/logic/techniques/doughSwitch.test.ts` | 6 | 3 | 書き換え要（shop の契約で再検証） |
| `src/logic/techniques/panSwitch.test.ts` | 12 | 2 | 書き換え要（shop の契約で再検証） |
| `src/logic/techniques/runtime.test.ts` | 12 | 1 | 書き換え要（shop の契約で再検証） |
| `src/logic/techniques/techniques.dough.test.ts` | 14 | 3 | 書き換え要（shop の契約で再検証） |
| `src/logic/techniques/techniques.tq1c.test.ts` | 6 | 1 | 書き換え要（shop の契約で再検証） |
| `src/logic/techniques/techniques.tray.test.ts` | 20 | 3 | 書き換え要（shop の契約で再検証） |
| `src/mission/lunchRush.exclusion.test.ts` | 6 | 3 | 書き換え要（shop の契約で再検証） |
| `src/mission/lunchRush.test.ts` | 50 | 0 | 付け替え（そのまま通る） |
| `src/preview/hvSeeds.test.ts` | 14 | 2 | 書き換え要（shop の契約で再検証） |
| `src/screens/DinnerMissionScreen.test.tsx` | 9 | 2 | 書き換え要（shop の契約で再検証） |
| `src/screens/GameScreen.doughStatus.test.tsx` | 5 | 3 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/screens/GameScreen.hintSheet.test.tsx` | 6 | 6 | 書き換え要（shop の契約で再検証） |
| `src/screens/GameScreen.makingStepNav.test.tsx` | 15 | 1 | 書き換え要（shop の契約で再検証） |
| `src/screens/GameScreen.openPoolNav.test.tsx` | 6 | 4 | 書き換え要（shop の契約で再検証） |
| `src/screens/GameScreen.panSwitch.test.tsx` | 6 | 1 | 書き換え要（shop の契約で再検証） |
| `src/screens/GameScreen.researchContext.test.tsx` | 14 | 6 | 書き換え要（shop の契約で再検証） |
| `src/screens/GameScreen.researchRows.test.tsx` | 13 | 8 | 書き換え要（shop の契約で再検証） |
| `src/screens/HomeScreen.ctaLayout.test.tsx` | 2 | 2 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/screens/HomeScreen.discovery.test.tsx` | 4 | 2 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/screens/PizzaSelectScreen.test.tsx` | 216 | 193 | 書き換え要（shop の契約で再検証） |
| `src/state/discoveryExpansion1.pestoGamberi.test.ts` | 13 | 2 | 書き換え要（shop の契約で再検証） |
| `src/state/discoveryExpansion2.wave2.test.ts` | 24 | 2 | 書き換え要（shop の契約で再検証） |
| `src/state/discoveryExpansion3.pestoTrapanese.test.ts` | 16 | 3 | 書き換え要（shop の契約で再検証） |
| `src/state/discoveryHint.guards.test.ts` | 6 | 1 | 書き換え要（shop の契約で再検証） |
| `src/state/discoveryHint.pool.production26.test.tsx` | 9 | 5 | 書き換え要（shop の契約で再検証） |
| `src/state/discoveryHint.pool.test.ts` | 12 | 7 | 書き換え要（shop の契約で再検証） |
| `src/state/discoveryHint.researchChoice.test.tsx` | 19 | 13 | 書き換え要（shop の契約で再検証） |
| `src/state/discoveryHint.test.ts` | 20 | 6 | 書き換え要（shop の契約で再検証） |
| `src/state/discoveryHint.walk.test.ts` | 1 | 1 | 書き換え要（shop の契約で再検証） |
| `src/state/discoveryNo27.pestoPollo.test.ts` | 16 | 3 | 書き換え要（shop の契約で再検証） |
| `src/state/finalizeRound.test.ts` | 22 | 1 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.batch6StarNotice.test.ts` | 7 | 4 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/state/gameReducer.branchingPool.test.ts` | 4 | 2 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.completionGate.test.ts` | 14 | 1 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.deductionHint.flagOff.test.ts` | 1 | 1 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/state/gameReducer.deductionHint.test.ts` | 52 | 33 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/state/gameReducer.dinner.test.ts` | 41 | 10 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.dinnerAmbiguous.test.ts` | 1 | 0 | 付け替え（そのまま通る） |
| `src/state/gameReducer.dinnerSettlement.test.ts` | 31 | 3 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.discovery.test.ts` | 21 | 1 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.failedResearch.test.ts` | 29 | 13 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.finishFreeCook.test.ts` | 19 | 1 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.freeCook.test.ts` | 19 | 1 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.freeCookBakeWindow.test.ts` | 4 | 1 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.guidedDough.test.ts` | 19 | 6 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/state/gameReducer.hint5.flagOff.test.ts` | 3 | 1 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/state/gameReducer.hint5.invalidTaxonomy.test.ts` | 2 | 1 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/state/gameReducer.hint5.test.ts` | 26 | 21 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/state/gameReducer.hintPurchase.test.ts` | 22 | 15 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/state/gameReducer.hintSheet.test.ts` | 15 | 3 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.inventoryConsumption.test.ts` | 9 | 1 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.lk8Backstop.test.ts` | 14 | 3 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.materialShop.test.ts` | 21 | 2 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.mayoTrail.test.ts` | 15 | 8 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.missionShortage.test.ts` | 27 | 4 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.orderBoard.legacy.test.ts` | 2 | 2 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/state/gameReducer.pitzReward.test.ts` | 12 | 3 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.progressionFlagOff.test.ts` | 6 | 5 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.researchExclusions.test.ts` | 16 | 11 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.researchLoop.test.ts` | 14 | 7 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.researchRows.test.ts` | 29 | 19 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.researchStableIdentity.test.ts` | 3 | 3 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.researchTarget.test.ts` | 24 | 22 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.selectDough.test.ts` | 11 | 1 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.selectPan.test.ts` | 11 | 1 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.selectableHint.test.ts` | 50 | 41 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/state/gameReducer.shopHints3d.legacy.test.ts` | 3 | 3 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/state/gameReducer.shopPractice.flagOff.test.ts` | 5 | 4 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/state/gameReducer.shopProgress.flagOff.test.ts` | 7 | 4 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/state/gameReducer.shopResearchPoints3c.legacy.test.ts` | 4 | 4 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/state/gameReducer.shopService.flagOff.test.ts` | 10 | 5 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/state/gameReducer.techniques.aussie.test.ts` | 11 | 2 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.techniques.privacy.test.ts` | 7 | 4 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.techniques.test.ts` | 22 | 1 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.test.ts` | 71 | 6 | 書き換え要（shop の契約で再検証） |
| `src/state/gameReducer.undoStock.test.ts` | 7 | 7 | 書き換え要（shop の契約で再検証） |
| `src/state/heldJournalDiscard.test.ts` | 33 | 1 | 書き換え要（shop の契約で再検証） |
| `src/state/homeDiscoveryRoute.test.ts` | 6 | 5 | 削除候補（§2・§3 の撤去対象を検証） |
| `src/state/pendingRound.journal.test.ts` | 27 | 0 | 付け替え（そのまま通る） |
| `src/state/pendingRound.matrix.test.ts` | 26 | 1 | 書き換え要（shop の契約で再検証） |
| `src/state/pendingRound.test.ts` | 28 | 1 | 書き換え要（shop の契約で再検証） |
| `src/state/persistence.compat.progress.test.ts` | 13 | 2 | 書き換え要（shop の契約で再検証） |
| `src/state/pinsa.onBuild.test.ts` | 5 | 4 | 書き換え要（shop の契約で再検証） |
| `src/state/pinsa.production.test.ts` | 9 | 5 | 書き換え要（shop の契約で再検証） |
| `src/state/pizzaSelect.promptCountGuard.test.ts` | 4 | 1 | 書き換え要（shop の契約で再検証） |
| `src/state/pizzaSelect.test.ts` | 16 | 0 | 付け替え（そのまま通る） |
| `src/state/recipeChapters.test.ts` | 10 | 4 | 書き換え要（shop の契約で再検証） |
| `src/state/recipeDiscoveryState.test.ts` | 9 | 1 | 書き換え要（shop の契約で再検証） |
| `src/state/resultNearMiss.test.ts` | 40 | 15 | 書き換え要（shop の契約で再検証） |
| `src/state/roundKind.test.ts` | 6 | 1 | 書き換え要（shop の契約で再検証） |
| `src/state/starterStock.test.ts` | 37 | 1 | 書き換え要（shop の契約で再検証） |
| `src/state/useDinnerRuntime.test.tsx` | 7 | 3 | 書き換え要（shop の契約で再検証） |
| `src/state/w1Activation.test.tsx` | 135 | 7 | 書き換え要（shop の契約で再検証） |
| `src/logic/researchAttempt.replayAudit.test.ts` | — | — | 未実測（研究シミュレーション。1 本 9〜16 分） |
| `src/logic/researchAttempt.sim.mainOne.test.ts` | — | — | 未実測（研究シミュレーション。1 本 9〜16 分） |
| `src/logic/researchAttempt.sim.sweepFull.test.ts` | — | — | 未実測（研究シミュレーション。1 本 9〜16 分） |
| `src/logic/researchAttempt.sim.sweepOne.test.ts` | — | — | 未実測（研究シミュレーション。1 本 9〜16 分） |
| `src/logic/researchAttempt.sim.test.ts` | — | — | 未実測（研究シミュレーション。1 本 9〜16 分） |

</details>

### 4-4. e2e の一覧（初回仕分け）

直接 legacy を指定している spec のうち、shop の対照も持つもの（legacy のケースだけ削除し、ファイルは残す）：
`e2e/order-board.spec.ts`、`e2e/shop-catalog-3a.spec.ts`、`e2e/shop-hints-3d.spec.ts`、`e2e/shop-practice-2b.spec.ts`、`e2e/shop-research-points-3c.spec.ts`、`e2e/shop-service-orders-2a.spec.ts`、`e2e/shop-stage-3b.spec.ts`、`e2e/discovery-hint-sheet.spec.ts`、`e2e/layout-contract.spec.ts`

legacy 専用の画面・処理を検証している spec（2-x・3-x の撤去と一緒に削除候補）：
- 旧生地 UI（2-7）：`e2e/square-dough-b.spec.ts`、`square-dough-corners.spec.ts`、`square-dough-diag.spec.ts`、`square-dough-touch.spec.ts`、`square-dough-visual.spec.ts`、`dough-size-status-474.spec.ts`（いずれも起動ヘルパー経由。Dough 2.0 で同等の検証があるかを撤去 PR で照合）
- Pitz のヒント購入・Hint 5.0（3-3）：`e2e/discovery-hint5-ladder.spec.ts`、`hint5-preview.spec.ts`、`discovery-dex-hint.spec.ts`、`discovery-hint-facts-save.spec.ts`（後者は購入済みヒントの保存互換を含むので、保存部分は §7-A に移す）
- 発見数ラダー・★ゲート（3-1・3-2）：`e2e/progression2-discovery-ladder.spec.ts`、`batch6-pr3-star-notice.spec.ts`、`batch6-pr3-hv.spec.ts`、`dev-state-star-presets.spec.ts`、`shop-locked-422.spec.ts`
- 旧 HOME 導線（2-1）：`e2e/progression2-p3-3-onboarding.spec.ts`、`home-research-entry-parity.spec.ts`

上記以外（コンテンツ列車 `b11`〜`b23b`・`t24`・`t25*`・`expansion*`・`new-sauces-*`・`late4` 等、調理・焼成・カット・結果画面・Lunch Rush・Dinner・セーブ系）は、**検証内容がモデル非依存で入口だけ legacy** の見込みが高い。4-1c の起動ヘルパー置換後に shop で実行し、通らないものだけ個別に仕分ける（→ §6 K10）。

<details><summary>e2e：直接 legacy を指定する spec（114 本）</summary>

- `e2e/b11-s1.spec.ts`
- `e2e/b12.spec.ts`
- `e2e/b15.spec.ts`
- `e2e/b16.spec.ts`
- `e2e/b17.spec.ts`
- `e2e/b18-hv-preview.spec.ts`
- `e2e/b18.spec.ts`
- `e2e/b19.spec.ts`
- `e2e/b20a.spec.ts`
- `e2e/b21.spec.ts`
- `e2e/b22.spec.ts`
- `e2e/b23.spec.ts`
- `e2e/b23b.spec.ts`
- `e2e/batch12-supreme-norma.spec.ts`
- `e2e/batch13-potato-mayo.spec.ts`
- `e2e/batch14-moussaka.spec.ts`
- `e2e/batch6-pr3-hv.spec.ts`
- `e2e/batch6-pr3-star-notice.spec.ts`
- `e2e/canvas-mozzarella-optin-486.spec.ts`
- `e2e/changelog.spec.ts`
- `e2e/cheese-pool-s2b-capture.spec.ts`
- `e2e/cheese-pool-s2b-perf.spec.ts`
- `e2e/cheese-pool-s2b2-cut.spec.ts`
- `e2e/cheese-pool-s2b2-video.spec.ts`
- `e2e/completion-gate-partial-quantity.spec.ts`
- `e2e/contract-2-1-final.spec.ts`
- `e2e/cooking-prep.spec.ts`
- `e2e/cooking-sear-hv.spec.ts`
- `e2e/dev-state-star-presets.spec.ts`
- `e2e/dex-silhouette-422.spec.ts`
- `e2e/dinner-mission.spec.ts`
- `e2e/dinner-settlement-dm4-3.spec.ts`
- `e2e/discovery-dex-aggregated.spec.ts`
- `e2e/discovery-dex-hint.spec.ts`
- `e2e/discovery-hint-facts-save.spec.ts`
- `e2e/discovery-hint-sheet.spec.ts`
- `e2e/discovery-hint5-ladder.spec.ts`
- `e2e/discovery-inspector-scroll.spec.ts`
- `e2e/discovery-near-miss-result.spec.ts`
- `e2e/discovery-recipe-discovery-s0.spec.ts`
- `e2e/discovery-research-choice.spec.ts`
- `e2e/discovery-research-dex.spec.ts`
- `e2e/discovery-research-result.spec.ts`
- `e2e/discovery-research-rows.spec.ts`
- `e2e/discovery-research-target.spec.ts`
- `e2e/discovery-result-dex-link-457.spec.ts`
- `e2e/discovery3-ip1-open-pool-nav.spec.ts`
- `e2e/discovery3-no27-pesto-pollo.spec.ts`
- `e2e/discovery3-notebook-n1.spec.ts`
- `e2e/discovery3-oracle-neutralization.spec.ts`
- `e2e/discovery3-pool2-production.spec.ts`
- `e2e/dough-kind-chips-p2.spec.ts`
- `e2e/dynamic-cooking-steps.spec.ts`
- `e2e/expansion-batch10-pr1.spec.ts`
- `e2e/expansion-batch7a.spec.ts`
- `e2e/expansion-batch8a.spec.ts`
- `e2e/expansion-batch8b.spec.ts`
- `e2e/expansion1-pesto-gamberi.spec.ts`
- `e2e/expansion2-wave2.spec.ts`
- `e2e/expansion3-pesto-trapanese.spec.ts`
- `e2e/failed-hint-676.spec.ts`
- `e2e/free-cooking-phase3-2.spec.ts`
- `e2e/held-journal-discard.spec.ts`
- `e2e/herb-glyphs-417.spec.ts`
- `e2e/hint5-preview.spec.ts`
- `e2e/home-research-entry-parity.spec.ts`
- `e2e/ingredient-icons-417-phase1-2.spec.ts`
- `e2e/ingredient-shelf-inventory.spec.ts`
- `e2e/ingredient-shelf-shop.spec.ts`
- `e2e/issue-733-icons.spec.ts`
- `e2e/issue-758-shiso.spec.ts`
- `e2e/late4.spec.ts`
- `e2e/layout-contract.spec.ts`
- `e2e/lunch-rush-material-shortage.spec.ts`
- `e2e/lunch-rush-r8-restore.spec.ts`
- `e2e/lunch-rush-result-ranking-phase4.spec.ts`
- `e2e/making-ui-1screen.spec.ts`
- `e2e/new-bbq.spec.ts`
- `e2e/new-sauces-a.spec.ts`
- `e2e/new-sauces-b1.spec.ts`
- `e2e/new-sauces-u1.spec.ts`
- `e2e/new-sauces-u2.spec.ts`
- `e2e/new-sauces-u3.spec.ts`
- `e2e/order-board.spec.ts`
- `e2e/original-result-duplicate-notice.spec.ts`
- `e2e/pan-switch-f4b.spec.ts`
- `e2e/pilot-e-ingredient-icons.spec.ts`
- `e2e/pizza-cutting-phase4b.spec.ts`
- `e2e/progression2-discovery-ladder.spec.ts`
- `e2e/progression2-p3-3-onboarding.spec.ts`
- `e2e/r8-hv.spec.ts`
- `e2e/r8-pending-round.spec.ts`
- `e2e/research-failed-trial.spec.ts`
- `e2e/research-stable-identity.spec.ts`
- `e2e/research-stock-blocked-378.spec.ts`
- `e2e/research-ux-phase1.spec.ts`
- `e2e/save-dinner-records-dm4-2.spec.ts`
- `e2e/save-forward-compat-3-4b.spec.ts`
- `e2e/save-protection-pr2.spec.ts`
- `e2e/shop-buttons-sticky-tabs-455.spec.ts`
- `e2e/shop-catalog-3a.spec.ts`
- `e2e/shop-hints-3d.spec.ts`
- `e2e/shop-locked-422.spec.ts`
- `e2e/shop-practice-2b.spec.ts`
- `e2e/shop-research-points-3c.spec.ts`
- `e2e/shop-service-orders-2a.spec.ts`
- `e2e/shop-stage-3b.spec.ts`
- `e2e/stage-size-stability.spec.ts`
- `e2e/t24.spec.ts`
- `e2e/t25.spec.ts`
- `e2e/t25i7-yogurt-gestures.spec.ts`
- `e2e/t25i7.spec.ts`
- `e2e/tq-1d-no-sauce.spec.ts`
- `e2e/viewport-1screen.spec.ts`

</details>

<details><summary>e2e：起動ヘルパー経由で legacy になる spec（36 本）</summary>

- `e2e/bake-free-just-520.spec.ts`
- `e2e/bake-one-way.spec.ts`
- `e2e/cooking-sear-pill-position.spec.ts`
- `e2e/cooking-sear.spec.ts`
- `e2e/cooking-tray-family-expanded.spec.ts`
- `e2e/cooking-tray-family-row-stable.spec.ts`
- `e2e/cut-home-leave-confirm.spec.ts`
- `e2e/cut-skip-failed-bake.spec.ts`
- `e2e/cut-topping-reach-s3.spec.ts`
- `e2e/dough-size-status-474.spec.ts`
- `e2e/expansion-grandma.spec.ts`
- `e2e/family-layout-contract.spec.ts`
- `e2e/finished-pizza-visual-2.0.spec.ts`
- `e2e/free-finish-e3b.spec.ts`
- `e2e/gestures-helper.spec.ts`
- `e2e/pinsa-oval-dough.spec.ts`
- `e2e/result-1screen-2.0.spec.ts`
- `e2e/result-detail-bar-overlap-423.spec.ts`
- `e2e/result-scale-514.spec.ts`
- `e2e/sauce-edge-475.spec.ts`
- `e2e/sauce-gauge-489.spec.ts`
- `e2e/sauce-layers-b2.spec.ts`
- `e2e/sauce-oil-over-519.spec.ts`
- `e2e/sauce-staging-defer.spec.ts`
- `e2e/square-dough-b.spec.ts`
- `e2e/square-dough-corners.spec.ts`
- `e2e/square-dough-diag.spec.ts`
- `e2e/square-dough-touch.spec.ts`
- `e2e/square-dough-visual.spec.ts`
- `e2e/square-pizza-bake-d2b1.spec.ts`
- `e2e/square-pizza-cooking-d2a2.spec.ts`
- `e2e/square-pizza-dough-side-d2b2.spec.ts`
- `e2e/timing-transparency.spec.ts`
- `e2e/topping-size-final-compare.spec.ts`
- `e2e/topping-size-s2b1-compare.spec.ts`
- `e2e/undo-placement-449.spec.ts`

</details>

## 5. カテゴリ⑤ legacy 前提の文言・ドキュメント

### 5-1. `shopCopy(legacy, shop)` の畳み込み（51 か所、1-2f と同じ PR）

`shopCopy(a, b)` を `b` に置き換えると、`a`（legacy の文言）がコードから消える。表示は変わらない。

| ファイル | 件数 | 主な legacy 文言（消えるもの） |
|---|---|---|
| `src/components/ResultPanel.tsx` | 12（＋`SHOP_COPY_ACTIVE` 1：`:325`「別のピザを作る」） | 「NEW PIZZA!」「を発見しました！」「初回発見ボーナス」「（発見済み）」「…作ると「発見」＆Pitzがもらえるよ。」（`:500–503`） |
| `src/screens/HomeScreen.tsx` | 7 | 「レシピ発見」「まず1枚ピザを発見しよう」「発見で解放」「発見数」 |
| `src/screens/DinnerMissionScreen.tsx` | 7 | 「レシピ発見の進み具合」「種類」「コンプリート」「発見すると解放！」 |
| `src/components/DexOverlay.tsx` | 5 | 図鑑の発見表記 |
| `src/screens/PizzaSelectScreen.tsx` | 5（＋`SHOP_COPY_ACTIVE` 1：`:209`） | 「作るピザを選ぼう！」「レシピ発見へ」 |
| `src/components/HintSheet.tsx` | 2 | 「まだ発見できるピザがあるよ！」「レシピ発見を試してみよう」 |
| `src/components/anonymousLockHints.ts` | 2 | 発見表記 |
| `src/state/homeBubble.ts` | 2 | 発見表記 |
| `src/state/roundNoticeCopy.ts` | 2 | 発見表記 |
| `src/screens/GameScreen.tsx` | 2 | 「レシピ発見の試作」 |
| `src/components/ShopOverlay.tsx` | 1 | 「レシピ発見で使ってみよう」 |
| `src/components/trialNotebookCopy.ts` | 1 | 発見表記 |

デグレ確認：文言を固定している shop 側テスト（`shopModelUi.phase*.test.tsx`、`DexOverlay.p7.test.tsx`、Result 系）が無修正で通ること。§7-F。

### 5-2. legacy の枝と一緒に消える文言

§2 の各項目の削除で消える（個別の作業は不要）：`ShopOverlay.tsx:259,266–268,273`（「あと○つ発見で…」「⭐あと○個で…」「新しいピザを発見すると…」）、`HomeScreen.tsx` 旧 CTA（「🍕 ピザを作る」）、`DexOverlay.tsx` の `chapter.titleJa`（「第○章」）、`GameScreen.tsx:286` の旧生地文「四隅まで伸ばして、厚みをそろえよう」と `DOUGH_SIZE_STATUS_TEXT`、`HintSheet.tsx` の `SELECTABLE_COPY` / `HINT5_COPY`（「以前のヒント」「これまでにわかったこと」を含む。→ §6 K7）。

### 5-3. shop でも表示されうる legacy 前提の文言（`shopCopy` を通っていないもの）

**要確認**（→ §6 K12）。撤去ではなく文言変更になり、表示が変わるので HV 対象。

| 箇所 | 文言 | 気になる点 |
|---|---|---|
| `src/components/HintSheet.tsx:87–88,92` | 「ホームのお店で、新しい材料をチェックしてみよう。」「ホームのお店で、持っている材料を補充しよう。」 | shop の HOME では「市場」表記 |
| `src/components/HintSheet.tsx:102–103` | 「ピザ図鑑コンプリート！」「ぜんぶのピザを見つけたよ。」 | shop の「メニュー完成」表記と不一致 |
| `src/logic/discovery/hintSteps.ts:48` | 「今の材料で、まだ見つけていないピザが作れそう！」 | 発見表記 |
| `src/state/roundNoticeCopy.ts:158` | 「破棄すると、そのピザの登録（発見・ベスト・Pitz）は行われません。」 | 評判・研究ポイントに触れていない |
| `src/logic/resultBreakdownSections.ts:230` | 既定ラベル「初回発見ボーナス」 | 呼び出し側は shop の文言を渡しているので、既定値の扱いだけ |
| `src/state/pizzaSelect.ts:106–107,135`、`recipeChapters.ts` の章名 | 「第1章」「第2章」 | 2-12 の削除対象に含まれるものと、shop の段階名で上書きされるものの区別 |

### 5-4. コード内コメント

`legacy:` / `Legacy:` / 「legacy では」で始まる注記は、1-2・3-x の畳み込みと同じ PR で整理する（動作に影響しない）。`grep -rn -i "legacy" src --include=*.ts --include=*.tsx` で 60 余りのファイルが出るが、**進行モデルと無関係な "legacy" が多数ある**ので機械的に消さないこと：
- 対象外の例：`src/logic/panProfile/legacyAdapter.ts`・`runtimeCompatibility.ts`（パンの旧プロファイル）、`src/logic/scoringV2/toLegacyScoreBreakdown.ts`（Scoring 2.0 の旧形式出力）、`src/logic/discovery/hintFactMigration.ts`（旧ヒント記録の読み替え。shop が使う）、`src/state/persistence.ts`（旧セーブ形式の互換）、`src/shared/*`、`src/logic/cheesePool.ts`。

### 5-5. ドキュメント

| # | 対象 | 対応 |
|---|---|---|
| 5-5a | `docs/PROJECT_HANDOFF.md` | Phase 5 完了時に addendum を追加（撤去範囲、`?progression=legacy` の終了、ロールバック手段の変化 → §6 K11）。過去の addendum は書き換えない |
| 5-5b | `docs/design/TETO_SHOP-GROWTH_PHASE4_SWITCH_DESIGN_2026-11-28.md` §0-1・§2・§6 | 「Phase 5 まで維持」「定数を戻すロールバック」が終了したことを冒頭に追記（本文は記録として残す） |
| 5-5c | `docs/design/TETO_SHOP-GROWTH_R4_DISCOVERY-DEPENDENCY_READTHROUGH_2026-11-26.md`（「legacy 限定」の行） | 撤去済み／残置（K9 の決定）を追記 |
| 5-5d | `docs/design/TETO_SHOP-GROWTH-RESTRUCTURE_PHASE0-1_DESIGN_2026-11-25.md` §6 Q11 | 「一覧表の Owner 承認」の記録先として本書と撤去 PR を追記 |
| 5-5e | `docs/reports/TETO_DOUGH-SHAPING-2.0_IMPL-S1S2_Result.md`「legacy の扱いと Phase 5」 | 2-7 の実施結果を追記 |
| 5-5f | `tools/train-kit/README.md`、`tools/train-kit/templates/e2e.spec.ts.tmpl` | テンプレートは `page.goto("/")`（＝現在は shop）で起動しつつ、図鑑の数を全レシピ数（`CATALOG_COUNTS.recipes`）で照合するなど legacy 前提。既存の生成済み spec（`e2e/b23.spec.ts`・`t25.spec.ts` 等）は Phase 4 の有効化コミット `e9e4e8f` で legacy 指定に書き換えられている。→ §6 K10 |
| 5-5g | `CLAUDE.md`、`AGENTS.md`、`README.md`、`docs/decisions/TETO_HUMAN-VERIFICATION-POLICY.md` | legacy／進行モデル切替の記述なし（確認済み）。変更不要 |
| 5-5h | `src/data/changelog.ts`（プレイヤー向け更新情報。「レシピ発見アップデート」など） | 過去の告知なので書き換えない。Phase 5 は表示上の変更がない想定なので新しい告知も不要（表示が変わる K12 を実施する場合は別途判断） |
| 5-5i | `docs/reports/**` の過去の Result Report | 書き換えない（当時の記録） |

## 6. 要確認（推測で確定させない項目）

| # | 論点 | 理由 | 選択肢（判断材料） |
|---|---|---|---|
| K1 | shop の準備条件が満たされないときの扱い | 現在は `canEnableShopProgression()` が偽なら legacy に退避し（`progressionModelFlag.ts:55`）、`SHOP_PROGRESSION` も表が未完なら `LEGACY_PROGRESSION` を返す（`progressionModel.ts:134–136`）。`activeShopCatalog()` には `MENU_CATALOG` が空のときの暫定カタログ（`shopProgression.ts:79–92`）、`shopReputationStatus` には `null` 経路がある。legacy を消すと退避先がなくなる | (a) 実行時の退避をやめ、`reputationTable.gate.test.ts` などの CI ゲートで「表と採用カタログが完備」を保証する（暫定カタログと `null` 経路も削除）、(b) 退避経路だけ残す。いずれも本番の現行データでは条件は常に真 |
| K2 | Preview／DEV の選択キー `teto-pizza-preview-progression-model`・`teto.dev.progressionModel` | 1-1b・1-1d で読まなくなる。利用者の `localStorage` に残る（セーブとは別キー） | (a) 放置（読まれないだけ）、(b) 起動時に削除。**本番セーブキー `teto-pizza-save-v1` には触れない** |
| K3 | `activeProgressionModel()` という間接参照を残すか | port（`ProgressionModel` インターフェース）は 1 実装になる | (a) インターフェースと関数を残し `SHOP_PROGRESSION` を返すだけにする（差分最小）、(b) 呼び出し元を直接参照へ置換（差分大、`gameReducer.ts` は HOT ファイル） |
| K4 | **legacy 起点の R8 ジャーナルの精算** | 既存セーブに「v1（起点モードなし）」または「v2 で `originMode: "legacy"`」の未完ラウンドが残っていると、現在は legacy の規則で精算する（`pendingRoundSettle.ts:44`、`startup.ts:37–40`）。切替（2026-11-28）前に焼いて終える前に閉じたプレイヤー、切替後に `?progression=legacy` で遊んだプレイヤーに残りうる | (a) shop の規則で精算する（その 1 ラウンドの報酬が変わる：例えば Pizza Select の legacy ラウンドが練習扱いで無報酬になる）、(b) 既存の保留扱い（`held`）にして既存の「破棄」導線（`App.heldJournalDiscard`）に乗せる、(c) legacy の精算に必要な最小限だけ残す。Phase 4 設計 §2 の「元のモードのルールで精算する」決定との整合を Owner が判断 |
| K5 | `legacyRecipeChapter` の扱い | shop も採用外レシピの章（`progressionModel.ts:118` の `?? legacyRecipeChapter`）と暫定カタログ（`shopProgression.ts:66–70`）で使う。`recipeChapter(recipe, ladder)` はカタログ検査（`catalogComposition.test.ts`、train-kit）でも使われる | (a) 名前を変えて残す（例：価格帯に基づく章）、(b) 採用外レシピの章を不要にして削除（K1 で暫定カタログを消す場合） |
| K6 | 生地の文 `DOUGH_HINT` / `DOUGH_HINT_EXPLICIT` | ゲーム状態（`state.hint`）に入る legacy の文で、shop は表示時に `dough2HintText` で差し替えている（`GameScreen.tsx:279–284,1338`）。発生源を差し替えると R8 ジャーナル・保存との関係を確認する必要がある | (a) 発生源を shop の文に変える、(b) 表示時差し替えのまま残す |
| K7 | Pitz ヒントの処理と旧ヒントの表示 | 購入（3-3）は shop で到達不能。一方、旧購入記録は shop のヒント盤が `legacyHintMapping`・`parseHintFactId` で読む。HintSheet の「以前のヒント」「これまでにわかったこと」アーカイブは shop では描かれていない見込み（`shopBody` 時は Selectable/Hint 5.0 の枝に入らない）が、実機で未確認 | 撤去 PR で、購入済みヒントを持つ旧セーブを shop で開き、ヒント盤・図鑑に旧ヒントがどう出るかを確認してから、純関数モジュール単位の残置／削除を決める |
| K8 | 開発・HV 用ツールの legacy 前提部分 | `src/dev/discoveryProgressionModel.ts`・`DiscoveryProgressionInspector.tsx`、`src/devtools/stateModel.ts`・`starStates.ts`・`presets.ts`・`StateEditor.tsx`、`src/preview/hvSeeds.ts`・`b18HvSeeds.ts`、`src/logic/economySimulation.ts`・`testSupport/*EconomySim.ts` が発見数・★ゲート・`resolveShopEntitlement` を前提にしている。本番バンドル外 | 削除するか、shop 版に作り直すか（HV seed は今後の HV で使うかどうか） |
| K9 | データ項目 `ladderCredit`・`starGates`・`LATE_ENTITLEMENT_FLOORS` と `DISCOVERY_LADDER` | R4 読み替え表で「価格順・legacy 回帰・Phase 5 撤去判断のため残す」。shop の入荷順は `DISCOVERY_LADDER` の順を使う（`shopProgression.ts:211–216,224–240`）。`ladderCredit` は train-kit の入力・Owner 判断項目（`tools/train-kit/README.md:13,66,73`）で、#780 のコンテンツ列車に影響 | (a) データは残し、legacy の読み手だけ消す、(b) `ladderCredit`・`starGates` をデータ・train-kit から外す（列車の手順変更を伴う） |
| K10 | e2e の起動ヘルパーと train-kit の E2E テンプレート | 150 本の e2e が legacy 起動。テンプレート（5-5f）は shop 既定で起動しつつ legacy 前提の照合を持つので、**次のコンテンツ列車の生成 E2E が shop で失敗する可能性がある**（未検証） | 起動ヘルパー置換を Phase 5 の最初の PR にするか、列車側で先に直すか。生成 E2E を shop で 1 本試走して確かめる |
| K11 | ロールバック手段の消滅 | Phase 4 のロールバックは「既定定数を legacy に戻す revert」（Phase 4 設計 §6）。Phase 5 後はこの手段がなく、戻すには撤去 PR 自体の revert が要る | Owner の受け入れ確認。撤去前の最後のコミット（例：撤去 PR の親）を記録しておくか |
| K12 | shop でも出る legacy 前提の文言（5-3） | 撤去ではなく文言の変更になり、表示が変わる（HV 対象） | Phase 5 に含めるか、別 Issue にするか |
| K13 | legacy だけが書いていたセーブ項目 | `starterGrantClaimedRecipeIds`（EP4 退役済み、`persistence.ts:180`）、`discoveryHintPurchases`（Hint 2.0 のレベル台帳、shop は読むだけ）。書き手が消える | **不変事項に従い、保存キー・スキーマ・項目は変えない**（読み込み・保持のみ続ける）ことを推奨。消去や移行を行わないことの確認 |
| K14 | **採用 60 品に入っていないレシピの扱い** | 4-3 の実測で、採用外のレシピ（コンテンツ列車で追加した late カタログ等）は shop では開発（発見）できず `ORIGINAL` になることが確認された。これらのレシピの発見経路・テストは現在 legacy でだけ動いている。legacy を撤去すると、採用外レシピのデータ・テストの役割がなくなる。#780 のコンテンツ列車（新レシピの追加手順）も採用カタログとの関係が前提になる | (a) 採用外レシピのデータを残し、テストは「shop では開発できない（`ORIGINAL`）」ことの検証に書き換える、(b) 採用カタログを拡張する、(c) 採用外レシピのテストを削除。train-kit の手順（K10）と合わせて Owner 判断 |

## 7. 共通のデグレ確認

撤去 PR ごとに、該当する項目を実施する。**§7-A はすべての撤去 PR で必須。**

### 7-A（必須）既存セーブ `teto-pizza-save-v1` の読込

撤去前のビルド（`main`）で作った、または既存テストの fixture から作ったセーブを、撤去後のビルドで読み込み、次を確認する。

| ケース | セーブの内容 | 期待 |
|---|---|---|
| A1 | 切替前の legacy セーブ（`shopProgress` なし、発見・★・Pitz・在庫・入荷済み材料あり） | 起動できる。評判 0 から。図鑑の発見記録、Pitz 残高、在庫、入荷済み材料（`unlockedForShopIngredientIds`）、所持材料が減らない。リセットされない |
| A2 | 切替後の shop セーブ（`shopProgress`・注文ボードあり） | 評判・研究ポイント・判明待ち・支払済み・注文ボードがそのまま |
| A3 | 購入済みヒントを持つセーブ（`discoveryHintPurchases`・`discoveryHintFacts`） | 記録が保持され、shop のヒント盤で判明済みとして扱われる（K7） |
| A4 | 特別注文の記録（`clears: 1, firstClearRewarded: false` の未払い記録、支払済み記録、破損記録） | 未払いは次の成功で初回額、支払済みは再挑戦額。破損はブロック。Phase 4 設計 §4 の受入例と同じ |
| A5 | R8 ジャーナル（v1・v2 legacy・v2 shop、pending・settled、held） | K4 の決定どおりに精算または保留される。二重精算しない。保存テキストを書き換えない（held） |
| A6 | 旧形式・未知形式・旧食材庫キー | `persistence.compat*.test.ts`、`persistence.legacyPantry.test.ts`、`save-forward-compat-3-4b.spec.ts` が通る |
| A7 | 保存キー | 書き込み先が `teto-pizza-save-v1`（Preview は `teto-pizza-preview-save-v1`）のまま。新しいキーを作らない |

方法：`src/state/persistence.*.test.ts`・`pendingRound*.test.ts`・`App.saveProtectionUi.test.tsx` などの既存テスト、e2e `save-protection-pr2.spec.ts`・`r8-pending-round.spec.ts`・`held-journal-discard.spec.ts`・`save-dinner-records-dm4-2.spec.ts`、加えて**本番ビルドを配信して旧セーブを置いた別プロファイルで起動**（Phase 4 設計 §5 の本番ビルド入口）。

### 7-B 本番ビルドの起動

`e2e-production/progression-startup.spec.ts`（4-1d で書き換え後）：無指定・`?progression=legacy`・`?progression=shop`・未知値で shop の HOME。Preview/DEV キーを読み書きしない。

### 7-C 注文の一巡

HOME →「注文を受ける」→ 注文ボード → 調理 → 提供 → 結果で Pitz・評判・段階係数・条件ボーナス → 再起動で保持。練習（Pizza Select・もう一度つくる）は無報酬。

### 7-D メニュー開発

Free Cooking で採用品に一致 → メニュー入り＋ボーナス（+50 Pitz・評判 +3）・研究ポイント。段階が未開放なら判明待ち、HOME 到達で精算。採用外・失敗の扱い。

### 7-E 特別注文（Dinner）・Lunch Rush

特別注文のロック、メニュー・在庫ガード、初回精算と判明の別精算、再挑戦、時間切れ。Lunch Rush の候補と報酬（評判なし）。

### 7-F 画面（HV）

UI に差分が出る PR（§2・5-3）は Human Verification Policy に従う：390×844 の動画（リポジトリにはコミットしない）と、前後スクリーンショット（`docs/reports/screenshots/<task-name>/`）。対象画面：HOME、図鑑、市場、ヒントシート、結果、Pizza Select、特別注文、生地工程。

### 7-G テストスイート全体

`npm run typecheck`、`npm run lint`、`npm run build`、Vitest 全体（3 シャード）、Chromium e2e、WebKit 390×844 / 360×800、Layout Contract Gate。**テストの削除・スキップ・緩和で通さない**（Epic #901 ガード）。④で削除するテストは Q11 の一覧表で Owner 承認済みのものだけ。

## 8. 撤去 PR の分け方（案）

依存の順。`gameReducer.ts` は HOT ファイルなので Epic #901 で claim とマージ順を管理する。

1. **テスト基盤の付け替え**（アプリのコードは無変更）：e2e 起動ヘルパー（4-1c）と train-kit テンプレート（K10）を shop にし、4-3「そのまま通る」9 ファイルの legacy 固定を外す。4-3「書き換え要」121 ファイルは Q11 の一覧表で Owner 承認を取りながら複数 PR に分ける（K14 の決定が前提）。
2. **切替の仕組みの撤去**（§1、4-2、4-1）：K1・K2・K3・K4 の決定が前提。
3. **legacy 専用の状態・ロジックの撤去**（§3）と対応テスト（4-3 の削除・書き換え）：K5・K7・K8・K9 の決定が前提。
4. **legacy 専用の画面・文言の撤去**（§2、5-1、5-2）：UI 差分なしを前後スクリーンショットで確認。2-7（旧生地 UI）は K6 と合わせて別 PR でもよい。
5. **ドキュメント**（5-5）と、実施する場合は K12 の文言変更（HV 対象）。
