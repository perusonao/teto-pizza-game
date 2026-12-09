# 生地作り2.0 本実装（段階1＋2）Result Report（2026-11-30）

- 設計: `docs/design/TETO_DOUGH-SHAPING-2.0_DESIGN.md`（§11 の Owner 決定 12 件、§11.1 の追加決定 D1・D2、本実装の反映は §11.2）
- 設計＋試作: PR #935（マージしない。設計書と試作の Result Report を docs のみ取り込み）
- 基準: `main` = `20feb2f`
- 状態: **Draft PR。マージ・Draft 解除・共有 Preview への公開は Owner 承認待ち**。Preview での Muse のプレイ検証が次
- 今回やっていないこと: 破れの判定と演出（段階3）、doughScore の総合点への接続（段階4、Scoring 3.0 と同時）

## 1. 実装計画（着手前に立てたもの）

| 項目 | 内容 |
|---|---|
| 切り替え | `DOUGH2_ACTIVE`（= `SHOP_MODEL_ACTIVE`）1 か所。shop モードの DOUGH 工程だけが新しい生地になり、legacy は従来の挙動のまま |
| 新規ファイル | `src/logic/dough2/`（定数・モデル・ジェスチャ・セッション・表示文言とそのテスト）、`src/components/dough2/`（フック・描画レイヤー・ゲージ・CSS）、`src/components/PizzaStage.dough2.test.tsx` |
| 既存ファイルの変更 | `PizzaStage.tsx`（DOUGH 工程のポインタを新フックへ渡す・描画の差し替え）、`GameScreen.tsx`（状態行・ゲージ・四角の完了判定・ヒント文の表示差し替え）、`App.tsx`（完了の閾値を 0.90 に）、`doughFeedback.ts`（閾値を引数で受けられるように）、`hints.ts`（新しいヒント文の定数を追加。ゲーム状態に入る文は変えない）、`e2e/gestures.ts`（`completeDoughStep` が新しい生地も完了できるように） |
| 触らないもの | reducer・採点・セーブ形式・ジャーナル（`DoughShape` と `SquareDough` の形のまま渡す、Q8）、ソース範囲・カット、legacy の生地 |
| テスト方針 | モデルの計算（量の保存・押す／広げる／寄せるの効き・試作所感 1〜3・下流の形・色）とジェスチャ（Q4・Q5）を純関数の単体テストで固定。PizzaStage の結線は shop モードのコンポーネントテスト。legacy の生地を検証していた既存テスト 3 本は legacy に固定して残す（削除・skip なし）。shop モードで生地工程を通る e2e は既存ヘルパーの更新で通す |
| PR の分割 | 段階1（見せ方）は段階2（モデル）のヒートマップ・丸さに依存するため、1 本の PR にまとめた |

## 2. 何をしたか

### 段階1（見せ方）
- **目標リングを常に表示**（Q6）。完了ラインに届くと緑になる。四角い生地は天板の縁の破線
- **大きさ・丸さはバーと言葉だけ、% は出さない**（Q7）。丸：「大きさ」（完了ラインの目盛り付き）と「丸さ」。四角：「四すみ」と「広がり」
- **生地の色は生の生地のクリーム**（D2）。厚い所も一段暗いクリームまでで、茶色にしない。厚さの違いは試作と同じ陰影で読ませる。理想の 0.5 倍より薄い所だけ少し透ける
- クリームの生地を見分けやすくするため、shop モードの DOUGH 工程だけ台を薄い木の色にした
- DOUGH 工程で出ていたソース用の目安リング（既存の表示漏れ）は、新しい生地の工程では出さない（リングが二重になるため）

### 段階2（操作と厚みモデル）
- **押す → 広げる ＋ 寄せなで**。タップは指を離した時に適用（Q4）、長押しは押している間広がる。外向きになでるとその方向に広がって薄くなり、内向きになでると周りの生地を寄せて局所的に厚くなる（D1）
- **寄せると均一さが崩れる状態をモデルに持たせた**：寄せた量 `gathered` を生地に記録し、均一さ `evenness` に最大 0.3 の減点を持たせる。押しても元に戻らない（「直せるが綺麗には戻らない」）。点数への接続は段階4
- **四角い生地も同じモデル**（Q1）。天板の壁で止まる。完了は四隅 85 %＋被覆 95 %（既存の値）
- 生地の外で始めた指には「生地の上から触ってね」を 1 回表示（Q5）
- DOUGH 工程中の「やり直す」は捏ね直しを兼ねる（Q2）：生地が玉に戻る。中断・復帰でも玉から（Q10）
- 下流へは従来の 8 点 `DoughShape`（四角は 16×16 の `SquareDough`）で渡す（Q8）。ソース範囲・カット・セーブ形式は未変更
- 完了は丸い生地の大きさ 0.90（Q3）。丸さ・均一さは完了条件にしない

### 試作所感への対応（2026-11-30、Muse の自動プレイ＋Owner の iPhone 実機）

| # | 所感 | 対応 | 確認（単体テストで固定） |
|---|---|---|---|
| 1 | 中央の空洞化 | なでは「指の下の生地」をつかんで運ぶ。すでに薄い所はそれ以上伸ばさない（`STROKE_THIN_GUARD`）。縁が壁に着いたら効かなくなる（`WALL_ROOM_FADE`） | 中心から 32 回なでても穴 0、中央は穴の閾値より厚い |
| 2 | 長押し一強（タップ +1.7 %、長押し +28 %） | タップを強く（+4 %）、長押しは弱めて 1.2 秒で頭打ち（1 秒で +9 %） | どれだけ長く押しても 3 タップ相当以下。押すだけでは完了しない |
| 3 | 雑な一方向連打 | 帯の幅と壁の扱いで、一方向だけでは平均の大きさが伸びない | 一方向 30 回でも完了しない。バランス操作は 6〜16 回のなでで完了（実測 8 回） |

### legacy の扱いと Phase 5（legacy 削除）との重なり
- legacy は `DOUGH2_ACTIVE` が false になり、従来のコードがそのまま動く。legacy の生地の挙動は変えていない
- Phase 5 で legacy を消すときに一緒に消せるもの：`PizzaStage.tsx` の DOUGH の放射ストレッチ分岐（`applyStretchPoint`）、`SquareDoughLayer` とその周辺（`SquareDoughSteps`・`SquareDoughGauge`・`SquareDoughNext`）、`DOUGH_SIZE_STATUS_TEXT` と legacy の完了閾値、`DOUGH_HINT`／`DOUGH_HINT_EXPLICIT`（ゲーム状態に入る文。shop は表示時に新しい文へ差し替えている）、legacy に固定した 3 本のテスト
- 共有コードの変更は「shop のときだけ新しい処理、legacy は従来どおり」の分岐で、legacy の結果は変わらない

### Phase 5 での実施結果（追記 2026-12-09、撤去リスト 2-7・K6）
- 旧生地 UI は Phase 5 PR-4（[#1105](https://github.com/perusonao/teto-pizza-game/pull/1105)）で撤去した。削除：`SquareDoughLayer`・`SquareDoughCanvas`・`SquareDoughGuide`（`SquareDoughSteps`／`SquareDoughNext`）・`SquareDoughGauge`・`useSquareProgress`、診断用の `squareDoughDiag` と `SquareDoughDiagPanel`、`squareDoughGaugeStore`・`squareDoughSheet`・`squareDoughRaster`・`squareDoughView`、`DOUGH_SIZE_STATUS_TEXT`、`PizzaStage.tsx` の放射ストレッチ分岐（ジェスチャ開始・移動・終了・ウィンドウ側の後始末）と旧目標リング。Owner 決定により、本番から参照されなくなった `src/logic/pan/` の `pressGesture`・`squareDoughDrag`・`squareDoughProgress`・`squareDoughSpread` も削除した。
- K6 = (a)：`buildHintLine` の DOUGH は最初から Dough 2.0 の文（`DOUGH2_HINT`／`DOUGH2_HINT_EXPLICIT`）を状態に記録する。旧文は `LEGACY_DOUGH_HINT`／`LEGACY_DOUGH_HINT_EXPLICIT` として残し、古いセーブ・R8 ジャーナルに残る旧文は、表示時に新しい文へ差し替える互換の仕組み（`GameScreen.tsx` の `dough2HintText`）を維持している。
- 旧文言の検査（数字・得点語を含まない）は `dough2Readout.test.ts` へ移した（得点語の検査を追加）。legacy 固定の生地テストは、前段の Q11 バッチで削除または Dough 2.0 へ書き換え済み。
- 残したもの：`applyStretchPoint`・`DOUGH_COMPLETION_THRESHOLD` など `src/logic/doughShape.ts` の 8 点シェイプ関数。本番の読み手はなくなったが、`DoughShape` 型を `COMMIT_DOUGH_STRETCH` が使い、`applyStretchPoint` 自体は `onewayFlow.test.ts`・`doughShape.test.ts` が使うため、別途の整理候補として [Phase 5 完了報告](TETO_PHASE5_LEGACY-REMOVAL_Result.md) に記録した。

## 3. 変更した既存テスト
- `src/components/PizzaStage.doughStretch.test.tsx`・`src/components/PizzaStage.squarePan.test.tsx`・`src/screens/GameScreen.doughStatus.test.tsx`：legacy の生地（放射ストレッチ・四角の STEP 1/2・SMALL/READY/LARGE の文言）を検証するテストなので、リポジトリの慣例どおり `../test/legacyProgression` で legacy に固定した。**中身の期待値は変えていない。削除・skip・緩和なし**。shop モードの同等の検証は新規の `PizzaStage.dough2.test.tsx` に書いた
- `e2e/pinsa-oval-dough.spec.ts`（CI の WebKit shard 2/3 で検出）：shop モードの DOUGH 工程では、生地の縁をタップして広げる legacy の操作 `stretchOval` が効かず、また目安リングを旧クラス `.dough-target-guide` で探していた。新しい目標リングにも `dough-target-guide` クラスを付け（これが DOUGH の目安リングそのもの）、`stretchOval` は新しい生地のときだけ共通ヘルパー `completeDough2Step` を使うようにした。legacy の経路と期待値（楕円で `preserveAspectRatio="none"`、丸では属性なし）は不変
- `e2e/gestures.ts` の `completeDoughStep`：新しい生地（`dough2-canvas` がある時）は「タップ 5 回→外へ 8 方向になでる」を「次へ」が押せるまで続ける。legacy は従来どおり。長押しは使わないので、ページの時計を止めたテストでも動く

## 4. テスト
- 新規 単体テスト 43 件：`src/logic/dough2/doughModel.test.ts`（22）、`doughGesture.test.ts`（8）、`dough2Readout.test.ts`（5）、`src/components/PizzaStage.dough2.test.tsx`（8）
- vitest 全体（ローカル）：13683 passed／20 skipped（既存）／2 todo、失敗 0（735 files 中 732 passed・3 skipped）
- e2e（ローカル、Chromium 390×844）：shop モードで生地工程を通る spec と生地の spec 一式（order-board、r8-pending-round、shop-practice-2b、shop-service-orders-2a、shop-stage-3b、shop-hints-3d、shop-research-points-3c、gestures-helper、dough-size-status-474、square-dough-b／corners／visual）が全件 passed
- `tsc -b`：OK、oxlint：本 PR のファイルに警告なし

## 5. Human Verification

スクリーンショット（`docs/reports/screenshots/dough-shaping-2.0-s1s2/`、390×844）:

| 区分 | ファイル |
|---|---|
| before（main、shop モードの DOUGH 開始） | `before-round-start_390x844.png`、`before-square-start_390x844.png` |
| after（丸） | `after-1-start`（玉・リング・ゲージ）、`after-2-offdough`（生地の外→「生地の上から」）、`after-3-pressed`（タップ 3 回＋長押し）、`after-4-spreading`（なで 4 回）、`after-5-complete`（なで 8 回で完了）、`after-6-gathered`（寄せなで 2 回）、`after-7-reset`（やり直し→玉）、`after-8-sauce`（次へ→ソース工程。下流の 8 点の形） |
| after（四角） | `after-9-square-start`、`after-10-square-complete` |

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| `dough-shaping-2.0-s1s2_390x844.mp4`（H.264） | 390×844 | 72.8 s | 0.82 MB | PASS |

Download: セッション内で直接提出しました（リポジトリには commit していません）。

Video Verification: PASS（ffprobe：h264、390×844、72.84 s、822,048 bytes。全体をデコードしてエラーなし。途中のフレームを抽出し、玉→押す→なでる→完了→寄せなで→やり直し→ソース、四角の完了が映っていることを確認）

動画で確認すること:
1. 開始：玉・常に出ている目標リング・「大きさ／丸さ」のバー（数字なし）・案内「まんなかを押してつぶそう」
2. 生地の外を触る：何も起きず「生地の上から触ってね」が 1 回出る
3. タップ 3 回（波紋）と長押し 1 秒（広がる円）：玉が円盤になり、案内が「中心から外へなでて」に変わる
4. 外へなでる：なでた方向が広がって薄くなる。8 回でリングが緑になり「次へ」が押せる。丸さは「まんまる」
5. 寄せなで（縁から内へ 2 回）：寄せた所が筋になって残り、縁が凹む（大きさが少し下がる）
6. 「やり直す」：玉に戻る（捏ね直し）
7. 再度完了して「次へ」→ソース工程（下流は従来の形）
8. 四角い天板：同じ操作で四すみ・広がりのバーが埋まり完了

注意：動画は Chromium（マウス操作）の台本です。**iPhone Safari での手触りは未確認**で、Preview での Muse のプレイ検証と Owner の実機確認が必要です。

## 6. 気づいた点（未対応、判断が要るもの）
- 生地工程の後（ソース以降）の生地の色は従来の小麦色のまま（下流は legacy と共通の描画）。DOUGH 工程のクリームから色が変わって見える。D2 は DOUGH 工程の指示と解釈して触っていない
- 寄せなでをすると縁が内へ下がるため、完了ライン付近では「次へ」が押せなくなることがある（動画 5）。寄せた分だけ小さくなる、という自然な結果だが、Preview で違和感がないか見てほしい
- 四角い生地はなでる回数が丸より多い（単体テストの台本で 32 回以内）。被覆 95 % の条件が効いている。値は既存のまま
