# 小規模バグ修正 3 件

基準は `main` の `c22d9b44`。

- #27 同じモッツァレラやバジルを続けてドラッグして置くと、常設のライブリージョンに操作ごとに新しいメッセージノードが追加される。回帰テストで各操作の DOM 更新と配置数を確認した。スクリーンリーダーの実機読み上げは未確認。
- #234 ランチラッシュで提供できなかったピザは、次の注文に進んでも図鑑の調理回数・BEST・星に反映しない。失敗時の食材消費と次の注文への遷移を、セーブを通した回帰テストで確認した。ランキングやミッション集計の計算式は既存のまま。
- #393 結果画面の試作ノートを開いている間は背景の結果画面を操作対象から外し、「結果にもどる」で元のボタンへフォーカスを返す。回帰テストでは Tab / Shift+Tab と Enter を使う。

## 検証

- 対象の Vitest 3 ファイル・92 件、`npm run build`、`npm run lint` が通過。
- 390×844 Chromium の試作ノート表示を [修正前](screenshots/three-small-bug-fixes/result-notebook-before.png) と [修正後](screenshots/three-small-bug-fixes/result-notebook-after.png) で記録。フォーカスの移動と復帰は E2E で検査する。

## Human Verification Videos

390×844 の Chromium で試作ノートの開閉を検証。動画の直接提出と iPhone Safari の実機確認は保留。
