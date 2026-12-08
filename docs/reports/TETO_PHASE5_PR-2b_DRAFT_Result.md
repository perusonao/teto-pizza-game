# Phase 5 PR-2b（LEGACY 畳み込み）— 下書きの記録

- 状態：**Draft・マージしない**。本体コード（`src/` の production）だけの下書き。テスト側は **Q11 バッチ完了待ちで未追随**。
- 正本：`docs/design/TETO_SHOP-GROWTH_PHASE5_LEGACY-REMOVAL-LIST_2026-12-03.md` §1・§8 の PR-2、Epic #901 の Owner 決定（K1〜K4：コメント 7440645441、K5〜K9・K14：7459187420 ほか）、Q11 リスト（7456344661・7456344846、承認 7459172723）。
- 基準：`main` の `5500a63`（2026-12-06、PR-1 #1010・PR-2a #1029・Q11 第1弾 #1048・第2弾 V5 #1054 が入った状態）。

## 1. PR-2b で畳み込む／削除する本体コードの対象一覧

PR-2a 本文の定義：「`LEGACY_PROGRESSION` の削除、id 判定・`SHOP_MODEL_ACTIVE` の畳み込み、4-2 の削除、`progressionParam.ts`／`progressionModelFor` の削除」。撤去リスト §1（1-1a〜1-3）に対応。K3=(a) により `ProgressionModel` インターフェースと `activeProgressionModel()` は残す。

| リスト | 対象 | この下書きでの扱い |
|---|---|---|
| 1-1a | `progressionModelId.ts`（型 `ProgressionModelId`） | 削除。ジャーナルの `originMode` は `pendingRound.ts` の `JournalOriginMode = "legacy" \| "shop"`（**読み込み用に legacy を残す**）に置換 |
| 1-1b | `progressionModelFlag.ts`（`PROGRESSION_MODEL_ID`・`progressionModelId()`・`resolveProgressionModelId`） | 削除 |
| 1-1c | `progressionParam.ts`（`parseProgressionParam`） | 削除（Preview/DEV の `?progression=legacy` も無効になる） |
| 1-2a | `LEGACY_PROGRESSION` | 削除（`materialEntitlement` の `creditedDiscoveredCount` 等の import も外れた） |
| 1-2b | `progressionModelFor(id)` | 削除。`activeProgressionModel()` は `SHOP_PROGRESSION` を返すだけ（K3=(a)） |
| 1-2c | `ProgressionModel.id` と `.id === "shop"/"legacy"` の判定 | `id` を外し、`gameReducer.ts`（9 か所）・`roundCommit.ts`（2）・`dinnerView.ts`・`dinnerProgression.ts`・`shopHintState.ts`・`recipeChapters.ts`・`discoveryHint.ts`・`DexOverlay.tsx` を shop 側に畳み込み |
| 1-2d | `SHOP_MODEL_ACTIVE`（`shopStatus.ts`） | 削除。`App.tsx`・`GameScreen.tsx`・`menuDevTargetView.ts` を畳み込み。`shopReputationStatus()` は `null` を返さなくなった（2-3 の入口） |
| 1-2e | `dough2Flag.ts`（`DOUGH2_ACTIVE`） | 削除。`App.tsx`・`GameScreen.tsx`・`PizzaStage.tsx` を畳み込み。**偽側でしか描かれなかった `SquareDoughSteps/Gauge/Next` の描画箇所と `SQUARE_DOUGH_OPERATION_TEXT`・`DOUGH_SIZE_STATUS_TEXT` の参照を外した**（コンポーネント本体・データ・`PizzaStage` の放射ストレッチ分岐は 2-7 で後続） |
| 1-2f | `shopCopy.ts`（`shopCopy`・`SHOP_COPY_ACTIVE`） | 削除。54 か所を shop 側の文言に置換（ResultPanel 15、DinnerMissionScreen 9、HomeScreen 7、DexOverlay 6、PizzaSelectScreen 5 ほか）。表示は変わらない |
| 1-2g | `finalizeRound.ts` の `mode` 引数／`resolveMenuDevelopmentPizza` | `mode` を外し、常に採用 60 品（`SHOP_DEVELOPMENT_SOURCES`）で照合 |
| 1-3a/b | `pendingRound.ts`・`pendingRoundSettle.ts`・`startup.ts` | 書き込みは `originMode: "shop"` 固定。読み込みは残し、legacy 起点の pending は**ページのモデルに関係なく** `held: "unresolvable"`（K4=(b)）。`progressionModelFor(originMode ?? "legacy")` は `activeProgressionModel()` に |
| 付随 | `App.tsx` の legacy 専用オーバーレイ（`!SHOP_MODEL_ACTIVE` の市場・設定・更新情報）、`shopReturnOverlayRef`・`inventoryReturnOverlayRef`、`handleDinnerOpenShop` などの旧経路 | 畳み込みで到達不能になった分を削除 |
| 付随 | `HomeScreen`・`PizzaSelectScreen`・`DexOverlay` の shop 側だけにできる三項 | 畳み込み（`DexOverlay` は `isShop` を外し、旧カード・章の縦積みを削除） |

### この下書きに**含めない**もの（後続 PR の範囲）

- `HomeScreen` の旧 CTA 列・旧ヘッダー・旧フッター（§2-1・2-2）、`onTakeOrder`／`shopStatus` の必須化（2-3）、`ShopOverlay` の legacy 表示（2-4）— §2 の PR（UI 差分なしを前後スクリーンショットで確認）
- 旧生地 UI のコンポーネント本体・`DOUGH_HINT` の発生源（2-7、K6=(a)）
- Pitz ヒント購入・Hint 5.0（3-3、K7）、材料ラダー（3-1）、`legacyRecipeChapter` の改名（K5=(a)）、開発ツール（K8）— §3 の PR（PR-3）
- ドキュメント（5-5）、文言変更（K12）

## 2. 下書きの状態

- 作業ブランチ：`claude/sleepy-carson-krb8u5`
- production コード：`tsc -p tsconfig.app.json` は **テストファイルを除いてエラー 0**。`vite build` 成功。`oxlint` は新規の警告・エラーなし（既存の react 警告のみ）。
- テストファイルは**一切変更していない**（Q11 バッチが書き換え中の可能性があるため）。

## 3. テスト結果（ローカル）

実測（`npx vitest run`、研究シミュレーション 5 本 `src/logic/researchAttempt.*` を除外、ローカル）：

| 指標 | 件数 |
|---|---|
| テスト | 14,175（成功 13,175・失敗 978・skip 20・todo 2） |
| 失敗したファイル | 105 |
| 　うち legacy 固定（`legacyProgression` を読む）の Q11 未了ファイル | 88（V0 12・V1 11・V2 9・V3 3・V4〜V11 と V6 などの残り。区分は §4） |
| 　うち legacy 専用だが区分未割当（`*.legacy.test`・`hint5`・`pitzHint` 系） | 7 |
| 　うち **shop 側のテストが削除した記号を直接参照して落ちるもの（M1 の機械的追従）** | 10 |

M1 の 10 ファイル：`PizzaStage.dough2.test.tsx`（`dough2Flag`）、`shopModelUi.phase2b.test.tsx`・`gameReducer.shopPractice.test.ts`（`shopCopy`）、`shopModelUi.phase3a.test.tsx`・`gameReducer.shopService.test.ts`・`reputationTable.gate.test.ts`（`ProgressionModel.id`）、`shopModelUi.phase3c.test.tsx`・`GameScreen.menuDevShortHeight.test.tsx`（`SHOP_MODEL_ACTIVE`）、`pendingRound.modeSwitch.test.ts`（legacy ページ前提）、`progressionModelFlag.test.ts`（削除したモジュール）。**失敗理由は参照先の削除だけで、shop の振る舞いの退行ではない**（`id`／定数が `undefined` になることの検査）。意図を保つ追従は Q11 の承認範囲でバッチ完了後に行う。

**shop の振る舞いを検査するその他のテスト（約 14,000 件のうち上記を除く全件）は無修正で通った**（`gameReducer.shop*`・`orderBoard`・`dinnerSettlement`・`DexOverlay.p7`・`persistence.*`・`pendingRound.journal` ほか）。

未実施：研究シミュレーション 5 本（K8 で削除決定）、e2e（Chromium／WebKit／Layout Contract Gate）、`npm run build` 全体（`tsc -b` がテストファイルの型エラーで失敗するため。`vite build` 単体は成功）、§7-A のプレビュー確認。

## 4. 残りの前提（どの Q11 バッチの完了待ちか）

PR-2b を Ready にする条件は、`src/test/legacyProgression.ts` を読み込むテストと、`?progression=legacy` を使う e2e が、すべて書き換え・削除で片付くこと（Q11 2/2「書き換えの進め方」）。基準 `5500a63` で `legacyProgression` を読み込む Vitest は 100 ファイル（研究シミュレーション 5 本を含む）。

| Q11 区分 | 内容 | 残り（Vitest） | 状態・依存 |
|---|---|---|---|
| V0 / M1 | 切替の仕組み・legacy 対照の削除、モックの除去 | 12 | **PR-2b 本体に含める**（Q11 方針）。本下書きでは未実施（バッチ完了後） |
| V1 | Pitz ヒント・Hint 5.0 | 11 | K7 決定済み → 削除（§3 の PR と同じ PR でもよい） |
| V2 | ラダー・★ゲート・旧 HOME・開発ツール | 9（＋e2e E2） | K8 決定済み → 削除・一部 §7-A へ移設 |
| V3 | 旧生地 UI | 3（＋e2e E3） | K6 決定済み。Dough 2.0 側の同等検査を照合してから |
| V4 | 旧 HOME から入る App 統合 | 5 | K 非依存。第1弾で一部完了 |
| V5 | 研究・ヒント盤・研究候補 | 6 | 第2弾（#1054）で大半完了。採用外分は K14 |
| V6 | 採用外レシピの発見 | 16 | K14=(a) 決定済み → `ORIGINAL` の検査へ書き換え。**未着手** |
| V7 | 件数・章・母数 | 7 | K5 決定済み |
| V8 | ラウンドの種類・報酬・工程 | 6 | K 非依存 |
| V9 | 技法の到達 | 5 | K 非依存 |
| V10 | Dinner の legacy 定義 | 5 | K 非依存 |
| V11 | セーブ・R8 | 3 | K 非依存 |
| 未分類 | 研究シミュレーション 5 本、`*.legacy.test`・`hint5` 系・`pitzHint` 系の追加分 | 12 | K8（削除）／V1 |
| e2e | `?progression=legacy` を使う spec（E0〜E7） | — | E5 は #1059 が進行中。それ以外は未着手 |

詳細な残りファイル一覧は PR 本文に載せる。
