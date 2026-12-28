# 小さい独立バグ3件 Result（Refs #1084 / #973 / #1002）

3件とも Issue 本文に報告された不具合ではなく、該当コードを読んで見つけたもの。Issue は閉じない。

| Refs | 不具合（修正前を 390×844 の実ブラウザで再現） | 修正 |
|---|---|---|
| #1084 | 週間ランキング: 上位10人と同点で圏外の自分が「1位」と表示される（同時に「いま圏外」とも表示） | 上位10件が埋まっていて自分がそこに居ないとき、順位は11位以上にする |
| #973 | NEW BEST の後に図鑑を開くと章タブは合うが、対象カードへスクロールしない（章の6番目で y=1680、画面高 844） | NEW のカードと同じく NEW BEST のカードへスクロールする（修正後 y=313） |
| #1002 | 昇格の確認ダイアログ: Tab で背面のボタンへ移り、Escape が効かない | 背面を inert、Escape は「やめる」（処理中は無効）、閉じたら元のボタンへフォーカスを戻す |

見た目・文言・セーブ・経済・Cloud Functions は変えていない。

## テスト

- 追加したテストのうち3件が修正前のコードで失敗することを確認（順位 1≠11 / 背面が inert でない / スクロール0回）。
- `npm ci` → `npm run lint`（エラーなし、既存の警告のみ）→ `npm run build` 成功。

## Human Verification Videos

| Video | Viewport | Duration | Size | Verification |
|---|---|---:|---:|---|
| hv-small-bugs-before-390x844.mp4 (H.264) | 390×844 | 35.4s | 813 KB | PASS（修正前の再現） |
| hv-small-bugs-after-390x844.mp4 (H.264) | 390×844 | 36.3s | 886 KB | PASS |

Download: セッション内直接提出

Video Verification: PASS

確認する点: ①ランチラッシュの「今週のベスト」の順位（1位→11位）、②昇格確認で Tab・Escape を押した結果、③1枚作った後に開く図鑑の表示位置。

条件: DEV サーバーの Chromium。週間ランキングは `firebase/firestore`・`auth`・`functions` を一時的な代役に差し替えた（実サーバーに接続していない）。収録用の代役とスクリプトは commit していない。WebM の録画機能がこの環境で動かなかったため、CDP のスクリーンキャストを ffmpeg で MP4 にした。Preview デプロイ・実機・WebKit の手動確認はしていない。

## Screenshots

`docs/reports/screenshots/small-bugs-1084-973-1002/`（before-* / after-*）
