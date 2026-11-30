# Issue #938 Result Report — 調理中の「ヒント」

## 再現と期待動作

1. 初回の誘導に沿ってマルゲリータの注文を受け、調理を開始する。
2. 生地工程でフッターの「ヒント」を押す。生地を整えて「次へ」を押し、ソース工程でも「ヒント」を押す。
3. 2026-11-30 の MUSE 検証では、両工程ともシートやダイアログが開かず、画面の変化を確認できなかった。PR #936 の Preview と当時の本番ビルドの両方で報告されている。

押せるボタンにはその場で分かる反応が必要。表示できるヒントがない場合は、ボタンを非表示にするか、利用できない状態を明示する。

検証記録は [Issue #938](https://github.com/perusonao/teto-pizza-game/issues/938)。本調査は main の `b4742f3` を対象とした静的なコード確認で、プレイ結果は Issue の記録に基づく。

## 原因と影響範囲

- [GameScreen.tsx](../../src/screens/GameScreen.tsx) の PREPARE フッターは `state.dinner === null` で「ヒント」を表示する。注文調理、練習、メニュー開発で同じ入口を使うが、ダイアログを示す `aria-haspopup` は `state.freeCook` のときだけ付く。
- [App.tsx](../../src/App.tsx) の `onShowHint` は `SHOW_HINT` を dispatch する。[gameReducer.ts](../../src/state/gameReducer.ts) では、注文調理と練習（shop モデルの `PRACTICE`、従来モデルの `GUIDED`）は `freeCook === false` なので、`buildHintLine(..., true)` で注文カード内の操作説明を更新する。[hints.ts](../../src/data/hints.ts) には、生地と最初のソースを塗る前のマルゲリータについて、通常文とは異なる詳細文がある。押下後の別 UI はなく、状態によっては通常文と詳細文も同じになる。MUSE が画面上の変化を確認できなかった個別の条件は実機で未確認。
- メニュー開発・レシピ発見の Free Cooking では、PREPARE 中の `SHOW_HINT` が研究セッションを解決して `hintSheetOpen` を立てる。[discoveryHint.ts](../../src/state/discoveryHint.ts) の `isHintSheetVisible` は `hintSheetOpen && phase === "PREPARE" && freeCook` を要求する。閉じる操作の `CLOSE_HINT` はフラグを下ろす。研究対象がない場合も対象選択や対象なしの案内を出せるため、対象未選択だけでボタンを隠す理由にはならない。
- Dinner は別扱いで、フッターにボタンを出さず、reducer も実行中の `SHOW_HINT` を拒否する。今回の再現範囲は注文の PREPARE（生地・ソース）。共通フッターを変更する場合、ほかの PREPARE 工程やレシピ指定の練習にも影響しうる。焼成後の FINISH には別の操作列がある。

## 修正方針と対象ファイル

注文と練習には既存の操作説明があるため、まずその説明が有効な状態で、押下による表示の変化をプレイヤーがその場で確認できるようにする方針を候補とする。表示できる追加情報がない状態ではボタンを出さない案を検討する。研究用 HintSheet の開閉条件は維持する。注文用シートの新設、常時非表示による練習の詳細説明の撤去、実機での無反応の条件は未決定。

最小の候補範囲は `src/screens/GameScreen.tsx` の PREPARE フッターと注文カード、およびその回帰テスト。実装再開時は注文の生地・ソースを通常の導線で通し、押下で見える変化があるか、追加情報がない場面ではボタンが表示されないかを検証する。練習の既存説明と、メニュー開発のシート開閉も確認する。

## フェーズゲート判定

**実装保留。** [Draft PR #937](https://github.com/perusonao/teto-pizza-game/pull/937/files) は同じ `GameScreen.tsx` の注文カードで生地工程の通常文・詳細文を出し分け、`src/data/hints.ts` に生地の詳細文を追加している。ボタンの出し分けだけでも生地工程を含む同じ画面ファイルの編集が必要で、フェーズゲートに抵触する。結果画面の `ResultPanel` / `DinnerAttemptResultPanel` は修正候補の範囲外。

この報告のみを記録した。実装・回帰テストの追加・実機検証は見送った。実装時の CI 全グリーン条件は今回の報告差分には適用しない。
