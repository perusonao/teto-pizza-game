# P10 結果画面の情報階層化

2026-11-30。起点は `main` の `b4742f3`。UI 見直し設計書 `docs/design/TETO_PHASE4_UI-REVIEW_INVENTORY-AND-SCOPE_2026-11-28.md` §5.4 の P10。方向性は Owner 承認済み（仕様メモ `result-screen-p10-spec-memo-2026-11-29.md`。本セッションのコンテナには無かったため、依頼文の要件を正とした）。

## 変更

### メイン画面（注文・練習・特別注文）

上から順に、完成ピザ（全体表示）→ 小さいてっちゃん＋吹き出しのセリフ1行 → ★と総合スコア（大）→ チップ横並び（⭐ 評判 +N ／ +N Pitz）→ 焼き加減バッジ（小）と調理時間チップ → NEW BEST!（更新時のみ）→ 「📊 点数の内訳」→ アクションボタン。

- 「次のランクまで あと N」は結果画面から外した（ホームの情報カードにあるため）。
- 昇格（ランクアップ）と、それで開いたもの（新メニュー数・入荷・メニュー入り）は出来事なのでメイン画面に残した。
- 練習はチップの代わりに既存の「練習なので、Pitz・評判は入りません」を小さく出す。
- 調理時間チップは注文では手際の評価に使った時間（`efficiencyCredit.cookingTimeMs`）、練習ではラウンドの計測値（`cookingTiming.completedMs`）。特別注文はこの計測がないため出ない。
- 特別注文（1枚ごとの結果）は同じ順序。チップは「完成 N / 4」。★・総合点・内訳は、ビューが評価を持つピザ（合格したターゲット、★が足りなかったターゲット）だけに出す。オリジナル・ターゲット外・失敗のピザには出さない（名前のないピザについて何も明かさない）。

### 「点数の内訳」モーダル（新設）

折りたたみの詳細行（くわしいスコア・カット・Pitz 内訳・調理時間の内訳）を1つのモーダルに集約した。下から出るシートで、閉じる／Esc／背景タップで閉じ、閉じるとフォーカスは開いたボタンに戻る。中身はモーダル内でスクロールする。

| セクション | 内容 |
| --- | --- |
| 総合 | 4軸バー：ソース／具材の数／並べ方／焼き。量の注記（「…がお手本より少なめ」）もここ |
| カット | 4要素（ピースの数・均等さ・中心・切り分け）＋注釈2行を常時表示：「※総合スコアとは別の評価です」「切り分けの上手さの参考スコア。ピースが均等なほど高くなります」 |
| 報酬 | 基本報酬／出来栄え倍率／（段階ボーナス）／手際ボーナス（注釈を常時表示「調理が速いと付くボーナス（最大+10）。出来栄えが高いほど効きます」）／調理時間と工程ごとの時間／注文ボードの条件ボーナス行／合計／所持Pitz／評判 +N（前 → 後） |

セクションはデータ駆動。`src/logic/resultBreakdownSections.ts` の `buildResultBreakdownSections` が節の配列（バー・行・注釈）を返し、`ScoreBreakdownModal` はそれを描くだけで採点を知らない。Scoring 3.0 ではこのビルダー（または入力）を差し替える。中身のない節は出さない（カットのないレシピ・練習の報酬・特別注文の報酬）。

### 触っていないもの

- メニュー開発の結果画面（`freeCook`。PR #930 の状態）。`ResultPanel` は `!freeCook` のときだけ新しい配置に分岐し、メニュー開発の JSX は焼き加減バッジを共通部品に移した以外そのまま（同じマークアップを出す）。before/after の 390×844 でピザより下は、セリフ（毎回変わる）と調理時間の値を除き同一。
- Scoring の数値。`cutScore` は総合点・★・報酬に配線していない。特別注文の内訳は、判定と同じ採点呼び出し（`scoreDinnerPizza`。判定側もこれを使うよう1か所に寄せた）を同じピザに対して呼ぶだけで、判定の `totalScore` と一致することをテストで確認。
- ランチラッシュの結果、特別注文のクリア／失敗画面、失敗（FAILED）カード。
- legacy：共通部分（`ResultPanel` の非 freeCook 結果）は同じ配置に追随。legacy だけの表示は従来どおり。

## 実測（Chromium、ローカル dev サーバー）

メイン画面がスクロールなしに収まるか。`overflow` は `.game-screen` の `scrollHeight - clientHeight`、`docOverflow` はページ自体。

| 画面 | viewport | overflow | docOverflow | 中身の下端 | ボタン列の上端 | 最後のボタンの下端 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 注文（CUT あり・ボタン3つ） | 390×844 | 0 | 0 | 482 | 664 | 844 |
| 練習（ボタン2つ） | 390×844 | 0 | 0 | 500 | 722 | 844 |
| 特別注文 | 390×844 | 0 | 0 | — | — | 684 |
| 注文 | 360×800 | 0 | 0 | 482 | 620 | 800 |
| 練習 | 360×800 | 0 | 0 | 500 | 678 | 800 |
| 特別注文 | 360×800 | 0 | 0 | — | — | 665 |

before の注文画面は「くわしいスコアを見る」がボタン列の上端に接していた（下端約 660px、上端 664px）。after は中身の下端とボタン列の間に 182px の余白がある。ボタン列の高さが変わる注文画面の予約は `--result-action-bar-reserve: 188px`（3ボタン 180px＋8px）。

## 390×844 Before / After

同じセーブ（注文・練習：`?progression=shop`、マルゲリータ。特別注文：「特別注文 1」、マルゲリータ）で、ローカル Chromium で実際に調理した。セリフと調理時間は撮影ごとに変わる。

| 画面 | Before | After | 内訳モーダル |
| --- | --- | --- | --- |
| 注文 | [PNG](screenshots/p10-result-hierarchy/before/01-order-390x844.png) | [PNG](screenshots/p10-result-hierarchy/after/01-order-390x844.png) | [上](screenshots/p10-result-hierarchy/after/01-order-breakdown.png) · [末尾](screenshots/p10-result-hierarchy/after/01-order-breakdown-end.png) |
| 練習 | [PNG](screenshots/p10-result-hierarchy/before/02-practice-390x844.png) | [PNG](screenshots/p10-result-hierarchy/after/02-practice-390x844.png) | [上](screenshots/p10-result-hierarchy/after/02-practice-breakdown.png) |
| 特別注文 | [PNG](screenshots/p10-result-hierarchy/before/03-special-order-390x844.png) | [PNG](screenshots/p10-result-hierarchy/after/03-special-order-390x844.png) | [上](screenshots/p10-result-hierarchy/after/03-special-order-breakdown.png) |
| メニュー開発（変更なしの確認） | [PNG](screenshots/p10-result-hierarchy/before/04-menu-development-390x844.png) | [PNG](screenshots/p10-result-hierarchy/after/04-menu-development-390x844.png) | — |

360×800 の after：[注文](screenshots/p10-result-hierarchy/after/01-order-360x800.png) · [練習](screenshots/p10-result-hierarchy/after/02-practice-360x800.png) · [特別注文](screenshots/p10-result-hierarchy/after/03-special-order-360x800.png) · [メニュー開発](screenshots/p10-result-hierarchy/after/04-menu-development-360x800.png)

## 検証

| 検証 | 結果 |
| --- | --- |
| 新規 Vitest | `resultBreakdownSections.test.ts`（節の中身・順序・注釈・空の節を出さない）、`ResultPanel.p10.test.tsx`（メイン画面の順序、次のランクの非表示、NEW BEST の条件、モーダルの開閉と注釈3点の常時表示、練習、メニュー開発が新配置を使わないこと、特別注文の評価あり／なし）、`dinnerResultDetection.test.ts` に `dinnerRatedScore` が判定と同じ数値を返すこと |
| 既存 Vitest（結果画面に関わる 72 ファイル・942 件＋29 ファイル） | PASS。詳細がモーダルへ移ったテストは、同じ値をモーダルの中で確認する形に書き換えた（削除・skip・緩和なし）。仕様で外した「次のランクまで」は「出ない」ことを確認する形に変更 |
| 既存 Playwright（Chromium 390×844・360×800） | 結果画面に関わる 27 spec と、特別注文・練習・ショップ段階・研究ポイント・発見結果の spec、`layout-contract`（layout-chromium）が PASS。#423 の spec は「固定ボタン列の下に内訳ボタンが隠れない／モーダルがボタン列より上にあり画面に収まり中でスクロールできる／閉じるたびにボタンが押せる（閉じる・Esc・背景）」に置き換えた |
| `tq-1d-no-sauce.spec.ts` | このコンテナでは 4 件が console の 404 で失敗する。同じ失敗が `main` でも起きることを1件で確認した（環境要因）。メニュー開発の画面で、今回の変更箇所ではない。CI で判定 |
| WebKit | このコンテナに WebKit が無いため CI の WebKit Gate で判定 |
| フル Vitest | ローカルは 30 分の制限で打ち切られたため、CI のシャードで判定 |
| typecheck / lint / build | PASS（lint は既存の警告のみ、build はバンドルサイズの既存警告） |

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
| --- | --- | ---: | ---: | --- |
| `TETO_P10-result-hierarchy_HV_390x844.mp4`（H.264） | 390×844 | 78.8秒 | 1,595,552 B | PASS |

Download: セッション内で直接提出（リポジトリには入れない）。

Video Verification: PASS（ffprobe で h264・390×844・78.8 秒を確認。5 時点のフレームを取り出し、注文の結果・内訳モーダル・練習・特別注文の内訳・メニュー開発が映っていることを確認）

この動画で確認すること:

- 注文：ボードから注文を作り、結果画面で ピザ → てっちゃんのセリフ → ★と点 → 評判・Pitz のチップ → 焼き加減と調理時間 → NEW BEST! → 点数の内訳 → 3つのボタン が、スクロールなしに並ぶ。
- 注文：「点数の内訳」を開き、総合・カット（注釈2行）・報酬（手際ボーナスの注釈、工程ごとの時間、合計、評判）をゆっくりスクロールし、閉じる。
- 練習：「練習なので、Pitz・評判は入りません」が出て、評判・Pitz のチップは出ない。内訳は総合とカットのみ。
- 特別注文：同じ順序で「完成 1 / 4」のチップ。内訳は総合とカット。
- メニュー開発：結果画面がこれまでどおり（くわしいスコア・内訳を見る・調理時間の折りたたみが残る）。

## Owner に確認したい点

1. **注文ボードの条件の達成／未達**：依頼どおり、条件ボーナスの行は内訳モーダルの報酬セクションだけにした。メイン画面からは達成かどうかが見えなくなる（合計 Pitz には含まれる）。メイン画面に小さな「🎯 達成」チップを足すかは Owner 判断。
2. **特別注文の範囲**：1枚ごとの結果画面を対象にした。クリア／失敗の総まとめ画面は変えていない。
3. **吹き出しのセリフ**：既存のセリフ（`buildTetoResultLine`）をそのまま使った。390px 幅では長いセリフが2行に折り返す。1行に収めるには文言の短縮が必要。

## 近接変更と承認

`GameScreen.tsx` は #937（生地作り 2.0、DOUGH 工程）も触るが、変更箇所（結果画面の props と import）は重ならない。マージと共有 Preview 公開は Owner 承認待ち。
