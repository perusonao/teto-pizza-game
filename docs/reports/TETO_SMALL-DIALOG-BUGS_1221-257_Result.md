# 小さい独立バグ3件（ダイアログのキーボード操作）— Result

対象 Issue: #1221（常連帳・市場／食材庫）、#257（特別注文）。どれも Issue 本文に書かれた不具合ではなく、該当画面のコードを読んで見つけたもの。

| # | 画面 | 修正前（実ブラウザで再現） | 修正 |
|---|---|---|---|
| 1 | 常連帳の詳細シート（#1221） | Escape で閉じない（×と背景タップでは閉じる） | `useModalEscape` |
| 2 | 食材庫の食材メニュー（#1221） | Escape で閉じない（背景タップと「閉じる」では閉じる） | メニューが開いている間だけ `useModalEscape` |
| 3 | 特別注文の中断確認（#257） | 開いてもフォーカスが背面の「ホーム」に残る。Escape・Tab 閉じ込めなし | ホーム離脱確認と同じ `ConfirmDialog`（Escape＝続ける） |

見た目と文言は変えていない。セーブ・採点・経済の変更なし。

範囲外: `ShopOverlay` の `variant="modal"`（本番の呼び出し元なし。App は `screen` だけを使う）で食材庫メニューを開いた場合、Escape は親のダイアログが先に受け取り、市場ごと閉じる。

## Screenshots

`docs/reports/screenshots/small-dialog-bugs-1221-257/`（390×844、before / after）。

## Human Verification Videos

| Video | Viewport | Duration | Size | Codec | Verification |
|---|---|---:|---:|---|---|
| hv-dialog-escape-390x844.mp4（repository には入れずセッションで提出） | 390×844 | 39 s | 0.8 MB | H.264 | PASS |

ローカルの DEV サーバー（Chromium）で撮影。Preview へのデプロイはしていない（Owner 承認が必要）。実機・WebKit は未確認。
動画の上部の「キー入力」表示は撮影用で、アプリには含まれない。

確認すること: 常連帳のシート、食材庫のメニュー、特別注文の中断確認の順に、Escape で閉じる（中断確認は Tab で「続ける」「やめる」を行き来する）。

Video Verification: PASS
