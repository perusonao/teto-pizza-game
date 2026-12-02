# Issue #954 Result Report — チーズ工程で注文カードの文がソースの文言のまま（工程と注文カード文言のずれ修正・チーズ専用文言の追加）

- Issue: [#954](https://github.com/perusonao/teto-pizza-game/issues/954)
- Base: `main` `6cb7c68`（PR #957・#958 マージ済み）
- Branch: `fix/cheese-step-hint-954`
- ステータス: **Draft PR（マージ・Ready 化は Owner 承認待ち）**

## 原因

調理画面上部の注文カード（`.order-card` / `data-testid="order-card-hint"`）に表示される誘導注文・練習・ランチラッシュ時の文言は、[`src/data/hints.ts`](../../src/data/hints.ts) の `buildHintLine(recipe, pizza, makingStep, isExplicitHint, ...)` が生成し、`src/screens/GameScreen.tsx` の `orderCardHintText()` を通じて描画されています。

調査の結果、Issue #954（チーズ工程にソース文言が残る）と PR #957 プレイテストの所見（ソース工程にモッツァレラの文言が出る）は、**どちらも同じ単一の構造原因**から起きていました。

1. **`buildHintLine()` が `DOUGH` 以外の `makingStep`（`SAUCE` / `CHEESE` / `TOPPING`）を無視していた**
   - `buildHintLine()` は `makingStep === "DOUGH"` だけを分岐しており、`SAUCE` / `CHEESE` / `TOPPING` では `makingStep` を見ずに `recipe.requiredIngredients` 全体を先頭から走査（未塗布ソース → 未配置の非ソース材料 → `ready`）していました。
   - **後方リーク（Issue #954）**: `SAUCE` の「次へ」は未塗布でも押せる仕様のため、ソースを塗らずに `CHEESE` 工程へ進むと `missingSauce` が残り、チーズ工程の注文カードにソースの通常文「指でなぞってトマトソースを塗ろう！」、ヒント押下時にソースの詳細文「ピザを指でなぞると、トマトソースが塗れるよ。ふちの近くまで大胆に広げてみて！」が表示されていました（`TOPPING` でも同様に前工程の文言が残存）。
   - **前方リーク（PR #957 プレイテスト）**: 逆に `SAUCE` 工程でトマトソースを塗った瞬間に `missingSauce` が解消し、まだ `ソース` タブ上（トレイもトマトソースのみ、CTA は「次へ」）にもかかわらず、次工程のチーズ文言「とろっとしたモッツァレラをドラッグしてたっぷりのせよう！」が即座に注文カードへ表示されていました（同様に `CHEESE` 工程でチーズを置き終えると、まだ `チーズ` タブ上なのに `TOPPING` のバジル文言が前方リーク）。
   - **焼成後食材（`POST_BAKE`）の事前リーク**: `FINISH` 工程を持つレシピ（20 レシピ）では、`buildHintLine()` が `applicationPhase === "POST_BAKE"` を除外していなかったため、焼成前の `TOPPING` 工程で焼成後専用の仕上げ食材（「いくらをのせてみよう！」等）を案内していました。
2. **チーズ工程（および具材工程）に専用の通常文・詳細文ペアが存在しなかった**
   - `RECIPE_HINTS` の `missing[id]` は単一文字列のみで `isExplicitHint` による切り替えがなく、未登録レシピのフォールバックも `${name}をのせてみよう！` のみでした。そのため Issue #938（PR #952）の仕様どおり、チーズを置く前から「ヒント」ボタンが無効化されていました。
3. **文言と実際の操作ジェスチャの食い違い**
   - 実コード（`src/App.tsx`・`src/components/IngredientTray.tsx`・`src/components/PizzaStage.tsx`）を確認した結果、`CHEESE` / `TOPPING` 工程は入室時に選択解除状態（`selectedIngredientId = null`）から始まり、**全モード・全食材で共通する基本操作は「トレイから食材を選んでピザをタップして配置」**です（`mozzarella` / `basil` のみ参照モード時限定でトレイからのドラッグも補助対応していますが、ピザ上ドラッグでは置けず、ランチラッシュや他食材ではドラッグ不可）。
   - にもかかわらず `RECIPE_HINTS.margherita.missing` の `mozzarella` / `basil` は「ドラッグして」と案内しており、実際のタップ配置と食い違っていました。
4. **仕上げ（`FINISH`）工程の自由調理詳細文の CTA 名ずれ**
   - `src/data/finishHint.ts` の `FREE_COOK_FINISH_HINT.explicit` が「のせずに『次へ』でもOK！」となっていましたが、`FINISH` 工程の実際の CTA ボタンは「完成」（`data-testid="finish-complete"`）です。

## 全工程の確認結果（操作ジェスチャ × 注文カード・上部説明文）

| 工程 | 実際の操作（コード確認） | 修正前の注文カード／上部説明文 | 判定・対応 |
|---|---|---|---|
| 生地（`DOUGH`） | 丸（Shop / DOUGH2）：中央を押してつぶし、外へなでて広げ、薄い所は内へ寄せる。四角：四隅まで広げてならす。 | `DOUGH2_HINT` / `DOUGH2_HINT_EXPLICIT`（旧モデル：`DOUGH_HINT` / `DOUGH_HINT_EXPLICIT`）、四角：`SQUARE_DOUGH_ORDER_TEXT` | 工程・操作と一致（変更なし。四角生地の詳細ヒントについては下記所見を参照） |
| ソース（`SAUCE`） | 初期選択されたソースを指でなぞって塗る（2種目ソースは切替、`yogurt-sauce` は1タップ） | 未塗布時は一致。**塗布後に `CHEESE` / `TOPPING` 文言へ前方リーク**（PR #957） | **修正**：塗布完了後かつ次工程ありなら `SAUCE_DONE_HINT` を表示。未登録レシピにも詳細文フォールバックを追加 |
| チーズ（`CHEESE`） | トレイからチーズを選び、ピザをタップして配置（`mozzarella` は参照モード時のみトレイからのドラッグも可） | **ソース未塗布だとソース通常文／詳細文が残存**（#954）。ソース塗布後も「ドラッグして」表記かつ詳細文なし。配置完了後は `TOPPING` 文言へ前方リーク | **修正**：`CHEESE` 専用にスコープ分離、通常文・詳細文ペアを追加、マルゲリータの「ドラッグして」を「選んで、タップで」に修正、配置完了後は次工程ありなら `CHEESE_DONE_HINT`（最終工程なら `ready`）を表示 |
| 具材（`TOPPING`） | トレイから具材を選び、ピザをタップして配置（`mayo` はタップまたはなぞる、`basil` は参照モード時のみトレイドラッグも可） | **前工程未完了だとソース／チーズ文言が残存**。マルゲリータのバジルが「ドラッグして」表記かつ詳細文なし。`FINISH` レシピで `POST_BAKE` 食材が焼成前に露出 | **修正**：`TOPPING` かつ `applicationPhase !== "POST_BAKE"` に限定、通常文・詳細文ペアを追加（`mayo` は「タップかなぞる」）、マルゲリータの「ドラッグして」を修正 |
| 焼き（`BAKE`） | ゲージと焼き色を見て「取り出す！」をタップ | `buildTetoBakeLine` + `BakeOverlay`「緑のゾーンで焼き上げよう！」 | 工程・操作と一致（変更なし） |
| カット（`CUT`） | ピザを横切るようにドラッグして切り、「切り終わる →」をタップ | `ピザを6等分に切ろう！` + 進捗表示 | 工程・操作と一致（変更なし） |
| 仕上げ（`FINISH`） | トレイから後乗せ食材を選び、ピザをタップして配置し「完成」をタップ | 誘導注文は `buildFinishHintLine` で一致。**自由調理の詳細文のみ CTA を「次へ」と表記** | **修正**：`FREE_COOK_FINISH_HINT.explicit` の「次へ」を実際の CTA「完成」へ統一 |

## 起案した文言一覧（Owner 確認対象）

以下の新規・変更文言は既存の各工程（`DOUGH`・`SAUCE`・`FREE_COOK_STEP_HINTS`）のトーンおよび `.order-card__hint` の 2 行表示枠（390×844 / 360×800）に合わせて起案しました。**最終的な文言判断は Owner のマージ判断時にご確認ください。**

| 対象 | 種類 | 変更前 | 起案文言（Owner 確認対象） |
|---|---|---|---|
| マルゲリータ `CHEESE`（`mozzarella`） | 通常文 | `とろっとしたモッツァレラをドラッグしてたっぷりのせよう！` | `とろっとしたモッツァレラを選んで、タップでのせよう！` |
| マルゲリータ `CHEESE`（`mozzarella`） | 詳細文（新規） | （なし） | `モッツァレラを選んでピザをタップするとのせられるよ。まんべんなく広げてみて！` |
| 汎用 `CHEESE`（他レシピ共通） | 詳細文（新規） | （なし） | `${nameJa}を選んでピザをタップするとのせられるよ。まんべんなく広げてみて！` |
| `CHEESE` 完了（次工程あり） | 完了文（新規） | （次工程の具材文言がリーク） | `チーズがのったよ！準備ができたら「次へ」を押そう。` |
| `SAUCE` 完了（次工程あり） | 完了文（新規） | （次工程のチーズ／具材文言がリーク） | `ソースが塗れたよ！準備ができたら「次へ」を押そう。` |
| 汎用 `SAUCE`（`RECIPE_HINTS` 未登録レシピの1種目） | 詳細文（新規） | （通常文と同一） | `ピザを指でなぞると、ソースが塗れるよ。ふちの近くまで広げてみて！` |
| マルゲリータ `TOPPING`（`basil`） | 通常文 | `仕上げに香り高いバジルをドラッグしてのせたら完成に近いよ！` | `香り高いバジルを選んで、タップでのせたら完成に近いよ！` |
| マルゲリータ `TOPPING`（`basil`） | 詳細文（新規） | （なし） | `バジルを選んでピザをタップするとのせられるよ。バランスよく並べてみて！` |
| 汎用 `TOPPING`（他レシピ共通） | 詳細文（新規） | （なし） | `${nameJa}を選んでピザをタップするとのせられるよ。バランスよく並べてみて！` |
| 汎用 `TOPPING`（絞り出し系：`mayo`） | 詳細文（新規） | （なし） | `${nameJa}を選んで、ピザをタップかなぞるとのせられるよ！` |
| 対象食材なし工程のフォールバック | 完了文（新規） | （他工程文言がリーク） | `準備ができたら「次へ」を押そう。` |
| 自由調理 `FINISH` | 詳細文 | `仕上げは好きな具をのせられるよ。のせずに「次へ」でもOK！` | `仕上げは好きな具をのせられるよ。のせずに「完成」でもOK！` |

## 変更内容

| ファイル | 変更内容 |
|---|---|
| `src/data/hints.ts` | `RecipeHintSet` に任意の `missingHint` を追加。`buildHintLine()` を `makingStep`（`DOUGH` / `SAUCE` / `CHEESE` / `TOPPING`）単位に厳密分離し、`applicationPhase === "POST_BAKE"` を焼成前から除外。チーズ・具材の通常文／詳細文ペア、工程完了文（`SAUCE_DONE_HINT` / `CHEESE_DONE_HINT`）、マルゲリータのタップ準拠文言を追加・修正。 |
| `src/data/finishHint.ts` | `FREE_COOK_FINISH_HINT.explicit` の CTA 表記を「次へ」→「完成」へ修正。 |
| `src/screens/GameScreen.tsx` | `hintButtonActive` のコメントのみ実態に合わせて更新（判定ロジック・レイアウト・報酬・スコアは未変更）。 |
| `src/data/hints.test.ts` | 既存テストを維持したまま、Issue #954（未塗布チーズ・通常/詳細ペア・ドラッグ表記不在）・PR #957（塗布後ソースの非リーク）・チーズ完了時の次工程/最終工程分岐・`mayo` ジェスチャ・`POST_BAKE` 非リークの回帰テストを 8 件追加。 |
| `src/data/hints.multiSauce.test.ts` | 既存テストの削除・スキップ・緩和なしで工程分離仕様へ追随（全 116 レシピ × 3 工程 × ソース／食材状態 × 通常／詳細の全網羅テスト、および2種ソースの `grandma-pizza` / 合成レシピの多ソース不変条件を維持）。 |
| `src/state/pizzaSalad.hintFlow.test.ts` | 2種ソース塗布後に `SAUCE` 上で `SAUCE_DONE_HINT` を保ち、`CONFIRM_MAKING_STEP` で `CHEESE` に進むと「モッツァレラをのせてみよう！」へ遷移する検証へ追随。 |
| `src/screens/GameScreen.hintButton938.test.tsx` | `CHEESE` / `TOPPING` で未配置時は「ヒント」有効→詳細文表示→無効、各工程の必須材料配置済み時は初期無効となるテストへ追随し、#938 不変条件マトリクスに `allDone` 状態を追加（計 73 件）。 |
| `src/data/finishHint.test.ts` | 自由調理 `FINISH` の詳細文が「次へ」を含まず「完成」を含むアサーションを追加。 |
| `src/state/sauceB1.singleSource.golden.test.ts` | 凍結済み B1 ゴールデン JSON は未編集のまま、`end.hint` を新しい工程分離 `buildHintLine` と厳密照合したうえで `state` ハッシュのヒント項目のみ FIN-E2（#604）と同じ方式で正規化（551 件全 PASS）。 |
| `e2e/hint-button-938.spec.ts` | 既存 E2E を全工程（DOUGH → SAUCE 塗布後非リーク → CHEESE 通常/詳細/配置後非リーク → TOPPING 通常/詳細/焼く準備完了）の検証へ拡張し、ソース未塗布でチーズへ進んでもチーズ文言・詳細文が出る回帰テストを追加。 |

## テスト結果（ローカル）

既存テストの削除・スキップ・緩和はしていません。

| 項目 | 結果 |
|---|---|
| `npm run lint` (`oxlint`) | PASS（エラー 0、新規 warning 0。既存 warning 24 件のみ） |
| `npm run build` (`tsc -b && vite build`) | PASS |
| `node scripts/ci/test-vitest-shards.mjs` | PASS |
| Vitest 関連スイート（11 files: `hints.test.ts` / `hints.multiSauce.test.ts` / `finishHint.test.ts` / `GameScreen.hintButton938.test.tsx` / `GameScreen.makingStepNav.test.tsx` / `GameScreen.finish.test.tsx` / `pizzaSalad.hintFlow.test.ts` / `gameReducer.hintSheet.test.ts` / `gameReducer.test.ts` / `App.humanFeelFix3.test.tsx` / `App.test.tsx`） | 11 files / 290 tests PASS |
| Playwright E2E（`e2e/hint-button-938.spec.ts` / `e2e/home-leave-confirm-939.spec.ts`、`iphone-390x844` & `iphone-360x800`） | 6 / 6 PASS |
| 全 Vitest シャード & WebKit 6 シャード & `layout-chromium` | PR の GitHub Actions CI で全件検証 |

## 確認してほしい観点・所見

1. **起案した文言の最終判断（Owner 確認対象）**: 上記「起案した文言一覧」のチーズ通常文・詳細文、具材通常文・詳細文、工程完了文（「ソースが塗れたよ！準備ができたら「次へ」を押そう。」／「チーズがのったよ！準備ができたら「次へ」を押そう。」）の表現・口調がゲームのトーンに合っているか。
2. **操作案内と実操作の一致**: `mozzarella` / `basil` は従来のトレイからの物理ドラッグ機能（`draggableIngredientIds`）自体は残しつつ、全モード・全食材で確実に通る「選んでタップ」を文言の主操作に統一しています。
3. **所見（今回は実装せず仕様判断メモとして共有）**:
   - **四角生地（`squareDoughRound`）の `DOUGH` 詳細ヒント**: 現状 `orderCardHintText()` は四角生地の通常文のみ `SQUARE_DOUGH_ORDER_TEXT`（「四すみまで生地を広げよう」）に差し替えており、`ヒント` 押下時は丸生地と共通の `DOUGH2_HINT_EXPLICIT`（「まんなかを押してつぶし、中心から外へなでて広げよう…」）が表示されます。DOUGH2 では四角生地も同じ操作系（押す・なでる・寄せる）のため実操作との矛盾はありませんが、四角生地専用の「四すみ」向け詳細文を分けるかは今後の仕様判断ポイントです。
   - **2種目ソース（`yogurt-sauce` 等）の「塗ってみよう！」表現**: `pizza-salad` の2種目ソース `yogurt-sauce` は1タップ配置（`isPresenceDabSauce`）ですが、既存の `src/state/pizzaSalad.hintFlow.test.ts` で「ヨーグルトソースも塗ってみよう！」が明示的にピン留めされているため今回は維持しています。必要なら別判断で「のせてみよう！」等へ変更可能です。

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `cheese-step-hint-954-hv-390x844.mp4` | 390×844 | 60.6 s | 793 KB | PASS |

Download: セッション内で直接提出（repository には commit しません）。codec は H.264（`ffprobe` + 全フレームデコードで確認: `h264` / `390×844` / `25 fps` / `60.56 s` / `811,492 bytes` / `DECODE_OK`）。Playwright の WebM を `ffmpeg` で MP4/H.264（`yuv420p` / `+faststart`）へ変換しました。

Video Verification: PASS

この動画で確認できること:

- シナリオ 1（Issue #954 再現手順）: 生地を広げてソース工程を未塗布のまま「次へ」→ チーズ工程でソース文言ではなくチーズ専用の通常文（「とろっとしたモッツァレラを選んで、タップでのせよう！」）が表示され、「ヒント」押下でチーズ専用の詳細文（「モッツァレラを選んでピザをタップするとのせられるよ。まんべんなく広げてみて！」）へ切り替わりボタンが無効化される
- シナリオ 2（通常フロー＋PR #957 確認）: 生地 → ソース（通常文 → ヒント詳細文 → トマトソース塗布後もチーズ文言がリークせず「ソースが塗れたよ！準備ができたら「次へ」を押そう。」を保持）→ チーズ（通常文 → ヒント詳細文 → タップでモッツァレラ3個配置後もバジル文言がリークせず「チーズがのったよ！準備ができたら「次へ」を押そう。」を保持）→ 具材（通常文 → ヒント詳細文 → タップでバジル2個配置後に「いい感じ！「焼く！」を押してみよう。」へ切替）→ 焼き → カット → 結果画面まで完走

## Screenshots

`docs/reports/screenshots/cheese-step-hint-954/`（390×844、`deviceScaleFactor: 2`）。`before-*` は修正前の `main`（`6cb7c68`）、`after-*` は修正後です。

| # | 場面 | ファイル | 内容 |
|---|---|---|---|
| before-1 | ソース工程で塗布後（修正前） | `before-1-sauce-painted-leaks-cheese.png` | `ソース` タブのまま注文カードが「とろっとしたモッツァレラをドラッグしてたっぷりのせよう！」へ変化（PR #957 現象） |
| before-2 | ソース未塗布でチーズ工程へ（修正前） | `before-2-cheese-no-sauce-shows-sauce-normal.png` | `チーズ` タブなのに注文カードが「指でなぞってトマトソースを塗ろう！」のまま（Issue #954 現象） |
| before-3 | 同上で「ヒント」押下後（修正前） | `before-3-cheese-no-sauce-shows-sauce-explicit.png` | チーズ工程なのにソースの詳細文「ピザを指でなぞると、トマトソースが塗れるよ…」へ変化 |
| before-4 | ソース塗布後のチーズ工程（修正前） | `before-4-cheese-after-sauce-drag-and-disabled.png` | 「ドラッグして」表記のまま、かつ専用詳細文がないため「ヒント」ボタンが最初から無効 |
| after-1 | ソース工程で塗布後（修正後） | `after-1-sauce-painted-stays-sauce.png` | 「ソースが塗れたよ！準備ができたら「次へ」を押そう。」を保持し、モッツァレラ文言がリークしない |
| after-2 | チーズ工程・初期表示（修正後） | `after-2-cheese-normal.png` | チーズ専用の通常文「とろっとしたモッツァレラを選んで、タップでのせよう！」が表示され「ヒント」有効 |
| after-3 | チーズ工程・「ヒント」押下後（修正後） | `after-3-cheese-explicit.png` | チーズ専用の詳細文「モッツァレラを選んでピザをタップするとのせられるよ。まんべんなく広げてみて！」へ切替（2行収まり・見切れなし） |
| after-4 | チーズ工程・配置完了後（修正後） | `after-4-cheese-placed-stays-cheese.png` | 「チーズがのったよ！準備ができたら「次へ」を押そう。」を保持し、バジル文言がリークしない |
| after-5 | 具材工程・初期表示（修正後） | `after-5-topping-normal.png` | 「香り高いバジルを選んで、タップでのせたら完成に近いよ！」が表示され「ヒント」有効 |
| after-6 | 具材工程・「ヒント」押下後（修正後） | `after-6-topping-explicit.png` | 「バジルを選んでピザをタップするとのせられるよ。バランスよく並べてみて！」へ切替 |
| after-7 | ソース未塗布でチーズ工程へ（修正後） | `after-7-cheese-no-sauce-still-cheese.png` | ソース未塗布でもソース文言が残らず、チーズ専用の通常文が表示される |

## 影響範囲・既知の点

- レイアウト（CSS）・スコア計算・報酬・図鑑登録・セーブスキーマ・物理ドラッグの内部ロジックは変更していません。
- Issue #956（メニュー開発の結果画面 UI 見直し）には触れていません。

## Definition of Done

- [x] Automated tests PASS（ローカル実行済・PR の GitHub Actions CI 全件グリーン確認待ち）
- [x] Human Verification screenshots（`docs/reports/screenshots/cheese-step-hint-954/`）
- [x] Human Verification video（`cheese-step-hint-954-hv-390x844.mp4`、未コミット・セッション内直接提出）
- [x] Video validation PASS（`ffprobe` + 全フレームデコード `DECODE_OK`）
- [x] Download link available（セッション内で直接提出）
- [x] Result Report updated
